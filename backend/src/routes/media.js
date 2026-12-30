const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const multer = require('multer');
const { core, UPLOAD_DIR } = require('../db');
const { ensureAuth, requireCmsPerm, logAudit } = require('../middleware/auth');
const { isConvertibleImage, convertUploadedImageToWebp } = require('../utils/imageOptimizer');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt || '.bin'}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /^(image|video|application\/pdf|audio)\//.test(file.mimetype);
    cb(null, ok);
  },
});

// GET /api/v1/media?scope=national|state|district|event&unit_id=&event_id=&include_pending=
// SINGLE UPLOAD -> AUTO-VISIBLE ACROSS DISTRICT, STATE, NATIONAL & EVENT GALLERIES!
router.get('/', (req, res) => {
  const clauses = ['1=1'];
  const params = [];

  if (req.query.include_pending !== 'true') {
    clauses.push(`ma.approval_status = 'APPROVED'`);
    clauses.push('ma.is_public = 1');
  }
  if (req.query.event_id) {
    clauses.push('ma.event_id = ?');
    params.push(Number(req.query.event_id));
  }
  if (req.query.media_type) {
    clauses.push('ma.media_type = ?');
    params.push(String(req.query.media_type).toUpperCase());
  }
  if (req.query.unit_id) {
    const unit = core.get('SELECT materialized_path FROM org_units WHERE id = ?', [Number(req.query.unit_id)]);
    if (unit) {
      clauses.push('ma.materialized_path LIKE ?');
      params.push(`${unit.materialized_path}%`);
    }
  } else if (req.query.scope === 'district' && req.query.district_unit_id) {
    clauses.push('ma.district_unit_id = ?');
    params.push(Number(req.query.district_unit_id));
  } else if (req.query.scope === 'state' && req.query.state_unit_id) {
    clauses.push('ma.state_unit_id = ?');
    params.push(Number(req.query.state_unit_id));
  }

  const assets = core.all(
    `SELECT ma.*, e.title_hi AS event_title_hi, e.title_en AS event_title_en,
            s.name_hi AS state_hi, s.name_en AS state_en,
            d.name_hi AS district_hi, d.name_en AS district_en,
            ou.name_hi AS unit_hi, ou.name_en AS unit_en
     FROM media_assets ma
     LEFT JOIN events e ON e.id = ma.event_id
     LEFT JOIN org_units s ON s.id = ma.state_unit_id
     LEFT JOIN org_units d ON d.id = ma.district_unit_id
     JOIN org_units ou ON ou.id = ma.org_unit_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY ma.media_date DESC, ma.id DESC`,
    params
  );

  // Return computed multi-gallery visibility badges to demonstrate single-upload linking
  const enriched = assets.map((a) => ({
    ...a,
    visible_in_galleries: [
      a.event_id ? `EVENT:${a.event_title_en || a.event_id}` : null,
      a.district_hi ? `DISTRICT:${a.district_hi}` : null,
      a.state_hi ? `STATE:${a.state_hi}` : null,
      'NATIONAL:All India Gallery',
    ].filter(Boolean),
  }));

  res.json({ assets: enriched });
});

