const express = require('express');
const { core } = require('../db');
const { ensureAuth, requireRoles, requireCmsPerm, logAudit } = require('../middleware/auth');
const { generateCode, generateToken } = require('../utils/security');
const { sendExcelReport, sendPdfReport } = require('../utils/exporters');

const router = express.Router();

const DECLINE_REASONS = [
  { code: 'TRAVELING', en: 'Out of station / Traveling', hi: 'बाहर जाना है।' },
  { code: 'HEALTH_ISSUE', en: 'Health issue', hi: 'स्वास्थ्य समस्या।' },
  { code: 'FAMILY_WORK', en: 'Family work', hi: 'पारिवारिक कार्य।' },
  { code: 'PERSONAL_WORK', en: 'Personal work', hi: 'व्यक्तिगत कार्य।' },
  { code: 'BUSINESS_WORK', en: 'Business / Work commitment', hi: 'व्यावसायिक कार्य।' },
  { code: 'NOT_INTERESTED', en: 'Not interested in organization', hi: 'संगठन में रुचि नहीं है।' },
  { code: 'OTHER', en: 'Other reason', hi: 'अन्य कारण।' },
];

router.get('/meta/decline-reasons', (_req, res) => {
  res.json({ reasons: DECLINE_REASONS });
});

// GET /api/v1/events
router.get('/', (req, res) => {
  const clauses = ['1=1'];
  const params = [];
  if (req.query.district_unit_id) {
    clauses.push('e.district_unit_id = ?');
    params.push(Number(req.query.district_unit_id));
  }
  if (req.query.status) {
    clauses.push('e.status = ?');
    params.push(String(req.query.status).toUpperCase());
  }
  if (req.query.public_only === 'true') {
    clauses.push('e.is_public = 1');
  }
  const events = core.all(
    `SELECT e.*, s.name_hi AS state_hi, s.name_en AS state_en,
            d.name_hi AS district_hi, d.name_en AS district_en,
            a.name_hi AS assembly_hi, m.name_hi AS mandal_hi,
            (SELECT COUNT(*) FROM event_invitees ei WHERE ei.event_id = e.id) AS total_invited,
            (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id AND r.response_status = 'ATTENDING') AS rsvp_attending,
            (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id AND r.response_status = 'NOT_ATTENDING') AS rsvp_not_attending,
            (SELECT COUNT(*) FROM event_rsvps r WHERE r.event_id = e.id AND r.response_status = 'NOT_SURE') AS rsvp_not_sure,
            (SELECT COUNT(*) FROM event_attendance ea WHERE ea.event_id = e.id) AS actual_attendance
     FROM events e
     JOIN org_units s ON s.id = e.state_unit_id
     LEFT JOIN org_units d ON d.id = e.district_unit_id
     LEFT JOIN org_units a ON a.id = e.assembly_unit_id
     LEFT JOIN org_units m ON m.id = e.mandal_unit_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY e.event_date DESC, e.id DESC`,
    params
  );
  res.json({ events });
});

// GET /api/v1/events/:id
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const ev = core.get(
    `SELECT e.*, s.name_hi AS state_hi, s.name_en AS state_en,
            d.name_hi AS district_hi, d.name_en AS district_en
     FROM events e
     JOIN org_units s ON s.id = e.state_unit_id
     LEFT JOIN org_units d ON d.id = e.district_unit_id
     WHERE e.id = ?`,
    [id]
  );
  if (!ev) return res.status(404).json({ error: 'Event not found' });

  const invitees = core.all('SELECT * FROM event_invitees WHERE event_id = ? ORDER BY member_name ASC', [id]);
  const rsvps = core.all('SELECT * FROM event_rsvps WHERE event_id = ? ORDER BY updated_at DESC', [id]);
  const attendance = core.all('SELECT * FROM event_attendance WHERE event_id = ? ORDER BY checked_in_at DESC', [id]);

  const reasonCounts = {};
  rsvps.filter((r) => r.response_status === 'NOT_ATTENDING').forEach((r) => {
    const code = r.decline_reason_code || 'OTHER';
    reasonCounts[code] = (reasonCounts[code] || 0) + 1;
  });

  res.json({
    event: ev,
    invitees,
    rsvps,
    attendance,
    summary: {
      totalInvited: invitees.length,
      confirmed: rsvps.filter((r) => r.response_status === 'ATTENDING').length,
      notAttending: rsvps.filter((r) => r.response_status === 'NOT_ATTENDING').length,
      notSure: rsvps.filter((r) => r.response_status === 'NOT_SURE').length,
      noResponse: Math.max(invitees.length - rsvps.length, 0),
      actualAttendance: attendance.length,
      reasonWise: reasonCounts,
    },
  });
});

