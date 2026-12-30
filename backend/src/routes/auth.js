const express = require('express');
const crypto = require('node:crypto');
const { core } = require('../db');
const { hashPassword, verifyPassword, hashOtp, signToken, generateCode, generateToken } = require('../utils/security');
const { ensureAuth, getUserWithScopes, logAudit } = require('../middleware/auth');

const router = express.Router();

function cleanMobile(m) {
  return String(m || '').replace(/\D/g, '').slice(-10);
}

const ADMIN_ROLE_SET = new Set([
  'SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN',
  'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN', 'MEDIA_INCHARGE', 'CMS_EDITOR',
]);

function isAdminAccount(userObj) {
  return Boolean(userObj?.has_cms_access || userObj?.roles?.some((r) => ADMIN_ROLE_SET.has(r)));
}

// POST /api/v1/auth/otp/send
router.post('/otp/send', (req, res) => {
  const mobile = cleanMobile(req.body.mobile);
  const purpose = String(req.body.purpose || 'REGISTRATION').toUpperCase();
  if (mobile.length !== 10) {
    return res.status(400).json({ error: 'Valid 10-digit mobile number required / वैध 10 अंकों का मोबाइल नंबर दर्ज करें' });
  }

  // Strictly block OTP login bypass for Admin/CMS accounts
  if (purpose === 'LOGIN') {
    const existing = core.get('SELECT id FROM users WHERE mobile = ? AND is_active = 1', [mobile]);
    if (existing && isAdminAccount(getUserWithScopes(existing.id))) {
      return res.status(403).json({
        error: 'Admin accounts must sign in using Admin ID and Password. / एडमिन खाते केवल ID और पासवर्ड से लॉगिन कर सकते हैं।',
      });
    }
  }

  const otp = process.env.SMS_OTP_PROVIDER === 'LIVE'
    ? String(Math.floor(100000 + Math.random() * 900000))
    : '123456'; // Deterministic dev OTP for effortless local verification

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  core.run(
    `INSERT INTO otp_verifications (mobile, purpose, otp_hash, expires_at, ip_address)
     VALUES (?, ?, ?, ?, ?)`,
    [mobile, purpose, hashOtp(otp), expiresAt, req.socket?.remoteAddress || 'local']
  );

  const allowDevOtp = (process.env.ENABLE_DEV_OTP_RESPONSE || 'true') === 'true';
  res.json({
    sent: true,
    mobile,
    purpose,
    expiresAt,
    ...(allowDevOtp ? { devOtp: otp, notice: 'Dev mode SMS simulator: OTP is 123456' } : {}),
  });
});

