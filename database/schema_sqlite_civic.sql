-- ============================================================================
-- SHIV RASHTRA SENA — SQLITE RUNTIME DDL: DB 2 (srs_civic.db)
-- PHYSICALLY ISOLATED Public Leadership & Civic Engagement Database
-- ZERO foreign keys or joins to srs_core.db
-- ============================================================================
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS civic_public_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  leader_name TEXT NOT NULL,
  designation_title TEXT NOT NULL,
  bio_en TEXT,
  bio_hi TEXT,
  vision_statement TEXT,
  photo_url TEXT,
  constituency_area TEXT,
  office_address TEXT,
  public_email TEXT,
  social_links_json TEXT DEFAULT '{}',
  is_published INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS civic_social_work_archive (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  category TEXT NOT NULL,
  area_name TEXT NOT NULL,
  work_date TEXT NOT NULL,
  summary TEXT NOT NULL,
  impact_metrics_json TEXT DEFAULT '{}',
  media_url TEXT,
  source_ref TEXT,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS civic_public_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  event_date TEXT NOT NULL,
  venue TEXT NOT NULL,
  area_name TEXT NOT NULL,
  description TEXT,
  poster_url TEXT,
  status TEXT NOT NULL DEFAULT 'UPCOMING',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS civic_jan_samasya_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref_no TEXT UNIQUE NOT NULL,
  citizen_name TEXT NOT NULL,
  citizen_mobile TEXT NOT NULL,
  ward_or_area TEXT NOT NULL,
  issue_category TEXT NOT NULL,
  issue_summary TEXT NOT NULL,
  issue_details TEXT NOT NULL,
  photo_url TEXT,
  consent_for_followup INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'RECEIVED',
  resolution_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS civic_public_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  citizen_name TEXT NOT NULL,
  area_name TEXT,
  topic TEXT NOT NULL,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  feedback_text TEXT NOT NULL,
  consent_recorded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS civic_press_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_type TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  published_date TEXT NOT NULL,
  summary TEXT,
  file_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
