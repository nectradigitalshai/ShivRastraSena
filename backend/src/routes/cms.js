const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const multer = require('multer');
const { core, UPLOAD_DIR } = require('../db');
const { ensureAuth, requireRoles, requireCmsPerm, logAudit } = require('../middleware/auth');
const { isConvertibleImage, convertUploadedImageToWebp } = require('../utils/imageOptimizer');
const { NAVBAR_PAGE_KEYS, INNER_PAGE_KEYS, ensureNavbarPagesSeeded } = require('../utils/navbarPages');

// Idempotently ensure all 9 Navbar pages exist in cms_pages + nav_menu_json in system_settings
ensureNavbarPagesSeeded(core);

const router = express.Router();

const ALLOWED_WEBSITE_KEYS = new Set([
  'org_name_en', 'org_name_hi', 'tagline', 'ribbon_suffix_hi',
  'hero_badge', 'hero_title_en', 'hero_title_hi',
  'hero_subtitle_en', 'hero_subtitle_hi',
  'hero_desc_en', 'hero_desc_hi',
  'hero_cta_primary_en', 'hero_cta_primary_hi',
  'hero_cta_secondary_en', 'hero_cta_secondary_hi',
  'contact_email', 'contact_phone', 'contact_address',
  'footer_copyright', 'default_language',
  'social_facebook', 'social_instagram', 'social_youtube', 'social_x',
  'nav_menu_json',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `cms-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt || '.jpg'}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\//.test(file.mimetype)),
});

// ============================================================================
// PUBLIC WEBSITE SETTINGS (Consumed live by Navbar, Hero, Footer!)
// ============================================================================
router.get('/public-settings', (_req, res) => {
  const rows = core.all(`SELECT setting_key, setting_value FROM system_settings WHERE setting_group IN ('WEBSITE', 'APP')`);
  const map = {};
  for (const r of rows) map[r.setting_key] = r.setting_value;
  res.json({ settings: map });
});

// PUT /api/v1/cms/settings (Super Admin OR delegated CMS Editor with can_branding)
router.put('/settings', ensureAuth, requireCmsPerm('can_branding'), (req, res) => {
  const entries = req.body.settings && typeof req.body.settings === 'object' ? req.body.settings : {};
  const changed = {};
  for (const [key, val] of Object.entries(entries)) {
    if (!ALLOWED_WEBSITE_KEYS.has(key)) continue;
    core.run(
      `INSERT INTO system_settings (setting_key, setting_group, setting_value, updated_by, updated_at)
       VALUES (?, 'WEBSITE', ?, ?, datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_by = excluded.updated_by, updated_at = datetime('now')`,
      [key, String(val ?? ''), req.user.id]
    );
    changed[key] = String(val ?? '');
  }
  logAudit({ req, action: 'UPDATE', moduleName: 'CMS_BRANDING', entityType: 'system_settings', after: changed });
  const rows = core.all(`SELECT setting_key, setting_value FROM system_settings WHERE setting_group IN ('WEBSITE', 'APP')`);
  const map = {};
  for (const r of rows) map[r.setting_key] = r.setting_value;
  res.json({ success: true, settings: map });
});

// POST /api/v1/cms/upload-image (Auto-converts EVERY uploaded image to optimized WebP!)
router.post('/upload-image', ensureAuth, (req, res, next) => {
  if (!req.user.roles.includes('SUPER_ADMIN') && !req.user.has_cms_access && !req.user.roles.some((r) => ['NATIONAL_ADMIN', 'MEDIA_INCHARGE'].includes(r))) {
    return res.status(403).json({ error: 'CMS upload access required.' });
  }
  next();
}, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Valid image file required' });
  try {
    let url = `/uploads/${req.file.filename}`;
    let filename = req.file.filename;
    let sizeBytes = req.file.size;
    let mimeType = req.file.mimetype;
    if (isConvertibleImage(req.file.mimetype, req.file.originalname)) {
      const webp = await convertUploadedImageToWebp(req.file.path);
      url = webp.fileUrl;
      filename = webp.filename;
      sizeBytes = webp.sizeBytes;
      mimeType = webp.mimeType;
    }
    logAudit({ req, action: 'UPLOAD_IMAGE', moduleName: 'CMS_MEDIA', entityType: 'uploads', entityId: filename, after: { mimeType, sizeBytes } });
    res.status(201).json({ url, filename, mimeType, sizeBytes, convertedToWebp: mimeType === 'image/webp' });
  } catch (err) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(400).json({ error: `Image conversion failed: ${err.message}` });
  }
});

// ============================================================================
// CMS PAGES MANAGEMENT (Create / Edit / Delete custom pages!)
// ============================================================================
router.get('/pages', (_req, res) => {
  res.json({ pages: core.all('SELECT * FROM cms_pages ORDER BY id ASC') });
});

router.put('/pages/:pageKey', ensureAuth, requireCmsPerm('can_pages', ['NATIONAL_ADMIN']), (req, res) => {
  const key = String(req.params.pageKey).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const { title_en, title_hi, content_en, content_hi } = req.body;
  if (!key || !title_en || !title_hi) {
    return res.status(400).json({ error: 'page_key, title_en, title_hi required' });
  }
  const before = core.get('SELECT * FROM cms_pages WHERE page_key = ?', [key]);
  core.run(
    `INSERT INTO cms_pages (page_key, title_en, title_hi, content_en, content_hi, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(page_key) DO UPDATE SET
       title_en = excluded.title_en,
       title_hi = excluded.title_hi,
       content_en = excluded.content_en,
       content_hi = excluded.content_hi,
       updated_by = excluded.updated_by,
       updated_at = datetime('now')`,
    [key, title_en, title_hi, content_en || '', content_hi || '', req.user.id]
  );
  const after = core.get('SELECT * FROM cms_pages WHERE page_key = ?', [key]);
  logAudit({ req, action: before ? 'UPDATE' : 'CREATE', moduleName: 'CMS_PAGES', entityType: 'cms_pages', entityId: key, before, after });
  res.json({ page: after });
});

const PROTECTED_PAGES = new Set([
  'HOME_PRESIDENT_MSG', 'HISTORY', 'IDEOLOGY', 'CONSTITUTION', 'PRIVACY_POLICY', 'TERMS',
  ...NAVBAR_PAGE_KEYS,
  ...INNER_PAGE_KEYS,
]);
router.delete('/pages/:pageKey', ensureAuth, requireCmsPerm('can_pages'), (req, res) => {
  const key = String(req.params.pageKey).toUpperCase();
  if (PROTECTED_PAGES.has(key)) {
    return res.status(400).json({ error: 'System core pages cannot be deleted (you may edit their content anytime).' });
  }
  core.run('DELETE FROM cms_pages WHERE page_key = ?', [key]);
  logAudit({ req, action: 'DELETE', moduleName: 'CMS_PAGES', entityType: 'cms_pages', entityId: key });
  res.json({ success: true });
});

// ============================================================================
// CMS EDITOR DELEGATION (STRICTLY SUPER ADMIN ONLY!)
// Allows Super Admin to grant/revoke granular website editing rights to ANY user.
// ============================================================================
router.get('/editors', ensureAuth, requireRoles('SUPER_ADMIN'), (_req, res) => {
  const users = core.all(
    `SELECT u.id, u.full_name, u.mobile, u.email, u.member_tier,
            GROUP_CONCAT(DISTINCT r.code) AS roles,
            COALESCE(cp.can_branding, 0) AS can_branding,
            COALESCE(cp.can_pages, 0) AS can_pages,
            COALESCE(cp.can_events, 0) AS can_events,
            COALESCE(cp.can_media, 0) AS can_media,
            COALESCE(cp.can_news, 0) AS can_news,
            COALESCE(cp.can_notices, 0) AS can_notices,
            cp.updated_at AS cms_updated_at
     FROM users u
     LEFT JOIN user_role_scopes urs ON urs.user_id = u.id AND urs.is_active = 1
     LEFT JOIN roles r ON r.id = urs.role_id
     LEFT JOIN cms_editor_permissions cp ON cp.user_id = u.id
     WHERE u.is_active = 1
     GROUP BY u.id
     ORDER BY u.id ASC`
  );
  res.json({ users });
});

router.post('/editors/assign', ensureAuth, requireRoles('SUPER_ADMIN'), (req, res) => {
  const userId = Number(req.body.user_id);
  const target = core.get('SELECT id, full_name FROM users WHERE id = ? AND is_active = 1', [userId]);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const perms = {
    can_branding: req.body.can_branding ? 1 : 0,
    can_pages: req.body.can_pages ? 1 : 0,
    can_events: req.body.can_events ? 1 : 0,
    can_media: req.body.can_media ? 1 : 0,
    can_news: req.body.can_news ? 1 : 0,
    can_notices: req.body.can_notices ? 1 : 0,
  };
  const anyGranted = Object.values(perms).some((v) => v === 1);

  if (anyGranted) {
    core.run(
      `INSERT INTO cms_editor_permissions (user_id, can_branding, can_pages, can_events, can_media, can_news, can_notices, granted_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         can_branding = excluded.can_branding,
         can_pages = excluded.can_pages,
         can_events = excluded.can_events,
         can_media = excluded.can_media,
         can_news = excluded.can_news,
         can_notices = excluded.can_notices,
         granted_by = excluded.granted_by,
         updated_at = datetime('now')`,
      [userId, perms.can_branding, perms.can_pages, perms.can_events, perms.can_media, perms.can_news, perms.can_notices, req.user.id]
    );
    const cmsRole = core.get(`SELECT id FROM roles WHERE code = 'CMS_EDITOR'`);
    if (cmsRole) {
      core.run(`INSERT OR IGNORE INTO user_role_scopes (user_id, role_id, org_unit_id, granted_by) VALUES (?, ?, 1, ?)`, [userId, cmsRole.id, req.user.id]);
    }
  } else {
    core.run('DELETE FROM cms_editor_permissions WHERE user_id = ?', [userId]);
    const cmsRole = core.get(`SELECT id FROM roles WHERE code = 'CMS_EDITOR'`);
    if (cmsRole) core.run(`DELETE FROM user_role_scopes WHERE user_id = ? AND role_id = ?`, [userId, cmsRole.id]);
  }

  logAudit({ req, action: anyGranted ? 'GRANT_CMS_ACCESS' : 'REVOKE_CMS_ACCESS', moduleName: 'CMS_DELEGATION', entityType: 'users', entityId: userId, after: perms });
  res.json({ success: true, user_id: userId, ...perms });
});

router.delete('/editors/:userId', ensureAuth, requireRoles('SUPER_ADMIN'), (req, res) => {
  const userId = Number(req.params.userId);
  core.run('DELETE FROM cms_editor_permissions WHERE user_id = ?', [userId]);
  const cmsRole = core.get(`SELECT id FROM roles WHERE code = 'CMS_EDITOR'`);
  if (cmsRole) core.run(`DELETE FROM user_role_scopes WHERE user_id = ? AND role_id = ?`, [userId, cmsRole.id]);
  logAudit({ req, action: 'REVOKE_CMS_ACCESS', moduleName: 'CMS_DELEGATION', entityType: 'users', entityId: userId });
  res.json({ success: true });
});

module.exports = router;
