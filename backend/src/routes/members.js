const express = require('express');
const { core } = require('../db');
const { ensureAuth, requireRoles, isGlobalAdmin, logAudit } = require('../middleware/auth');
const { generateCode, generateToken } = require('../utils/security');

const router = express.Router();

// GET /api/v1/members/rules
router.get('/rules', (_req, res) => {
  const rules = core.all('SELECT * FROM membership_rules ORDER BY id ASC');
  res.json({ rules });
});

// PUT /api/v1/members/rules/:type (Admin configures fee, validity, renewal rules)
router.put('/rules/:type', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (req, res) => {
  const type = String(req.params.type).toUpperCase();
  const before = core.get('SELECT * FROM membership_rules WHERE membership_type = ?', [type]);
  if (!before) return res.status(404).json({ error: 'Membership rule not found' });
  const { fee_amount, validity_months, renewal_reminder_days, requires_ho_approval, is_active } = req.body;
  core.run(
    `UPDATE membership_rules
     SET fee_amount = ?, validity_months = ?, renewal_reminder_days = ?, requires_ho_approval = ?, is_active = ?, updated_by = ?, updated_at = datetime('now')
     WHERE membership_type = ?`,
    [
      fee_amount ?? before.fee_amount,
      validity_months !== undefined ? validity_months : before.validity_months,
      renewal_reminder_days ?? before.renewal_reminder_days,
      requires_ho_approval !== undefined ? (requires_ho_approval ? 1 : 0) : before.requires_ho_approval,
      is_active !== undefined ? (is_active ? 1 : 0) : before.is_active,
      req.user.id,
      type,
    ]
  );
  const after = core.get('SELECT * FROM membership_rules WHERE membership_type = ?', [type]);
  logAudit({ req, action: 'UPDATE', moduleName: 'MEMBERSHIP_RULES', entityType: 'membership_rules', entityId: type, before, after });
  res.json({ rule: after });
});

// GET /api/v1/members/status-lookup?q= (Public Lookup by Mobile or Temp/Final ID)
router.get('/status-lookup', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Provide mobile number or Membership ID' });
  const mobile = q.replace(/\D/g, '').slice(-10);

  const finalM = core.get(
    `SELECT fm.id, fm.permanent_member_no, fm.full_name, fm.membership_category, fm.status,
            fm.valid_from, fm.valid_until, fm.certificate_no,
            s.name_hi AS state_hi, d.name_hi AS district_hi,
            (SELECT qr_token FROM digital_cards WHERE member_tier='FINAL' AND member_record_id=fm.id AND card_type='FINAL_ID_CARD' LIMIT 1) AS qr_token
     FROM final_members fm
     JOIN org_units s ON s.id = fm.state_unit_id
     JOIN org_units d ON d.id = fm.district_unit_id
     WHERE fm.permanent_member_no = ? OR fm.mobile = ?`,
    [q, mobile || '__none__']
  );
  if (finalM) return res.json({ found: true, tier: 'FINAL', record: finalM });

  const tempM = core.get(
    `SELECT tm.id, tm.temp_member_no, tm.full_name, tm.requested_type, tm.status,
            tm.review_remarks, tm.created_at,
            s.name_hi AS state_hi, d.name_hi AS district_hi,
            (SELECT qr_token FROM digital_cards WHERE member_tier='TEMPORARY' AND member_record_id=tm.id AND card_type='TEMP_ID_CARD' LIMIT 1) AS qr_token
     FROM temporary_members tm
     JOIN org_units s ON s.id = tm.state_unit_id
     JOIN org_units d ON d.id = tm.district_unit_id
     WHERE tm.temp_member_no = ? OR tm.mobile = ?`,
    [q, mobile || '__none__']
  );
  if (tempM) return res.json({ found: true, tier: 'TEMPORARY', record: tempM });

  res.status(404).json({ found: false, message: 'No application or membership found / कोई रिकॉर्ड नहीं मिला' });
});