// POST /api/v1/media/upload (Multipart upload — Auto-Converts ANY image to WebP + SHA-256 Duplicate Detection!)
router.post('/upload', ensureAuth, requireCmsPerm('can_media', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'MEDIA_INCHARGE']), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Valid image/video/pdf file required' });

  let finalFilename = req.file.filename;
  let finalPath = req.file.path;
  let finalMime = req.file.mimetype;
  let finalSize = req.file.size;
  let finalFileUrl = `/uploads/${finalFilename}`;
  let sha256;

  try {
    if (isConvertibleImage(req.file.mimetype, req.file.originalname)) {
      const webp = await convertUploadedImageToWebp(req.file.path);
      finalFilename = webp.filename;
      finalPath = webp.filePath;
      finalMime = webp.mimeType;
      finalSize = webp.sizeBytes;
      finalFileUrl = webp.fileUrl;
      sha256 = webp.sha256;
    } else {
      const buf = fs.readFileSync(req.file.path);
      sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    }
  } catch (err) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: `Image processing failed: ${err.message}` });
  }

  const dup = core.get('SELECT id, title, original_filename FROM media_assets WHERE sha256_hash = ?', [sha256]);
  if (dup) {
    if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
    return res.status(409).json({ error: `Duplicate file detected! Already uploaded as "${dup.title || dup.original_filename}" (#${dup.id}).` });
  }

  const orgUnitId = Number(req.body.org_unit_id || req.body.district_unit_id || req.user.primary_org_unit_id || 1);
  const unit = core.get('SELECT * FROM org_units WHERE id = ?', [orgUnitId]);
  if (!unit) return res.status(400).json({ error: 'Invalid org_unit_id' });

  const mediaType = finalMime.startsWith('video/') ? 'VIDEO' : 'PHOTO';
  const storedOrigName = finalMime === 'image/webp'
    ? `${path.basename(req.file.originalname || finalFilename, path.extname(req.file.originalname || ''))}.webp`
    : req.file.originalname;
  const autoApprove = req.user.roles.some((r) => ['SUPER_ADMIN', 'NATIONAL_ADMIN'].includes(r)) && req.body.auto_approve === 'true';

  const info = core.run(
    `INSERT INTO media_assets (
      asset_uuid, event_id, org_unit_id, state_unit_id, district_unit_id, materialized_path,
      media_type, title, caption, file_url, thumbnail_url, original_filename, mime_type,
      file_size_bytes, sha256_hash, media_date, publish_consent_ok, approval_status, uploaded_by,
      approved_by, approved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(), req.body.event_id ? Number(req.body.event_id) : null,
      unit.id, req.body.state_unit_id ? Number(req.body.state_unit_id) : null,
      req.body.district_unit_id ? Number(req.body.district_unit_id) : unit.id,
      unit.materialized_path, mediaType, req.body.title || storedOrigName,
      req.body.caption || '', finalFileUrl, mediaType === 'PHOTO' ? finalFileUrl : null,
      storedOrigName, finalMime, finalSize, sha256,
      req.body.media_date || new Date().toISOString().slice(0, 10),
      req.body.publish_consent_ok === 'false' ? 0 : 1,
      autoApprove ? 'APPROVED' : 'PENDING', req.user.id,
      autoApprove ? req.user.id : null, autoApprove ? new Date().toISOString() : null,
    ]
  );

  const created = core.get('SELECT * FROM media_assets WHERE id = ?', [Number(info.lastInsertRowid)]);
  logAudit({ req, action: 'UPLOAD', moduleName: 'MEDIA_GALLERY', entityType: 'media_assets', entityId: created.id, after: { title: created.title, format: finalMime, sha256 } });
  res.status(201).json({ asset: created, convertedToWebp: finalMime === 'image/webp' });
});

// POST /api/v1/media/:id/approve (Once approved, auto-appears in District, State, National & Event galleries!)
router.post('/:id/approve', ensureAuth, requireCmsPerm('can_media', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.approval_status || 'APPROVED').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  core.run(
    `UPDATE media_assets SET approval_status = ?, approved_by = ?, approved_at = datetime('now') WHERE id = ?`,
    [status, req.user.id, id]
  );
  logAudit({ req, action: status, moduleName: 'MEDIA_GALLERY', entityType: 'media_assets', entityId: id });
  res.json({ success: true, approval_status: status });
});

// PATCH /api/v1/media/:id (Edit title, caption, district, event link, public visibility, approval)
router.patch('/:id', ensureAuth, requireCmsPerm('can_media', ['NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const before = core.get('SELECT * FROM media_assets WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Media not found' });
  const b = req.body;
  const distId = b.district_unit_id !== undefined ? (b.district_unit_id ? Number(b.district_unit_id) : null) : before.district_unit_id;
  const unit = distId ? core.get('SELECT id, materialized_path FROM org_units WHERE id = ?', [distId]) : null;
  core.run(
    `UPDATE media_assets SET
       title = ?, caption = ?, event_id = ?, district_unit_id = ?, org_unit_id = ?,
       materialized_path = ?, is_public = ?, approval_status = ?
     WHERE id = ?`,
    [
      b.title ?? before.title,
      b.caption ?? before.caption,
      b.event_id !== undefined ? (b.event_id ? Number(b.event_id) : null) : before.event_id,
      distId,
      unit?.id || before.org_unit_id,
      unit?.materialized_path || before.materialized_path,
      b.is_public !== undefined ? (b.is_public ? 1 : 0) : before.is_public,
      b.approval_status ?? before.approval_status,
      id,
    ]
  );
  const after = core.get('SELECT * FROM media_assets WHERE id = ?', [id]);
  logAudit({ req, action: 'UPDATE', moduleName: 'MEDIA_CMS', entityType: 'media_assets', entityId: id, before: { title: before.title }, after: { title: after.title, approval_status: after.approval_status } });
  res.json({ asset: after });
});

// DELETE /api/v1/media/:id
router.delete('/:id', ensureAuth, requireCmsPerm('can_media', ['NATIONAL_ADMIN', 'STATE_ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const asset = core.get('SELECT * FROM media_assets WHERE id = ?', [id]);
  if (!asset) return res.status(404).json({ error: 'Media not found' });
  core.run('DELETE FROM media_assets WHERE id = ?', [id]);
  logAudit({ req, action: 'DELETE', moduleName: 'MEDIA_GALLERY', entityType: 'media_assets', entityId: id, before: { title: asset.title } });
  res.json({ success: true });
});

module.exports = router;
