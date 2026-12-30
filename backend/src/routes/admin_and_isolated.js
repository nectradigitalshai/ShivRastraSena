const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const { core, civic, election, DATA_DIR } = require('../db');
const { ensureAuth, requireRoles, logAudit } = require('../middleware/auth');
const { generateCode } = require('../utils/security');
const { getPaymentConfig } = require('../providers/paymentProvider');
const { sendExcelReport, sendPdfReport } = require('../utils/exporters');

const router = express.Router();

// ============================================================================
// ANALYTICS & GLOBAL REPORTS DASHBOARD
// ============================================================================
router.get('/analytics/dashboard', (_req, res) => {
  const membership = {
    totalTemporaryMembers: core.get(`SELECT COUNT(*) AS c FROM temporary_members`)?.c || 0,
    totalFinalMembers: core.get(`SELECT COUNT(*) AS c FROM final_members WHERE status = 'ACTIVE'`)?.c || 0,
    pendingApplications: core.get(`SELECT COUNT(*) AS c FROM temporary_members WHERE status IN ('PENDING_APPROVAL','UNDER_REVIEW','TEMPORARY','FEE_PENDING')`)?.c || 0,
    rejectedApplications: core.get(`SELECT COUNT(*) AS c FROM temporary_members WHERE status = 'REJECTED'`)?.c || 0,
    districtWise: core.all(
      `SELECT d.id, d.name_hi, d.name_en,
              (SELECT COUNT(*) FROM final_members fm WHERE fm.district_unit_id = d.id AND fm.status = 'ACTIVE') AS final_count,
              (SELECT COUNT(*) FROM temporary_members tm WHERE tm.district_unit_id = d.id) AS temp_count
       FROM org_units d JOIN org_levels ol ON ol.id = d.level_id
       WHERE ol.code = 'DISTRICT' ORDER BY final_count DESC, temp_count DESC`
    ),
  };

  const approvedSeats = core.get(`SELECT COALESCE(SUM(approved_count),0) AS c FROM position_allocations WHERE is_active = 1`)?.c || 0;
  const activeOfficeBearers = core.get(`SELECT COUNT(*) AS c FROM appointments WHERE status = 'ACTIVE'`)?.c || 0;
  const organization = {
    totalOfficeBearers: activeOfficeBearers,
    approvedSeats,
    vacantPositions: Math.max(approvedSeats - activeOfficeBearers, 0),
    expiredAppointments: core.get(`SELECT COUNT(*) AS c FROM appointments WHERE status = 'EXPIRED'`)?.c || 0,
  };

  const events = {
    totalEvents: core.get(`SELECT COUNT(*) AS c FROM events`)?.c || 0,
    totalInvited: core.get(`SELECT COUNT(*) AS c FROM event_invitees`)?.c || 0,
    confirmedRsvp: core.get(`SELECT COUNT(*) AS c FROM event_rsvps WHERE response_status = 'ATTENDING'`)?.c || 0,
    notAttendingRsvp: core.get(`SELECT COUNT(*) AS c FROM event_rsvps WHERE response_status = 'NOT_ATTENDING'`)?.c || 0,
    actualAttendance: core.get(`SELECT COUNT(*) AS c FROM event_attendance`)?.c || 0,
  };

  const communication = {
    whatsappSent: core.get(`SELECT COALESCE(SUM(total_sent),0) AS c FROM whatsapp_campaigns`)?.c || 0,
    whatsappDelivered: core.get(`SELECT COALESCE(SUM(total_delivered),0) AS c FROM whatsapp_campaigns`)?.c || 0,
    whatsappFailed: core.get(`SELECT COALESCE(SUM(total_failed),0) AS c FROM whatsapp_campaigns`)?.c || 0,
    aiCallsTotal: core.get(`SELECT COALESCE(SUM(total_selected),0) AS c FROM ai_call_campaigns`)?.c || 0,
    aiCallsSuccess: core.get(`SELECT COALESCE(SUM(total_success),0) AS c FROM ai_call_campaigns`)?.c || 0,
    aiCallsFailed: core.get(`SELECT COALESCE(SUM(total_failed),0) AS c FROM ai_call_campaigns`)?.c || 0,
    aiCallsNoAnswer: core.get(`SELECT COALESCE(SUM(total_not_answered),0) AS c FROM ai_call_campaigns`)?.c || 0,
    aiCallsDncSkipped: core.get(`SELECT COALESCE(SUM(total_dnc_skipped),0) AS c FROM ai_call_campaigns`)?.c || 0,
  };

  const media = {
    totalPhotos: core.get(`SELECT COUNT(*) AS c FROM media_assets WHERE media_type = 'PHOTO'`)?.c || 0,
    totalVideos: core.get(`SELECT COUNT(*) AS c FROM media_assets WHERE media_type = 'VIDEO'`)?.c || 0,
    pendingApproval: core.get(`SELECT COUNT(*) AS c FROM media_assets WHERE approval_status = 'PENDING'`)?.c || 0,
  };

  const services = {
    socialRequestsOpen: core.get(`SELECT COUNT(*) AS c FROM social_service_requests WHERE status != 'RESOLVED'`)?.c || 0,
    complaintsOpen: core.get(`SELECT COUNT(*) AS c FROM complaints WHERE status != 'RESOLVED'`)?.c || 0,
  };

  res.json({ membership, organization, events, communication, media, services, paymentConfig: getPaymentConfig() });
});

