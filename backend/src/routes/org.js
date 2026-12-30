const express = require('express');
const { core } = require('../db');
const { ensureAuth, requireRoles, logAudit } = require('../middleware/auth');

const router = express.Router();

// GET /api/v1/org/levels
router.get('/levels', (_req, res) => {
  const levels = core.all('SELECT * FROM org_levels WHERE is_active = 1 ORDER BY rank_order ASC');
  res.json({ levels });
});

// POST /api/v1/org/levels (Super/National Admin can add custom org levels!)
router.post('/levels', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN'), (req, res) => {
  const { code, name_en, name_hi, rank_order } = req.body;
  if (!code || !name_en || !name_hi || !rank_order) {
    return res.status(400).json({ error: 'code, name_en, name_hi, rank_order required' });
  }
  const info = core.run(
    `INSERT INTO org_levels (code, name_en, name_hi, rank_order, is_system_level) VALUES (?, ?, ?, ?, 0)`,
    [String(code).toUpperCase().replace(/\s+/g, '_'), name_en, name_hi, Number(rank_order)]
  );
  const created = core.get('SELECT * FROM org_levels WHERE id = ?', [Number(info.lastInsertRowid)]);
  logAudit({ req, action: 'CREATE', moduleName: 'ORG_HIERARCHY', entityType: 'org_levels', entityId: created.id, after: created });
  res.status(201).json({ level: created });
});

// GET /api/v1/org/units?level_code=&parent_id=&q=
router.get('/units', (req, res) => {
  const clauses = ['ou.is_active = 1'];
  const params = [];

  if (req.query.level_code) {
    clauses.push('ol.code = ?');
    params.push(String(req.query.level_code).toUpperCase());
  }
  if (req.query.level_id) {
    clauses.push('ou.level_id = ?');
    params.push(Number(req.query.level_id));
  }
  if (req.query.parent_id !== undefined && req.query.parent_id !== '') {
    if (req.query.parent_id === 'null') {
      clauses.push('ou.parent_id IS NULL');
    } else {
      clauses.push('ou.parent_id = ?');
      params.push(Number(req.query.parent_id));
    }
  }
  if (req.query.under_path) {
    clauses.push('ou.materialized_path LIKE ?');
    params.push(`${req.query.under_path}%`);
  }
  if (req.query.q) {
    clauses.push('(ou.name_en LIKE ? OR ou.name_hi LIKE ? OR ou.code LIKE ?)');
    const like = `%${req.query.q}%`;
    params.push(like, like, like);
  }

  const units = core.all(
    `SELECT ou.*, ol.code AS level_code, ol.name_en AS level_name_en, ol.name_hi AS level_name_hi, ol.rank_order,
            p.name_en AS parent_name_en, p.name_hi AS parent_name_hi
     FROM org_units ou
     JOIN org_levels ol ON ol.id = ou.level_id
     LEFT JOIN org_units p ON p.id = ou.parent_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY ol.rank_order ASC, ou.name_en ASC`,
    params
  );
  res.json({ units });
});

// POST /api/v1/org/units (Add new State/District/Assembly/Mandal/Ward/Gram Panchayat dynamically)
router.post('/units', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const { level_id, level_code, parent_id, code, name_en, name_hi, pincode, office_address, contact_phone, contact_email } = req.body;
  let resolvedLevelId = level_id ? Number(level_id) : null;
  if (!resolvedLevelId && level_code) {
    const lv = core.get('SELECT id FROM org_levels WHERE code = ?', [String(level_code).toUpperCase()]);
    resolvedLevelId = lv?.id || null;
  }
  if (!resolvedLevelId || !code || !name_en || !name_hi) {
    return res.status(400).json({ error: 'level, code, name_en, name_hi required' });
  }
  const parent = parent_id ? core.get('SELECT * FROM org_units WHERE id = ?', [Number(parent_id)]) : null;
  const info = core.run(
    `INSERT INTO org_units (level_id, parent_id, code, name_en, name_hi, materialized_path, pincode, office_address, contact_phone, contact_email, created_by)
     VALUES (?, ?, ?, ?, ?, '/tmp/', ?, ?, ?, ?, ?)`,
    [resolvedLevelId, parent ? parent.id : null, String(code).toUpperCase().trim(), name_en.trim(), name_hi.trim(), pincode || null, office_address || null, contact_phone || null, contact_email || null, req.user.id]
  );
  const newId = Number(info.lastInsertRowid);
  const matPath = parent ? `${parent.materialized_path}${newId}/` : `/${newId}/`;
  core.run('UPDATE org_units SET materialized_path = ? WHERE id = ?', [matPath, newId]);

  const created = core.get('SELECT * FROM org_units WHERE id = ?', [newId]);
  logAudit({ req, action: 'CREATE', moduleName: 'ORG_HIERARCHY', entityType: 'org_units', entityId: newId, after: created });
  res.status(201).json({ unit: created });
});

// PUT /api/v1/org/units/:id
router.put('/units/:id', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN'), (req, res) => {
  const id = Number(req.params.id);
  const before = core.get('SELECT * FROM org_units WHERE id = ?', [id]);
  if (!before) return res.status(404).json({ error: 'Unit not found' });
  const { name_en, name_hi, pincode, office_address, contact_phone, contact_email, is_active } = req.body;
  core.run(
    `UPDATE org_units SET name_en = ?, name_hi = ?, pincode = ?, office_address = ?, contact_phone = ?, contact_email = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`,
    [
      name_en ?? before.name_en, name_hi ?? before.name_hi, pincode ?? before.pincode,
      office_address ?? before.office_address, contact_phone ?? before.contact_phone,
      contact_email ?? before.contact_email, is_active !== undefined ? (is_active ? 1 : 0) : before.is_active, id,
    ]
  );
  const after = core.get('SELECT * FROM org_units WHERE id = ?', [id]);
  logAudit({ req, action: 'UPDATE', moduleName: 'ORG_HIERARCHY', entityType: 'org_units', entityId: id, before, after });
  res.json({ unit: after });
});

