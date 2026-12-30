const express = require('express');
const QRCode = require('qrcode');
const { core } = require('../db');
const { ensureAuth, requireRoles } = require('../middleware/auth');
const { generateCertificateOrLetterPdf } = require('../utils/exporters');

const router = express.Router();

// GET /api/v1/cards (Admin list of all issued Digital ID Cards & Certificates)
router.get('/', ensureAuth, requireRoles('SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN'), (req, res) => {
  const rows = core.all('SELECT * FROM digital_cards ORDER BY id DESC LIMIT 200');
  res.json({ cards: rows });
});

// GET /api/v1/cards/qr/:token (Generate crisp PNG QR data URL for any token)
router.get('/qr/:token', async (req, res) => {
  const baseUrl = process.env.PUBLIC_WEB_URL || 'http://localhost:3000';
  const verifyUrl = `${baseUrl}/verify/${req.params.token}`;
  const dataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    color: { dark: '#0F1E3D', light: '#FFFFFF' },
  });
  res.json({ verifyUrl, dataUrl });
});

// GET /api/v1/cards/verify/:qrToken (PUBLIC QR Verification for ID Cards & Appointments!)
router.get('/verify/:qrToken', (req, res) => {
  const token = String(req.params.qrToken || '').trim();
  const card = core.get('SELECT * FROM digital_cards WHERE qr_token = ?', [token]);
  if (card) {
    return res.json({
      valid: !card.is_revoked,
      kind: card.card_type,
      number: card.card_number,
      holderName: card.holder_name,
      designation: card.designation_snapshot,
      orgUnit: card.org_unit_snapshot,
      memberTier: card.member_tier,
      designVariant: card.design_variant,
      issuedAt: card.issued_at,
      validUntil: card.valid_until,
      isRevoked: Boolean(card.is_revoked),
      revokedReason: card.revoked_reason,
    });
  }

  const appt = core.get(
    `SELECT a.*, pm.name_en AS pos_en, pm.name_hi AS pos_hi, ou.name_en AS unit_en, ou.name_hi AS unit_hi
     FROM appointments a
     JOIN positions_master pm ON pm.id = a.position_id
     JOIN org_units ou ON ou.id = a.org_unit_id
     WHERE a.qr_token = ?`,
    [token]
  );
  if (appt) {
    return res.json({
      valid: appt.status === 'ACTIVE',
      kind: 'APPOINTMENT_LETTER',
      number: appt.appointment_no,
      holderName: appt.holder_name,
      designation: `${appt.pos_hi} / ${appt.pos_en}`,
      orgUnit: `${appt.unit_hi} (${appt.unit_en})`,
      issuedAt: appt.appointment_date,
      validUntil: appt.tenure_end,
      status: appt.status,
      isRevoked: appt.status !== 'ACTIVE',
    });
  }

  res.status(404).json({ valid: false, error: 'Invalid QR code / अमान्य QR कोड' });
});

// GET /api/v1/cards/:id/certificate-pdf (Download Final Membership Certificate or Appointment Letter PDF)
router.get('/:id/certificate-pdf', async (req, res) => {
  const card = core.get('SELECT * FROM digital_cards WHERE id = ?', [Number(req.params.id)]);
  if (!card) return res.status(404).json({ error: 'Card not found' });
  const baseUrl = process.env.PUBLIC_WEB_URL || 'http://localhost:3000';
  await generateCertificateOrLetterPdf(res, {
    filename: `${card.card_number}.pdf`,
    kind: card.card_type,
    number: card.card_number,
    name: card.holder_name,
    roleOrTier: card.designation_snapshot || card.member_tier,
    orgUnit: card.org_unit_snapshot,
    issueDate: String(card.issued_at).slice(0, 10),
    validUntil: card.valid_until || 'Lifetime / Active',
    qrUrl: `${baseUrl}/verify/${card.qr_token}`,
    extraLines: [
      `Verification Code: ${card.card_number}`,
      card.member_tier === 'FINAL'
        ? 'Approved by National Head Office, Shiv Rashtra Sena'
        : 'Authorized Official Digital Record',
    ],
  });
});

module.exports = router;