// GET /api/v1/reports/:type/export?format=xlsx|pdf
router.get('/reports/:type/export', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), async (req, res) => {
  const type = String(req.params.type).toLowerCase();
  const format = String(req.query.format || 'xlsx').toLowerCase();

  let title = 'Organization Report';
  let cols = [];
  let rows = [];

  if (type === 'members') {
    title = 'Final & Temporary Membership Report';
    cols = [
      { header: 'ID', key: 'member_no', width: 22 },
      { header: 'Tier', key: 'tier', width: 12 },
      { header: 'Full Name', key: 'full_name', width: 24 },
      { header: 'Mobile', key: 'mobile', width: 15 },
      { header: 'District', key: 'district', width: 20 },
      { header: 'Status', key: 'status', width: 18 },
    ];
    rows = core.all(
      `SELECT fm.permanent_member_no AS member_no, 'FINAL' AS tier, fm.full_name, fm.mobile, d.name_en AS district, fm.status FROM final_members fm JOIN org_units d ON d.id = fm.district_unit_id
       UNION ALL
       SELECT tm.temp_member_no AS member_no, 'TEMPORARY' AS tier, tm.full_name, tm.mobile, d.name_en AS district, tm.status FROM temporary_members tm JOIN org_units d ON d.id = tm.district_unit_id`
    );
  } else if (type === 'vacancies') {
    title = 'District-wise Vacancy & Appointment Report';
    cols = [
      { header: 'Unit', key: 'unit', width: 24 },
      { header: 'Level', key: 'level', width: 14 },
      { header: 'Position', key: 'position', width: 24 },
      { header: 'Approved', key: 'approved', width: 10 },
      { header: 'Occupied', key: 'occupied', width: 10 },
      { header: 'Vacant', key: 'vacant', width: 10 },
    ];
    rows = core.all(
      `SELECT ou.name_en AS unit, ol.code AS level, pm.name_en AS position, pa.approved_count AS approved,
              (SELECT COUNT(*) FROM appointments a WHERE a.allocation_id = pa.id AND a.status = 'ACTIVE') AS occupied
       FROM position_allocations pa
       JOIN org_units ou ON ou.id = pa.org_unit_id
       JOIN org_levels ol ON ol.id = ou.level_id
       JOIN positions_master pm ON pm.id = pa.position_id`
    ).map((r) => ({ ...r, vacant: Math.max(r.approved - r.occupied, 0) }));
  } else if (type === 'communications') {
    title = 'AI Voice Calling & WhatsApp Report';
    cols = [
      { header: 'Channel', key: 'channel', width: 14 },
      { header: 'Code', key: 'code', width: 18 },
      { header: 'Title', key: 'title', width: 28 },
      { header: 'Success/Delivered', key: 'ok', width: 18 },
      { header: 'Failed', key: 'failed', width: 12 },
      { header: 'Skipped/OptOut', key: 'skipped', width: 16 },
    ];
    rows = core.all(
      `SELECT 'AI_CALL' AS channel, campaign_code AS code, title, total_success AS ok, total_failed AS failed, total_dnc_skipped AS skipped FROM ai_call_campaigns
       UNION ALL
       SELECT 'WHATSAPP' AS channel, campaign_code AS code, title, total_delivered AS ok, total_failed AS failed, total_opted_out AS skipped FROM whatsapp_campaigns`
    );
  } else {
    return res.status(400).json({ error: 'Unknown report type' });
  }

  logAudit({ req, action: 'EXPORT', moduleName: 'REPORTS', entityType: type, after: { format, count: rows.length } });
  if (format === 'pdf') return sendPdfReport(res, `srs-${type}.pdf`, title, 'Central National Office Report', cols, rows);
  return sendExcelReport(res, `srs-${type}.xlsx`, type, cols, rows);
});

