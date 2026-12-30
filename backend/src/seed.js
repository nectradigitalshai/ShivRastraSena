const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { core, civic, election, UPLOAD_DIR, initDatabases } = require('./db');
const { hashPassword, generateToken } = require('./utils/security');

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function writeSeedPoster(filename, titleHi, titleEn, subtitle, bg1, bg2) {
  const full = path.join(UPLOAD_DIR, filename);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="960" height="540" fill="url(#g)"/>
    <circle cx="840" cy="110" r="145" fill="#F59E0B" opacity="0.16"/>
    <circle cx="110" cy="460" r="185" fill="#EA580C" opacity="0.18"/>
    <rect x="40" y="40" width="880" height="460" rx="18" fill="none" stroke="#E2BB80" stroke-width="2" opacity="0.5"/>
    <text x="80" y="128" fill="#F5D696" font-family="Segoe UI, sans-serif" font-size="22" font-weight="700" letter-spacing="2.5">SHIV RASHTRA SENA  |  शिव राष्ट्र सेना</text>
    <text x="80" y="242" fill="#FFFFFF" font-family="Nirmala UI, Segoe UI, sans-serif" font-size="46" font-weight="700">${escapeXml(titleHi)}</text>
    <text x="80" y="302" fill="#FEF3C7" font-family="Segoe UI, sans-serif" font-size="28" font-weight="600">${escapeXml(titleEn)}</text>
    <text x="80" y="370" fill="#FDE68A" font-family="Nirmala UI, Segoe UI, sans-serif" font-size="22">${escapeXml(subtitle)}</text>
    <text x="80" y="454" fill="#E2CFAF" font-family="Segoe UI, sans-serif" font-size="16" letter-spacing="1">ONE ORGANIZATION • ONE DIGITAL PLATFORM • CENTRAL MEDIA ARCHIVE</text>
  </svg>`;
  fs.writeFileSync(full, svg, 'utf8');
  return crypto.createHash('sha256').update(svg).digest('hex');
}

function seedIfEmpty() {
  const existing = core.get('SELECT COUNT(*) AS c FROM org_levels');
  if (existing && existing.c > 0) return;

  console.log('[SEED] Populating Shiv Rashtra Sena databases...');

  // 1. Dynamic Org Levels
  const levels = [
    ['NATIONAL', 'National Organization', 'राष्ट्रीय संगठन', 1],
    ['STATE', 'State Organization', 'प्रदेश संगठन', 2],
    ['DISTRICT', 'District Organization', 'जिला संगठन', 3],
    ['ASSEMBLY', 'Assembly Organization', 'विधानसभा संगठन', 4],
    ['MANDAL', 'Mandal Organization', 'मंडल संगठन', 5],
    ['WARD', 'Ward Organization', 'वार्ड संगठन', 6],
    ['GRAM_PANCHAYAT', 'Gram Panchayat Organization', 'ग्राम पंचायत संगठन', 7],
  ];
  const levelIds = {};
  for (const [code, en, hi, rank] of levels) {
    const r = core.run(`INSERT INTO org_levels (code, name_en, name_hi, rank_order) VALUES (?, ?, ?, ?)`, [code, en, hi, rank]);
    levelIds[code] = Number(r.lastInsertRowid);
  }

  // 2. Org Units Hierarchy (India -> UP/Bihar/MH -> Deoria/Gorakhpur/Varanasi/Lucknow -> Assemblies -> Mandals -> Wards/GP)
  const addUnit = (levelCode, parentId, code, en, hi, pincode = null, phone = null) => {
    const r = core.run(
      `INSERT INTO org_units (level_id, parent_id, code, name_en, name_hi, materialized_path, pincode, contact_phone)
       VALUES (?, ?, ?, ?, ?, '/tmp/', ?, ?)`,
      [levelIds[levelCode], parentId, code, en, hi, pincode, phone]
    );
    const id = Number(r.lastInsertRowid);
    const pPath = parentId ? core.get('SELECT materialized_path FROM org_units WHERE id = ?', [parentId]).materialized_path : '/';
    core.run('UPDATE org_units SET materialized_path = ? WHERE id = ?', [`${pPath}${id}/`, id]);
    return id;
  };

  const uIndia = addUnit('NATIONAL', null, 'IN', 'India (National HQ)', 'भारत (राष्ट्रीय मुख्यालय)', '110001', '+91-11-4000-0001');
  const uUP = addUnit('STATE', uIndia, 'IN-UP', 'Uttar Pradesh', 'उत्तर प्रदेश', '226001', '+91-522-4000-0101');
  const uBR = addUnit('STATE', uIndia, 'IN-BR', 'Bihar', 'बिहार', '800001', '+91-612-4000-0201');
  const uMH = addUnit('STATE', uIndia, 'IN-MH', 'Maharashtra', 'महाराष्ट्र', '400001', '+91-22-4000-0301');

  const uDeoria = addUnit('DISTRICT', uUP, 'IN-UP-DEO', 'Deoria', 'देवरिया', '274001', '+91-5568-220101');
  const uGorakhpur = addUnit('DISTRICT', uUP, 'IN-UP-GKP', 'Gorakhpur', 'गोरखपुर', '273001', '+91-551-220202');
  const uVaranasi = addUnit('DISTRICT', uUP, 'IN-UP-VNS', 'Varanasi', 'वाराणसी', '221001', '+91-542-220303');
  const uLucknow = addUnit('DISTRICT', uUP, 'IN-UP-LKO', 'Lucknow', 'लखनऊ', '226001', '+91-522-220404');
  const uPatna = addUnit('DISTRICT', uBR, 'IN-BR-PAT', 'Patna', 'पटना', '800001');
  addUnit('DISTRICT', uMH, 'IN-MH-MUM', 'Mumbai Suburban', 'मुंबई उपनगर', '400050');

  const uDeoSadar = addUnit('ASSEMBLY', uDeoria, 'IN-UP-DEO-SAD', 'Deoria Sadar', 'देवरिया सदर', '274001');
  const uRudrapur = addUnit('ASSEMBLY', uDeoria, 'IN-UP-DEO-RUD', 'Rudrapur', 'रुद्रपुर', '274204');
  const uPathardeva = addUnit('ASSEMBLY', uDeoria, 'IN-UP-DEO-PAT', 'Pathardeva', 'पथरदेवा', '274404');
  const uGkpUrban = addUnit('ASSEMBLY', uGorakhpur, 'IN-UP-GKP-URB', 'Gorakhpur Urban', 'गोरखपुर शहर', '273001');
  const uVnsCantt = addUnit('ASSEMBLY', uVaranasi, 'IN-UP-VNS-CNT', 'Varanasi Cantt', 'वाराणसी कैंट', '221002');
  const uLkoEast = addUnit('ASSEMBLY', uLucknow, 'IN-UP-LKO-EST', 'Lucknow East', 'लखनऊ पूर्व', '226010');
  addUnit('ASSEMBLY', uPatna, 'IN-BR-PAT-SAD', 'Patna Sahib', 'पटना साहिब', '800008');

  const uMndDeoCity = addUnit('MANDAL', uDeoSadar, 'IN-UP-DEO-SAD-M1', 'Deoria City Mandal', 'देवरिया नगर मंडल', '274001');
  const uMndBaitalpur = addUnit('MANDAL', uDeoSadar, 'IN-UP-DEO-SAD-M2', 'Baitalpur Mandal', 'बैतालपुर मंडल', '274201');
  const uMndGkpNorth = addUnit('MANDAL', uGkpUrban, 'IN-UP-GKP-URB-M1', 'Golghar Mandal', 'गोलघर मंडल', '273001');
  const uMndLkoIndira = addUnit('MANDAL', uLkoEast, 'IN-UP-LKO-EST-M1', 'Indira Nagar Mandal', 'इंदिरा नगर मंडल', '226016');

  const uWard1 = addUnit('WARD', uMndDeoCity, 'IN-UP-DEO-W1', 'Ward 01 - Civil Lines', 'वार्ड 01 - सिविल लाइन्स', '274001');
  const uWard2 = addUnit('WARD', uMndDeoCity, 'IN-UP-DEO-W2', 'Ward 02 - Raghav Nagar', 'वार्ड 02 - राघव नगर', '274001');
  const uGP1 = addUnit('GRAM_PANCHAYAT', uMndBaitalpur, 'IN-UP-DEO-GP1', 'Baitalpur Gram Panchayat', 'बैतालपुर ग्राम पंचायत', '274201');
  const uWardGkp = addUnit('WARD', uMndGkpNorth, 'IN-UP-GKP-W1', 'Ward 12 - Golghar', 'वार्ड 12 - गोलघर', '273001');
  addUnit('WARD', uMndLkoIndira, 'IN-UP-LKO-W1', 'Ward 08 - Indira Nagar', 'वार्ड 08 - इंदिरा नगर', '226016');
  addUnit('WARD', uVnsCantt, 'IN-UP-VNS-W1', 'Ward 05 - Lanka', 'वार्ड 05 - लंका', '221005');

  // 3. Roles
  const roles = [
    ['SUPER_ADMIN', 'Super Admin', 'सुपर एडमिन', null, '{"all":true}'],
    ['NATIONAL_ADMIN', 'National Admin', 'राष्ट्रीय एडमिन', 'NATIONAL', '{"national":true,"final_approval":true}'],
    ['STATE_ADMIN', 'State Admin', 'प्रदेश एडमिन', 'STATE', '{"state":true}'],
    ['DISTRICT_ADMIN', 'District Admin', 'जिला एडमिन', 'DISTRICT', '{"district":true}'],
    ['ASSEMBLY_ADMIN', 'Assembly Admin', 'विधानसभा एडमिन', 'ASSEMBLY', '{"assembly":true}'],
    ['MANDAL_ADMIN', 'Mandal Admin', 'मंडल एडमिन', 'MANDAL', '{"mandal":true}'],
    ['WARD_ADMIN', 'Ward Admin', 'वार्ड एडमिन', 'WARD', '{"ward":true}'],
    ['MEDIA_INCHARGE', 'Media Incharge', 'मीडिया प्रभारी', 'DISTRICT', '{"media_upload":true,"news_draft":true}'],
    ['MEMBER', 'Member', 'सदस्य / कार्यकर्ता', null, '{"member_self":true}'],
  ];
  const roleIds = {};
  for (const [code, en, hi, scope, perms] of roles) {
    const r = core.run(`INSERT INTO roles (code, name_en, name_hi, scope_level_code, permissions_json) VALUES (?, ?, ?, ?, ?)`, [code, en, hi, scope, perms]);
    roleIds[code] = Number(r.lastInsertRowid);
  }

  // 4. Demo Users (Admins + Members)
  const addUser = (name, mobile, email, password, unitId, tier, roleCode, scopeUnitId) => {
    const r = core.run(
      `INSERT INTO users (uuid, full_name, mobile, email, password_hash, primary_org_unit_id, member_tier, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [crypto.randomUUID(), name, mobile, email, hashPassword(password), unitId, tier]
    );
    const uid = Number(r.lastInsertRowid);
    core.run(`INSERT INTO user_role_scopes (user_id, role_id, org_unit_id) VALUES (?, ?, ?)`, [uid, roleIds[roleCode], scopeUnitId]);
    return uid;
  };

  const uidSuper = addUser('Super Administrator', '9000000001', 'super@shivrashtrasena.org', 'Admin@123', uIndia, 'FINAL', 'SUPER_ADMIN', null);
  const uidNational = addUser('धर्मेंद्र जायसवाल (Dharmendra Jaiswal)', '9000000002', 'national@shivrashtrasena.org', 'National@123', uIndia, 'FINAL', 'NATIONAL_ADMIN', uIndia);
  const uidState = addUser('राजेश तिवारी (Rajesh Tiwari)', '9000000003', 'up@shivrashtrasena.org', 'State@123', uUP, 'FINAL', 'STATE_ADMIN', uUP);
  const uidDistDeo = addUser('आलोक मिश्र (Alok Mishra)', '9000000004', 'deoria@shivrashtrasena.org', 'District@123', uDeoria, 'FINAL', 'DISTRICT_ADMIN', uDeoria);
  const uidMedia = addUser('सौरभ वर्मा (Saurabh Verma)', '9000000005', 'media@shivrashtrasena.org', 'Media@123', uDeoria, 'FINAL', 'MEDIA_INCHARGE', uDeoria);
  const uidMember = addUser('अंकित पांडेय (Ankit Pandey)', '9800000001', 'ankit@example.com', 'Member@123', uWard1, 'FINAL', 'MEMBER', uWard1);

  // 5. Membership Rules
  core.run(`INSERT INTO membership_rules (membership_type, display_name_en, display_name_hi, fee_amount, validity_months, requires_ho_approval) VALUES ('TEMPORARY', 'Temporary Membership', 'अस्थायी सदस्यता', 0, 12, 0)`);
  core.run(`INSERT INTO membership_rules (membership_type, display_name_en, display_name_hi, fee_amount, validity_months, requires_ho_approval) VALUES ('FINAL', 'Final Permanent Membership', 'स्थायी अंतिम सदस्यता', 100, 36, 1)`);

  // 6. Seed Final & Temporary Members + Consents (including DNC sample!)
  const finalSeeds = [
    ['SRS-FIN-UP-2026-00001', uidNational, 'धर्मेंद्र जायसवाल', 'रामप्रसाद जायसवाल', '1984-05-12', '9000000002', uUP, uDeoria, uDeoSadar, uMndDeoCity, uWard1, '274001', 'LIFE', 1, 0, 1],
    ['SRS-FIN-UP-2026-00002', uidState, 'राजेश तिवारी', 'श्यामसुंदर तिवारी', '1986-08-19', '9000000003', uUP, uLucknow, uLkoEast, uMndLkoIndira, null, '226016', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00003', uidDistDeo, 'आलोक मिश्र', 'रमेश मिश्र', '1989-02-14', '9000000004', uUP, uDeoria, uDeoSadar, uMndDeoCity, uWard2, '274001', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00004', uidMedia, 'सौरभ वर्मा', 'सुरेश वर्मा', '1993-11-05', '9000000005', uUP, uDeoria, uDeoSadar, uMndDeoCity, uWard1, '274001', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00005', uidMember, 'अंकित पांडेय', 'विनोद पांडेय', '1995-07-22', '9800000001', uUP, uDeoria, uDeoSadar, uMndDeoCity, uWard1, '274001', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00006', null, 'विकास यादव', 'महेश यादव', '1991-03-08', '9800000002', uUP, uDeoria, uRudrapur, uMndBaitalpur, uGP1, '274201', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00007', null, 'प्रिया सिंह', 'अशोक सिंह', '1994-09-17', '9800000003', uUP, uDeoria, uDeoSadar, uMndDeoCity, uWard2, '274001', 'FINAL', 0, 1, 1], // DNC sample!
    ['SRS-FIN-UP-2026-00008', null, 'मनोज गुप्ता', 'हरिशंकर गुप्ता', '1988-12-03', '9800000004', uUP, uDeoria, uPathardeva, null, null, '274404', 'FINAL', 1, 0, 0], // WA opt-out sample!
    ['SRS-FIN-UP-2026-00009', null, 'दीपक श्रीवास्तव', 'राजीव श्रीवास्तव', '1990-06-25', '9800000005', uUP, uGorakhpur, uGkpUrban, uMndGkpNorth, uWardGkp, '273001', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00010', null, 'सुनीता राय', 'कमलेश राय', '1992-01-30', '9800000006', uUP, uVaranasi, uVnsCantt, null, null, '221002', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00011', null, 'रवि त्रिपाठी', 'संतोष त्रिपाठी', '1987-04-11', '9800000007', uUP, uDeoria, uDeoSadar, uMndDeoCity, uWard1, '274001', 'FINAL', 1, 0, 1],
    ['SRS-FIN-UP-2026-00012', null, 'अमित दुबे', 'रामनाथ दुबे', '1996-10-09', '9800000008', uUP, uDeoria, uRudrapur, null, null, '274204', 'FINAL', 1, 0, 1],
  ];
  const finalIds = {};
  finalSeeds.forEach(([no, uid, name, father, dob, mob, st, dist, asm, mnd, ward, pin, cat, aiOk, isDnc, waOk], idx) => {
    const certNo = `SRS-CERT-2026-${String(idx + 1).padStart(5, '0')}`;
    const r = core.run(
      `INSERT INTO final_members (
        permanent_member_no, user_id, full_name, father_or_husband_name, dob, mobile, address,
        state_unit_id, district_unit_id, assembly_unit_id, mandal_unit_id, ward_unit_id, pincode,
        membership_category, fee_amount_due, fee_payment_status, fee_receipt_ref, ho_approved_by,
        valid_from, valid_until, status, certificate_no
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 100, 'OFFLINE_VERIFIED', ?, ?, '2026-01-15', '2029-01-15', 'ACTIVE', ?)`,
      [no, uid, name, father, dob, mob, `मुख्य मार्ग, ग्राम/वार्ड क्षेत्र, पिन ${pin}`, st, dist, asm, mnd, ward, pin, cat, `HO-RCPT-${idx + 101}`, uidNational, certNo]
    );
    const fid = Number(r.lastInsertRowid);
    finalIds[mob] = fid;

    const distName = core.get('SELECT name_hi FROM org_units WHERE id = ?', [dist]).name_hi;
    core.run(
      `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, holder_name, designation_snapshot, org_unit_snapshot, design_variant, valid_until, issued_by)
       VALUES ('FINAL_ID_CARD', ?, ?, 'FINAL', ?, ?, 'Final Member / स्थायी सदस्य', ?, 'FINAL_SAFFRON_NAVY', '2029-01-15', ?)`,
      [no, idx === 4 ? 'DEMO-FINAL-QR-ANKIT' : generateToken(14), fid, name, `${distName} (उत्तर प्रदेश)`, uidNational]
    );
    core.run(
      `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, holder_name, designation_snapshot, org_unit_snapshot, design_variant, valid_until, issued_by)
       VALUES ('FINAL_CERTIFICATE', ?, ?, 'FINAL', ?, ?, 'Permanent Membership Certificate', ?, 'CERTIFICATE_GOLD', '2029-01-15', ?)`,
      [certNo, generateToken(14), fid, name, `${distName} (उत्तर प्रदेश)`, uidNational]
    );

    core.run(`INSERT INTO member_consents (user_id, mobile, consent_channel, is_granted, is_dnc, source) VALUES (?, ?, 'AI_VOICE_CALL', ?, ?, 'REGISTRATION')`, [uid, mob, aiOk, isDnc]);
    core.run(`INSERT INTO member_consents (user_id, mobile, consent_channel, is_granted, is_dnc, source) VALUES (?, ?, 'WHATSAPP', ?, 0, 'REGISTRATION')`, [uid, mob, waOk]);
    core.run(`INSERT INTO member_consents (user_id, mobile, consent_channel, is_granted, is_dnc, source) VALUES (?, ?, 'SMS', 1, 0, 'REGISTRATION')`, [uid, mob]);
  });

  // Temporary Members awaiting Head Office Final Approval
  const tempSeeds = [
    ['SRS-TMP-2026-000101', 'संदीप चौहान', 'रामप्रताप चौहान', '1997-05-11', '9700000001', uUP, uDeoria, uDeoSadar, uMndDeoCity, uWard1, '274001', 'TEMPORARY'],
    ['SRS-TMP-2026-000102', 'नेहा शर्मा', 'विजय शर्मा', '1998-08-21', '9700000002', uUP, uDeoria, uRudrapur, null, null, '274204', 'UNDER_REVIEW'],
    ['SRS-TMP-2026-000103', 'राहुल कश्यप', 'शिवकुमार कश्यप', '1996-12-19', '9700000003', uUP, uGorakhpur, uGkpUrban, uMndGkpNorth, uWardGkp, '273001', 'FEE_PENDING'],
    ['SRS-TMP-2026-000104', 'पूजा मौर्य', 'रामबली मौर्य', '1999-02-04', '9700000004', uUP, uLucknow, uLkoEast, null, null, '226010', 'PENDING_APPROVAL'],
    ['SRS-TMP-2026-000105', 'विवेक पटेल', 'दिनेश पटेल', '1994-06-14', '9700000005', uUP, uVaranasi, uVnsCantt, null, null, '221002', 'CORRECTION_REQUESTED'],
  ];
  tempSeeds.forEach(([no, name, father, dob, mob, st, dist, asm, mnd, ward, pin, status], idx) => {
    const r = core.run(
      `INSERT INTO temporary_members (
        temp_member_no, full_name, father_or_husband_name, dob, mobile, address,
        state_unit_id, district_unit_id, assembly_unit_id, mandal_unit_id, ward_unit_id, pincode,
        requested_type, declaration_accepted, otp_verified, otp_verified_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ORDINARY', 1, 1, datetime('now'), ?)`,
      [no, name, father, dob, mob, `वार्ड/मोहल्ला क्षेत्र, पिन ${pin}`, st, dist, asm, mnd, ward, pin, status]
    );
    const tid = Number(r.lastInsertRowid);
    const distName = core.get('SELECT name_hi FROM org_units WHERE id = ?', [dist]).name_hi;
    core.run(
      `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, holder_name, designation_snapshot, org_unit_snapshot, design_variant)
       VALUES ('TEMP_ID_CARD', ?, ?, 'TEMPORARY', ?, ?, 'Temporary Member / अस्थायी सदस्य', ?, 'TEMPORARY_AMBER')`,
      [no, idx === 0 ? 'DEMO-TEMP-QR-SANDEEP' : generateToken(14), tid, name, `${distName} (उत्तर प्रदेश)`]
    );
    core.run(`INSERT INTO member_consents (mobile, consent_channel, is_granted, is_dnc, source) VALUES (?, 'AI_VOICE_CALL', 1, 0, 'REGISTRATION')`, [mob]);
    core.run(`INSERT INTO member_consents (mobile, consent_channel, is_granted, is_dnc, source) VALUES (?, 'WHATSAPP', 1, 0, 'REGISTRATION')`, [mob]);
  });

  // 7. Positions Master (All 18 SRS Section 9 positions!)
  const positions = [
    ['NATIONAL_PRESIDENT', 'National President', 'राष्ट्रीय अध्यक्ष', 'NATIONAL', 1, 1],
    ['NATIONAL_VP', 'National Vice President', 'राष्ट्रीय उपाध्यक्ष', 'NATIONAL', 4, 2],
    ['NATIONAL_GEN_SEC', 'National General Secretary', 'राष्ट्रीय महामंत्री', 'NATIONAL', 2, 3],
    ['NATIONAL_MINISTER', 'National Minister', 'राष्ट्रीय मंत्री', 'NATIONAL', 4, 4],
    ['NATIONAL_SECRETARY', 'National Secretary', 'राष्ट्रीय सचिव', 'NATIONAL', 4, 5],
    ['STATE_PRESIDENT', 'State President', 'प्रदेश अध्यक्ष', 'STATE', 1, 10],
    ['STATE_VP', 'State Vice President', 'प्रदेश उपाध्यक्ष', 'STATE', 3, 11],
    ['STATE_GEN_SEC', 'State General Secretary', 'प्रदेश महामंत्री', 'STATE', 2, 12],
    ['STATE_MINISTER', 'State Minister', 'प्रदेश मंत्री', 'STATE', 3, 13],
    ['DISTRICT_PRESIDENT', 'District President', 'जिलाध्यक्ष', 'DISTRICT', 1, 20],
    ['DISTRICT_VP', 'District Vice President', 'जिला उपाध्यक्ष', 'DISTRICT', 1, 21],
    ['DISTRICT_GEN_SEC', 'District General Secretary', 'जिला महामंत्री', 'DISTRICT', 1, 22],
    ['DISTRICT_MINISTER', 'District Minister', 'जिला मंत्री', 'DISTRICT', 1, 23],
    ['DISTRICT_SECRETARY', 'District Secretary', 'जिला सचिव', 'DISTRICT', 1, 24],
    ['ASSEMBLY_PRESIDENT', 'Assembly President', 'विधानसभा अध्यक्ष', 'ASSEMBLY', 1, 30],
    ['MANDAL_PRESIDENT', 'Mandal President', 'मंडल अध्यक्ष', 'MANDAL', 1, 40],
    ['WARD_PRESIDENT', 'Ward President', 'वार्ड अध्यक्ष', 'WARD', 1, 50],
    ['GP_PRESIDENT', 'Gram Panchayat President', 'ग्राम पंचायत अध्यक्ष', 'GRAM_PANCHAYAT', 1, 60],
  ];
  const posIds = {};
  for (const [code, en, hi, lv, cnt, sort] of positions) {
    const r = core.run(
      `INSERT INTO positions_master (code, name_en, name_hi, level_id, default_seat_count, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
      [code, en, hi, levelIds[lv], cnt, sort]
    );
    posIds[code] = Number(r.lastInsertRowid);
  }

  // 8. Seat Allocations & Appointments (Exact SRS Sec 10 Deoria example + National/UP/GKP!)
  const allocSeat = (unitId, posCode, count = 1) => {
    const r = core.run(`INSERT INTO position_allocations (org_unit_id, position_id, approved_count) VALUES (?, ?, ?)`, [unitId, posIds[posCode], count]);
    return Number(r.lastInsertRowid);
  };
  const appoint = (allocId, unitId, posCode, slot, mobile, name, showPhone = 1, qrOverride = null) => {
    const no = `SRS-APT-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const qr = qrOverride || generateToken(14);
    const fid = finalIds[mobile] || null;
    const r = core.run(
      `INSERT INTO appointments (appointment_no, allocation_id, seat_slot_no, org_unit_id, position_id, final_member_id, holder_name, holder_mobile, show_phone_publicly, appointed_by, appointment_date, tenure_start, tenure_end, qr_token, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-01-20', '2026-01-20', '2029-01-19', ?, 'ACTIVE')`,
      [no, allocId, slot, unitId, posIds[posCode], fid, name, mobile, showPhone, uidSuper, qr]
    );
    const pos = core.get('SELECT name_en, name_hi FROM positions_master WHERE id = ?', [posIds[posCode]]);
    const ou = core.get('SELECT name_en, name_hi FROM org_units WHERE id = ?', [unitId]);
    core.run(
      `INSERT INTO digital_cards (card_type, card_number, qr_token, member_tier, member_record_id, appointment_id, holder_name, designation_snapshot, org_unit_snapshot, design_variant, valid_until, issued_by)
       VALUES ('APPOINTMENT_LETTER', ?, ?, 'FINAL', ?, ?, ?, ?, ?, 'APPOINTMENT_OFFICIAL', '2029-01-19', ?)`,
      [no, qr, fid, Number(r.lastInsertRowid), name, `${pos.name_hi} / ${pos.name_en}`, `${ou.name_hi} (${ou.name_en})`, uidSuper]
    );
  };

  // National & UP
  appoint(allocSeat(uIndia, 'NATIONAL_PRESIDENT', 1), uIndia, 'NATIONAL_PRESIDENT', 1, '9000000002', 'धर्मेंद्र जायसवाल', 1, 'DEMO-APT-QR-NATPRES');
  allocSeat(uIndia, 'NATIONAL_GEN_SEC', 2);
  appoint(allocSeat(uUP, 'STATE_PRESIDENT', 1), uUP, 'STATE_PRESIDENT', 1, '9000000003', 'राजेश तिवारी', 1);
  allocSeat(uUP, 'STATE_GEN_SEC', 2);

  // Deoria exact vacancy example from SRS Sec 10!
  appoint(allocSeat(uDeoria, 'DISTRICT_PRESIDENT', 1), uDeoria, 'DISTRICT_PRESIDENT', 1, '9000000004', 'आलोक मिश्र', 1);
  appoint(allocSeat(uDeoria, 'DISTRICT_VP', 1), uDeoria, 'DISTRICT_VP', 1, '9800000002', 'विकास यादव', 1);
  const aDeoGS = allocSeat(uDeoria, 'DISTRICT_GEN_SEC', 1); // VACANT!
  appoint(allocSeat(uDeoria, 'DISTRICT_MINISTER', 1), uDeoria, 'DISTRICT_MINISTER', 1, '9800000001', 'अंकित पांडेय', 1);
  allocSeat(uDeoria, 'DISTRICT_SECRETARY', 1); // VACANT!
  allocSeat(uDeoSadar, 'ASSEMBLY_PRESIDENT', 1); // VACANT!
  appoint(allocSeat(uMndDeoCity, 'MANDAL_PRESIDENT', 1), uMndDeoCity, 'MANDAL_PRESIDENT', 1, '9800000007', 'रवि त्रिपाठी', 0);
  allocSeat(uWard1, 'WARD_PRESIDENT', 1); // VACANT!

  // Gorakhpur & Varanasi & Lucknow
  appoint(allocSeat(uGorakhpur, 'DISTRICT_PRESIDENT', 1), uGorakhpur, 'DISTRICT_PRESIDENT', 1, '9800000005', 'दीपक श्रीवास्तव', 1);
  allocSeat(uGorakhpur, 'DISTRICT_GEN_SEC', 1);
  appoint(allocSeat(uVaranasi, 'DISTRICT_PRESIDENT', 1), uVaranasi, 'DISTRICT_PRESIDENT', 1, '9800000006', 'सुनीता राय', 1);
  allocSeat(uLucknow, 'DISTRICT_PRESIDENT', 1);

  // Seed one pending appointment application for Deoria General Secretary
  core.run(
    `INSERT INTO appointment_applications (application_no, allocation_id, applicant_user_id, final_member_id, statement_of_purpose, experience_summary, status)
     VALUES ('SRS-APP-2026-0001', ?, ?, ?, 'जनपद देवरिया में संगठन के विस्तार व युवाओं को जोड़ने हेतु सेवा देने का संकल्प।', '5 वर्षों से सक्रिय कार्यकर्ता', 'PENDING')`,
    [aDeoGS, uidMember, finalIds['9800000001']]
  );

  // 9. Events (Including Flagship 25 Dec Deoria Meeting!)
  const ev1Hash = writeSeedPoster('event-deoria-meeting.svg', 'देवरिया संगठनात्मक बैठक', 'Deoria Organizational Meeting', '25 दिसंबर • प्रातः 11:00 बजे • सिविल लाइन्स सभागार, देवरिया', '#3A070E', '#9A3412');
  const ev2Hash = writeSeedPoster('event-gorakhpur-blood.svg', 'रक्तदान एवं स्वास्थ्य शिविर', 'Blood Donation & Medical Camp', '30 दिसंबर • प्रातः 09:30 बजे • गोलघर सामुदायिक केंद्र, गोरखपुर', '#4A0B13', '#B91C1C');
  const ev3Hash = writeSeedPoster('event-lucknow-sammelan.svg', 'युवा राष्ट्र निर्माण सम्मेलन', 'Youth Nation Building Summit', '05 जनवरी • प्रातः 10:30 बजे • इंदिरा गांधी प्रतिष्ठान, लखनऊ', '#31050A', '#B45309');

  const ev1 = Number(core.run(
    `INSERT INTO events (event_code, title_en, title_hi, objective, event_type, org_unit_id, state_unit_id, district_unit_id, assembly_unit_id, event_date, start_time, end_time, venue_name, venue_address, google_maps_url, organizer_name, chief_guest, special_guests, poster_url, checkin_qr_token, status)
     VALUES ('SRS-EVT-DEO-2026-001', 'Deoria District Organizational Meeting', '25 दिसंबर — जिला देवरिया संगठनात्मक बैठक', 'देवरिया जनपद के सभी कार्यकर्ताओं एवं पदाधिकारियों के साथ संगठनात्मक विस्तार, सदस्यता अभियान और आगामी सामाजिक कार्यक्रमों पर महत्वपूर्ण बैठक।', 'MEETING', ?, ?, ?, ?, '2026-12-25', '11:00', '15:00', 'टाउन हॉल सभागार, सिविल लाइन्स, देवरिया', 'सिविल लाइन्स, देवरिया, उत्तर प्रदेश 274001', 'https://maps.google.com/?q=Deoria+Civil+Lines+UP', 'जिला कार्यकारिणी देवरिया', 'धर्मेंद्र जायसवाल (राष्ट्रीय अध्यक्ष)', 'राजेश तिवारी (प्रदेश अध्यक्ष), आलोक मिश्र (जिलाध्यक्ष)', '/uploads/event-deoria-meeting.webp', 'DEMO-EVT-QR-DEORIA-25DEC', 'UPCOMING')`,
    [uDeoria, uUP, uDeoria, uDeoSadar]
  ).lastInsertRowid);

  const ev2 = Number(core.run(
    `INSERT INTO events (event_code, title_en, title_hi, objective, event_type, org_unit_id, state_unit_id, district_unit_id, assembly_unit_id, event_date, start_time, end_time, venue_name, venue_address, google_maps_url, organizer_name, chief_guest, poster_url, checkin_qr_token, status)
     VALUES ('SRS-EVT-GKP-2026-002', 'Gorakhpur Blood Donation & Seva Camp', 'गोरखपुर विशाल रक्तदान एवं चिकित्सा सहायता शिविर', 'जरूरतमंद मरीजों के लिए रक्तदान एवं निःशुल्क स्वास्थ्य जांच शिविर।', 'SOCIAL_SERVICE', ?, ?, ?, ?, '2026-12-30', '09:30', '16:00', 'गोलघर सामुदायिक केंद्र, गोरखपुर', 'गोलघर, गोरखपुर, उत्तर प्रदेश 273001', 'https://maps.google.com/?q=Golghar+Gorakhpur', 'जिला इकाई गोरखपुर', 'दीपक श्रीवास्तव', '/uploads/event-gorakhpur-blood.webp', 'DEMO-EVT-QR-GKP-CAMP', 'UPCOMING')`,
    [uGorakhpur, uUP, uGorakhpur, uGkpUrban]
  ).lastInsertRowid);

  const ev3 = Number(core.run(
    `INSERT INTO events (event_code, title_en, title_hi, objective, event_type, org_unit_id, state_unit_id, district_unit_id, assembly_unit_id, event_date, start_time, end_time, venue_name, venue_address, google_maps_url, organizer_name, chief_guest, poster_url, checkin_qr_token, status)
     VALUES ('SRS-EVT-LKO-2027-003', 'Youth Nation Building Summit', 'युवा राष्ट्र निर्माण सम्मेलन — लखनऊ', 'उत्तर प्रदेश के युवाओं को राष्ट्र निर्माण, सामाजिक सेवा और डिजिटल संगठन अभियान से जोड़ने हेतु राज्य स्तरीय सम्मेलन।', 'CONFERENCE', ?, ?, ?, ?, '2027-01-05', '10:30', '17:00', 'इंदिरा गांधी प्रतिष्ठान, गोमती नगर, लखनऊ', 'गोमती नगर, लखनऊ, उत्तर प्रदेश 226010', 'https://maps.google.com/?q=Indira+Gandhi+Pratishthan+Lucknow', 'उत्तर प्रदेश राज्य कार्यकारिणी', 'धर्मेंद्र जायसवाल (राष्ट्रीय अध्यक्ष)', '/uploads/event-lucknow-sammelan.webp', 'DEMO-EVT-QR-LKO-SUMMIT', 'UPCOMING')`,
    [uLucknow, uUP, uLucknow, uLkoEast]
  ).lastInsertRowid);

  core.run(
    `INSERT INTO events (event_code, title_en, title_hi, objective, event_type, org_unit_id, state_unit_id, district_unit_id, assembly_unit_id, event_date, start_time, end_time, venue_name, venue_address, google_maps_url, organizer_name, chief_guest, poster_url, checkin_qr_token, status)
     VALUES ('SRS-EVT-VNS-2027-004', 'Varanasi Cleanliness & Public Awareness Drive', 'वाराणसी स्वच्छता एवं जन-जागरूकता अभियान', 'गंगा घाटों की स्वच्छता, पर्यावरण संरक्षण एवं नागरिक जागरूकता हेतु जिला इकाई वाराणसी द्वारा सामूहिक जन-सेवा अभियान।', 'SOCIAL_SERVICE', ?, ?, ?, ?, '2027-01-12', '07:00', '11:30', 'अस्सी घाट, वाराणसी', 'अस्सी घाट, वाराणसी, उत्तर प्रदेश 221005', 'https://maps.google.com/?q=Assi+Ghat+Varanasi', 'जिला कार्यकारिणी वाराणसी', 'सुनीता राय (जिलाध्यक्ष)', '/uploads/event-varanasi-seva.webp', 'DEMO-EVT-QR-VNS-SEVA', 'UPCOMING')`,
    [uVaranasi, uUP, uVaranasi, uVnsCantt]
  );

  // Invite Deoria members to ev1
  const deoMembers = core.all(`SELECT id, user_id, full_name, mobile, district_unit_id FROM final_members WHERE district_unit_id = ?`, [uDeoria]);
  for (const m of deoMembers) {
    core.run(
      `INSERT OR IGNORE INTO event_invitees (event_id, member_tier, member_record_id, user_id, member_name, member_mobile, district_unit_id, personal_qr_token, invited_via, invited_by)
       VALUES (?, 'FINAL', ?, ?, ?, ?, ?, ?, 'WHATSAPP,AI_CALL', ?)`,
      [ev1, m.id, m.user_id, m.full_name, m.mobile, m.district_unit_id, generateToken(12), uidNational]
    );
  }

  // Sample RSVPs (intent) + separate QR attendance
  const rsvpSamples = [
    ['9000000004', 'आलोक मिश्र', 'ATTENDING', null, null, 'APP'],
    ['9800000001', 'अंकित पांडेय', 'ATTENDING', null, null, 'WHATSAPP_BUTTON'],
    ['9800000002', 'विकास यादव', 'ATTENDING', null, null, 'WHATSAPP_BUTTON'],
    ['9800000003', 'प्रिया सिंह', 'NOT_ATTENDING', 'FAMILY_WORK', 'पारिवारिक विवाह समारोह के कारण बाहर रहूँगी।', 'APP'],
    ['9800000004', 'मनोज गुप्ता', 'NOT_ATTENDING', 'BUSINESS_WORK', 'व्यावसायिक बैठक पहले से निर्धारित है।', 'WHATSAPP_BUTTON'],
    ['9800000007', 'रवि त्रिपाठी', 'NOT_SURE', null, null, 'APP'],
  ];
  for (const [mob, name, st, rc, notes, ch] of rsvpSamples) {
    core.run(
      `INSERT OR IGNORE INTO event_rsvps (event_id, member_mobile, member_name, response_status, decline_reason_code, decline_notes, response_channel) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [ev1, mob, name, st, rc, notes, ch]
    );
  }
  core.run(`INSERT OR IGNORE INTO event_attendance (event_id, member_tier, member_name, member_mobile, checkin_method, scanned_by) VALUES (?, 'FINAL', 'आलोक मिश्र', '9000000004', 'QR_SCAN', ?)`, [ev1, uidMedia]);
  core.run(`INSERT OR IGNORE INTO event_attendance (event_id, member_tier, member_name, member_mobile, checkin_method, scanned_by) VALUES (?, 'FINAL', 'अंकित पांडेय', '9800000001', 'QR_SCAN', ?)`, [ev1, uidMedia]);

  // 10. WhatsApp Templates & Seeded AI Call + WhatsApp Campaigns (Exact SRS Scripts!)
  core.run(
    `INSERT INTO whatsapp_templates (template_code, category, language, body_text, buttons_json) VALUES (
      'EVT_INVITE_DEORIA_HI', 'EVENT_INVITE', 'hi',
      'नमस्कार शिव राष्ट्र सैनिक!\n\nआपको सूचित करते हुए हर्ष हो रहा है कि दिनांक 25 दिसंबर को जिला देवरिया में शिव राष्ट्र सेना की संगठनात्मक बैठक आयोजित की जा रही है।\n\nआपसे अनुरोध है कि अपनी उपस्थिति की पुष्टि नीचे दिए गए विकल्पों से करें।\n\nक्या आप कार्यक्रम में उपस्थित रहेंगे?',
      '[{"id":"RSVP_YES","label":"1. हाँ, मैं उपस्थित रहूँगा।"},{"id":"RSVP_NO","label":"2. नहीं, मैं उपस्थित नहीं रह पाऊँगा।"},{"id":"RSVP_MAYBE","label":"3. अभी निश्चित नहीं है।"}]'
    )`
  );
  core.run(
    `INSERT INTO whatsapp_templates (template_code, category, language, body_text, buttons_json) VALUES (
      'APPOINTMENT_NOTICE_HI', 'APPOINTMENT', 'hi',
      'बधाई! शिव राष्ट्र सेना में आपकी नई नियुक्ति स्वीकृत हो गई है। अपना QR सत्यापित डिजिटल नियुक्ति पत्र ऐप से डाउनलोड करें। जय हिंद! जय शिव राष्ट्र सेना!',
      '[]'
    )`
  );

  const aiScriptDeoria = `आप सभी शिव राष्ट्र सैनिक जिला देवरिया के कार्यकर्ताओं एवं पदाधिकारियों को सूचित करते हुए हर्ष हो रहा है कि मैं धर्मेंद्र जायसवाल दिनांक 25 दिसंबर को आपके जनपद देवरिया में आ रहा हूँ। इस अवसर पर आप सभी कार्यकर्ताओं एवं पदाधिकारियों के साथ एक महत्वपूर्ण संगठनात्मक बैठक आयोजित की जाएगी। आप सभी से विनम्र निवेदन है कि बैठक में उपस्थित होकर कार्यक्रम को सफल बनाएं। धन्यवाद। जय हिंद! जय शिव राष्ट्र सेना!`;

  const aicId = Number(core.run(
    `INSERT INTO ai_call_campaigns (campaign_code, event_id, org_unit_id, title, language, voice_mode, script_text, caller_id_dlt, dlt_template_id, provider_name, disclosure_prefix, status, total_selected, total_eligible, total_dnc_skipped, total_success, total_failed, total_not_answered, created_by, started_at, completed_at)
     VALUES ('SRS-AIC-2026-0001', ?, ?, 'Deoria 25 Dec Meeting — AI Voice Call', 'hi', 'TTS', ?, 'SRS-DLT-01', 'DLT-SRS-EVT-001', 'SIMULATOR', 'सूचना: यह शिव राष्ट्र सेना का एक स्वचालित एआई वॉइस कॉल संदेश है। ', 'COMPLETED', 6, 5, 1, 4, 0, 1, ?, datetime('now','-2 hours'), datetime('now','-1 hours'))`,
    [ev1, uDeoria, aiScriptDeoria, uidNational]
  ).lastInsertRowid);
  core.run(`INSERT INTO ai_call_logs (campaign_id, event_id, recipient_name, recipient_mobile, district_unit_id, consent_verified, dnc_blocked, rendered_script, call_status, duration_seconds, provider_call_sid, called_at) VALUES (?, ?, 'आलोक मिश्र', '9000000004', ?, 1, 0, ?, 'SUCCESS', 46, 'SIM-CALL-1001', datetime('now'))`, [aicId, ev1, uDeoria, aiScriptDeoria]);
  core.run(`INSERT INTO ai_call_logs (campaign_id, event_id, recipient_name, recipient_mobile, district_unit_id, consent_verified, dnc_blocked, rendered_script, call_status, duration_seconds, provider_call_sid, called_at) VALUES (?, ?, 'अंकित पांडेय', '9800000001', ?, 1, 0, ?, 'SUCCESS', 39, 'SIM-CALL-1002', datetime('now'))`, [aicId, ev1, uDeoria, aiScriptDeoria]);
  core.run(`INSERT INTO ai_call_logs (campaign_id, event_id, recipient_name, recipient_mobile, district_unit_id, consent_verified, dnc_blocked, rendered_script, call_status, duration_seconds, failure_reason, called_at) VALUES (?, ?, 'प्रिया सिंह', '9800000003', ?, 0, 1, 'SKIPPED - DO NOT CALL', 'DNC_SKIPPED', 0, 'Member opted out (DNC list)', datetime('now'))`, [aicId, ev1, uDeoria]);
  core.run(`INSERT INTO ai_call_logs (campaign_id, event_id, recipient_name, recipient_mobile, district_unit_id, consent_verified, dnc_blocked, rendered_script, call_status, duration_seconds, failure_reason, called_at) VALUES (?, ?, 'विकास यादव', '9800000002', ?, 1, 0, ?, 'NOT_ANSWERED', 0, 'No answer', datetime('now'))`, [aicId, ev1, uDeoria, aiScriptDeoria]);

  const waId = Number(core.run(
    `INSERT INTO whatsapp_campaigns (campaign_code, template_id, event_id, org_unit_id, target_scope, title, message_body, provider_name, status, total_sent, total_delivered, total_read, total_failed, total_opted_out, created_by)
     VALUES ('SRS-WA-2026-0001', 1, ?, ?, 'DISTRICT', '25 दिसंबर देवरिया बैठक — WhatsApp आमंत्रण', 'नमस्कार शिव राष्ट्र सैनिक! दिनांक 25 दिसंबर को जिला देवरिया में संगठनात्मक बैठक आयोजित की जा रही है। कृपया अपनी उपस्थिति की पुष्टि करें।', 'SIMULATOR', 'COMPLETED', 5, 5, 4, 0, 1, ?)`,
    [ev1, uDeoria, uidNational]
  ).lastInsertRowid);
  core.run(`INSERT INTO whatsapp_message_logs (campaign_id, event_id, recipient_name, recipient_mobile, provider_message_id, message_body, delivery_status, interactive_reply_code, sent_at, delivered_at, read_at, replied_at) VALUES (?, ?, 'अंकित पांडेय', '9800000001', 'SIM-WA-1001', 'Event Invite', 'REPLIED', 'RSVP_YES', datetime('now'), datetime('now'), datetime('now'), datetime('now'))`, [waId, ev1]);
  core.run(`INSERT INTO whatsapp_message_logs (campaign_id, event_id, recipient_name, recipient_mobile, provider_message_id, message_body, delivery_status, failure_reason) VALUES (?, ?, 'मनोज गुप्ता', '9800000004', 'SIM-WA-1002', 'Event Invite', 'OPT_OUT_SKIPPED', 'Member opted out of WhatsApp messages')`, [waId, ev1]);

  // 11. Central Media Gallery (Uploaded ONCE -> Auto-visible in District, State, National & Event galleries!)
  const deoPath = core.get('SELECT materialized_path FROM org_units WHERE id = ?', [uDeoria]).materialized_path;
  const gkpPath = core.get('SELECT materialized_path FROM org_units WHERE id = ?', [uGorakhpur]).materialized_path;
  const lkoPath = core.get('SELECT materialized_path FROM org_units WHERE id = ?', [uLucknow]).materialized_path;

  core.run(
    `INSERT INTO media_assets (asset_uuid, event_id, org_unit_id, state_unit_id, district_unit_id, materialized_path, media_type, title, caption, file_url, thumbnail_url, original_filename, mime_type, file_size_bytes, sha256_hash, media_date, approval_status, uploaded_by, approved_by, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, 'PHOTO', 'देवरिया संगठनात्मक बैठक पोस्टर', 'जिला देवरिया, प्रदेश एवं राष्ट्रीय गैलरी में एकल अपलोड से स्वतः प्रदर्शित।', '/uploads/event-deoria-meeting.webp', '/uploads/event-deoria-meeting.webp', 'event-deoria-meeting.webp', 'image/webp', 845788, ?, '2026-12-20', 'APPROVED', ?, ?, datetime('now'))`,
    [crypto.randomUUID(), ev1, uDeoria, uUP, uDeoria, deoPath, ev1Hash, uidMedia, uidNational]
  );
  core.run(
    `INSERT INTO media_assets (asset_uuid, event_id, org_unit_id, state_unit_id, district_unit_id, materialized_path, media_type, title, caption, file_url, thumbnail_url, original_filename, mime_type, file_size_bytes, sha256_hash, media_date, approval_status, uploaded_by, approved_by, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, 'PHOTO', 'गोरखपुर रक्तदान शिविर', 'एक बार अपलोड, जिला गोरखपुर + UP + राष्ट्रीय गैलरी में लिंक।', '/uploads/event-gorakhpur-blood.webp', '/uploads/event-gorakhpur-blood.webp', 'event-gorakhpur-blood.webp', 'image/webp', 687324, ?, '2026-12-18', 'APPROVED', ?, ?, datetime('now'))`,
    [crypto.randomUUID(), ev2, uGorakhpur, uUP, uGorakhpur, gkpPath, ev2Hash, uidMedia, uidNational]
  );
  core.run(
    `INSERT INTO media_assets (asset_uuid, event_id, org_unit_id, state_unit_id, district_unit_id, materialized_path, media_type, title, caption, file_url, thumbnail_url, original_filename, mime_type, file_size_bytes, sha256_hash, media_date, approval_status, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, 'PHOTO', 'लखनऊ युवा सम्मेलन (स्वीकृति लंबित)', 'Admin अनुमोदन के बाद सभी स्तरों पर दिखाई देगा।', '/uploads/event-lucknow-sammelan.webp', '/uploads/event-lucknow-sammelan.webp', 'event-lucknow-sammelan.webp', 'image/webp', 809041, ?, '2026-12-21', 'PENDING', ?)`,
    [crypto.randomUUID(), ev3, uLucknow, uUP, uLucknow, lkoPath, ev3Hash, uidMedia]
  );

  // 12. Official Notices
  core.run(
    `INSERT INTO notices (notice_no, notice_type, org_unit_id, title_en, title_hi, body, priority, created_by)
     VALUES ('SRS-NTC-2026-001', 'NATIONAL', ?, 'Nationwide Digital Membership Drive 2026', 'राष्ट्रव्यापी डिजिटल सदस्यता अभियान 2026', 'सभी प्रदेश, जिला, विधानसभा, मंडल एवं वार्ड इकाइयाँ अपने-अपने क्षेत्रों में निःशुल्क अस्थायी सदस्यता अभियान संचालित करें और सत्यापित सदस्यों को राष्ट्रीय मुख्यालय की स्वीकृति हेतु भेजें।', 'HIGH', ?)`,
    [uIndia, uidNational]
  );
  core.run(
    `INSERT INTO notices (notice_no, notice_type, org_unit_id, title_en, title_hi, body, priority, created_by)
     VALUES ('SRS-NTC-2026-002', 'MEETING', ?, 'Deoria District Meeting on 25 December', '25 दिसंबर देवरिया संगठनात्मक बैठक सूचना', 'सभी आमंत्रित पदाधिकारियों से अनुरोध है कि अपनी उपस्थिति की पुष्टि RSVP मॉड्यूल या WhatsApp बटन के माध्यम से करें एवं बैठक स्थल पर QR स्कैन द्वारा उपस्थिति दर्ज कराएं।', 'URGENT', ?)`,
    [uDeoria, uidNational]
  );

  // 13. Organizational Group Chat
  const g1 = Number(core.run(`INSERT INTO chat_groups (group_code, group_type, org_unit_id, name_en, name_hi, description, created_by) VALUES ('SRS-GRP-NAT', 'NATIONAL', ?, 'National Core Group', 'राष्ट्रीय मुख्य समूह', 'National executive updates and coordination', ?)`, [uIndia, uidSuper]).lastInsertRowid);
  const g2 = Number(core.run(`INSERT INTO chat_groups (group_code, group_type, org_unit_id, name_en, name_hi, description, created_by) VALUES ('SRS-GRP-DEO', 'DISTRICT', ?, 'Deoria District Unit', 'जिला देवरिया संगठन समूह', 'Deoria workers & office bearers chat', ?)`, [uDeoria, uidDistDeo]).lastInsertRowid);
  const g3 = Number(core.run(`INSERT INTO chat_groups (group_code, group_type, org_unit_id, name_en, name_hi, description, only_admins_can_post, created_by) VALUES ('SRS-GRP-OB', 'OFFICE_BEARER', ?, 'Office Bearers Official', 'पदाधिकारी आधिकारिक समूह', 'Official announcements from Head Office', 1, ?)`, [uIndia, uidNational]).lastInsertRowid);

  [g1, g2, g3].forEach((gid) => {
    core.run(`INSERT OR IGNORE INTO chat_group_members (group_id, user_id, member_role) VALUES (?, ?, 'ADMIN')`, [gid, uidSuper]);
    core.run(`INSERT OR IGNORE INTO chat_group_members (group_id, user_id, member_role) VALUES (?, ?, 'MEMBER')`, [gid, uidMember]);
  });
  core.run(`INSERT INTO chat_messages (group_id, sender_user_id, sender_name, content_text) VALUES (?, ?, 'धर्मेंद्र जायसवाल', 'जय हिंद! जय शिव राष्ट्र सेना! 25 दिसंबर को देवरिया संगठनात्मक बैठक की सभी तैयारियाँ पूर्ण कर ली जाएँ।')`, [g2, uidNational]);
  core.run(`INSERT INTO chat_messages (group_id, sender_user_id, sender_name, content_text) VALUES (?, ?, 'आलोक मिश्र', 'जी अध्यक्ष जी, सिविल लाइन्स सभागार और QR उपस्थिति व्यवस्था तैयार है। सभी साथियों को आमंत्रण भेज दिया गया है।')`, [g2, uidDistDeo]);
  core.run(`INSERT INTO chat_messages (group_id, sender_user_id, sender_name, content_text) VALUES (?, ?, 'धर्मेंद्र जायसवाल', 'एक संगठन – एक डिजिटल प्लेटफॉर्म अभियान में सभी जिलों का सहयोग सराहनीय है।')`, [g1, uidNational]);

  // 14. Social Service Requests & Complaints
  core.run(
    `INSERT INTO social_service_requests (ref_no, category, applicant_name, applicant_mobile, district_unit_id, title, description, urgency, assigned_officer_id, status)
     VALUES ('SRS-SVC-2026-0001', 'BLOOD_DONATION', 'रमेश शुक्ल', '9600000001', ?, 'जिला अस्पताल में A+ रक्त की आवश्यकता', 'रोगी को तुरंत 2 यूनिट A+ रक्त की आवश्यकता है।', 'CRITICAL', ?, 'IN_PROGRESS')`,
    [uDeoria, uidDistDeo]
  );
  core.run(
    `INSERT INTO social_service_requests (ref_no, category, applicant_name, applicant_mobile, district_unit_id, title, description, urgency, status)
     VALUES ('SRS-SVC-2026-0002', 'EDUCATION', 'सुनीता देवी', '9600000002', ?, 'मेधावी छात्रा हेतु पुस्तक एवं शुल्क सहायता', 'वार्ड 02 के परिवार हेतु शैक्षिक सहायता अनुरोध।', 'NORMAL', 'RECEIVED')`,
    [uDeoria]
  );
  core.run(
    `INSERT INTO complaints (tracking_no, entry_type, complainant_name, complainant_mobile, district_unit_id, subject, description, status)
     VALUES ('SRS-CMP-2026-0001', 'SUGGESTION', 'अंकित पांडेय', '9800000001', ?, 'ग्राम पंचायत स्तर पर भी शिविर आयोजित हों', 'युवाओं को जोड़ने के लिए हर मंडल में मासिक सेवा शिविर हो।', 'UNDER_REVIEW')`,
    [uDeoria]
  );

  // 15. News & CMS Pages (4 rich editorial articles synced with live DB)
  const seedNews = [
    {
      slug: 'digital-platform-launch-2026',
      category: 'PRESS_RELEASE',
      title_en: 'Shiv Rashtra Sena Launches Complete Digital Organization Platform',
      title_hi: 'शिव राष्ट्र सेना का संपूर्ण डिजिटल संगठन प्रबंधन प्लेटफॉर्म प्रारंभ',
      summary: 'One Organization – One Digital Platform: National HQ launches unified web, Flutter mobile app & 30-module admin system connecting workers down to every Gram Panchayat.',
      cover: '/uploads/event-deoria-meeting.webp',
      org: uIndia,
      featured: 1,
      author: uidNational,
      body: `राष्ट्रीय मुख्यालय द्वारा संपूर्ण संगठन को पारदर्शी, अनुशासित एवं आधुनिक बनाने के लिए "एक संगठन – एक डिजिटल प्लेटफॉर्म" का आधिकारिक शुभारंभ किया गया है। यह पहल राष्ट्रीय स्तर से लेकर प्रदेश, जिला, विधानसभा, मंडल, वार्ड और ग्राम पंचायत तक हर कार्यकर्ता को एक सुरक्षित नेटवर्क से जोड़ती है।

## इस डिजिटल प्लेटफॉर्म के प्रमुख स्तंभ

- निःशुल्क मोबाइल OTP सत्यापन आधारित अस्थायी सदस्यता और राष्ट्रीय मुख्यालय स्वीकृत स्थायी QR डिजिटल आईडी कार्ड।
- 7-स्तरीय लाइव संगठन निर्देशिका जहाँ प्रत्येक जिले के पदाधिकारी, कार्यकाल एवं रिक्त पद तुरंत देखे जा सकते हैं।
- सहमति एवं DNC नियमों के पूर्ण पालन के साथ AI Voice Calling और WhatsApp आमंत्रण प्रणाली।
- कार्यक्रम RSVP पुष्टि और कार्यक्रम स्थल की वास्तविक QR उपस्थिति का अलग-अलग पारदर्शी रिकॉर्ड।
- सिंगल-अपलोड केंद्रीय मीडिया गैलरी जहाँ एक बार स्वीकृत फोटो जिला, प्रदेश एवं राष्ट्रीय गैलरी में स्वतः दिखती हैं।

> "यह केवल एक वेबसाइट या मोबाइल ऐप नहीं है, बल्कि समाज सेवा, पारदर्शिता और राष्ट्र निर्माण के लिए हर कार्यकर्ता को सशक्त बनाने वाला एक ऐतिहासिक संकल्प है।" — राष्ट्रीय अध्यक्ष, शिव राष्ट्र सेना

## डेटा सुरक्षा एवं पृथक डेटाबेस व्यवस्था

लागू भारतीय डेटा संरक्षण कानूनों का सम्मान करते हुए इस प्रणाली में तीन पूर्णतः पृथक डेटाबेस तैयार किए गए हैं। संगठनात्मक सदस्यता डेटाबेस, सार्वजनिक नागरिक सहभागिता पोर्टल और भविष्य की चुनावी अनुपालन प्रणाली एक-दूसरे से अलग रखे गए हैं ताकि किसी भी नागरिक या कार्यकर्ता की निजी जानकारी सुरक्षित रहे।

## आगे की कार्ययोजना

प्रथम चरण में सभी सक्रिय राज्यों एवं जिलों की कार्यकारिणी को डिजिटल आईडी और नियुक्ति पत्र जारी किए जा रहे हैं। आगामी महीनों में रक्तदान, चिकित्सा, शिक्षा और आपदा राहत अभियानों को सीधे मोबाइल ऐप के माध्यम से ट्रैक किया जाएगा ताकि सहायता जरूरतमंद व्यक्ति तक समय पर पहुँच सके।`,
    },
    {
      slug: 'gorakhpur-seva-campaign',
      category: 'EVENT_REPORT',
      title_en: 'Mega Blood Donation Camp Announced in Gorakhpur',
      title_hi: 'गोरखपुर में विशाल रक्तदान एवं निःशुल्क स्वास्थ्य सेवा शिविर की घोषणा',
      summary: 'Gorakhpur District Unit announces a Mega Blood Donation & Free Health Checkup Camp on December 30 at Golghar Community Center, open to all citizens.',
      cover: '/uploads/event-gorakhpur-blood.webp',
      org: uGorakhpur,
      featured: 1,
      author: uidMedia,
      body: `गोरखपुर जिला इकाई द्वारा समाज सेवा अभियान के अंतर्गत आगामी 30 दिसंबर को गोलघर सामुदायिक केंद्र में विशाल रक्तदान एवं निःशुल्क स्वास्थ्य जांच शिविर का आयोजन किया जा रहा है। इस जनकल्याणकारी कार्यक्रम का मुख्य उद्देश्य आपातकालीन रोगियों के लिए रक्त की उपलब्धता सुनिश्चित करना और नागरिकों को प्राथमिक स्वास्थ्य परामर्श देना है।

## शिविर की मुख्य सुविधाएँ एवं आकर्षण

- अनुभवी चिकित्सकों की टीम द्वारा निःशुल्क रक्त समूह जांच, ब्लड प्रेशर और शुगर परीक्षण।
- सभी स्वैच्छिक रक्तदाताओं के लिए पौष्टिक अल्पाहार, विश्राम व्यवस्था और डिजिटल सम्मान प्रमाण पत्र।
- आपातकालीन रक्त सहायता नेटवर्क में पंजीकरण ताकि भविष्य में जरूरत पड़ने पर त्वरित संपर्क हो सके।
- वरिष्ठ नागरिकों एवं परिवारों के लिए निःशुल्क प्राथमिक स्वास्थ्य परामर्श एवं जागरूकता सत्र।
- कार्यक्रम स्थल पर QR कोड द्वारा सरल पंजीकरण और डिजिटल उपस्थिति रिकॉर्डिंग।

> "रक्तदान केवल एक चिकित्सा सहायता नहीं, बल्कि मानवता के प्रति सबसे बड़ा धर्म और किसी परिवार को नया जीवन देने का पुण्य अवसर है।" — जिला सेवा प्रभारी, गोरखपुर

## समय, स्थान एवं सहभागिता जानकारी

यह शिविर 30 दिसंबर को प्रातः 09:30 बजे से सायं 04:00 बजे तक गोलघर सामुदायिक केंद्र, गोरखपुर में संचालित होगा। संगठन के सभी पदाधिकारियों, युवाओं, सामाजिक कार्यकर्ताओं एवं स्थानीय नागरिकों से विनम्र निवेदन है कि वे अधिक से अधिक संख्या में पहुँचकर इस सेवा महायज्ञ को सफल बनाएं।

## सहायता अनुरोध एवं ऑनलाइन पंजीकरण

जो भी नागरिक भविष्य में रक्तदान, चिकित्सा सहायता या शिक्षा सहयोग के लिए जुड़ना चाहते हैं, वे वेबसाइट के "सेवा एवं शिकायत" पोर्टल पर जाकर ऑनलाइन अनुरोध दर्ज कर सकते हैं। प्रत्येक आवेदन को एक विशिष्ट रेफरेंस नंबर प्राप्त होता है जिससे कार्य की प्रगति पारदर्शी रूप से ट्रैक की जा सकती है।`,
    },
    {
      slug: 'lucknow-youth-summit-2027',
      category: 'EVENT_REPORT',
      title_en: 'Youth Nation Building Summit Scheduled in Lucknow',
      title_hi: 'लखनऊ में भव्य युवा राष्ट्र निर्माण सम्मेलन की तैयारियाँ पूर्ण',
      summary: 'State-level Youth Nation Building Summit on January 5, 2027 at Indira Gandhi Pratishthan uniting young volunteers for digital governance & civic leadership.',
      cover: '/uploads/event-lucknow-sammelan.webp',
      org: uLucknow,
      featured: 1,
      author: uidNational,
      body: `उत्तर प्रदेश के युवाओं को राष्ट्र निर्माण, सामाजिक सेवा और आधुनिक डिजिटल संगठन संचालन से जोड़ने के लिए आगामी 05 जनवरी 2027 को लखनऊ के इंदिरा गांधी प्रतिष्ठान, गोमती नगर में राज्य स्तरीय "युवा राष्ट्र निर्माण सम्मेलन" आयोजित किया जाएगा। इसमें विभिन्न जनपदों से युवा प्रतिनिधि एवं पदाधिकारी भाग लेंगे।

## सम्मेलन के प्रमुख सत्र एवं विषय

- डिजिटल सदस्यता, QR आधारित पहचान और पारदर्शी संगठनात्मक कार्यप्रणाली पर लाइव प्रशिक्षण सत्र।
- जमीनी सामाजिक सेवा अभियानों — शिक्षा सहयोग, स्वच्छता एवं आपदा राहत — के सफल मॉडल पर संवाद।
- विधानसभा, मंडल एवं वार्ड स्तर पर युवा नेतृत्व विकास और रिक्त पदों पर योग्यता-आधारित दायित्व।
- जिम्मेदार नागरिक पत्रकारिता, प्रेस विज्ञप्ति लेखन और केंद्रीय मीडिया गैलरी प्रबंधन कार्यशाला।

> "जब देश का युवा अनुशासन, तकनीक और सेवा भावना के साथ एकजुट होता है, तब समाज और राष्ट्र के विकास को नई गति मिलती है।" — प्रदेश युवा समन्वय समिति

## जिलावार सहभागिता एवं डिजिटल व्यवस्था

प्रत्येक जनपद से चयनित कार्यकर्ताओं को WhatsApp एवं AI वॉइस कॉल आमंत्रण के माध्यम से समय-सारणी भेजी जा रही है। प्रतिभागी वेबसाइट या सदस्य डैशबोर्ड पर अपनी उपस्थिति की पुष्टि (RSVP) दर्ज कर सकते हैं और सम्मेलन स्थल पर QR कोड द्वारा सरल प्रवेश प्राप्त कर सकेंगे।

## युवाओं से विशेष आह्वान

यदि आप समाज के लिए सकारात्मक योगदान देना चाहते हैं, तो निःशुल्क अस्थायी सदस्यता लेकर आज ही शिव राष्ट्र सेना के डिजिटल मंच से जुड़ें। सम्मेलन से जुड़े सभी आधिकारिक फोटो एवं रिपोर्ट कार्यक्रम के तुरंत बाद केंद्रीय मीडिया गैलरी में प्रकाशित किए जाएंगे।`,
    },
    {
      slug: 'varanasi-swachhata-seva-drive',
      category: 'ACTIVITY',
      title_en: 'Varanasi Cleanliness & Public Awareness Drive Gains Momentum',
      title_hi: 'वाराणसी में स्वच्छता एवं जन-जागरूकता महाअभियान को मिला व्यापक जनसमर्थन',
      summary: 'Volunteers across Varanasi wards lead sanitation drives, plastic-free pledges & digital civic feedback collection through the isolated Civic Portal.',
      cover: '/uploads/event-varanasi-seva.webp',
      org: uVaranasi,
      featured: 0,
      author: uidMedia,
      body: `काशी नगरी की स्वच्छता, सौंदर्य और नागरिक जिम्मेदारी को सशक्त बनाने हेतु वाराणसी जिला इकाई के कार्यकर्ताओं द्वारा वार्ड स्तर पर स्वच्छता एवं जन-जागरूकता महाअभियान संचालित किया गया। इस अभियान में स्थानीय निवासियों, युवाओं और व्यापारियों ने उत्साहपूर्वक सहभागिता की।

## अभियान की प्रमुख गतिविधियाँ

- प्रमुख सार्वजनिक स्थलों, मार्गों एवं सामुदायिक परिसरों में सामूहिक स्वच्छता एवं श्रमदान।
- सिंगल-यूज प्लास्टिक के उपयोग को कम करने हेतु दुकानदारों एवं नागरिकों को जागरूकता संदेश।
- स्वच्छ एवं स्वस्थ मोहल्ला निर्माण के लिए स्थानीय परिवारों के साथ संवाद और स्वच्छता संकल्प।
- सड़क, जल-निकासी एवं सार्वजनिक सुविधाओं से जुड़े नागरिक सुझावों का डिजिटल जन-समस्या पंजीकरण।

> "स्वच्छता केवल शासन की जिम्मेदारी नहीं, बल्कि हर नागरिक का साझा कर्तव्य और अपनी संस्कृति के प्रति सम्मान का प्रतीक है।" — काशी सेवा प्रकोष्ठ, वाराणसी

## नागरिक सहभागिता पोर्टल की भूमिका

स्थानीय नागरिकों द्वारा उठाए गए सुझावों और समस्याओं को पूर्णतः पृथक "जन संवाद पोर्टल" (Isolated Civic Database) में दर्ज किया जा रहा है। इस व्यवस्था से नागरिकों की निजी जानकारी सुरक्षित रहती है और प्रत्येक जन-समस्या की प्रगति को यूनिक संदर्भ संख्या द्वारा ट्रैक किया जा सकता है।

## आगामी विस्तार योजना

वाराणसी में मिली सकारात्मक प्रतिक्रिया के बाद इस स्वच्छता एवं जागरूकता मॉडल को पूर्वांचल के अन्य जिलों, मंडलों और ग्राम पंचायतों में भी नियमित रूप से लागू किया जाएगा ताकि स्वच्छ, जागरूक और सेवाभावी समाज का निर्माण हो सके।`,
    },
  ];
  for (const a of seedNews) {
    core.run(
      `INSERT INTO news_articles (slug, category, title_en, title_hi, summary, body, cover_image_url, org_unit_id, is_featured, author_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [a.slug, a.category, a.title_en, a.title_hi, a.summary, a.body, a.cover, a.org, a.featured, a.author]
    );
  }

  const cmsData = [
    ['HOME_PRESIDENT_MSG', 'Message from National President', 'राष्ट्रीय अध्यक्ष का संदेश',
      'Shiv Rashtra Sena stands for service, discipline, transparency, and national unity. Through our unified digital platform, every worker from National Headquarters to Gram Panchayat is directly connected.',
      'शिव राष्ट्र सेना सेवा, अनुशासन, पारदर्शिता और राष्ट्रीय एकता का संकल्प है। इस एकीकृत डिजिटल प्लेटफॉर्म के माध्यम से राष्ट्रीय मुख्यालय से लेकर ग्राम पंचायत तक प्रत्येक कार्यकर्ता सीधे जुड़ा रहेगा।'],
    ['HISTORY', 'History of the Organization', 'संगठन का इतिहास',
      'Founded to unite dedicated citizens for social welfare, disaster relief, education support, and civic awareness across India.',
      'समाज कल्याण, आपदा राहत, शिक्षा सहायता एवं नागरिक जागरूकता के लिए समर्पित नागरिकों को एक मंच पर लाने के उद्देश्य से शिव राष्ट्र सेना की स्थापना की गई।'],
    ['IDEOLOGY', 'Ideology & Vision', 'विचारधारा एवं संकल्प',
      'Nation first, compassionate social service, equal opportunity, and transparent grassroots leadership.',
      'राष्ट्र प्रथम, करुणामयी समाज सेवा, समान अवसर एवं पारदर्शी जमीनी नेतृत्व।'],
    ['CONSTITUTION', 'Organization Constitution', 'संगठन का संविधान',
      'Governs our 7-tier hierarchy, open Temporary Membership, Head Office-approved Final Membership, tenure-based appointments, and ethical conduct.',
      'हमारी 7-स्तरीय संगठनात्मक संरचना, निःशुल्क अस्थायी सदस्यता, राष्ट्रीय मुख्यालय स्वीकृत स्थायी सदस्यता, कार्यकाल आधारित नियुक्तियों एवं नैतिक आचरण के नियम।'],
    ['PRIVACY_POLICY', 'Privacy & Data Protection Policy', 'गोपनीयता एवं डेटा संरक्षण नीति',
      'We adhere strictly to consent-first principles under Indian data protection laws. AI Voice calls and WhatsApp messages require consent and honor DNC/opt-out immediately. Civic and Election databases remain strictly isolated from organizational membership.',
      'हम लागू भारतीय डेटा संरक्षण कानूनों के अनुसार सहमति-आधारित डेटा प्रबंधन का पालन करते हैं। AI कॉल और WhatsApp संदेश केवल सहमति वाले सदस्यों को भेजे जाते हैं एवं DNC/ऑप्ट-आउट तुरंत लागू होता है।'],
    ['TERMS', 'Terms & Conditions', 'नियम एवं शर्तें',
      'Digital ID cards and Appointment Letters are official organizational credentials verifiable via QR code. Event RSVP non-attendance is never used automatically for disciplinary action.',
      'डिजिटल आईडी कार्ड एवं नियुक्ति पत्र QR कोड द्वारा सत्यापनीय हैं। कार्यक्रम RSVP में अनुपस्थिति स्वतः किसी अनुशासनात्मक कार्रवाई का आधार नहीं बनाई जाती।'],
  ];
  for (const [k, te, th, ce, ch] of cmsData) {
    core.run(`INSERT INTO cms_pages (page_key, title_en, title_hi, content_en, content_hi, updated_by) VALUES (?, ?, ?, ?, ?, ?)`, [k, te, th, ce, ch, uidSuper]);
  }
  const { ensureNavbarPagesSeeded } = require('./utils/navbarPages');
  ensureNavbarPagesSeeded(core);

  // 16. System Settings (Online Payment STRICTLY DISABLED by default!)
  const settings = [
    ['org_name_en', 'WEBSITE', 'Shiv Rashtra Sena', 'Official English name'],
    ['org_name_hi', 'WEBSITE', 'शिव राष्ट्र सेना', 'Official Hindi name'],
    ['tagline', 'WEBSITE', 'ONE ORGANIZATION – ONE DIGITAL PLATFORM', 'Project tagline'],
    ['contact_email', 'WEBSITE', 'contact@shivrashtrasena.org', 'Public contact email'],
    ['contact_phone', 'WEBSITE', '+91-11-4000-0001', 'National helpline'],
    ['default_language', 'APP', 'hi', 'Default language (hi | en)'],
    ['supported_languages', 'APP', 'hi,en', 'Supported languages (extensible)'],
    ['online_payment_enabled', 'PAYMENT', 'false', 'Online payment disabled by default; ready for future activation'],
    ['data_retention_years', 'PRIVACY', '5', 'Retention period for inactive logs'],
    ['require_otp_for_registration', 'SECURITY', 'true', 'Mandatory mobile OTP verification'],
    ['final_approval_ho_only', 'SECURITY', 'true', 'Final membership approved only by National Head Office'],
  ];
  for (const [k, g, v, d] of settings) {
    core.run(`INSERT INTO system_settings (setting_key, setting_group, setting_value, description, updated_by) VALUES (?, ?, ?, ?, ?)`, [k, g, v, d, uidSuper]);
  }

  // 17. API Integrations Registry
  const integrations = [
    ['WHATSAPP_API', 'Meta WhatsApp Cloud API / BSP', 'SIMULATED', 'https://graph.facebook.com/v21.0', '{"webhook":"/api/v1/comms/webhooks/whatsapp"}', 1],
    ['AI_VOICE', 'Exotel / Knowlarity / Sarvam Voice', 'SIMULATED', 'https://api.exotel.com/v1', '{"dlt_header":"SRS-DLT-01","trai_compliant":true}', 1],
    ['TTS', 'Sarvam / Google Cloud Hindi TTS', 'SIMULATED', 'https://texttospeech.googleapis.com', '{"voice":"hi-IN-Standard-B"}', 1],
    ['SMS_OTP', 'MSG91 / DLT SMS Gateway', 'SIMULATED', 'https://api.msg91.com/api/v5', '{"dev_otp":"123456"}', 1],
    ['PUSH_FCM', 'Firebase Cloud Messaging (Android/iOS)', 'SIMULATED', 'https://fcm.googleapis.com', '{}', 1],
    ['GOOGLE_MAPS', 'Google Maps Platform', 'SIMULATED', 'https://maps.googleapis.com', '{}', 1],
    ['CLOUD_STORAGE', 'AWS S3 / Cloudflare R2 (Local in dev)', 'SIMULATED', '/uploads', '{}', 1],
    ['EMAIL_SMTP', 'Transnational SMTP / SES', 'SIMULATED', 'smtp://localhost', '{}', 1],
    ['PAYMENT_GATEWAY', 'Razorpay / UPI (Future Ready)', 'DISABLED', 'https://api.razorpay.com/v1', '{"online_payment_enabled":false}', 0],
    ['ANALYTICS', 'Privacy-First Org Analytics', 'LIVE', '/api/v1/analytics/dashboard', '{}', 1],
  ];
  for (const [sc, prov, mode, url, cfg, en] of integrations) {
    core.run(`INSERT INTO api_integrations (service_code, provider_name, mode, endpoint_url, config_json, is_enabled, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)`, [sc, prov, mode, url, cfg, en, uidSuper]);
  }

  // Initial Audit Entry
  core.run(
    `INSERT INTO audit_logs (actor_user_id, actor_name, actor_role, action, module, entity_type, entity_id, after_json)
     VALUES (?, 'Super Administrator', 'SUPER_ADMIN', 'SYSTEM_SEED', 'SYSTEM', 'DATABASE', 'v2.0', '{"isolated":["srs_core","srs_civic","srs_election"]}')`,
    [uidSuper]
  );

  // ========================================================================
  // ISOLATED DB 2: srs_civic.db (Zero link to srs_core members!)
  // ========================================================================
  civic.run(
    `INSERT INTO civic_public_profiles (slug, leader_name, designation_title, bio_en, bio_hi, vision_statement, constituency_area, office_address, public_email)
     VALUES ('dharmendra-jaiswal', 'धर्मेंद्र जायसवाल (Dharmendra Jaiswal)', 'National President & Social Leader',
             'Dedicated to grassroots civic service, youth empowerment, healthcare access, and transparent public outreach.',
             'जमीनी समाज सेवा, युवा सशक्तिकरण, स्वास्थ्य सहायता और पारदर्शी जनसंपर्क के लिए समर्पित।',
             'जनसेवा ही राष्ट्र सेवा है।', 'Eastern Uttar Pradesh / पूर्वांचल', 'राष्ट्रीय कार्यालय, नई दिल्ली / क्षेत्रीय संपर्क कार्यालय, देवरिया', 'publicoffice@shivrashtrasena.org')`
  );
  civic.run(
    `INSERT INTO civic_social_work_archive (title_en, title_hi, category, area_name, work_date, summary, impact_metrics_json, source_ref)
     VALUES ('Winter Blanket & Ration Distribution Drive', 'शीतकालीन कंबल एवं राशन वितरण अभियान', 'POOR_FAMILY', 'Deoria & Gorakhpur', '2026-12-10', 'Distributed warm blankets and essential ration kits to needy families.', '{"families_helped":450,"volunteers":85}', 'CIV-ARC-2026-01')`
  );
  civic.run(
    `INSERT INTO civic_public_events (title_en, title_hi, event_date, venue, area_name, description, status)
     VALUES ('Public Jan Samvad Chaupal', 'सार्वजनिक जन-संवाद चौपाल', '2026-12-28', 'नगर पंचायत मैदान, रुद्रपुर', 'Rudrapur, Deoria', 'Open public listening session for civic infrastructure & welfare issues.', 'UPCOMING')`
  );
  civic.run(
    `INSERT INTO civic_jan_samasya_records (ref_no, citizen_name, citizen_mobile, ward_or_area, issue_category, issue_summary, issue_details, consent_for_followup, status)
     VALUES ('CIV-JS-2026-0001', 'रामेश्वर निषाद', '9500000001', 'Ward 02, Deoria', 'ROAD_DRAINAGE', 'नाली की सफाई एवं जलभराव समस्या', 'मुख्य मार्ग पर बारिश के बाद जलभराव की स्थिति।', 1, 'VERIFIED')`
  );
  civic.run(
    `INSERT INTO civic_public_feedback (citizen_name, area_name, topic, rating, feedback_text, consent_recorded)
     VALUES ('संगीता वर्मा', 'Civil Lines, Deoria', 'Social Camp', 5, 'निःशुल्क स्वास्थ्य शिविर बहुत उपयोगी और सुव्यवस्थित रहा।', 1)`
  );
  civic.run(
    `INSERT INTO civic_press_documents (doc_type, title_en, title_hi, published_date, summary)
     VALUES ('ACTIVITY_REPORT', 'Annual Civic Impact Report 2026', 'वार्षिक नागरिक सेवा प्रभाव रिपोर्ट 2026', '2026-12-01', 'Consolidated public summary of blood donation, education aid, and relief drives.')`
  );

  // ========================================================================
  // ISOLATED DB 3: srs_election.db (Zero link to srs_core members!)
  // ========================================================================
  const campId = Number(election.run(
    `INSERT INTO election_campaigns (campaign_code, election_type, constituency_name, candidate_name, election_date, spending_limit_inr, status)
     VALUES ('ELC-FUTURE-2027-01', 'FUTURE_COMPLIANCE_SANDBOX', 'Sample Constituency (Future Ready)', 'Compliance Placeholder', '2027-03-15', 4000000, 'PLANNING')`
  ).lastInsertRowid);
  election.run(
    `INSERT INTO election_expense_entries (voucher_no, campaign_id, expense_category, vendor_name, vendor_gst_or_pan, expense_date, description, amount_inr, payment_mode, payment_receipt_ref, mcmc_approval_ref, approval_status, member_data_used_flag, entered_by_name)
     VALUES ('ELC-VCH-2026-0001', ?, 'PRINTING', 'Sample Printers Pvt Ltd', 'GSTIN09AABCU9603R1ZM', '2026-12-05', 'Compliance demo — informational pamphlet printing estimate', 18500, 'BANK_TRANSFER', 'TXN-DEMO-001', 'MCMC-PRE-DEMO', 'DRAFT', 0, 'Super Administrator')`,
    [campId]
  );
  election.run(
    `INSERT INTO election_expense_entries (voucher_no, campaign_id, expense_category, vendor_name, vendor_gst_or_pan, expense_date, description, amount_inr, payment_mode, payment_receipt_ref, mcmc_approval_ref, approval_status, member_data_used_flag, entered_by_name)
     VALUES ('ELC-VCH-2026-0002', ?, 'VEHICLE', 'Sample Mobility Services', 'GSTIN09AABCS1234F1Z5', '2026-12-08', 'Compliance demo — logistics vehicle log placeholder', 12000, 'CHEQUE', 'CHQ-DEMO-002', '', 'DRAFT', 0, 'Super Administrator')`,
    [campId]
  );
  election.run(
    `INSERT INTO election_compliance_documents (campaign_id, doc_type, title, filed_date, remarks)
     VALUES (?, 'MCMC_CERTIFICATE', 'MCMC Pre-Certification Template (Placeholder)', '2026-12-01', 'Ready for future authorized election filings.')`,
    [campId]
  );
  election.run(
    `INSERT INTO election_audit_logs (actor_name, action, entity_type, entity_id, details_json)
     VALUES ('SYSTEM', 'INIT_ISOLATED_COMPLIANCE_DB', 'election_campaigns', '1', '{"note":"Strictly isolated from srs_core member database"}')`
  );

  console.log('[SEED] Completed successfully across srs_core.db, srs_civic.db, srs_election.db!');
}

if (require.main === module) {
  require('dotenv').config();
  initDatabases();
  seedIfEmpty();
  console.log('[SEED] CLI run complete.');
}

module.exports = { seedIfEmpty };