// GET /api/v1/members/temporary
router.get('/temporary', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN'), (req, res) => {
  const clauses = ['1=1'];
  const params = [];
  if (!isGlobalAdmin(req.user)) {
    clauses.push('d.materialized_path LIKE ?');
    params.push(`${req.user.scope_path}%`);
  }
  if (req.query.status) {
    clauses.push('tm.status = ?');
    params.push(String(req.query.status).toUpperCase());
  }
  if (req.query.district_unit_id) {
    clauses.push('tm.district_unit_id = ?');
    params.push(Number(req.query.district_unit_id));
  }
  if (req.query.q) {
    const like = `%${req.query.q}%`;
    clauses.push('(tm.full_name LIKE ? OR tm.mobile LIKE ? OR tm.temp_member_no LIKE ?)');
    params.push(like, like, like);
  }
  const rows = core.all(
    `SELECT tm.*, s.name_en AS state_en, s.name_hi AS state_hi, d.name_en AS district_en, d.name_hi AS district_hi,
            a.name_hi AS assembly_hi, m.name_hi AS mandal_hi, w.name_hi AS ward_hi,
            mc_ai.is_granted AS ai_call_consent, mc_ai.is_dnc AS ai_call_dnc, mc_wa.is_granted AS whatsapp_consent
     FROM temporary_members tm
     JOIN org_units s ON s.id = tm.state_unit_id
     JOIN org_units d ON d.id = tm.district_unit_id
     LEFT JOIN org_units a ON a.id = tm.assembly_unit_id
     LEFT JOIN org_units m ON m.id = tm.mandal_unit_id
     LEFT JOIN org_units w ON w.id = tm.ward_unit_id
     LEFT JOIN member_consents mc_ai ON mc_ai.mobile = tm.mobile AND mc_ai.consent_channel = 'AI_VOICE_CALL'
     LEFT JOIN member_consents mc_wa ON mc_wa.mobile = tm.mobile AND mc_wa.consent_channel = 'WHATSAPP'
     WHERE ${clauses.join(' AND ')}
     ORDER BY tm.id DESC LIMIT 200`,
    params
  );
  res.json({ members: rows });
});