// ============================================================================
// PAYMENTS (DISABLED BY DEFAULT, ARCHITECTURE READY)
// ============================================================================
router.get('/payments/config', (_req, res) => {
  res.json(getPaymentConfig());
});

router.post('/payments/orders', ensureAuth, (req, res) => {
  const cfg = getPaymentConfig();
  if (!cfg.onlinePaymentEnabled) {
    return res.status(403).json({
      error: cfg.notice,
      onlinePaymentEnabled: false,
    });
  }
  const orderNo = generateCode('SRS-PAY', 6);
  const info = core.run(
    `INSERT INTO payment_orders (order_no, purpose, payer_user_id, payer_name, payer_mobile, amount, gateway_name, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'CREATED')`,
    [orderNo, req.body.purpose || 'FINAL_MEMBERSHIP_FEE', req.user.id, req.user.full_name, req.user.mobile, Number(req.body.amount || 0), cfg.provider]
  );
  res.status(201).json({ orderNo, id: Number(info.lastInsertRowid) });
});

// ============================================================================
// SYSTEM SETTINGS, API INTEGRATIONS, RBAC, AUDIT, PRIVACY & BACKUP
// ============================================================================
router.get('/settings', (_req, res) => {
  res.json({ settings: core.all('SELECT * FROM system_settings ORDER BY setting_group, setting_key') });
});

router.put('/settings', ensureAuth, requireRoles('SUPER_ADMIN'), (req, res) => {
  const updates = Array.isArray(req.body.settings) ? req.body.settings : [];
  for (const s of updates) {
    core.run(
      `UPDATE system_settings SET setting_value = ?, updated_by = ?, updated_at = datetime('now') WHERE setting_key = ?`,
      [String(s.setting_value), req.user.id, String(s.setting_key)]
    );
  }
  logAudit({ req, action: 'UPDATE', moduleName: 'SETTINGS', after: updates });
  res.json({ settings: core.all('SELECT * FROM system_settings ORDER BY setting_group, setting_key') });
});

router.get('/integrations', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (_req, res) => {
  res.json({ integrations: core.all('SELECT * FROM api_integrations ORDER BY id ASC') });
});

router.put('/integrations/:serviceCode', ensureAuth, requireRoles('SUPER_ADMIN'), (req, res) => {
  const code = String(req.params.serviceCode).toUpperCase();
  const { provider_name, mode, endpoint_url, is_enabled } = req.body;
  core.run(
    `UPDATE api_integrations SET provider_name = COALESCE(?, provider_name), mode = COALESCE(?, mode), endpoint_url = COALESCE(?, endpoint_url), is_enabled = COALESCE(?, is_enabled), updated_by = ?, updated_at = datetime('now') WHERE service_code = ?`,
    [provider_name, mode, endpoint_url, is_enabled !== undefined ? (is_enabled ? 1 : 0) : null, req.user.id, code]
  );
  logAudit({ req, action: 'UPDATE', moduleName: 'API_INTEGRATIONS', entityId: code, after: req.body });
  res.json({ integration: core.get('SELECT * FROM api_integrations WHERE service_code = ?', [code]) });
});

