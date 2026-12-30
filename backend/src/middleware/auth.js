const { core } = require('../db');

function logAudit({ req, actor, action, moduleName, entityType, entityId, before, after }) {
  try {
    const user = actor || req?.user || null;
    const ip = req?.headers?.['x-forwarded-for'] || req?.socket?.remoteAddress || 'local';
    core.run(
      `INSERT INTO audit_logs (actor_user_id, actor_name, actor_role, action, module, entity_type, entity_id, before_json, after_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user?.id || null,
        user?.full_name || 'SYSTEM',
        user?.primary_role || 'SYSTEM',
        action,
        moduleName,
        entityType || null,
        entityId ? String(entityId) : null,
        before !== undefined ? JSON.stringify(before) : null,
        after !== undefined ? JSON.stringify(after) : null,
        String(ip).slice(0, 64),
      ]
    );
  } catch (err) {
    console.error('[AUDIT_LOG_ERROR]', err.message);
  }
}

function getUserWithScopes(userId) {
  const user = core.get(
    `SELECT id, uuid, full_name, mobile, email, photo_url, preferred_lang,
            primary_org_unit_id, member_tier, is_verified, is_active, last_login_at
     FROM users WHERE id = ? AND is_active = 1`,
    [userId]
  );
  if (!user) return null;

  const scopes = core.all(
    `SELECT urs.id, r.code AS role_code, r.name_en AS role_name_en, r.name_hi AS role_name_hi,
            r.permissions_json, urs.org_unit_id, ou.name_en AS unit_name_en, ou.name_hi AS unit_name_hi,
            ou.materialized_path
     FROM user_role_scopes urs
     JOIN roles r ON r.id = urs.role_id
     LEFT JOIN org_units ou ON ou.id = urs.org_unit_id
     WHERE urs.user_id = ? AND urs.is_active = 1`,
    [userId]
  );

  const roles = scopes.map((s) => s.role_code);
  const rank = ['SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN', 'MEDIA_INCHARGE', 'CMS_EDITOR', 'MEMBER'];
  const primaryRole = rank.find((r) => roles.includes(r)) || 'MEMBER';
  const primaryScope = scopes.find((s) => s.role_code === primaryRole) || scopes[0] || null;

  const isSuper = roles.includes('SUPER_ADMIN');
  const cmsRow = core.get('SELECT * FROM cms_editor_permissions WHERE user_id = ?', [userId]);
  const cmsPermissions = isSuper
    ? { can_branding: true, can_pages: true, can_events: true, can_media: true, can_news: true, can_notices: true }
    : cmsRow
    ? {
        can_branding: Boolean(cmsRow.can_branding),
        can_pages: Boolean(cmsRow.can_pages),
        can_events: Boolean(cmsRow.can_events),
        can_media: Boolean(cmsRow.can_media),
        can_news: Boolean(cmsRow.can_news),
        can_notices: Boolean(cmsRow.can_notices),
      }
    : { can_branding: false, can_pages: false, can_events: false, can_media: false, can_news: false, can_notices: false };

  return {
    ...user,
    roles,
    primary_role: primaryRole,
    scope_org_unit_id: primaryScope?.org_unit_id || null,
    scope_path: primaryRole === 'SUPER_ADMIN' || primaryRole === 'NATIONAL_ADMIN' ? '/' : (primaryScope?.materialized_path || '/__none__/'),
    cms_permissions: cmsPermissions,
    has_cms_access: isSuper || Object.values(cmsPermissions).some(Boolean),
    scopes: scopes.map((s) => ({
      ...s,
      permissions: JSON.parse(s.permissions_json || '{}'),
    })),
  };
}

function isGlobalAdmin(user) {
  return user && (user.roles?.includes('SUPER_ADMIN') || user.roles?.includes('NATIONAL_ADMIN'));
}

function requireCmsPerm(permKey, fallbackRoles = []) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (req.user.roles.includes('SUPER_ADMIN')) return next();
    if (req.user.cms_permissions?.[permKey]) return next();
    if (fallbackRoles.length && req.user.roles.some((r) => fallbackRoles.includes(r))) return next();
    return res.status(403).json({
      error: `CMS permission "${permKey}" required. Ask Super Admin to grant access. / इस अनुभाग को संपादित करने हेतु Super Admin से अनुमति लें।`,
    });
  };
}

function isAnyAdmin(user) {
  return user && (user.has_cms_access || user.roles?.some((r) => ['SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN', 'MEDIA_INCHARGE', 'CMS_EDITOR'].includes(r)));
}

function canAccessUnit(user, unitPath) {
  if (!user) return false;
  if (isGlobalAdmin(user)) return true;
  if (!user.scope_path || user.scope_path === '/__none__/') return false;
  if (!unitPath) return false;
  return unitPath.startsWith(user.scope_path);
}

function ensureAuth(req, res, next) {
  const { verifyToken } = require('../utils/security');
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : (req.query.token || null);
  if (!token) return res.status(401).json({ error: 'Authentication required / कृपया लॉगिन करें' });
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Invalid or expired token / टोकन अमान्य है' });
  const session = core.get('SELECT id, revoked_at FROM user_sessions WHERE token_jti = ?', [payload.jti]);
  if (session && session.revoked_at) return res.status(401).json({ error: 'Session revoked' });
  const user = getUserWithScopes(payload.sub);
  if (!user) return res.status(401).json({ error: 'User inactive or not found' });
  req.user = user;
  req.tokenJti = payload.jti;
  next();
}

function optionalAuth(req, _res, next) {
  const { verifyToken } = require('../utils/security');
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const user = getUserWithScopes(payload.sub);
      if (user) req.user = user;
    }
  }
  next();
}

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (req.user.roles.includes('SUPER_ADMIN')) return next();
    if (req.user.roles.some((r) => allowedRoles.includes(r))) return next();
    return res.status(403).json({ error: 'Insufficient permissions for this module / इस कार्य हेतु अनुमति नहीं है' });
  };
}

function getSetting(key, fallback = '') {
  const row = core.get('SELECT setting_value FROM system_settings WHERE setting_key = ?', [key]);
  return row ? row.setting_value : fallback;
}

module.exports = {
  logAudit,
  getUserWithScopes,
  isGlobalAdmin,
  isAnyAdmin,
  canAccessUnit,
  ensureAuth,
  optionalAuth,
  requireRoles,
  requireCmsPerm,
  getSetting,
};