// POST /api/v1/members/temporary/:id/action (Approve/Hold/Reject/Request Correction/Deactivate/Promote to Final)
router.post('/temporary/:id/action', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  const action = String(req.body.action || '').toUpperCase();
  const remarks = String(req.body.remarks || '');
  const tm = core.get('SELECT * FROM temporary_members WHERE id = ?', [id]);
  if (!tm) return res.status(404).json({ error: 'Temporary member record not found' });

  // Head Office ONLY for Final Membership Approval/Promotion!
  if (action === 'PROMOTE_TO_FINAL') {
    if (!isGlobalAdmin(req.user)) {
      return res.status(403).json({
        error: 'Final Membership approval is allowed ONLY by National Head Office / अंतिम सदस्यता की स्वीकृति केवल राष्ट्रीय मुख्यालय द्वारा ही दी जा सकती है।',
      });
    }
    if (tm.promoted_final_id) return res.status(409).json({ error: 'Already promoted to Final Membership.' });

    const rule = core.get(`SELECT * FROM membership_rules WHERE membership_type = 'FINAL'`);
    const feeDue = Number(rule?.fee_amount || 0);
    const feeStatus = req.body.fee_payment_status || (feeDue > 0 ? 'OFFLINE_VERIFIED' : 'WAIVED');
    const feeReceiptRef = req.body.fee_receipt_ref || `HO-OFF-${Date.now().toString().slice(-6)}`;

    const stateUnit = core.get('SELECT code, name_en, name_hi FROM org_units WHERE id = ?', [tm.state_unit_id]);
    const distUnit = core.get('SELECT code, name_en, name_hi FROM org_units WHERE id = ?', [tm.district_unit_id]);
    const stateShort = (stateUnit?.code || 'IN').replace('IN-', '').slice(0, 4);
    const permNo = generateCode(`SRS-FIN-${stateShort}`, 5);
    const certNo = generateCode('SRS-CERT', 6);
    const validFrom = new Date().toISOString().slice(0, 10);
    const validUntil = rule?.validity_months
      ? new Date(Date.now() + rule.validity_months * 30 * 24 * 3600 * 1000).toISOString().slice(0, 10)
      : null;

    const fInfo = core.run(
      `INSERT INTO final_members (
        permanent_member_no, promoted_from_temp_id, user_id, full_name, father_or_husband_name,
        dob, gender, mobile, email, photo_url, address, state_unit_id, district_unit_id,
        assembly_unit_id, mandal_unit_id, ward_unit_id, pincode, membership_category,
        fee_amount_due, fee_payment_status, fee_verified_by, fee_verified_at, fee_receipt_ref,
        ho_approved_by, valid_from, valid_until, status, certificate_no
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?, ?, ?, 'ACTIVE', ?)`,
      [
        permNo, tm.id, tm.user_id, tm.full_name, tm.father_or_husband_name,
        tm.dob, tm.gender, tm.mobile, tm.email, tm.photo_url, tm.address,
        tm.state_unit_id, tm.district_unit_id, tm.assembly_unit_id, tm.mandal_unit_id, tm.ward_unit_id,
        tm.pincode, req.body.membership_category || 'FINAL',
        feeDue, feeStatus, req.user.id, feeReceiptRef, req.user.id, validFrom, validUntil, certNo,
      ]
    );
    const finalId = Number(fInfo.lastInsertRowid);

    core.run(`UPDATE temporary_members SET status = 'PROMOTED_TO_FINAL', promoted_final_id = ?, review_remarks = ?, reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`, [finalId, remarks || 'Approved by National Head Office', req.user.id, tm.id]);
    if (tm.user_id) core.run(`UPDATE users SET member_tier = 'FINAL', updated_at = datetime('now') WHERE id = ?`, [tm.user_id]);

    // Issue Final Digital ID Card (distinct Saffron-Navy design) + Final Certificate
    const idQr = generateToken(16);
    const certQr = generateToken(16);
    const orgSnap = `${distUnit?.name_hi || ''} (${stateUnit?.name_en || ''})`;
    core.run(
      `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, holder_name, designation_snapshot, org_unit_snapshot, photo_url, design_variant, valid_until, issued_by)
       VALUES ('FINAL_ID_CARD', ?, ?, 'FINAL', ?, ?, 'Final Member / स्थायी सदस्य', ?, ?, 'FINAL_SAFFRON_NAVY', ?, ?)`,
      [permNo, idQr, finalId, tm.full_name, orgSnap, tm.photo_url, validUntil, req.user.id]
    );
    core.run(
      `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, holder_name, designation_snapshot, org_unit_snapshot, photo_url, design_variant, valid_until, issued_by)
       VALUES ('FINAL_CERTIFICATE', ?, ?, 'FINAL', ?, ?, 'Permanent Membership Certificate', ?, ?, 'CERTIFICATE_GOLD', ?, ?)`,
      [certNo, certQr, finalId, tm.full_name, orgSnap, tm.photo_url, validUntil, req.user.id]
    );

    core.run(
      `INSERT INTO membership_status_history (member_tier, member_record_id, from_status, to_status, action_type, remarks, actor_user_id)
       VALUES ('FINAL', ?, ?, 'ACTIVE', 'PROMOTE', ?, ?)`,
      [finalId, tm.status, remarks || 'Head Office Final Approval granted', req.user.id]
    );

    logAudit({ req, action: 'PROMOTE_TO_FINAL', moduleName: 'FINAL_MEMBERSHIP', entityType: 'final_members', entityId: finalId, before: { temp_id: tm.id, status: tm.status }, after: { permanent_member_no: permNo, certificate_no: certNo } });
    return res.json({ success: true, finalMemberId: finalId, permanentMemberNo: permNo, certificateNo: certNo, qrToken: idQr });
  }

  const statusMap = {
    APPROVE_TEMP: 'TEMPORARY',
    MARK_UNDER_REVIEW: 'UNDER_REVIEW',
    MARK_FEE_PENDING: 'FEE_PENDING',
    HOLD: 'HOLD',
    REJECT: 'REJECTED',
    REQUEST_CORRECTION: 'CORRECTION_REQUESTED',
    DEACTIVATE: 'DEACTIVATED',
  };
  const nextStatus = statusMap[action];
  if (!nextStatus) return res.status(400).json({ error: `Unsupported action: ${action}` });

  core.run(
    `UPDATE temporary_members SET status = ?, review_remarks = ?, reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
    [nextStatus, remarks, req.user.id, id]
  );
  core.run(
    `INSERT INTO membership_status_history (member_tier, member_record_id, from_status, to_status, action_type, remarks, actor_user_id)
     VALUES ('TEMPORARY', ?, ?, ?, ?, ?, ?)`,
    [id, tm.status, nextStatus, action, remarks, req.user.id]
  );
  logAudit({ req, action, moduleName: 'TEMPORARY_MEMBERSHIP', entityType: 'temporary_members', entityId: id, before: { status: tm.status }, after: { status: nextStatus, remarks } });
  res.json({ success: true, status: nextStatus });
});

// GET /api/v1/members/final
router.get('/final', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN'), (req, res) => {
  const clauses = ['1=1'];
  const params = [];
  if (!isGlobalAdmin(req.user)) {
    clauses.push('d.materialized_path LIKE ?');
    params.push(`${req.user.scope_path}%`);
  }
  if (req.query.district_unit_id) {
    clauses.push('fm.district_unit_id = ?');
    params.push(Number(req.query.district_unit_id));
  }
  if (req.query.status) {
    clauses.push('fm.status = ?');
    params.push(String(req.query.status).toUpperCase());
  }
  if (req.query.q) {
    const like = `%${req.query.q}%`;
    clauses.push('(fm.full_name LIKE ? OR fm.mobile LIKE ? OR fm.permanent_member_no LIKE ?)');
    params.push(like, like, like);
  }
  const rows = core.all(
    `SELECT fm.*, s.name_en AS state_en, s.name_hi AS state_hi, d.name_en AS district_en, d.name_hi AS district_hi,
            a.name_hi AS assembly_hi, m.name_hi AS mandal_hi, w.name_hi AS ward_hi,
            (SELECT qr_token FROM digital_cards WHERE member_tier='FINAL' AND member_record_id=fm.id AND card_type='FINAL_ID_CARD' LIMIT 1) AS id_qr_token,
            (SELECT id FROM digital_cards WHERE member_tier='FINAL' AND member_record_id=fm.id AND card_type='FINAL_CERTIFICATE' LIMIT 1) AS cert_card_id,
            mc_ai.is_granted AS ai_call_consent, mc_ai.is_dnc AS ai_call_dnc, mc_wa.is_granted AS whatsapp_consent
     FROM final_members fm
     JOIN org_units s ON s.id = fm.state_unit_id
     JOIN org_units d ON d.id = fm.district_unit_id
     LEFT JOIN org_units a ON a.id = fm.assembly_unit_id
     LEFT JOIN org_units m ON m.id = fm.mandal_unit_id
     LEFT JOIN org_units w ON w.id = fm.ward_unit_id
     LEFT JOIN member_consents mc_ai ON mc_ai.mobile = fm.mobile AND mc_ai.consent_channel = 'AI_VOICE_CALL'
     LEFT JOIN member_consents mc_wa ON mc_wa.mobile = fm.mobile AND mc_wa.consent_channel = 'WHATSAPP'
     WHERE ${clauses.join(' AND ')}
     ORDER BY fm.id DESC LIMIT 300`,
    params
  );
  res.json({ members: rows });
});

// PATCH /api/v1/members/final/:id (HO Hold/Reactivate/Deactivate)
router.patch('/final/:id', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  const before = core.get('SELECT * FROM final_members WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Final member not found' });
  const status = String(req.body.status || before.status).toUpperCase();
  const reason = req.body.reason || null;
  core.run(`UPDATE final_members SET status = ?, deactivation_reason = ?, updated_at = datetime('now') WHERE id = ?`, [status, reason, id]);
  if (status === 'DEACTIVATED') {
    core.run(`UPDATE digital_cards SET is_revoked = 1, revoked_reason = ? WHERE member_tier = 'FINAL' AND member_record_id = ?`, [reason || 'Member deactivated', id]);
  }
  logAudit({ req, action: 'UPDATE', moduleName: 'FINAL_MEMBERSHIP', entityType: 'final_members', entityId: id, before: { status: before.status }, after: { status, reason } });
  res.json({ success: true, status });
});

// GET/PUT /api/v1/members/consents
router.get('/consents', ensureAuth, (req, res) => {
  const mobile = req.query.mobile && isGlobalAdmin(req.user) ? String(req.query.mobile) : req.user.mobile;
  const rows = core.all('SELECT * FROM member_consents WHERE mobile = ? ORDER BY consent_channel', [mobile]);
  res.json({ mobile, consents: rows });
});

router.put('/consents', ensureAuth, (req, res) => {
  const mobile = req.body.mobile && isGlobalAdmin(req.user) ? String(req.body.mobile) : req.user.mobile;
  const updates = Array.isArray(req.body.consents) ? req.body.consents : [];
  for (const item of updates) {
    core.run(
      `INSERT INTO member_consents (user_id, mobile, consent_channel, is_granted, is_dnc, source)
       VALUES (?, ?, ?, ?, ?, 'APP_SETTINGS')
       ON CONFLICT(mobile, consent_channel) DO UPDATE SET is_granted = excluded.is_granted, is_dnc = excluded.is_dnc, source = 'APP_SETTINGS', updated_at = datetime('now')`,
      [req.user.id, mobile, String(item.consent_channel).toUpperCase(), item.is_granted ? 1 : 0, item.is_dnc ? 1 : 0]
    );
  }
  logAudit({ req, action: 'UPDATE', moduleName: 'CONSENT_PRIVACY', entityType: 'member_consents', entityId: mobile, after: updates });
  res.json({ success: true, consents: core.all('SELECT * FROM member_consents WHERE mobile = ?', [mobile]) });
});

module.exports = router;
