const express = require('express');
const { core } = require('../db');
const { ensureAuth, requireRoles, isGlobalAdmin, logAudit } = require('../middleware/auth');
const { generateCode, generateToken } = require('../utils/security');
const { generateCertificateOrLetterPdf } = require('../utils/exporters');

const router = express.Router();

// GET /api/v1/positions
router.get('/positions', (_req, res) => {
  const positions = core.all(
    `SELECT pm.*, ol.code AS level_code, ol.name_hi AS level_hi, ol.name_en AS level_en
     FROM positions_master pm JOIN org_levels ol ON ol.id = pm.level_id
     WHERE pm.is_active = 1 ORDER BY ol.rank_order ASC, pm.sort_order ASC`
  );
  res.json({ positions });
});

// POST /api/v1/positions (Admin adds new designation dynamically)
router.post('/positions', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (req, res) => {
  const { code, name_en, name_hi, level_id, default_seat_count, sort_order } = req.body;
  if (!code || !name_en || !name_hi || !level_id) return res.status(400).json({ error: 'code, name_en, name_hi, level_id required' });
  const info = core.run(
    `INSERT INTO positions_master (code, name_en, name_hi, level_id, default_seat_count, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
    [String(code).toUpperCase().replace(/\s+/g, '_'), name_en, name_hi, Number(level_id), Number(default_seat_count || 1), Number(sort_order || 50)]
  );
  const created = core.get('SELECT * FROM positions_master WHERE id = ?', [Number(info.lastInsertRowid)]);
  logAudit({ req, action: 'CREATE', moduleName: 'POSITIONS', entityType: 'positions_master', entityId: created.id, after: created });
  res.status(201).json({ position: created });
});

// POST /api/v1/allocations (Set approved seat count per org unit + position)
router.post('/allocations', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN'), (req, res) => {
  const { org_unit_id, position_id, approved_count } = req.body;
  if (!org_unit_id || !position_id) return res.status(400).json({ error: 'org_unit_id and position_id required' });
  core.run(
    `INSERT INTO position_allocations (org_unit_id, position_id, approved_count)
     VALUES (?, ?, ?)
     ON CONFLICT(org_unit_id, position_id) DO UPDATE SET approved_count = excluded.approved_count, updated_at = datetime('now')`,
    [Number(org_unit_id), Number(position_id), Math.max(1, Number(approved_count || 1))]
  );
  const row = core.get('SELECT * FROM position_allocations WHERE org_unit_id = ? AND position_id = ?', [Number(org_unit_id), Number(position_id)]);
  logAudit({ req, action: 'UPSERT', moduleName: 'VACANCY_ALLOCATIONS', entityType: 'position_allocations', entityId: row.id, after: row });
  res.status(201).json({ allocation: row });
});

// GET /api/v1/vacancies/summary (KPIs + District-wise Vacancy Report!)
router.get('/vacancies/summary', (req, res) => {
  const districtFilter = req.query.district_unit_id ? Number(req.query.district_unit_id) : null;
  const clauses = ['pa.is_active = 1'];
  const params = [];
  if (districtFilter) {
    const unit = core.get('SELECT materialized_path FROM org_units WHERE id = ?', [districtFilter]);
    if (unit) {
      clauses.push('ou.materialized_path LIKE ?');
      params.push(`${unit.materialized_path}%`);
    }
  }

  const rows = core.all(
    `SELECT pa.id AS allocation_id, pa.org_unit_id, pa.position_id, pa.approved_count,
            ou.name_en AS unit_name_en, ou.name_hi AS unit_name_hi, ou.code AS unit_code,
            ol.code AS level_code, ol.name_hi AS level_hi,
            pm.name_en AS position_en, pm.name_hi AS position_hi, pm.sort_order,
            (SELECT COUNT(*) FROM appointments a WHERE a.allocation_id = pa.id AND a.status = 'ACTIVE') AS occupied_count,
            (SELECT COUNT(*) FROM appointment_applications aa WHERE aa.allocation_id = pa.id AND aa.status = 'PENDING') AS pending_apps,
            (SELECT holder_name FROM appointments a WHERE a.allocation_id = pa.id AND a.status = 'ACTIVE' ORDER BY seat_slot_no ASC LIMIT 1) AS active_holder_name
     FROM position_allocations pa
     JOIN org_units ou ON ou.id = pa.org_unit_id
     JOIN org_levels ol ON ol.id = ou.level_id
     JOIN positions_master pm ON pm.id = pa.position_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY ol.rank_order ASC, ou.name_en ASC, pm.sort_order ASC`,
    params
  );

  const enriched = rows.map((r) => ({
    ...r,
    vacant_count: Math.max(r.approved_count - r.occupied_count, 0),
    vacancy_status: r.occupied_count >= r.approved_count ? 'OCCUPIED' : r.occupied_count > 0 ? 'PARTIAL' : 'VACANT',
  }));

  const totals = {
    totalApprovedPositions: enriched.reduce((s, r) => s + r.approved_count, 0),
    occupiedPositions: enriched.reduce((s, r) => s + r.occupied_count, 0),
    vacantPositions: enriched.reduce((s, r) => s + r.vacant_count, 0),
    pendingApplications: enriched.reduce((s, r) => s + r.pending_apps, 0),
    expiredAppointments: core.get(`SELECT COUNT(*) AS c FROM appointments WHERE status = 'EXPIRED'`)?.c || 0,
    activeOfficeBearers: core.get(`SELECT COUNT(*) AS c FROM appointments WHERE status = 'ACTIVE'`)?.c || 0,
  };

  res.json({ totals, rows: enriched });
});

// GET /api/v1/appointments?status=&org_unit_id=
router.get('/', ensureAuth, (req, res) => {
  const clauses = ['1=1'];
  const params = [];
  if (req.query.status) {
    clauses.push('a.status = ?');
    params.push(String(req.query.status).toUpperCase());
  }
  if (req.query.org_unit_id) {
    clauses.push('a.org_unit_id = ?');
    params.push(Number(req.query.org_unit_id));
  }
  if (req.query.mine === 'true') {
    clauses.push('(a.user_id = ? OR a.holder_mobile = ?)');
    params.push(req.user.id, req.user.mobile);
  }
  const rows = core.all(
    `SELECT a.*, pm.name_en AS position_en, pm.name_hi AS position_hi,
            ou.name_en AS unit_name_en, ou.name_hi AS unit_name_hi,
            ol.code AS level_code, prev.holder_name AS previous_holder_name
     FROM appointments a
     JOIN positions_master pm ON pm.id = a.position_id
     JOIN org_units ou ON ou.id = a.org_unit_id
     JOIN org_levels ol ON ol.id = ou.level_id
     LEFT JOIN appointments prev ON prev.id = a.previous_appointment_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY a.id DESC LIMIT 200`,
    params
  );
  res.json({ appointments: rows });
});

// POST /api/v1/appointments/apply (Member applies for a vacant seat online)
router.post('/apply', ensureAuth, (req, res) => {
  const { allocation_id, statement_of_purpose, experience_summary } = req.body;
  if (!allocation_id) return res.status(400).json({ error: 'allocation_id required' });
  const alloc = core.get('SELECT * FROM position_allocations WHERE id = ?', [Number(allocation_id)]);
  if (!alloc) return res.status(404).json({ error: 'Position allocation not found' });

  const fm = core.get('SELECT id FROM final_members WHERE user_id = ? OR mobile = ?', [req.user.id, req.user.mobile]);
  const tm = core.get('SELECT id FROM temporary_members WHERE user_id = ? OR mobile = ?', [req.user.id, req.user.mobile]);
  const appNo = generateCode('SRS-APP', 6);

  const info = core.run(
    `INSERT INTO appointment_applications (application_no, allocation_id, applicant_user_id, final_member_id, temp_member_id, statement_of_purpose, experience_summary)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [appNo, alloc.id, req.user.id, fm?.id || null, tm?.id || null, statement_of_purpose || '', experience_summary || '']
  );
  logAudit({ req, action: 'APPLY', moduleName: 'APPOINTMENTS', entityType: 'appointment_applications', entityId: Number(info.lastInsertRowid), after: { appNo, allocation_id } });
  res.status(201).json({ success: true, applicationNo: appNo, id: Number(info.lastInsertRowid) });
});

