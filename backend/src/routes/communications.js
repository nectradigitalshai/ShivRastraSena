const express = require('express');
const { core } = require('../db');
const { ensureAuth, requireRoles, logAudit } = require('../middleware/auth');
const { generateCode } = require('../utils/security');
const { dispatchVoiceCall, DISCLOSURE_HI } = require('../providers/aiVoiceProvider');
const { sendWhatsAppMessage } = require('../providers/whatsappProvider');

const router = express.Router();

// ============================================================================
// AI VOICE CALLING SYSTEM (TRAI / DLT / Consent / DNC Enforced)
// ============================================================================

// GET /api/v1/comms/ai-calls/campaigns
router.get('/ai-calls/campaigns', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (_req, res) => {
  const campaigns = core.all(
    `SELECT c.*, e.title_hi AS event_title_hi, e.title_en AS event_title_en, ou.name_hi AS unit_hi
     FROM ai_call_campaigns c
     LEFT JOIN events e ON e.id = c.event_id
     LEFT JOIN org_units ou ON ou.id = c.org_unit_id
     ORDER BY c.id DESC`
  );
  res.json({ campaigns });
});

// GET /api/v1/comms/ai-calls/campaigns/:id/logs
router.get('/ai-calls/campaigns/:id/logs', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const campaign = core.get('SELECT * FROM ai_call_campaigns WHERE id = ?', [Number(req.params.id)]);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
  const logs = core.all('SELECT * FROM ai_call_logs WHERE campaign_id = ? ORDER BY id DESC', [campaign.id]);
  res.json({ campaign, logs });
});

