const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || './data');
const UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');
const SCHEMA_DIR = path.resolve(__dirname, '../../database');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Three PHYSICALLY ISOLATED SQLite database files (matching srs_core, srs_civic, srs_election)
const coreDb = new DatabaseSync(path.join(DATA_DIR, 'srs_core.db'));
const civicDb = new DatabaseSync(path.join(DATA_DIR, 'srs_civic.db'));
const electionDb = new DatabaseSync(path.join(DATA_DIR, 'srs_election.db'));

function initDatabases() {
  const coreSql = fs.readFileSync(path.join(SCHEMA_DIR, 'schema_sqlite_core.sql'), 'utf8');
  const civicSql = fs.readFileSync(path.join(SCHEMA_DIR, 'schema_sqlite_civic.sql'), 'utf8');
  const electionSql = fs.readFileSync(path.join(SCHEMA_DIR, 'schema_sqlite_election.sql'), 'utf8');

  coreDb.exec(coreSql);
  civicDb.exec(civicSql);
  electionDb.exec(electionSql);

  // Idempotent CMS migration for existing databases
  coreDb.exec(`
    CREATE TABLE IF NOT EXISTS cms_editor_permissions (
      user_id INTEGER PRIMARY KEY REFERENCES users(id),
      can_branding INTEGER NOT NULL DEFAULT 0,
      can_pages INTEGER NOT NULL DEFAULT 1,
      can_events INTEGER NOT NULL DEFAULT 0,
      can_media INTEGER NOT NULL DEFAULT 0,
      can_news INTEGER NOT NULL DEFAULT 0,
      can_notices INTEGER NOT NULL DEFAULT 0,
      granted_by INTEGER REFERENCES users(id),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const hasCmsRole = coreDb.prepare(`SELECT id FROM roles WHERE code = 'CMS_EDITOR'`).get();
  if (!hasCmsRole) {
    coreDb.prepare(
      `INSERT INTO roles (code, name_en, name_hi, scope_level_code, permissions_json)
       VALUES ('CMS_EDITOR', 'CMS Content Editor', 'CMS सामग्री संपादक', 'NATIONAL', '{"cms":true}')`
    ).run();
  }

  // Ensure editable Website & Hero CMS keys exist in system_settings (idempotent)
  const cmsDefaults = [
    ['ribbon_suffix_hi', 'WEBSITE', 'राष्ट्रीय मुख्यालय से ग्राम पंचायत तक', 'Top ribbon suffix text'],
    ['hero_badge', 'WEBSITE', 'ONE ORGANIZATION – ONE DIGITAL PLATFORM', 'Homepage hero badge text'],
    ['hero_title_en', 'WEBSITE', 'Shiv Rashtra Sena', 'Homepage hero main title (EN)'],
    ['hero_title_hi', 'WEBSITE', 'शिव राष्ट्र सेना', 'Homepage hero main title (HI)'],
    ['hero_subtitle_en', 'WEBSITE', 'Complete AI-Powered Digital Organization Platform', 'Homepage hero subtitle (EN)'],
    ['hero_subtitle_hi', 'WEBSITE', 'संपूर्ण AI-सक्षम डिजिटल संगठन प्रबंधन प्रणाली', 'Homepage hero subtitle (HI)'],
    ['hero_desc_en', 'WEBSITE', 'Connecting National HQ down to State, District, Assembly, Mandal, Ward & Gram Panchayat with Digital Membership, QR ID Cards, Appointments, Vacancies, AI Voice Calling, WhatsApp Automation, RSVP, QR Attendance, and Central Media Gallery.', 'Homepage hero description (EN)'],
    ['hero_desc_hi', 'WEBSITE', 'राष्ट्रीय मुख्यालय से लेकर प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक सदस्यता, डिजिटल आईडी कार्ड, नियुक्तियाँ, रिक्त पद, AI Voice Calling, WhatsApp Automation, RSVP, QR उपस्थिति एवं केंद्रीय मीडिया गैलरी — सब कुछ एक ही सुरक्षित प्लेटफॉर्म पर।', 'Homepage hero description (HI)'],
    ['hero_cta_primary_en', 'WEBSITE', 'Apply for Free Membership', 'Hero primary button (EN)'],
    ['hero_cta_primary_hi', 'WEBSITE', 'निःशुल्क सदस्यता के लिए आवेदन करें', 'Hero primary button (HI)'],
    ['hero_cta_secondary_en', 'WEBSITE', 'Explore Organization', 'Hero secondary button (EN)'],
    ['hero_cta_secondary_hi', 'WEBSITE', 'अपना संगठन देखें', 'Hero secondary button (HI)'],
    ['contact_address', 'WEBSITE', 'National Head Office, New Delhi, India', 'Footer office address'],
    ['footer_copyright', 'WEBSITE', 'Shiv Rashtra Sena (शिव राष्ट्र सेना) • All Rights Reserved • Online Payment Disabled (Architecture Ready)', 'Footer copyright text'],
    ['social_facebook', 'WEBSITE', '', 'Facebook page URL'],
    ['social_instagram', 'WEBSITE', '', 'Instagram profile URL'],
    ['social_youtube', 'WEBSITE', '', 'YouTube channel URL'],
    ['social_x', 'WEBSITE', '', 'X / Twitter profile URL'],
  ];
  const insertSetting = coreDb.prepare(
    `INSERT OR IGNORE INTO system_settings (setting_key, setting_group, setting_value, description) VALUES (?, ?, ?, ?)`
  );
  for (const row of cmsDefaults) insertSetting.run(...row);
}

// Convenience wrapper matching better-sqlite3 ergonomics using node:sqlite DatabaseSync
function q(db) {
  return {
    all: (sql, params = []) => db.prepare(sql).all(...params),
    get: (sql, params = []) => db.prepare(sql).get(...params),
    run: (sql, params = []) => db.prepare(sql).run(...params),
    exec: (sql) => db.exec(sql),
  };
}

module.exports = {
  DATA_DIR,
  UPLOAD_DIR,
  coreDb,
  civicDb,
  electionDb,
  core: q(coreDb),
  civic: q(civicDb),
  election: q(electionDb),
  initDatabases,
};