router.get('/admin/users', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (_req, res) => {
  const users = core.all(
    `SELECT u.id, u.full_name, u.mobile, u.email, u.member_tier, u.is_active, u.last_login_at,
            ou.name_hi AS unit_hi,
            GROUP_CONCAT(r.code, ', ') AS roles
     FROM users u
     LEFT JOIN org_units ou ON ou.id = u.primary_org_unit_id
     LEFT JOIN user_role_scopes urs ON urs.user_id = u.id AND urs.is_active = 1
     LEFT JOIN roles r ON r.id = urs.role_id
     GROUP BY u.id ORDER BY u.id ASC`
  );
  const roles = core.all('SELECT * FROM roles ORDER BY id ASC');
  res.json({ users, roles });
});

router.get('/audit-logs', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (_req, res) => {
  res.json({ logs: core.all('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150') });
});

router.get('/privacy/deletion-requests', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (_req, res) => {
  res.json({ requests: core.all('SELECT * FROM data_deletion_requests ORDER BY id DESC') });
});

router.post('/privacy/deletion-requests', ensureAuth, (req, res) => {
  const reqNo = generateCode('SRS-DEL', 5);
  core.run(
    `INSERT INTO data_deletion_requests (request_no, user_id, mobile, requester_name, reason) VALUES (?, ?, ?, ?, ?)`,
    [reqNo, req.user.id, req.user.mobile, req.user.full_name, String(req.body.reason || 'User requested data erasure')]
  );
  logAudit({ req, action: 'DATA_DELETION_REQUEST', moduleName: 'PRIVACY', entityId: reqNo });
  res.status(201).json({ success: true, requestNo: reqNo });
});

router.get('/admin/backup-status', ensureAuth, requireRoles('SUPER_ADMIN'), (_req, res) => {
  const dbs = ['srs_core.db', 'srs_civic.db', 'srs_election.db'].map((name) => {
    const p = path.join(DATA_DIR, name);
    const stat = fs.existsSync(p) ? fs.statSync(p) : null;
    return { database: name, exists: Boolean(stat), sizeBytes: stat?.size || 0, modifiedAt: stat?.mtime || null };
  });
  res.json({ databases: dbs, isolatedArchitecture: true });
});

// ============================================================================
// ISOLATED DATABASE 2: PUBLIC LEADERSHIP & CIVIC ENGAGEMENT (srs_civic.db)
// ============================================================================
router.get('/civic/overview', (_req, res) => {
  res.json({
    isolatedDatabase: 'srs_civic.db (Zero link to srs_core membership DB)',
    profiles: civic.all('SELECT * FROM civic_public_profiles WHERE is_published = 1'),
    socialWork: civic.all('SELECT * FROM civic_social_work_archive ORDER BY work_date DESC'),
    events: civic.all('SELECT * FROM civic_public_events ORDER BY event_date DESC'),
    janSamasya: civic.all('SELECT id, ref_no, ward_or_area, issue_category, issue_summary, status, resolution_note, created_at FROM civic_jan_samasya_records ORDER BY id DESC'),
    feedback: civic.all('SELECT id, citizen_name, area_name, topic, rating, feedback_text, created_at FROM civic_public_feedback ORDER BY id DESC'),
    documents: civic.all('SELECT * FROM civic_press_documents ORDER BY published_date DESC'),
  });
});