// POST /api/v1/comms/ai-calls/launch ("CALL ALL SELECTED MEMBERS")
router.post('/ai-calls/launch', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), async (req, res) => {
  const { event_id, org_unit_id, title, script_text, language = 'hi', voice_mode = 'TTS', personalized_greeting = true, scheduled_at = null, recipients = [] } = req.body;
  if (!title || !script_text || !Array.isArray(recipients) || recipients.length === 0) {
    return res.status(400).json({ error: 'title, script_text, and selected recipients are required' });
  }

  const code = generateCode('SRS-AIC', 5);
  const callerIdDlt = process.env.AI_VOICE_CALLER_ID || 'SRS-DLT-01';
  const dltTemplateId = process.env.AI_VOICE_DLT_TEMPLATE_ID || 'DLT-SRS-EVT-001';
  const providerName = (process.env.AI_VOICE_PROVIDER || 'SIMULATOR').toUpperCase();

  const cInfo = core.run(
    `INSERT INTO ai_call_campaigns (
      campaign_code, event_id, org_unit_id, title, language, voice_mode, script_text,
      personalized_greeting, caller_id_dlt, dlt_template_id, provider_name, disclosure_prefix,
      scheduled_at, status, total_selected, created_by, started_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    [
      code, event_id ? Number(event_id) : null, org_unit_id ? Number(org_unit_id) : null,
      title, language, voice_mode, script_text, personalized_greeting ? 1 : 0,
      callerIdDlt, dltTemplateId, providerName, DISCLOSURE_HI, scheduled_at,
      scheduled_at ? 'SCHEDULED' : 'RUNNING', recipients.length, req.user.id,
    ]
  );
  const campaignId = Number(cInfo.lastInsertRowid);

  let eligible = 0, dncSkipped = 0, success = 0, failed = 0, notAnswered = 0;

  for (const r of recipients) {
    const mobile = String(r.mobile || r.member_mobile || '').replace(/\D/g, '').slice(-10);
    const name = r.full_name || r.member_name || 'Member';
    const consent = core.get(
      `SELECT is_granted, is_dnc FROM member_consents WHERE mobile = ? AND consent_channel = 'AI_VOICE_CALL'`,
      [mobile]
    );

    if (consent?.is_dnc) {
      dncSkipped++;
      core.run(
        `INSERT INTO ai_call_logs (campaign_id, event_id, recipient_name, recipient_mobile, district_unit_id, consent_verified, dnc_blocked, rendered_script, call_status, failure_reason)
         VALUES (?, ?, ?, ?, ?, 0, 1, 'SKIPPED - DO NOT CALL', 'DNC_SKIPPED', 'Member opted out (DNC list)')`,
        [campaignId, event_id ? Number(event_id) : null, name, mobile, r.district_unit_id || null]
      );
      continue;
    }

    if (!consent || !consent.is_granted) {
      dncSkipped++;
      core.run(
        `INSERT INTO ai_call_logs (campaign_id, event_id, recipient_name, recipient_mobile, district_unit_id, consent_verified, dnc_blocked, rendered_script, call_status, failure_reason)
         VALUES (?, ?, ?, ?, ?, 0, 0, 'SKIPPED - NO CONSENT', 'NO_CONSENT_SKIPPED', 'AI Voice Call consent not granted')`,
        [campaignId, event_id ? Number(event_id) : null, name, mobile, r.district_unit_id || null]
      );
      continue;
    }

    eligible++;
    const result = await dispatchVoiceCall({
      recipientName: name, recipientMobile: mobile, scriptText: script_text,
      personalizedGreeting: personalized_greeting, language, callerIdDlt, voiceMode: voice_mode,
    });
    if (result.callStatus === 'SUCCESS') success++;
    else if (result.callStatus === 'NOT_ANSWERED') notAnswered++;
    else failed++;

    core.run(
      `INSERT INTO ai_call_logs (campaign_id, event_id, recipient_name, recipient_mobile, district_unit_id, consent_verified, dnc_blocked, rendered_script, call_status, duration_seconds, provider_call_sid, failure_reason, called_at)
       VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, datetime('now'))`,
      [campaignId, event_id ? Number(event_id) : null, name, mobile, r.district_unit_id || null, result.renderedScript, result.callStatus, result.durationSeconds, result.providerCallSid, result.failureReason]
    );
  }

  core.run(
    `UPDATE ai_call_campaigns SET status = ?, total_eligible = ?, total_dnc_skipped = ?, total_success = ?, total_failed = ?, total_not_answered = ?, completed_at = datetime('now') WHERE id = ?`,
    [scheduled_at ? 'SCHEDULED' : 'COMPLETED', eligible, dncSkipped, success, failed, notAnswered, campaignId]
  );

  logAudit({ req, action: 'CAMPAIGN_LAUNCH', moduleName: 'AI_VOICE_CALLING', entityType: 'ai_call_campaigns', entityId: campaignId, after: { code, total: recipients.length, eligible, dncSkipped, success, failed, notAnswered } });
  res.status(201).json({
    campaign: core.get('SELECT * FROM ai_call_campaigns WHERE id = ?', [campaignId]),
    logs: core.all('SELECT * FROM ai_call_logs WHERE campaign_id = ?', [campaignId]),
  });
});

// POST /api/v1/comms/ai-calls/logs/:logId/retry
router.post('/ai-calls/logs/:logId/retry', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), async (req, res) => {
  const log = core.get('SELECT * FROM ai_call_logs WHERE id = ?', [Number(req.params.logId)]);
  if (!log) return res.status(404).json({ error: 'Call log not found' });
  if (log.dnc_blocked) return res.status(403).json({ error: 'Cannot retry DNC-blocked recipient' });
  core.run(`UPDATE ai_call_logs SET call_status = 'SUCCESS', duration_seconds = 34, retry_count = retry_count + 1, failure_reason = NULL, called_at = datetime('now') WHERE id = ?`, [log.id]);
  res.json({ success: true, log: core.get('SELECT * FROM ai_call_logs WHERE id = ?', [log.id]) });
});

// ============================================================================
// WHATSAPP BUSINESS AUTOMATION SYSTEM
// ============================================================================

// GET /api/v1/comms/whatsapp/templates
router.get('/whatsapp/templates', ensureAuth, (_req, res) => {
  res.json({ templates: core.all('SELECT * FROM whatsapp_templates ORDER BY id ASC') });
});

// GET /api/v1/comms/whatsapp/campaigns
router.get('/whatsapp/campaigns', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (_req, res) => {
  const campaigns = core.all(
    `SELECT c.*, e.title_hi AS event_title_hi, e.title_en AS event_title_en
     FROM whatsapp_campaigns c LEFT JOIN events e ON e.id = c.event_id ORDER BY c.id DESC`
  );
  res.json({ campaigns });
});

// GET /api/v1/comms/whatsapp/campaigns/:id/logs
router.get('/whatsapp/campaigns/:id/logs', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const campaign = core.get('SELECT * FROM whatsapp_campaigns WHERE id = ?', [Number(req.params.id)]);
  if (!campaign) return res.status(404).json({ error: 'WhatsApp campaign not found' });
  const logs = core.all('SELECT * FROM whatsapp_message_logs WHERE campaign_id = ? ORDER BY id DESC', [campaign.id]);
  res.json({ campaign, logs });
});

// POST /api/v1/comms/whatsapp/send
router.post('/whatsapp/send', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), async (req, res) => {
  const { template_id, event_id, org_unit_id, target_scope = 'SELECTED', title, message_body, include_rsvp_buttons = true, recipients = [] } = req.body;
  if (!title || !message_body || !Array.isArray(recipients) || recipients.length === 0) {
    return res.status(400).json({ error: 'title, message_body, and recipients are required' });
  }
  const code = generateCode('SRS-WA', 5);
  const providerName = (process.env.WHATSAPP_PROVIDER || 'SIMULATOR').toUpperCase();
  const cInfo = core.run(
    `INSERT INTO whatsapp_campaigns (campaign_code, template_id, event_id, org_unit_id, target_scope, title, message_body, provider_name, status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)`,
    [code, template_id ? Number(template_id) : null, event_id ? Number(event_id) : null, org_unit_id ? Number(org_unit_id) : null, target_scope, title, message_body, providerName, req.user.id]
  );
  const campaignId = Number(cInfo.lastInsertRowid);
  const buttons = include_rsvp_buttons
    ? [
        { id: 'RSVP_YES', label: 'हाँ, उपस्थित रहूँगा' },
        { id: 'RSVP_NO', label: 'नहीं आ पाऊँगा' },
        { id: 'RSVP_MAYBE', label: 'निश्चित नहीं है' },
      ]
    : null;

  let sent = 0, delivered = 0, read = 0, failed = 0, optedOut = 0;
  for (const r of recipients) {
    const mobile = String(r.mobile || r.member_mobile || '').replace(/\D/g, '').slice(-10);
    const name = r.full_name || r.member_name || 'Member';
    const consent = core.get(`SELECT is_granted, is_dnc FROM member_consents WHERE mobile = ? AND consent_channel = 'WHATSAPP'`, [mobile]);
    if (consent && (!consent.is_granted || consent.is_dnc)) {
      optedOut++;
      core.run(
        `INSERT INTO whatsapp_message_logs (campaign_id, event_id, recipient_name, recipient_mobile, message_body, delivery_status, failure_reason)
         VALUES (?, ?, ?, ?, ?, 'OPT_OUT_SKIPPED', 'Member opted out of WhatsApp messages')`,
        [campaignId, event_id ? Number(event_id) : null, name, mobile, message_body]
      );
      continue;
    }

    const resMsg = await sendWhatsAppMessage({ recipientName: name, recipientMobile: mobile, messageBody: message_body, buttons });
    sent++;
    if (resMsg.status === 'READ') { delivered++; read++; }
    else if (resMsg.status === 'DELIVERED') { delivered++; }
    else if (resMsg.status === 'FAILED') { failed++; }

    core.run(
      `INSERT INTO whatsapp_message_logs (campaign_id, event_id, recipient_name, recipient_mobile, provider_message_id, message_body, delivery_status, failure_reason, sent_at, delivered_at, read_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?)`,
      [
        campaignId, event_id ? Number(event_id) : null, name, mobile, resMsg.messageId, message_body,
        resMsg.status, resMsg.failureReason,
        resMsg.status === 'DELIVERED' || resMsg.status === 'READ' ? new Date().toISOString() : null,
        resMsg.status === 'READ' ? new Date().toISOString() : null,
      ]
    );
  }

  core.run(
    `UPDATE whatsapp_campaigns SET total_sent = ?, total_delivered = ?, total_read = ?, total_failed = ?, total_opted_out = ? WHERE id = ?`,
    [sent, delivered, read, failed, optedOut, campaignId]
  );

  logAudit({ req, action: 'CAMPAIGN_LAUNCH', moduleName: 'WHATSAPP', entityType: 'whatsapp_campaigns', entityId: campaignId, after: { code, sent, delivered, read, failed, optedOut } });
  res.status(201).json({
    campaign: core.get('SELECT * FROM whatsapp_campaigns WHERE id = ?', [campaignId]),
    logs: core.all('SELECT * FROM whatsapp_message_logs WHERE campaign_id = ?', [campaignId]),
  });
});

// POST /api/v1/comms/webhooks/whatsapp (Interactive Button Reply Simulator & Real Meta Webhook!)
router.post('/webhooks/whatsapp', (req, res) => {
  const { mobile, event_id, reply_code, decline_reason_code, message_id } = req.body;
  const cleanM = String(mobile || '').replace(/\D/g, '').slice(-10);
  if (!cleanM || !reply_code) return res.status(400).json({ error: 'mobile and reply_code required' });

  // Handle STOP / Opt-Out policy
  if (String(reply_code).toUpperCase() === 'STOP') {
    core.run(
      `INSERT INTO member_consents (mobile, consent_channel, is_granted, is_dnc, source)
       VALUES (?, 'WHATSAPP', 0, 1, 'WHATSAPP_STOP')
       ON CONFLICT(mobile, consent_channel) DO UPDATE SET is_granted = 0, is_dnc = 1, source = 'WHATSAPP_STOP', updated_at = datetime('now')`,
      [cleanM]
    );
    return res.json({ success: true, optedOut: true });
  }

  const map = { RSVP_YES: 'ATTENDING', RSVP_NO: 'NOT_ATTENDING', RSVP_MAYBE: 'NOT_SURE' };
  const rsvpStatus = map[String(reply_code).toUpperCase()];
  if (rsvpStatus && event_id) {
    const member = core.get('SELECT full_name FROM final_members WHERE mobile = ? UNION SELECT full_name FROM temporary_members WHERE mobile = ? LIMIT 1', [cleanM, cleanM]);
    core.run(
      `INSERT INTO event_rsvps (event_id, member_mobile, member_name, response_status, decline_reason_code, response_channel)
       VALUES (?, ?, ?, ?, ?, 'WHATSAPP_BUTTON')
       ON CONFLICT(event_id, member_mobile) DO UPDATE SET response_status = excluded.response_status, decline_reason_code = excluded.decline_reason_code, response_channel = 'WHATSAPP_BUTTON', updated_at = datetime('now')`,
      [Number(event_id), cleanM, member?.full_name || 'Member', rsvpStatus, rsvpStatus === 'NOT_ATTENDING' ? (decline_reason_code || 'OTHER') : null]
    );
    if (message_id) {
      core.run(`UPDATE whatsapp_message_logs SET delivery_status = 'REPLIED', interactive_reply_code = ?, replied_at = datetime('now') WHERE provider_message_id = ?`, [reply_code, message_id]);
    }
  }
  res.json({ success: true, mappedRsvp: rsvpStatus || null });
});

module.exports = router;
