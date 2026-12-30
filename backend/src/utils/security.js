const crypto = require('node:crypto');

const SECRET = process.env.JWT_SECRET || 'srs-dev-secret-change-in-production-2026';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(`${SECRET}:${otp}`).digest('hex');
}

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function signToken(payload, expiresInSeconds = 60 * 60 * 24 * 7) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const jti = crypto.randomUUID().replace(/-/g, '');
  const body = b64url(JSON.stringify({ ...payload, jti, iat: now, exp: now + expiresInSeconds }));
  const signature = crypto
    .createHmac('sha256', SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return { token: `${header}.${body}.${signature}`, jti, exp: now + expiresInSeconds };
}

function verifyToken(token) {
  try {
    const parts = (token || '').split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto
      .createHmac('sha256', SECRET)
      .update(`${header}.${body}`)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function generateCode(prefix, len = 6) {
  const rand = crypto.randomBytes(len).toString('hex').toUpperCase().slice(0, len);
  const yr = new Date().getFullYear();
  return `${prefix}-${yr}-${rand}`;
}

function generateToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString('base64url');
}

module.exports = {
  hashPassword,
  verifyPassword,
  hashOtp,
  signToken,
  verifyToken,
  generateCode,
  generateToken,
};
