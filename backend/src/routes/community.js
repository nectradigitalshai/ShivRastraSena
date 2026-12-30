const express = require('express');
const { core } = require('../db');
const { ensureAuth, optionalAuth, requireRoles, requireCmsPerm, logAudit } = require('../middleware/auth');
const { generateCode } = require('../utils/security');

const router = express.Router();

// ============================================================================
// OFFICIAL NOTICES & READ/UNREAD TRACKING
// ============================================================================
router.get('/notices', optionalAuth, (req, res) => {
  const includeArchived = req.query.archived === 'true';
  const rows = core.all(
    `SELECT n.*, ou.name_hi AS unit_hi, ou.name_en AS unit_en,
            ${req.user ? `(SELECT 1 FROM notice_reads nr WHERE nr.notice_id = n.id AND nr.user_id = ${Number(req.user.id)})` : '0'} AS is_read
     FROM notices n
     JOIN org_units ou ON ou.id = n.org_unit_id
     WHERE ${includeArchived ? '1=1' : 'n.is_archived = 0'}
     ORDER BY n.published_at DESC, n.id DESC`
  );
  res.json({ notices: rows });
});

router.post('/notices', ensureAuth, requireCmsPerm('can_notices', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN']), (req, res) => {
  const { notice_type, org_unit_id, title_en, title_hi, body, priority = 'NORMAL', expires_at = null } = req.body;
  if (!notice_type || !title_en || !title_hi || !body) return res.status(400).json({ error: 'notice_type, title_en, title_hi, body required' });
  const noticeNo = generateCode('SRS-NTC', 5);
  const info = core.run(
    `INSERT INTO notices (notice_no, notice_type, org_unit_id, title_en, title_hi, body, priority, expires_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [noticeNo, String(notice_type).toUpperCase(), Number(org_unit_id || 1), title_en, title_hi, body, priority, expires_at, req.user.id]
  );
  const created = core.get('SELECT * FROM notices WHERE id = ?', [Number(info.lastInsertRowid)]);
  logAudit({ req, action: 'CREATE', moduleName: 'NOTICES', entityType: 'notices', entityId: created.id, after: { noticeNo, notice_type } });
  res.status(201).json({ notice: created });
});

router.post('/notices/:id/read', ensureAuth, (req, res) => {
  core.run(`INSERT OR IGNORE INTO notice_reads (notice_id, user_id) VALUES (?, ?)`, [Number(req.params.id), req.user.id]);
  res.json({ success: true });
});

router.post('/notices/:id/archive', ensureAuth, requireCmsPerm('can_notices', ['NATIONAL_ADMIN', 'STATE_ADMIN']), (req, res) => {
  core.run(`UPDATE notices SET is_archived = 1 WHERE id = ?`, [Number(req.params.id)]);
  res.json({ success: true });
});

router.put('/notices/:id', ensureAuth, requireCmsPerm('can_notices', ['NATIONAL_ADMIN', 'STATE_ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const before = core.get('SELECT * FROM notices WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Notice not found' });
  const b = req.body;
  core.run(
    `UPDATE notices SET notice_type = ?, title_en = ?, title_hi = ?, body = ?, priority = ?, is_archived = ? WHERE id = ?`,
    [
      b.notice_type ?? before.notice_type, b.title_en ?? before.title_en, b.title_hi ?? before.title_hi,
      b.body ?? before.body, b.priority ?? before.priority,
      b.is_archived !== undefined ? (b.is_archived ? 1 : 0) : before.is_archived,
      id,
    ]
  );
  logAudit({ req, action: 'UPDATE', moduleName: 'NOTICES_CMS', entityType: 'notices', entityId: id });
  res.json({ notice: core.get('SELECT * FROM notices WHERE id = ?', [id]) });
});

router.delete('/notices/:id', ensureAuth, requireCmsPerm('can_notices'), (req, res) => {
  const id = Number(req.params.id);
  core.run('DELETE FROM notice_reads WHERE notice_id = ?', [id]);
  core.run('DELETE FROM notices WHERE id = ?', [id]);
  logAudit({ req, action: 'DELETE', moduleName: 'NOTICES_CMS', entityType: 'notices', entityId: id });
  res.json({ success: true });
});

// ============================================================================
// ORGANIZATIONAL GROUP CHAT & MODERATION
// ============================================================================
router.get('/chat/groups', ensureAuth, (req, res) => {
  const groups = core.all(
    `SELECT cg.*, ou.name_hi AS unit_hi, ou.name_en AS unit_en,
            (SELECT COUNT(*) FROM chat_group_members m WHERE m.group_id = cg.id) AS member_count,
            (SELECT COUNT(*) FROM chat_messages msg WHERE msg.group_id = cg.id AND msg.is_deleted = 0) AS message_count,
            (SELECT is_muted FROM chat_group_members m WHERE m.group_id = cg.id AND m.user_id = ?) AS is_muted
     FROM chat_groups cg LEFT JOIN org_units ou ON ou.id = cg.org_unit_id
     WHERE cg.is_active = 1 ORDER BY cg.id ASC`,
    [req.user.id]
  );
  res.json({ groups });
});

router.post('/chat/groups', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const { group_type, org_unit_id, name_en, name_hi, description, only_admins_can_post } = req.body;
  if (!group_type || !name_en || !name_hi) return res.status(400).json({ error: 'group_type, name_en, name_hi required' });
  const code = generateCode('SRS-GRP', 5);
  const info = core.run(
    `INSERT INTO chat_groups (group_code, group_type, org_unit_id, name_en, name_hi, description, only_admins_can_post, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [code, String(group_type).toUpperCase(), org_unit_id ? Number(org_unit_id) : null, name_en, name_hi, description || '', only_admins_can_post ? 1 : 0, req.user.id]
  );
  const gid = Number(info.lastInsertRowid);
  core.run(`INSERT OR IGNORE INTO chat_group_members (group_id, user_id, member_role) VALUES (?, ?, 'ADMIN')`, [gid, req.user.id]);
  logAudit({ req, action: 'CREATE', moduleName: 'GROUP_CHAT', entityType: 'chat_groups', entityId: gid, after: { code, name_en } });
  res.status(201).json({ group: core.get('SELECT * FROM chat_groups WHERE id = ?', [gid]) });
});

router.get('/chat/groups/:id/messages', ensureAuth, (req, res) => {
  const msgs = core.all(
    `SELECT * FROM chat_messages WHERE group_id = ? AND is_deleted = 0 ORDER BY id ASC LIMIT 200`,
    [Number(req.params.id)]
  );
  res.json({ messages: msgs });
});

router.post('/chat/groups/:id/messages', ensureAuth, (req, res) => {
  const gid = Number(req.params.id);
  const group = core.get('SELECT * FROM chat_groups WHERE id = ?', [gid]);
  if (!group) return res.status(404).json({ error: 'Group not found' });
  const { content_text, message_type = 'TEXT', attachment_url = null, attachment_name = null } = req.body;
  if (!content_text && !attachment_url) return res.status(400).json({ error: 'Message content required' });

  const info = core.run(
    `INSERT INTO chat_messages (group_id, sender_user_id, sender_name, message_type, content_text, attachment_url, attachment_name)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [gid, req.user.id, req.user.full_name, message_type, content_text || '', attachment_url, attachment_name]
  );
  res.status(201).json({ message: core.get('SELECT * FROM chat_messages WHERE id = ?', [Number(info.lastInsertRowid)]) });
});

router.post('/chat/groups/:id/mute', ensureAuth, (req, res) => {
  const gid = Number(req.params.id);
  const muted = req.body.is_muted ? 1 : 0;
  core.run(
    `INSERT INTO chat_group_members (group_id, user_id, member_role, is_muted)
     VALUES (?, ?, 'MEMBER', ?)
     ON CONFLICT(group_id, user_id) DO UPDATE SET is_muted = excluded.is_muted`,
    [gid, req.user.id, muted]
  );
  res.json({ success: true, is_muted: Boolean(muted) });
});

router.post('/chat/messages/:id/report', ensureAuth, (req, res) => {
  core.run(
    `INSERT INTO chat_message_reports (message_id, reported_by, reason) VALUES (?, ?, ?)`,
    [Number(req.params.id), req.user.id, String(req.body.reason || 'Inappropriate content')]
  );
  res.json({ success: true });
});

router.delete('/chat/messages/:id', ensureAuth, (req, res) => {
  const id = Number(req.params.id);
  const msg = core.get('SELECT * FROM chat_messages WHERE id = ?', [id]);
  if (!msg) return res.status(404).json({ error: 'Message not found' });
  const isAdmin = req.user.roles.some((r) => ['SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'].includes(r));
  if (!isAdmin && msg.sender_user_id !== req.user.id) return res.status(403).json({ error: 'Not allowed' });
  core.run(`UPDATE chat_messages SET is_deleted = 1, deleted_by = ? WHERE id = ?`, [req.user.id, id]);
  res.json({ success: true });
});

// ============================================================================
// SOCIAL SERVICE MANAGEMENT
// ============================================================================
router.get('/social-services', optionalAuth, (req, res) => {
  const rows = core.all(
    `SELECT ss.*, d.name_hi AS district_hi, d.name_en AS district_en, u.full_name AS assigned_officer_name
     FROM social_service_requests ss
     JOIN org_units d ON d.id = ss.district_unit_id
     LEFT JOIN users u ON u.id = ss.assigned_officer_id
     ORDER BY ss.id DESC`
  );
  res.json({ requests: rows });
});

router.post('/social-services', optionalAuth, (req, res) => {
  const { category, applicant_name, applicant_mobile, district_unit_id, title, description, urgency = 'NORMAL' } = req.body;
  if (!category || !applicant_name || !applicant_mobile || !district_unit_id || !title || !description) {
    return res.status(400).json({ error: 'All social service request fields required' });
  }
  const refNo = generateCode('SRS-SVC', 5);
  const info = core.run(
    `INSERT INTO social_service_requests (ref_no, category, applicant_name, applicant_mobile, district_unit_id, user_id, title, description, urgency)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [refNo, String(category).toUpperCase(), applicant_name, applicant_mobile, Number(district_unit_id), req.user?.id || null, title, description, urgency]
  );
  const id = Number(info.lastInsertRowid);
  core.run(`INSERT INTO social_service_updates (request_id, status, note, updated_by) VALUES (?, 'RECEIVED', 'Request submitted', ?)`, [id, req.user?.id || null]);
  res.status(201).json({ success: true, refNo, request: core.get('SELECT * FROM social_service_requests WHERE id = ?', [id]) });
});

router.patch('/social-services/:id', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  const { status, resolution_notes, assigned_officer_id } = req.body;
  const before = core.get('SELECT * FROM social_service_requests WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Request not found' });
  const nextStatus = status || before.status;
  core.run(
    `UPDATE social_service_requests SET status = ?, resolution_notes = ?, assigned_officer_id = ?, updated_at = datetime('now') WHERE id = ?`,
    [nextStatus, resolution_notes ?? before.resolution_notes, assigned_officer_id ?? before.assigned_officer_id, id]
  );
  core.run(`INSERT INTO social_service_updates (request_id, status, note, updated_by) VALUES (?, ?, ?, ?)`, [id, nextStatus, resolution_notes || '', req.user.id]);
  logAudit({ req, action: 'UPDATE', moduleName: 'SOCIAL_SERVICE', entityType: 'social_service_requests', entityId: id, after: { status: nextStatus } });
  res.json({ success: true });
});