// GET /api/v1/org/directory/:unitId (Full Drill-Down: Breadcrumbs, Child Units, Office Bearers, Members Count, Vacancies)
router.get('/directory/:unitId', (req, res) => {
  const unitId = Number(req.params.unitId);
  const unit = core.get(
    `SELECT ou.*, ol.code AS level_code, ol.name_en AS level_name_en, ol.name_hi AS level_name_hi
     FROM org_units ou JOIN org_levels ol ON ol.id = ou.level_id WHERE ou.id = ?`,
    [unitId]
  );
  if (!unit) return res.status(404).json({ error: 'Organization unit not found' });

  // Build breadcrumbs from materialized_path
  const ancestorIds = unit.materialized_path.split('/').filter(Boolean).map(Number);
  const breadcrumbs = ancestorIds.length
    ? core.all(
        `SELECT ou.id, ou.name_en, ou.name_hi, ol.code AS level_code
         FROM org_units ou JOIN org_levels ol ON ol.id = ou.level_id
         WHERE ou.id IN (${ancestorIds.map(() => '?').join(',')})
         ORDER BY ol.rank_order ASC`,
        ancestorIds
      )
    : [];

  const children = core.all(
    `SELECT ou.*, ol.code AS level_code, ol.name_en AS level_name_en, ol.name_hi AS level_name_hi,
            (SELECT COUNT(*) FROM appointments a JOIN org_units sub ON sub.id = a.org_unit_id WHERE a.status = 'ACTIVE' AND sub.materialized_path LIKE ou.materialized_path || '%') AS active_office_bearers,
            (SELECT COUNT(*) FROM final_members fm JOIN org_units fsub ON fsub.id = fm.district_unit_id WHERE fm.status = 'ACTIVE' AND (fsub.materialized_path LIKE ou.materialized_path || '%' OR ou.materialized_path LIKE fsub.materialized_path || '%')) AS final_count_approx
     FROM org_units ou JOIN org_levels ol ON ol.id = ou.level_id
     WHERE ou.parent_id = ? AND ou.is_active = 1
     ORDER BY ol.rank_order ASC, ou.name_en ASC`,
    [unitId]
  );

  const officeBearers = core.all(
    `SELECT a.id, a.appointment_no, a.holder_name, a.holder_photo_url,
            CASE WHEN a.show_phone_publicly = 1 THEN a.holder_mobile ELSE NULL END AS mobile_public,
            a.appointment_date, a.tenure_start, a.tenure_end, a.status, a.qr_token,
            pm.name_en AS position_en, pm.name_hi AS position_hi, pm.code AS position_code,
            ou.name_en AS unit_name_en, ou.name_hi AS unit_name_hi,
            fm.permanent_member_no
     FROM appointments a
     JOIN positions_master pm ON pm.id = a.position_id
     JOIN org_units ou ON ou.id = a.org_unit_id
     LEFT JOIN final_members fm ON fm.id = a.final_member_id
     WHERE a.org_unit_id = ? AND a.status = 'ACTIVE'
     ORDER BY pm.sort_order ASC`,
    [unitId]
  );

  // Subtree member stats
  const finalMembers = core.all(
    `SELECT fm.id, fm.permanent_member_no, fm.full_name, fm.photo_url, fm.status,
            d.name_hi AS district_hi, d.name_en AS district_en
     FROM final_members fm
     JOIN org_units d ON d.id = fm.district_unit_id
     LEFT JOIN org_units w ON w.id = COALESCE(fm.ward_unit_id, fm.mandal_unit_id, fm.assembly_unit_id, fm.district_unit_id)
     WHERE fm.status = 'ACTIVE' AND w.materialized_path LIKE ?
     ORDER BY fm.full_name ASC LIMIT 50`,
    [`${unit.materialized_path}%`]
  );

  const tempCount = core.get(
    `SELECT COUNT(*) AS c FROM temporary_members tm
     JOIN org_units w ON w.id = COALESCE(tm.ward_unit_id, tm.mandal_unit_id, tm.assembly_unit_id, tm.district_unit_id)
     WHERE w.materialized_path LIKE ?`,
    [`${unit.materialized_path}%`]
  )?.c || 0;

  const vacancyStats = core.get(
    `SELECT COALESCE(SUM(pa.approved_count), 0) AS approved,
            (SELECT COUNT(*) FROM appointments a WHERE a.org_unit_id = ? AND a.status = 'ACTIVE') AS occupied
     FROM position_allocations pa WHERE pa.org_unit_id = ? AND pa.is_active = 1`,
    [unitId, unitId]
  );

  res.json({
    unit,
    breadcrumbs,
    children,
    officeBearers,
    membersPreview: finalMembers,
    counts: {
      finalMembers: finalMembers.length,
      temporaryMembers: tempCount,
      approvedSeats: vacancyStats?.approved || 0,
      occupiedSeats: vacancyStats?.occupied || 0,
      vacantSeats: Math.max((vacancyStats?.approved || 0) - (vacancyStats?.occupied || 0), 0),
    },
  });
});

module.exports = router;