router.post('/civic/jan-samasya', (req, res) => {
  const { citizen_name, citizen_mobile, ward_or_area, issue_category, issue_summary, issue_details, consent_for_followup } = req.body;
  if (!citizen_name || !citizen_mobile || !ward_or_area || !issue_summary || !consent_for_followup) {
    return res.status(400).json({ error: 'All fields and explicit citizen consent are required.' });
  }
  const refNo = generateCode('CIV-JS', 5);
  civic.run(
    `INSERT INTO civic_jan_samasya_records (ref_no, citizen_name, citizen_mobile, ward_or_area, issue_category, issue_summary, issue_details, consent_for_followup)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [refNo, citizen_name, citizen_mobile, ward_or_area, issue_category || 'CIVIC_INFRA', issue_summary, issue_details || issue_summary]
  );
  res.status(201).json({ success: true, refNo });
});

router.post('/civic/feedback', (req, res) => {
  const { citizen_name, area_name, topic, rating, feedback_text, consent_recorded } = req.body;
  if (!citizen_name || !topic || !feedback_text) return res.status(400).json({ error: 'Name, topic, feedback required' });
  civic.run(
    `INSERT INTO civic_public_feedback (citizen_name, area_name, topic, rating, feedback_text, consent_recorded) VALUES (?, ?, ?, ?, ?, ?)`,
    [citizen_name, area_name || '', topic, Number(rating || 5), feedback_text, consent_recorded ? 1 : 0]
  );
  res.status(201).json({ success: true });
});

// ============================================================================
// ISOLATED DATABASE 3: FUTURE ELECTION COMPLIANCE (srs_election.db)
// ============================================================================
router.get('/election/compliance-summary', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (_req, res) => {
  const campaigns = election.all('SELECT * FROM election_campaigns ORDER BY id DESC');
  const expenses = election.all(
    `SELECT e.*, c.campaign_code, c.constituency_name FROM election_expense_entries e
     JOIN election_campaigns c ON c.id = e.campaign_id ORDER BY e.expense_date DESC, e.id DESC`
  );
  const documents = election.all('SELECT * FROM election_compliance_documents ORDER BY id DESC');
  const auditLogs = election.all('SELECT * FROM election_audit_logs ORDER BY id DESC LIMIT 50');

  const categoryTotals = {};
  let grandTotal = 0;
  expenses.forEach((e) => {
    categoryTotals[e.expense_category] = (categoryTotals[e.expense_category] || 0) + Number(e.amount_inr);
    grandTotal += Number(e.amount_inr);
  });

  res.json({
    isolatedDatabase: 'srs_election.db (Physically isolated from organization membership database)',
    complianceNotice: 'No member data may be transferred or used for election campaigning without explicit documented consent.',
    campaigns,
    expenses,
    documents,
    auditLogs,
    totals: { grandTotal, categoryTotals },
  });
});

router.post('/election/expenses', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (req, res) => {
  const { campaign_id, expense_category, vendor_name, vendor_gst_or_pan, expense_date, description, amount_inr, payment_mode, payment_receipt_ref, mcmc_approval_ref } = req.body;
  if (!campaign_id || !expense_category || !vendor_name || !amount_inr) {
    return res.status(400).json({ error: 'campaign_id, expense_category, vendor_name, amount_inr required' });
  }
  const voucherNo = generateCode('ELC-VCH', 5);
  election.run(
    `INSERT INTO election_expense_entries (
      voucher_no, campaign_id, expense_category, vendor_name, vendor_gst_or_pan, expense_date,
      description, amount_inr, payment_mode, payment_receipt_ref, mcmc_approval_ref,
      member_data_used_flag, entered_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [voucherNo, Number(campaign_id), String(expense_category).toUpperCase(), vendor_name, vendor_gst_or_pan || '', expense_date || new Date().toISOString().slice(0, 10), description || '', Number(amount_inr), payment_mode || 'BANK_TRANSFER', payment_receipt_ref || '', mcmc_approval_ref || '', req.user.full_name]
  );
  election.run(
    `INSERT INTO election_audit_logs (actor_name, action, entity_type, entity_id, details_json) VALUES (?, 'CREATE_EXPENSE', 'election_expense_entries', ?, ?)`,
    [req.user.full_name, voucherNo, JSON.stringify({ expense_category, amount_inr, vendor_name })]
  );
  res.status(201).json({ success: true, voucherNo });
});

module.exports = router;