// ============================================================================
// COMPLAINT & SUGGESTION SYSTEM
// ============================================================================
router.get('/complaints', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (_req, res) => {
  const rows = core.all(
    `SELECT c.*, d.name_hi AS district_hi, d.name_en AS district_en
     FROM complaints c LEFT JOIN org_units d ON d.id = c.district_unit_id ORDER BY c.id DESC`
  );
  res.json({ complaints: rows });
});

router.get('/complaints/track/:trackingNo', (req, res) => {
  const row = core.get(
    `SELECT c.tracking_no, c.entry_type, c.subject, c.status, c.resolution_details, c.created_at, c.updated_at, d.name_hi AS district_hi
     FROM complaints c LEFT JOIN org_units d ON d.id = c.district_unit_id
     WHERE c.tracking_no = ?`,
    [req.params.trackingNo]
  );
  if (!row) return res.status(404).json({ error: 'Tracking number not found' });
  res.json({ complaint: row });
});

router.post('/complaints', optionalAuth, (req, res) => {
  const { entry_type = 'COMPLAINT', complainant_name, complainant_mobile, district_unit_id, subject, description } = req.body;
  if (!complainant_name || !complainant_mobile || !subject || !description) {
    return res.status(400).json({ error: 'Name, mobile, subject, and description required' });
  }
  const trackingNo = generateCode(entry_type === 'SUGGESTION' ? 'SRS-SUG' : 'SRS-CMP', 5);
  const info = core.run(
    `INSERT INTO complaints (tracking_no, entry_type, complainant_name, complainant_mobile, district_unit_id, user_id, subject, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [trackingNo, String(entry_type).toUpperCase(), complainant_name, complainant_mobile, district_unit_id ? Number(district_unit_id) : null, req.user?.id || null, subject, description]
  );
  res.status(201).json({ success: true, trackingNo, id: Number(info.lastInsertRowid) });
});

router.patch('/complaints/:id', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  const { status, resolution_details } = req.body;
  const resolvedAt = status === 'RESOLVED' ? new Date().toISOString() : null;
  core.run(
    `UPDATE complaints SET status = ?, resolution_details = ?, resolved_at = COALESCE(?, resolved_at), updated_at = datetime('now') WHERE id = ?`,
    [status, resolution_details || '', resolvedAt, id]
  );
  logAudit({ req, action: 'UPDATE', moduleName: 'COMPLAINTS', entityType: 'complaints', entityId: id, after: { status } });
  res.json({ success: true });
});

// ============================================================================
// NEWS, PRESS RELEASES & WEBSITE CMS
// ============================================================================
router.get('/news', (req, res) => {
  const all = req.query.include_unpublished === 'true';
  res.json({
    articles: core.all(
      `SELECT * FROM news_articles ${all ? '' : 'WHERE is_published = 1'} ORDER BY is_featured DESC, published_at DESC, id DESC`
    ),
  });
});

// GET /api/v1/news/:idOrSlug — Full article + related news, upcoming events & gallery preview
router.get('/news/:idOrSlug', (req, res) => {
  const raw = String(req.params.idOrSlug || '').trim();
  const isNum = /^\d+$/.test(raw);
  const article = isNum
    ? core.get('SELECT * FROM news_articles WHERE id = ? AND is_published = 1', [Number(raw)])
    : core.get('SELECT * FROM news_articles WHERE slug = ? AND is_published = 1', [raw]);
  if (!article) return res.status(404).json({ error: 'Article not found' });

  const related = core.all(
    `SELECT * FROM news_articles
     WHERE is_published = 1 AND id != ?
     ORDER BY CASE WHEN category = ? THEN 0 ELSE 1 END, is_featured DESC, published_at DESC, id DESC
     LIMIT 6`,
    [article.id, article.category]
  );

  const relatedEvents = core.all(
    `SELECT e.id, e.title_en, e.title_hi, e.event_type, e.event_date, e.venue_name, e.poster_url,
            d.name_hi AS district_hi, d.name_en AS district_en
     FROM events e
     LEFT JOIN org_units d ON d.id = e.district_unit_id
     WHERE e.is_public = 1
     ORDER BY e.event_date ASC, e.id DESC
     LIMIT 3`
  );

  const relatedMedia = core.all(
    `SELECT id, title, caption, file_url, media_date
     FROM media_assets
     WHERE approval_status = 'APPROVED' AND is_public = 1
     ORDER BY media_date DESC, id DESC
     LIMIT 3`
  );

  res.json({ article, related, relatedEvents, relatedMedia });
});

router.post('/news', ensureAuth, requireCmsPerm('can_news', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'MEDIA_INCHARGE']), (req, res) => {
  const { category = 'NEWS', title_en, title_hi, summary, body, cover_image_url = null, is_featured = false, is_published = true } = req.body;
  if (!title_en || !title_hi || !body) return res.status(400).json({ error: 'title_en, title_hi, body required' });
  const slug = `${title_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}-${Date.now().toString().slice(-4)}`;
  const info = core.run(
    `INSERT INTO news_articles (slug, category, title_en, title_hi, summary, body, cover_image_url, is_featured, is_published, author_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [slug, String(category).toUpperCase(), title_en, title_hi, summary || '', body, cover_image_url, is_featured ? 1 : 0, is_published ? 1 : 0, req.user.id]
  );
  logAudit({ req, action: 'CREATE', moduleName: 'NEWS_CMS', entityType: 'news_articles', entityId: Number(info.lastInsertRowid) });
  res.status(201).json({ article: core.get('SELECT * FROM news_articles WHERE id = ?', [Number(info.lastInsertRowid)]) });
});

router.put('/news/:id', ensureAuth, requireCmsPerm('can_news', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'MEDIA_INCHARGE']), (req, res) => {
  const id = Number(req.params.id);
  const before = core.get('SELECT * FROM news_articles WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Article not found' });
  const b = req.body;
  core.run(
    `UPDATE news_articles SET category = ?, title_en = ?, title_hi = ?, summary = ?, body = ?, cover_image_url = ?, is_featured = ?, is_published = ? WHERE id = ?`,
    [
      b.category ?? before.category, b.title_en ?? before.title_en, b.title_hi ?? before.title_hi,
      b.summary ?? before.summary, b.body ?? before.body,
      b.cover_image_url !== undefined ? b.cover_image_url : before.cover_image_url,
      b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : before.is_featured,
      b.is_published !== undefined ? (b.is_published ? 1 : 0) : before.is_published,
      id,
    ]
  );
  logAudit({ req, action: 'UPDATE', moduleName: 'NEWS_CMS', entityType: 'news_articles', entityId: id });
  res.json({ article: core.get('SELECT * FROM news_articles WHERE id = ?', [id]) });
});