// POST /api/v1/events
router.post('/', ensureAuth, requireCmsPerm('can_events', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN']), (req, res) => {
  const b = req.body;
  if (!b.title_en || !b.title_hi || !b.state_unit_id || !b.event_date || !b.start_time || !b.venue_name || !b.organizer_name) {
    return res.status(400).json({ error: 'Required event fields missing' });
  }
  const eventCode = generateCode('SRS-EVT', 5);
  const checkinQr = generateToken(16);
  const orgUnitId = Number(b.mandal_unit_id || b.assembly_unit_id || b.district_unit_id || b.state_unit_id);

  const info = core.run(
    `INSERT INTO events (
      event_code, title_en, title_hi, objective, event_type, org_unit_id, state_unit_id,
      district_unit_id, assembly_unit_id, mandal_unit_id, event_date, start_time, end_time,
      venue_name, venue_address, google_maps_url, organizer_name, chief_guest, special_guests,
      poster_url, checkin_qr_token, status, is_public, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UPCOMING', ?, ?)`,
    [
      eventCode, b.title_en, b.title_hi, b.objective || '', b.event_type || 'MEETING',
      orgUnitId, Number(b.state_unit_id),
      b.district_unit_id ? Number(b.district_unit_id) : null,
      b.assembly_unit_id ? Number(b.assembly_unit_id) : null,
      b.mandal_unit_id ? Number(b.mandal_unit_id) : null,
      b.event_date, b.start_time, b.end_time || null,
      b.venue_name, b.venue_address || '', b.google_maps_url || '',
      b.organizer_name, b.chief_guest || '', b.special_guests || '',
      b.poster_url || null, checkinQr, b.is_public === false ? 0 : 1, req.user.id,
    ]
  );
  const created = core.get('SELECT * FROM events WHERE id = ?', [Number(info.lastInsertRowid)]);
  logAudit({ req, action: 'CREATE', moduleName: 'EVENTS', entityType: 'events', entityId: created.id, after: { eventCode, title_en: created.title_en } });
  res.status(201).json({ event: created });
});

// PUT /api/v1/events/:id (Full Event Editor for Super Admin & Delegated CMS Editors)
router.put('/:id', ensureAuth, requireCmsPerm('can_events', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const before = core.get('SELECT * FROM events WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Event not found' });
  const b = req.body;
  const distId = b.district_unit_id !== undefined ? (b.district_unit_id ? Number(b.district_unit_id) : null) : before.district_unit_id;
  const stateId = b.state_unit_id ? Number(b.state_unit_id) : before.state_unit_id;
  core.run(
    `UPDATE events SET
       title_en = ?, title_hi = ?, objective = ?, event_type = ?,
       state_unit_id = ?, district_unit_id = ?, event_date = ?, start_time = ?, end_time = ?,
       venue_name = ?, venue_address = ?, google_maps_url = ?, organizer_name = ?,
       chief_guest = ?, special_guests = ?, poster_url = ?, status = ?, is_public = ?,
       updated_at = datetime('now')
     WHERE id = ?`,
    [
      b.title_en ?? before.title_en, b.title_hi ?? before.title_hi, b.objective ?? before.objective,
      b.event_type ?? before.event_type, stateId, distId,
      b.event_date ?? before.event_date, b.start_time ?? before.start_time, b.end_time ?? before.end_time,
      b.venue_name ?? before.venue_name, b.venue_address ?? before.venue_address,
      b.google_maps_url ?? before.google_maps_url, b.organizer_name ?? before.organizer_name,
      b.chief_guest ?? before.chief_guest, b.special_guests ?? before.special_guests,
      b.poster_url !== undefined ? b.poster_url : before.poster_url,
      b.status ?? before.status,
      b.is_public !== undefined ? (b.is_public ? 1 : 0) : before.is_public,
      id,
    ]
  );
  const after = core.get('SELECT * FROM events WHERE id = ?', [id]);
  logAudit({ req, action: 'UPDATE', moduleName: 'EVENTS_CMS', entityType: 'events', entityId: id, before: { title_en: before.title_en }, after: { title_en: after.title_en } });
  res.json({ event: after });
});

