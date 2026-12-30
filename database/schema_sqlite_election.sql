-- ============================================================================
-- SHIV RASHTRA SENA — SQLITE RUNTIME DDL: DB 3 (srs_election.db)
-- PHYSICALLY ISOLATED Future Election Compliance Database
-- ZERO foreign keys or joins to srs_core.db
-- ============================================================================
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS election_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_code TEXT UNIQUE NOT NULL,
  election_type TEXT NOT NULL,
  constituency_name TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  election_date TEXT,
  spending_limit_inr REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PLANNING',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS election_expense_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voucher_no TEXT UNIQUE NOT NULL,
  campaign_id INTEGER NOT NULL REFERENCES election_campaigns(id),
  expense_category TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  vendor_gst_or_pan TEXT,
  expense_date TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_inr REAL NOT NULL CHECK (amount_inr >= 0),
  payment_mode TEXT NOT NULL,
  payment_receipt_ref TEXT,
  bill_document_url TEXT,
  mcmc_approval_ref TEXT,
  approval_status TEXT NOT NULL DEFAULT 'DRAFT',
  member_data_used_flag INTEGER NOT NULL DEFAULT 0,
  entered_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS election_compliance_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES election_campaigns(id),
  doc_type TEXT NOT NULL,
  title TEXT NOT NULL,
  file_url TEXT,
  filed_date TEXT,
  remarks TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS election_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