// POST /api/v1/auth/otp/verify
router.post('/otp/verify', (req, res) => {
  const mobile = cleanMobile(req.body.mobile);
  const otp = String(req.body.otp || '').trim();
  const purpose = String(req.body.purpose || 'REGISTRATION').toUpperCase();

  const row = core.get(
    `SELECT * FROM otp_verifications
     WHERE mobile = ? AND purpose = ? AND verified_at IS NULL
     ORDER BY id DESC LIMIT 1`,
    [mobile, purpose]
  );
  if (!row) return res.status(400).json({ error: 'OTP not found. Please request a new OTP.' });
  if (row.attempts >= row.max_attempts) return res.status(429).json({ error: 'Too many OTP attempts.' });
  if (new Date(row.expires_at) < new Date()) return res.status(400).json({ error: 'OTP expired.' });

  if (row.otp_hash !== hashOtp(otp)) {
    core.run('UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?', [row.id]);
    return res.status(400).json({ error: 'Invalid OTP / गलत OTP' });
  }

  core.run(`UPDATE otp_verifications SET verified_at = datetime('now') WHERE id = ?`, [row.id]);

  // If purpose is LOGIN, issue JWT directly (strictly Members only — Admins require ID + Password)
  if (purpose === 'LOGIN') {
    const user = core.get('SELECT id, full_name FROM users WHERE mobile = ? AND is_active = 1', [mobile]);
    if (!user) {
      core.run(
        `INSERT INTO login_history (mobile_attempted, auth_method, status, ip_address, user_agent) VALUES (?, 'OTP', 'FAILED', ?, ?)`,
        [mobile, req.socket?.remoteAddress || 'local', req.headers['user-agent'] || '']
      );
      return res.status(404).json({ error: 'Mobile not registered. Please apply for Temporary Membership first.' });
    }
    const scopedUser = getUserWithScopes(user.id);
    if (isAdminAccount(scopedUser)) {
      core.run(
        `INSERT INTO login_history (user_id, mobile_attempted, auth_method, status, ip_address, user_agent) VALUES (?, ?, 'OTP', 'BLOCKED_ADMIN_OTP', ?, ?)`,
        [user.id, mobile, req.socket?.remoteAddress || 'local', req.headers['user-agent'] || '']
      );
      return res.status(403).json({
        error: 'Admin accounts must sign in using Admin ID and Password. / एडमिन खाते केवल ID और पासवर्ड से लॉगिन कर सकते हैं।',
      });
    }
    const { token, jti, exp } = signToken({ sub: user.id });
    core.run(
      `INSERT INTO user_sessions (user_id, token_jti, platform, expires_at) VALUES (?, ?, ?, ?)`,
      [user.id, jti, String(req.body.platform || 'WEB').toUpperCase(), new Date(exp * 1000).toISOString()]
    );
    core.run(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`, [user.id]);
    core.run(
      `INSERT INTO login_history (user_id, mobile_attempted, auth_method, status, ip_address, user_agent) VALUES (?, ?, 'OTP', 'SUCCESS', ?, ?)`,
      [user.id, mobile, req.socket?.remoteAddress || 'local', req.headers['user-agent'] || '']
    );
    return res.json({ verified: true, token, user: scopedUser });
  }

  res.json({ verified: true, mobile, purpose, otpVerificationId: row.id });
});

// POST /api/v1/auth/register-temp (Open Temporary Membership Registration)
router.post('/register-temp', (req, res) => {
  const b = req.body;
  const mobile = cleanMobile(b.mobile);
  if (mobile.length !== 10) return res.status(400).json({ error: 'Valid 10-digit mobile number required.' });
  if (!b.full_name || !b.father_or_husband_name || !b.dob || !b.address || (!b.state_unit_id && !b.state_name) || (!b.district_unit_id && !b.district_name) || !b.pincode) {
    return res.status(400).json({ error: 'All mandatory registration fields are required / सभी अनिवार्य विवरण भरें' });
  }
  if (!b.declaration_accepted) {
    return res.status(400).json({ error: 'Please accept the organization declaration & privacy consent.' });
  }

  // Enforce mandatory OTP verification
  const otpRow = core.get(
    `SELECT id, verified_at FROM otp_verifications
     WHERE mobile = ? AND purpose = 'REGISTRATION' AND verified_at IS NOT NULL
     ORDER BY id DESC LIMIT 1`,
    [mobile]
  );
  if (!otpRow) {
    return res.status(400).json({ error: 'Mobile OTP verification is mandatory / मोबाइल OTP सत्यापन अनिवार्य है' });
  }

  // Duplicate prevention across BOTH temp & final tables
  const existingTemp = core.get('SELECT id, temp_member_no FROM temporary_members WHERE mobile = ?', [mobile]);
  const existingFinal = core.get('SELECT id, permanent_member_no FROM final_members WHERE mobile = ?', [mobile]);
  if (existingTemp || existingFinal) {
    return res.status(409).json({
      error: `Duplicate mobile number! Membership already exists (${existingFinal?.permanent_member_no || existingTemp?.temp_member_no}).`,
    });
  }

  // Resolve org_units either by existing numeric IDs OR auto find-or-create from all-India names!
  const findOrCreateUnit = (levelCode, parentId, nameEn, pincodeVal = null) => {
    const cleanName = String(nameEn || '').trim();
    if (!cleanName) return null;
    const lvl = core.get('SELECT id FROM org_levels WHERE code = ?', [levelCode]);
    if (!lvl) return null;
    const existing = core.get(
      `SELECT * FROM org_units WHERE level_id = ? AND parent_id = ? AND lower(name_en) = lower(?) LIMIT 1`,
      [lvl.id, parentId, cleanName]
    );
    if (existing) return existing;

    const parent = core.get('SELECT materialized_path, code FROM org_units WHERE id = ?', [parentId]);
    const slugCode = cleanName.toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 6) || levelCode.slice(0, 3);
    const code = `${parent?.code || 'IN'}-${slugCode}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    const info = core.run(
      `INSERT INTO org_units (level_id, parent_id, code, name_en, name_hi, materialized_path, pincode, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [lvl.id, parentId, code, cleanName, cleanName, '/', pincodeVal || null]
    );
    const newId = Number(info.lastInsertRowid);
    const matPath = `${parent?.materialized_path || '/1/'}${newId}/`;
    core.run('UPDATE org_units SET materialized_path = ? WHERE id = ?', [matPath, newId]);
    return core.get('SELECT * FROM org_units WHERE id = ?', [newId]);
  };

  let stateUnit = b.state_unit_id ? core.get('SELECT * FROM org_units WHERE id = ?', [Number(b.state_unit_id)]) : null;
  if (!stateUnit && b.state_name) {
    stateUnit = findOrCreateUnit('STATE', 1, b.state_name);
  }
  let distUnit = b.district_unit_id ? core.get('SELECT * FROM org_units WHERE id = ?', [Number(b.district_unit_id)]) : null;
  if (!distUnit && stateUnit && b.district_name) {
    distUnit = findOrCreateUnit('DISTRICT', stateUnit.id, b.district_name, b.pincode ? String(b.pincode).trim() : null);
  }
  if (!stateUnit || !distUnit) return res.status(400).json({ error: 'Invalid State or District selection.' });

  let asmUnit = b.assembly_unit_id ? core.get('SELECT * FROM org_units WHERE id = ?', [Number(b.assembly_unit_id)]) : null;
  if (!asmUnit && b.assembly_name) {
    asmUnit = findOrCreateUnit('ASSEMBLY', distUnit.id, b.assembly_name);
  }
  let mandalUnit = b.mandal_unit_id ? core.get('SELECT * FROM org_units WHERE id = ?', [Number(b.mandal_unit_id)]) : null;
  if (!mandalUnit && b.mandal_name) {
    mandalUnit = findOrCreateUnit('MANDAL', asmUnit?.id || distUnit.id, b.mandal_name);
  }
  let wardUnit = b.ward_unit_id ? core.get('SELECT * FROM org_units WHERE id = ?', [Number(b.ward_unit_id)]) : null;
  const localityName = b.city_name || b.gram_panchayat_name || '';
  const localityLevel = String(b.area_type || '').toUpperCase() === 'URBAN' ? 'WARD' : 'GRAM_PANCHAYAT';
  if (!wardUnit && localityName) {
    wardUnit = findOrCreateUnit(localityLevel, mandalUnit?.id || asmUnit?.id || distUnit.id, localityName, b.pincode ? String(b.pincode).trim() : null);
  }

  const finalStateId = stateUnit.id;
  const finalDistId = distUnit.id;
  const finalAsmId = asmUnit?.id || null;
  const finalMandalId = mandalUnit?.id || null;
  const finalWardId = wardUnit?.id || null;
  const primaryOrgUnitId = Number(finalWardId || finalMandalId || finalAsmId || finalDistId);

  // Create or link user account
  let user = core.get('SELECT id FROM users WHERE mobile = ?', [mobile]);
  if (!user) {
    const pwHash = b.password ? hashPassword(b.password) : hashPassword(crypto.randomBytes(8).toString('hex'));
    const info = core.run(
      `INSERT INTO users (uuid, full_name, mobile, email, password_hash, photo_url, primary_org_unit_id, member_tier, is_verified, preferred_lang)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'TEMPORARY', 1, ?)`,
      [crypto.randomUUID(), b.full_name.trim(), mobile, b.email || null, pwHash, b.photo_url || null, primaryOrgUnitId, b.preferred_lang || 'hi']
    );
    user = { id: Number(info.lastInsertRowid) };
    const memberRole = core.get(`SELECT id FROM roles WHERE code = 'MEMBER'`);
    if (memberRole) {
      core.run(
        `INSERT OR IGNORE INTO user_role_scopes (user_id, role_id, org_unit_id) VALUES (?, ?, ?)`,
        [user.id, memberRole.id, primaryOrgUnitId]
      );
    }
  }

  const tempNo = generateCode('SRS-TMP', 6);
  const tInfo = core.run(
    `INSERT INTO temporary_members (
      temp_member_no, user_id, full_name, father_or_husband_name, dob, gender, mobile, email, photo_url,
      address, state_unit_id, district_unit_id, assembly_unit_id, mandal_unit_id, ward_unit_id, pincode,
      requested_type, declaration_accepted, otp_verified, otp_verified_at, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 'TEMPORARY')`,
    [
      tempNo, user.id, b.full_name.trim(), b.father_or_husband_name.trim(), b.dob, b.gender || null,
      mobile, b.email || null, b.photo_url || null, b.address.trim(),
      finalStateId, finalDistId,
      finalAsmId,
      finalMandalId,
      finalWardId,
      String(b.pincode).trim(), b.requested_type || 'ORDINARY', otpRow.verified_at,
    ]
  );
  const tempId = Number(tInfo.lastInsertRowid);

  // Record granular DPDP consents
  const channels = [
    ['AI_VOICE_CALL', b.consent_ai_call ? 1 : 0, b.consent_ai_call ? 0 : 1],
    ['WHATSAPP', b.consent_whatsapp !== false ? 1 : 0, 0],
    ['SMS', 1, 0],
    ['PUBLIC_PHONE_DISPLAY', b.consent_public_phone ? 1 : 0, 0],
  ];
  for (const [ch, granted, dnc] of channels) {
    core.run(
      `INSERT INTO member_consents (user_id, mobile, consent_channel, is_granted, is_dnc, source)
       VALUES (?, ?, ?, ?, ?, 'REGISTRATION')
       ON CONFLICT(mobile, consent_channel) DO UPDATE SET is_granted = excluded.is_granted, is_dnc = excluded.is_dnc, updated_at = datetime('now')`,
      [user.id, mobile, ch, granted, dnc]
    );
  }

  // Issue Temporary Digital ID Card (distinct amber/slate design)
  const qrToken = generateToken(16);
  const snapshot = `${distUnit.name_hi} (${stateUnit.name_en})`;
  core.run(
    `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, holder_name, designation_snapshot, org_unit_snapshot, photo_url, design_variant)
     VALUES ('TEMP_ID_CARD', ?, ?, 'TEMPORARY', ?, ?, 'Temporary Member / अस्थायी सदस्य', ?, ?, 'TEMPORARY_AMBER')`,
    [tempNo, qrToken, tempId, b.full_name.trim(), snapshot, b.photo_url || null]
  );

  core.run(
    `INSERT INTO membership_status_history (member_tier, member_record_id, from_status, to_status, action_type, remarks, actor_user_id)
     VALUES ('TEMPORARY', ?, NULL, 'TEMPORARY', 'APPLY', 'Open OTP-verified Temporary Membership submitted (Pending Head Office Final Approval)', ?)`,
    [tempId, user.id]
  );

  logAudit({ req, actor: { id: user.id, full_name: b.full_name, primary_role: 'MEMBER' }, action: 'CREATE', moduleName: 'MEMBERSHIP', entityType: 'temporary_members', entityId: tempId, after: { temp_member_no: tempNo, mobile } });

  const { token, jti, exp } = signToken({ sub: user.id });
  core.run(
    `INSERT INTO user_sessions (user_id, token_jti, platform, expires_at) VALUES (?, ?, 'WEB', ?)`,
    [user.id, jti, new Date(exp * 1000).toISOString()]
  );

  res.status(201).json({
    success: true,
    tempMemberNo: tempNo,
    qrToken,
    status: 'TEMPORARY / PENDING APPROVAL',
    token,
    user: getUserWithScopes(user.id),
  });
});

// POST /api/v1/auth/login (Mobile/Email + Password)
router.post('/login', (req, res) => {
  const identifier = String(req.body.identifier || req.body.mobile || '').trim();
  const password = String(req.body.password || '');
  if (!identifier || !password) {
    return res.status(400).json({ error: 'ID and Password are required. / ID और पासवर्ड दर्ज करना अनिवार्य है।' });
  }
  const cleanM = cleanMobile(identifier);

  const user = core.get(
    `SELECT * FROM users WHERE (mobile = ? OR lower(email) = lower(?)) AND is_active = 1`,
    [cleanM || identifier, identifier]
  );
  if (!user || !verifyPassword(password, user.password_hash)) {
    core.run(
      `INSERT INTO login_history (user_id, mobile_attempted, auth_method, status, ip_address, user_agent) VALUES (?, ?, 'PASSWORD', 'FAILED', ?, ?)`,
      [user?.id || null, identifier, req.socket?.remoteAddress || 'local', req.headers['user-agent'] || '']
    );
    return res.status(401).json({ error: 'Invalid credentials / मोबाइल या पासवर्ड गलत है' });
  }

  const { token, jti, exp } = signToken({ sub: user.id });
  core.run(
    `INSERT INTO user_sessions (user_id, token_jti, platform, expires_at) VALUES (?, ?, ?, ?)`,
    [user.id, jti, String(req.body.platform || 'WEB').toUpperCase(), new Date(exp * 1000).toISOString()]
  );
  core.run(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`, [user.id]);
  core.run(
    `INSERT INTO login_history (user_id, mobile_attempted, auth_method, status, ip_address, user_agent) VALUES (?, ?, 'PASSWORD', 'SUCCESS', ?, ?)`,
    [user.id, user.mobile, req.socket?.remoteAddress || 'local', req.headers['user-agent'] || '']
  );

  res.json({ token, user: getUserWithScopes(user.id) });
});