// DELETE /api/v1/events/:id
router.delete('/:id', ensureAuth, requireCmsPerm('can_events'), (req, res) => {
  const id = Number(req.params.id);
  const before = core.get('SELECT * FROM events WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Event not found' });
  core.run('DELETE FROM event_attendance WHERE event_id = ?', [id]);
  core.run('DELETE FROM event_rsvps WHERE event_id = ?', [id]);
  core.run('DELETE FROM event_invitees WHERE event_id = ?', [id]);
  core.run('UPDATE media_assets SET event_id = NULL WHERE event_id = ?', [id]);
  core.run('DELETE FROM events WHERE id = ?', [id]);
  logAudit({ req, action: 'DELETE', moduleName: 'EVENTS_CMS', entityType: 'events', entityId: id, before: { title_en: before.title_en } });
  res.json({ success: true });
});

// GET /api/v1/events/members/selectable?district_unit_id=&state_unit_id= (National Office opens ANY district's member list!)
router.get('/members/selectable', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const distId = req.query.district_unit_id ? Number(req.query.district_unit_id) : null;
  const stateId = req.query.state_unit_id ? Number(req.query.state_unit_id) : null;
  const clausesF = [`fm.status = 'ACTIVE'`];
  const clausesT = [`tm.status IN ('TEMPORARY', 'PENDING_APPROVAL', 'UNDER_REVIEW')`];
  const paramsF = [];
  const paramsT = [];

  if (distId) {
    clausesF.push('fm.district_unit_id = ?'); paramsF.push(distId);
    clausesT.push('tm.district_unit_id = ?'); paramsT.push(distId);
  } else if (stateId) {
    clausesF.push('fm.state_unit_id = ?'); paramsF.push(stateId);
    clausesT.push('tm.state_unit_id = ?'); paramsT.push(stateId);
  }

  const finals = core.all(
    `SELECT 'FINAL' AS member_tier, fm.id AS member_record_id, fm.user_id, fm.full_name, fm.mobile,
            fm.permanent_member_no AS member_no, fm.district_unit_id, d.name_hi AS district_hi,
            COALESCE(mc_ai.is_granted, 0) AS ai_consent, COALESCE(mc_ai.is_dnc, 0) AS is_dnc,
            COALESCE(mc_wa.is_granted, 1) AS whatsapp_consent
     FROM final_members fm
     JOIN org_units d ON d.id = fm.district_unit_id
     LEFT JOIN member_consents mc_ai ON mc_ai.mobile = fm.mobile AND mc_ai.consent_channel = 'AI_VOICE_CALL'
     LEFT JOIN member_consents mc_wa ON mc_wa.mobile = fm.mobile AND mc_wa.consent_channel = 'WHATSAPP'
     WHERE ${clausesF.join(' AND ')}`,
    paramsF
  );

  const temps = core.all(
    `SELECT 'TEMPORARY' AS member_tier, tm.id AS member_record_id, tm.user_id, tm.full_name, tm.mobile,
            tm.temp_member_no AS member_no, tm.district_unit_id, d.name_hi AS district_hi,
            COALESCE(mc_ai.is_granted, 0) AS ai_consent, COALESCE(mc_ai.is_dnc, 0) AS is_dnc,
            COALESCE(mc_wa.is_granted, 1) AS whatsapp_consent
     FROM temporary_members tm
     JOIN org_units d ON d.id = tm.district_unit_id
     LEFT JOIN member_consents mc_ai ON mc_ai.mobile = tm.mobile AND mc_ai.consent_channel = 'AI_VOICE_CALL'
     LEFT JOIN member_consents mc_wa ON mc_wa.mobile = tm.mobile AND mc_wa.consent_channel = 'WHATSAPP'
     WHERE ${clausesT.join(' AND ')}`,
    paramsT
  );

  res.json({ members: [...finals, ...temps] });
});