router.delete('/news/:id', ensureAuth, requireCmsPerm('can_news'), (req, res) => {
  const id = Number(req.params.id);
  core.run('DELETE FROM news_articles WHERE id = ?', [id]);
  logAudit({ req, action: 'DELETE', moduleName: 'NEWS_CMS', entityType: 'news_articles', entityId: id });
  res.json({ success: true });
});

router.get('/cms/:pageKey', (req, res) => {
  const page = core.get('SELECT * FROM cms_pages WHERE page_key = ?', [String(req.params.pageKey).toUpperCase()]);
  if (!page) return res.status(404).json({ error: 'CMS page not found' });
  res.json({ page });
});

router.get('/cms', (_req, res) => {
  res.json({ pages: core.all('SELECT * FROM cms_pages ORDER BY id ASC') });
});

router.put('/cms/:pageKey', ensureAuth, requireCmsPerm('can_pages', ['NATIONAL_ADMIN']), (req, res) => {
  const key = String(req.params.pageKey).toUpperCase();
  const { title_en, title_hi, content_en, content_hi } = req.body;
  core.run(
    `INSERT INTO cms_pages (page_key, title_en, title_hi, content_en, content_hi, updated_by)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(page_key) DO UPDATE SET title_en = excluded.title_en, title_hi = excluded.title_hi, content_en = excluded.content_en, content_hi = excluded.content_hi, updated_by = excluded.updated_by, updated_at = datetime('now')`,
    [key, title_en, title_hi, content_en, content_hi, req.user.id]
  );
  logAudit({ req, action: 'UPDATE', moduleName: 'CMS', entityType: 'cms_pages', entityId: key });
  res.json({ page: core.get('SELECT * FROM cms_pages WHERE page_key = ?', [key]) });
});

module.exports = router;