// GET /api/v1/appointments/applications
router.get('/applications', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (_req, res) => {
  const rows = core.all(
    `SELECT aa.*, pa.org_unit_id, pa.position_id, ou.name_hi AS unit_hi, ou.name_en AS unit_en,
            pm.name_hi AS position_hi, pm.name_en AS position_en, u.full_name AS applicant_name, u.mobile AS applicant_mobile
     FROM appointment_applications aa
     JOIN position_allocations pa ON pa.id = aa.allocation_id
     JOIN org_units ou ON ou.id = pa.org_unit_id
     JOIN positions_master pm ON pm.id = pa.position_id
     LEFT JOIN users u ON u.id = aa.applicant_user_id
     ORDER BY aa.id DESC`
  );
  res.json({ applications: rows });
});

// POST /api/v1/appointments (Authorized official appoints; enforces single-active-appointee per seat slot!)
router.post('/', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const { allocation_id, final_member_id, holder_name, holder_mobile, tenure_start, tenure_end, show_phone_publicly, replace_existing_id, application_id } = req.body;
  if (!allocation_id || !holder_name || !holder_mobile) {
    return res.status(400).json({ error: 'allocation_id, holder_name, holder_mobile required' });
  }
  const alloc = core.get('SELECT * FROM position_allocations WHERE id = ?', [Number(allocation_id)]);
  if (!alloc) return res.status(404).json({ error: 'Allocation not found' });

  let previousId = null;
  let slotNo = null;

  if (replace_existing_id) {
    const prev = core.get('SELECT * FROM appointments WHERE id = ? AND status = \'ACTIVE\'', [Number(replace_existing_id)]);
    if (!prev) return res.status(404).json({ error: 'Active appointment to replace not found' });
    core.run(`UPDATE appointments SET status = 'REPLACED', updated_at = datetime('now') WHERE id = ?`, [prev.id]);
    previousId = prev.id;
    slotNo = prev.seat_slot_no;
  } else {
    const activeSlots = core.all('SELECT seat_slot_no FROM appointments WHERE allocation_id = ? AND status = \'ACTIVE\'', [alloc.id]).map((r) => r.seat_slot_no);
    for (let s = 1; s <= alloc.approved_count; s++) {
      if (!activeSlots.includes(s)) {
        slotNo = s;
        break;
      }
    }
    if (!slotNo) {
      return res.status(409).json({
        error: 'All approved seats for this position are already occupied! Replace existing holder or increase approved count. / यह पद पहले से भरा हुआ है।',
      });
    }
  }

  const apptNo = generateCode('SRS-APT', 6);
  const qrToken = generateToken(16);
  const today = new Date().toISOString().slice(0, 10);
  const member = final_member_id ? core.get('SELECT * FROM final_members WHERE id = ?', [Number(final_member_id)]) : null;

  const info = core.run(
    `INSERT INTO appointments (
      appointment_no, allocation_id, seat_slot_no, org_unit_id, position_id, user_id, final_member_id,
      holder_name, holder_mobile, holder_photo_url, show_phone_publicly, appointed_by,
      appointment_date, tenure_start, tenure_end, previous_appointment_id, qr_token, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`,
    [
      apptNo, alloc.id, slotNo, alloc.org_unit_id, alloc.position_id,
      member?.user_id || null, member?.id || null,
      holder_name.trim(), String(holder_mobile).trim(), member?.photo_url || null,
      show_phone_publicly ? 1 : 0, req.user.id,
      today, tenure_start || today, tenure_end || null, previousId, qrToken,
    ]
  );
  const apptId = Number(info.lastInsertRowid);

  // Also register QR in digital_cards for unified verification
  const pos = core.get('SELECT name_en, name_hi FROM positions_master WHERE id = ?', [alloc.position_id]);
  const ou = core.get('SELECT name_en, name_hi FROM org_units WHERE id = ?', [alloc.org_unit_id]);
  core.run(
    `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, appointment_id, holder_name, designation_snapshot, org_unit_snapshot, photo_url, design_variant, valid_until, issued_by)
     VALUES ('APPOINTMENT_LETTER', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPOINTMENT_OFFICIAL', ?, ?)`,
    [
      apptNo, qrToken, member ? 'FINAL' : null, member?.id || null, apptId,
      holder_name.trim(), `${pos.name_hi} / ${pos.name_en}`, `${ou.name_hi} (${ou.name_en})`,
      member?.photo_url || null, tenure_end || null, req.user.id,
    ]
  );

  if (application_id) {
    core.run(`UPDATE appointment_applications SET status = 'APPROVED', reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`, [req.user.id, Number(application_id)]);
  }

  logAudit({ req, action: 'CREATE', moduleName: 'APPOINTMENTS', entityType: 'appointments', entityId: apptId, after: { apptNo, holder_name, slotNo } });
  res.status(201).json({ success: true, appointmentId: apptId, appointmentNo: apptNo, qrToken, seatSlotNo: slotNo });
});