// POST /api/v1/events/:id/invite (Bulk invite selected members)
router.post('/:id/invite', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const eventId = Number(req.params.id);
  const ev = core.get('SELECT * FROM events WHERE id = ?', [eventId]);
  if (!ev) return res.status(404).json({ error: 'Event not found' });

  const recipients = Array.isArray(req.body.recipients) ? req.body.recipients : [];
  let added = 0;
  for (const r of recipients) {
    try {
      core.run(
        `INSERT OR IGNORE INTO event_invitees (event_id, member_tier, member_record_id, user_id, member_name, member_mobile, district_unit_id, personal_qr_token, invited_via, invited_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          eventId, r.member_tier || 'FINAL', Number(r.member_record_id || 0), r.user_id || null,
          r.full_name || r.member_name, String(r.mobile || r.member_mobile),
          r.district_unit_id || ev.district_unit_id, generateToken(12),
          req.body.invited_via || 'APP', req.user.id,
        ]
      );
      added++;
    } catch { /* ignore duplicates */ }
  }
  logAudit({ req, action: 'INVITE', moduleName: 'EVENTS', entityType: 'events', entityId: eventId, after: { added } });
  res.json({ success: true, invitedCount: added });
});

// POST /api/v1/events/:id/rsvp (Separate RSVP Intent Table! Informational only, never auto-punitive)
router.post('/:id/rsvp', ensureAuth, (req, res) => {
  const eventId = Number(req.params.id);
  const responseStatus = String(req.body.response_status || '').toUpperCase();
  if (!['ATTENDING', 'NOT_ATTENDING', 'NOT_SURE'].includes(responseStatus)) {
    return res.status(400).json({ error: 'Invalid RSVP status' });
  }
  const mobile = req.body.member_mobile || req.user.mobile;
  const name = req.body.member_name || req.user.full_name;
  const reasonCode = responseStatus === 'NOT_ATTENDING' ? (req.body.decline_reason_code || 'OTHER') : null;
  const notes = responseStatus === 'NOT_ATTENDING' ? (req.body.decline_notes || '') : null;

  const inv = core.get('SELECT id FROM event_invitees WHERE event_id = ? AND member_mobile = ?', [eventId, mobile]);

  core.run(
    `INSERT INTO event_rsvps (event_id, invitee_id, member_mobile, member_name, response_status, decline_reason_code, decline_notes, response_channel)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(event_id, member_mobile) DO UPDATE SET
       response_status = excluded.response_status,
       decline_reason_code = excluded.decline_reason_code,
       decline_notes = excluded.decline_notes,
       response_channel = excluded.response_channel,
       updated_at = datetime('now')`,
    [eventId, inv?.id || null, mobile, name, responseStatus, reasonCode, notes, req.body.channel || 'WEB']
  );

  res.json({ success: true, response_status: responseStatus, decline_reason_code: reasonCode });
});

// POST /api/v1/events/:id/attendance/qr-checkin (Separate Actual Venue QR Attendance!)
router.post('/:id/attendance/qr-checkin', ensureAuth, (req, res) => {
  const eventId = Number(req.params.id);
  const ev = core.get('SELECT * FROM events WHERE id = ?', [eventId]);
  if (!ev) return res.status(404).json({ error: 'Event not found' });

  const { qr_token, member_mobile, member_name, checkin_method } = req.body;
  let mobile = member_mobile;
  let name = member_name;
  let inv = null;

  if (qr_token && qr_token !== ev.checkin_qr_token) {
    // Check personal invite QR or member ID QR
    inv = core.get('SELECT * FROM event_invitees WHERE event_id = ? AND personal_qr_token = ?', [eventId, qr_token]);
    if (inv) {
      mobile = inv.member_mobile;
      name = inv.member_name;
    } else {
      const card = core.get('SELECT * FROM digital_cards WHERE qr_token = ?', [qr_token]);
      if (card) {
        name = card.holder_name;
        const fm = card.member_tier === 'FINAL' ? core.get('SELECT mobile FROM final_members WHERE id = ?', [card.member_record_id]) : null;
        const tm = card.member_tier === 'TEMPORARY' ? core.get('SELECT mobile FROM temporary_members WHERE id = ?', [card.member_record_id]) : null;
        mobile = fm?.mobile || tm?.mobile || req.user.mobile;
      } else {
        return res.status(400).json({ error: 'Invalid event/member QR token' });
      }
    }
  } else {
    mobile = mobile || req.user.mobile;
    name = name || req.user.full_name;
    inv = core.get('SELECT * FROM event_invitees WHERE event_id = ? AND member_mobile = ?', [eventId, mobile]);
  }

  core.run(
    `INSERT OR IGNORE INTO event_attendance (event_id, invitee_id, member_tier, member_record_id, member_name, member_mobile, checkin_method, scanned_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [eventId, inv?.id || null, inv?.member_tier || req.user.member_tier, inv?.member_record_id || null, name, mobile, checkin_method || 'QR_SCAN', req.user.id]
  );

  logAudit({ req, action: 'CHECK_IN', moduleName: 'ATTENDANCE', entityType: 'event_attendance', entityId: `${eventId}:${mobile}`, after: { name, mobile } });
  res.json({ success: true, checkedIn: true, member_name: name, member_mobile: mobile });
});

// GET /api/v1/events/:id/reports/export?format=xlsx|pdf&kind=rsvp|attendance
router.get('/:id/reports/export', ensureAuth, async (req, res) => {
  const eventId = Number(req.params.id);
  const format = String(req.query.format || 'xlsx').toLowerCase();
  const kind = String(req.query.kind || 'rsvp').toLowerCase();
  const ev = core.get('SELECT * FROM events WHERE id = ?', [eventId]);
  if (!ev) return res.status(404).json({ error: 'Event not found' });

  if (kind === 'attendance') {
    const rows = core.all('SELECT member_name, member_mobile, member_tier, checkin_method, checked_in_at FROM event_attendance WHERE event_id = ? ORDER BY checked_in_at ASC', [eventId]);
    const cols = [
      { header: 'Name / नाम', key: 'member_name', width: 28 },
      { header: 'Mobile / मोबाइल', key: 'member_mobile', width: 16 },
      { header: 'Tier / प्रकार', key: 'member_tier', width: 16 },
      { header: 'Method', key: 'checkin_method', width: 16 },
      { header: 'Checked In At', key: 'checked_in_at', width: 24 },
    ];
    if (format === 'pdf') return sendPdfReport(res, `attendance-${ev.event_code}.pdf`, `${ev.title_en} — Actual QR Attendance`, ev.event_date, cols, rows);
    return sendExcelReport(res, `attendance-${ev.event_code}.xlsx`, 'Actual Attendance', cols, rows);
  }

  const rows = core.all(
    `SELECT ei.member_name, ei.member_mobile, ei.member_tier,
            COALESCE(r.response_status, 'NO_RESPONSE') AS response_status,
            COALESCE(r.decline_reason_code, '-') AS decline_reason_code,
            COALESCE(r.decline_notes, '') AS decline_notes,
            COALESCE(r.response_channel, '-') AS response_channel
     FROM event_invitees ei
     LEFT JOIN event_rsvps r ON r.event_id = ei.event_id AND r.member_mobile = ei.member_mobile
     WHERE ei.event_id = ?
     ORDER BY ei.member_name ASC`,
    [eventId]
  );
  const cols = [
    { header: 'Name / नाम', key: 'member_name', width: 25 },
    { header: 'Mobile', key: 'member_mobile', width: 15 },
    { header: 'Tier', key: 'member_tier', width: 12 },
    { header: 'RSVP Status', key: 'response_status', width: 18 },
    { header: 'Reason Code', key: 'decline_reason_code', width: 18 },
    { header: 'Notes', key: 'decline_notes', width: 28 },
    { header: 'Channel', key: 'response_channel', width: 16 },
  ];
  if (format === 'pdf') return sendPdfReport(res, `rsvp-${ev.event_code}.pdf`, `${ev.title_en} — RSVP Confirmation Report`, `${ev.event_date} | ${ev.venue_name}`, cols, rows);
  return sendExcelReport(res, `rsvp-${ev.event_code}.xlsx`, 'RSVP Report', cols, rows);
});

module.exports = router;