// POST /api/v1/auth/logout
router.post('/logout', ensureAuth, (req, res) => {
  core.run(`UPDATE user_sessions SET revoked_at = datetime('now') WHERE token_jti = ?`, [req.tokenJti]);
  res.json({ success: true });
});

// GET /api/v1/auth/me
router.get('/me', ensureAuth, (req, res) => {
  const tempRecord = core.get('SELECT * FROM temporary_members WHERE user_id = ? OR mobile = ?', [req.user.id, req.user.mobile]);
  const finalRecord = core.get('SELECT * FROM final_members WHERE user_id = ? OR mobile = ?', [req.user.id, req.user.mobile]);
  const myCards = core.all(
    `SELECT * FROM digital_cards WHERE (member_tier = 'FINAL' AND member_record_id = ?) OR (member_tier = 'TEMPORARY' AND member_record_id = ?) ORDER BY issued_at DESC`,
    [finalRecord?.id || -1, tempRecord?.id || -1]
  );
  const myConsents = core.all('SELECT * FROM member_consents WHERE mobile = ?', [req.user.mobile]);
  res.json({ user: req.user, temporaryMember: tempRecord || null, finalMember: finalRecord || null, cards: myCards, consents: myConsents });
});

// GET /api/v1/auth/login-history
router.get('/login-history', ensureAuth, (req, res) => {
  const rows = req.user.roles.some((r) => ['SUPER_ADMIN', 'NATIONAL_ADMIN'].includes(r))
    ? core.all(`SELECT lh.*, u.full_name FROM login_history lh LEFT JOIN users u ON u.id = lh.user_id ORDER BY lh.id DESC LIMIT 100`)
    : core.all(`SELECT * FROM login_history WHERE user_id = ? ORDER BY id DESC LIMIT 30`, [req.user.id]);
  res.json({ history: rows });
});

module.exports = router;