// POST /api/v1/appointments/:id/revoke
router.post('/:id/revoke', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  const appt = core.get('SELECT * FROM appointments WHERE id = ?', [id]);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  const reason = String(req.body.reason || 'Revoked by authorized authority');
  core.run(`UPDATE appointments SET status = 'REVOKED', revoke_reason = ?, revoked_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`, [reason, id]);
  core.run(`UPDATE digital_cards SET is_revoked = 1, revoked_reason = ? WHERE appointment_id = ?`, [reason, id]);
  logAudit({ req, action: 'REVOKE', moduleName: 'APPOINTMENTS', entityType: 'appointments', entityId: id, after: { reason } });
  res.json({ success: true });
});

// GET /api/v1/appointments/:id/letter-pdf
router.get('/:id/letter-pdf', async (req, res) => {
  const appt = core.get(
    `SELECT a.*, pm.name_en AS pos_en, pm.name_hi AS pos_hi, ou.name_en AS unit_en, ou.name_hi AS unit_hi
     FROM appointments a
     JOIN positions_master pm ON pm.id = a.position_id
     JOIN org_units ou ON ou.id = a.org_unit_id
     WHERE a.id = ?`,
    [Number(req.params.id)]
  );
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });
  const baseUrl = process.env.PUBLIC_WEB_URL || 'http://localhost:3000';
  await generateCertificateOrLetterPdf(res, {
    filename: `${appt.appointment_no}.pdf`,
    kind: 'APPOINTMENT_LETTER',
    number: appt.appointment_no,
    name: appt.holder_name,
    roleOrTier: `${appt.pos_hi} (${appt.pos_en})`,
    orgUnit: `${appt.unit_hi} — ${appt.unit_en}`,
    issueDate: appt.appointment_date,
    validUntil: appt.tenure_end || 'Until Further Notice',
    qrUrl: `${baseUrl}/verify/${appt.qr_token}`,
    extraLines: [
      `Tenure / कार्यकाल: ${appt.tenure_start} to ${appt.tenure_end || 'Active'}`,
      `Seat Slot #${appt.seat_slot_no} • Status: ${appt.status}`,
    ],
  });
});

module.exports = router;
