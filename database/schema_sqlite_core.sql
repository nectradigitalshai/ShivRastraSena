-- ============================================================================
-- SHIV RASHTRA SENA — SQLITE RUNTIME DDL: DB 1 (srs_core.db)
-- Organizational, Membership, Events, Comms, Media, Social, Complaints, CMS
-- ============================================================================
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS org_levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  rank_order INTEGER UNIQUE NOT NULL,
  is_system_level INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS org_units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level_id INTEGER NOT NULL REFERENCES org_levels(id),
  parent_id INTEGER REFERENCES org_units(id),
  code TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  materialized_path TEXT NOT NULL,
  pincode TEXT,
  geo_lat REAL,
  geo_lng REAL,
  office_address TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_org_units_parent ON org_units(parent_id);
CREATE INDEX IF NOT EXISTS idx_org_units_level ON org_units(level_id);
CREATE INDEX IF NOT EXISTS idx_org_units_path ON org_units(materialized_path);

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  scope_level_code TEXT,
  permissions_json TEXT NOT NULL DEFAULT '{}',
  is_system INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uuid TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  mobile TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE,
  password_hash TEXT,
  photo_url TEXT,
  preferred_lang TEXT NOT NULL DEFAULT 'hi',
  primary_org_unit_id INTEGER REFERENCES org_units(id),
  member_tier TEXT NOT NULL DEFAULT 'NONE',
  is_verified INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  deactivated_at TEXT,
  deactivation_reason TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_org_unit ON users(primary_org_unit_id);

CREATE TABLE IF NOT EXISTS user_role_scopes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  role_id INTEGER NOT NULL REFERENCES roles(id),
  org_unit_id INTEGER REFERENCES org_units(id),
  granted_by INTEGER REFERENCES users(id),
  valid_from TEXT NOT NULL DEFAULT (datetime('now')),
  valid_until TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, role_id, org_unit_id)
);

CREATE TABLE IF NOT EXISTS otp_verifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mobile TEXT NOT NULL,
  purpose TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TEXT NOT NULL,
  verified_at TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_otp_mobile_purpose ON otp_verifications(mobile, purpose);

CREATE TABLE IF NOT EXISTS login_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  mobile_attempted TEXT,
  auth_method TEXT NOT NULL,
  status TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  device_info TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  token_jti TEXT UNIQUE NOT NULL,
  platform TEXT NOT NULL DEFAULT 'WEB',
  push_token TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS membership_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  membership_type TEXT UNIQUE NOT NULL,
  display_name_en TEXT NOT NULL,
  display_name_hi TEXT NOT NULL,
  fee_amount REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  validity_months INTEGER,
  renewal_reminder_days INTEGER NOT NULL DEFAULT 30,
  requires_ho_approval INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  updated_by INTEGER REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS temporary_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  temp_member_no TEXT UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id),
  full_name TEXT NOT NULL,
  father_or_husband_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  gender TEXT,
  mobile TEXT UNIQUE NOT NULL,
  email TEXT,
  photo_url TEXT,
  address TEXT NOT NULL,
  state_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  district_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  assembly_unit_id INTEGER REFERENCES org_units(id),
  mandal_unit_id INTEGER REFERENCES org_units(id),
  ward_unit_id INTEGER REFERENCES org_units(id),
  pincode TEXT NOT NULL,
  requested_type TEXT NOT NULL DEFAULT 'ORDINARY',
  declaration_accepted INTEGER NOT NULL DEFAULT 1,
  otp_verified INTEGER NOT NULL DEFAULT 0,
  otp_verified_at TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
  review_remarks TEXT,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  promoted_final_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_temp_status ON temporary_members(status);
CREATE INDEX IF NOT EXISTS idx_temp_district ON temporary_members(district_unit_id);

CREATE TABLE IF NOT EXISTS final_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  permanent_member_no TEXT UNIQUE NOT NULL,
  promoted_from_temp_id INTEGER UNIQUE REFERENCES temporary_members(id),
  user_id INTEGER REFERENCES users(id),
  full_name TEXT NOT NULL,
  father_or_husband_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  gender TEXT,
  mobile TEXT UNIQUE NOT NULL,
  email TEXT,
  photo_url TEXT,
  address TEXT NOT NULL,
  state_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  district_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  assembly_unit_id INTEGER REFERENCES org_units(id),
  mandal_unit_id INTEGER REFERENCES org_units(id),
  ward_unit_id INTEGER REFERENCES org_units(id),
  pincode TEXT NOT NULL,
  membership_category TEXT NOT NULL DEFAULT 'FINAL',
  fee_amount_due REAL NOT NULL DEFAULT 0,
  fee_payment_status TEXT NOT NULL DEFAULT 'WAIVED',
  fee_verified_by INTEGER REFERENCES users(id),
  fee_verified_at TEXT,
  fee_receipt_ref TEXT,
  ho_approved_by INTEGER NOT NULL REFERENCES users(id),
  ho_approved_at TEXT NOT NULL DEFAULT (datetime('now')),
  valid_from TEXT NOT NULL,
  valid_until TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  deactivation_reason TEXT,
  certificate_no TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_final_district ON final_members(district_unit_id);
CREATE INDEX IF NOT EXISTS idx_final_status ON final_members(status);

CREATE TABLE IF NOT EXISTS membership_status_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_tier TEXT NOT NULL,
  member_record_id INTEGER NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  action_type TEXT NOT NULL,
  remarks TEXT,
  actor_user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS member_consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  mobile TEXT NOT NULL,
  consent_channel TEXT NOT NULL,
  is_granted INTEGER NOT NULL DEFAULT 0,
  is_dnc INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL,
  policy_version TEXT NOT NULL DEFAULT 'v2.0',
  recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (mobile, consent_channel)
);

CREATE TABLE IF NOT EXISTS digital_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_type TEXT NOT NULL,
  card_number TEXT UNIQUE NOT NULL,
  qr_token TEXT UNIQUE NOT NULL,
  member_tier TEXT,
  member_record_id INTEGER,
  appointment_id INTEGER,
  holder_name TEXT NOT NULL,
  designation_snapshot TEXT,
  org_unit_snapshot TEXT NOT NULL,
  photo_url TEXT,
  design_variant TEXT NOT NULL,
  issued_at TEXT NOT NULL DEFAULT (datetime('now')),
  valid_until TEXT,
  is_revoked INTEGER NOT NULL DEFAULT 0,
  revoked_reason TEXT,
  issued_by INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS positions_master (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  level_id INTEGER NOT NULL REFERENCES org_levels(id),
  default_seat_count INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 100,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS position_allocations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  position_id INTEGER NOT NULL REFERENCES positions_master(id),
  approved_count INTEGER NOT NULL DEFAULT 1 CHECK (approved_count >= 1),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (org_unit_id, position_id)
);

CREATE TABLE IF NOT EXISTS appointment_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_no TEXT UNIQUE NOT NULL,
  allocation_id INTEGER NOT NULL REFERENCES position_allocations(id),
  applicant_user_id INTEGER REFERENCES users(id),
  final_member_id INTEGER REFERENCES final_members(id),
  temp_member_id INTEGER REFERENCES temporary_members(id),
  statement_of_purpose TEXT,
  experience_summary TEXT,
  attachment_url TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  review_remarks TEXT,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_no TEXT UNIQUE NOT NULL,
  allocation_id INTEGER NOT NULL REFERENCES position_allocations(id),
  seat_slot_no INTEGER NOT NULL DEFAULT 1,
  org_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  position_id INTEGER NOT NULL REFERENCES positions_master(id),
  user_id INTEGER REFERENCES users(id),
  final_member_id INTEGER REFERENCES final_members(id),
  holder_name TEXT NOT NULL,
  holder_mobile TEXT NOT NULL,
  holder_photo_url TEXT,
  show_phone_publicly INTEGER NOT NULL DEFAULT 0,
  appointed_by INTEGER NOT NULL REFERENCES users(id),
  appointment_date TEXT NOT NULL,
  tenure_start TEXT NOT NULL,
  tenure_end TEXT,
  previous_appointment_id INTEGER REFERENCES appointments(id),
  qr_token TEXT UNIQUE NOT NULL,
  letter_pdf_url TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  revoke_reason TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_seat_slot
  ON appointments(allocation_id, seat_slot_no)
  WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_code TEXT UNIQUE NOT NULL,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  objective TEXT,
  event_type TEXT NOT NULL DEFAULT 'MEETING',
  org_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  state_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  district_unit_id INTEGER REFERENCES org_units(id),
  assembly_unit_id INTEGER REFERENCES org_units(id),
  mandal_unit_id INTEGER REFERENCES org_units(id),
  event_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT,
  venue_name TEXT NOT NULL,
  venue_address TEXT,
  google_maps_url TEXT,
  organizer_name TEXT NOT NULL,
  chief_guest TEXT,
  special_guests TEXT,
  poster_url TEXT,
  checkin_qr_token TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'UPCOMING',
  is_public INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS event_invitees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  member_tier TEXT NOT NULL,
  member_record_id INTEGER NOT NULL,
  user_id INTEGER REFERENCES users(id),
  member_name TEXT NOT NULL,
  member_mobile TEXT NOT NULL,
  district_unit_id INTEGER REFERENCES org_units(id),
  personal_qr_token TEXT UNIQUE NOT NULL,
  invited_via TEXT NOT NULL DEFAULT 'APP',
  invited_by INTEGER REFERENCES users(id),
  invited_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (event_id, member_mobile)
);

CREATE TABLE IF NOT EXISTS event_rsvps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  invitee_id INTEGER REFERENCES event_invitees(id),
  member_mobile TEXT NOT NULL,
  member_name TEXT NOT NULL,
  response_status TEXT NOT NULL,
  decline_reason_code TEXT,
  decline_notes TEXT,
  response_channel TEXT NOT NULL DEFAULT 'APP',
  responded_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (event_id, member_mobile)
);

CREATE TABLE IF NOT EXISTS event_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  invitee_id INTEGER REFERENCES event_invitees(id),
  member_tier TEXT,
  member_record_id INTEGER,
  member_name TEXT NOT NULL,
  member_mobile TEXT NOT NULL,
  checkin_method TEXT NOT NULL DEFAULT 'QR_SCAN',
  scanned_by INTEGER REFERENCES users(id),
  checked_in_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (event_id, member_mobile)
);

CREATE TABLE IF NOT EXISTS ai_call_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_code TEXT UNIQUE NOT NULL,
  event_id INTEGER REFERENCES events(id),
  org_unit_id INTEGER REFERENCES org_units(id),
  title TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'hi',
  voice_mode TEXT NOT NULL DEFAULT 'TTS',
  script_text TEXT NOT NULL,
  personalized_greeting INTEGER NOT NULL DEFAULT 1,
  audio_file_url TEXT,
  caller_id_dlt TEXT NOT NULL,
  dlt_template_id TEXT,
  provider_name TEXT NOT NULL DEFAULT 'SIMULATOR',
  disclosure_prefix TEXT NOT NULL,
  scheduled_at TEXT,
  max_retries INTEGER NOT NULL DEFAULT 2,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  total_selected INTEGER NOT NULL DEFAULT 0,
  total_eligible INTEGER NOT NULL DEFAULT 0,
  total_dnc_skipped INTEGER NOT NULL DEFAULT 0,
  total_success INTEGER NOT NULL DEFAULT 0,
  total_failed INTEGER NOT NULL DEFAULT 0,
  total_not_answered INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER NOT NULL REFERENCES users(id),
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_call_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES ai_call_campaigns(id),
  event_id INTEGER REFERENCES events(id),
  recipient_name TEXT NOT NULL,
  recipient_mobile TEXT NOT NULL,
  district_unit_id INTEGER REFERENCES org_units(id),
  consent_verified INTEGER NOT NULL DEFAULT 0,
  dnc_blocked INTEGER NOT NULL DEFAULT 0,
  rendered_script TEXT NOT NULL,
  call_status TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  retry_count INTEGER NOT NULL DEFAULT 0,
  provider_call_sid TEXT,
  failure_reason TEXT,
  called_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_code TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'hi',
  body_text TEXT NOT NULL,
  buttons_json TEXT,
  bsp_template_id TEXT,
  approval_status TEXT NOT NULL DEFAULT 'APPROVED',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_code TEXT UNIQUE NOT NULL,
  template_id INTEGER REFERENCES whatsapp_templates(id),
  event_id INTEGER REFERENCES events(id),
  org_unit_id INTEGER REFERENCES org_units(id),
  target_scope TEXT NOT NULL,
  title TEXT NOT NULL,
  message_body TEXT NOT NULL,
  provider_name TEXT NOT NULL DEFAULT 'SIMULATOR',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  total_sent INTEGER NOT NULL DEFAULT 0,
  total_delivered INTEGER NOT NULL DEFAULT 0,
  total_read INTEGER NOT NULL DEFAULT 0,
  total_failed INTEGER NOT NULL DEFAULT 0,
  total_opted_out INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS whatsapp_message_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER REFERENCES whatsapp_campaigns(id),
  event_id INTEGER REFERENCES events(id),
  recipient_name TEXT NOT NULL,
  recipient_mobile TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'OUTBOUND',
  provider_message_id TEXT UNIQUE,
  message_body TEXT NOT NULL,
  delivery_status TEXT NOT NULL,
  interactive_reply_code TEXT,
  failure_reason TEXT,
  sent_at TEXT,
  delivered_at TEXT,
  read_at TEXT,
  replied_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_uuid TEXT UNIQUE NOT NULL,
  event_id INTEGER REFERENCES events(id),
  org_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  state_unit_id INTEGER REFERENCES org_units(id),
  district_unit_id INTEGER REFERENCES org_units(id),
  materialized_path TEXT NOT NULL,
  media_type TEXT NOT NULL,
  title TEXT,
  caption TEXT,
  file_url TEXT NOT NULL,
  thumbnail_url TEXT,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  sha256_hash TEXT UNIQUE NOT NULL,
  media_date TEXT NOT NULL,
  publish_consent_ok INTEGER NOT NULL DEFAULT 1,
  approval_status TEXT NOT NULL DEFAULT 'PENDING',
  is_public INTEGER NOT NULL DEFAULT 1,
  uploaded_by INTEGER REFERENCES users(id),
  approved_by INTEGER REFERENCES users(id),
  approved_at TEXT,
  download_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_media_approval_path ON media_assets(approval_status, materialized_path);

CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  notice_no TEXT UNIQUE NOT NULL,
  notice_type TEXT NOT NULL,
  org_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  body TEXT NOT NULL,
  attachment_url TEXT,
  priority TEXT NOT NULL DEFAULT 'NORMAL',
  is_archived INTEGER NOT NULL DEFAULT 0,
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notice_reads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  notice_id INTEGER NOT NULL REFERENCES notices(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  read_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (notice_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_code TEXT UNIQUE NOT NULL,
  group_type TEXT NOT NULL,
  org_unit_id INTEGER REFERENCES org_units(id),
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  description TEXT,
  only_admins_can_post INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_group_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES chat_groups(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  member_role TEXT NOT NULL DEFAULT 'MEMBER',
  is_muted INTEGER NOT NULL DEFAULT 0,
  is_blocked INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES chat_groups(id),
  sender_user_id INTEGER NOT NULL REFERENCES users(id),
  sender_name TEXT NOT NULL,
  message_type TEXT NOT NULL DEFAULT 'TEXT',
  content_text TEXT,
  attachment_url TEXT,
  attachment_name TEXT,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  deleted_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_message_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id INTEGER NOT NULL REFERENCES chat_messages(id),
  reported_by INTEGER NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  reviewed_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS social_service_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref_no TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  applicant_mobile TEXT NOT NULL,
  district_unit_id INTEGER NOT NULL REFERENCES org_units(id),
  assembly_unit_id INTEGER REFERENCES org_units(id),
  user_id INTEGER REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  urgency TEXT NOT NULL DEFAULT 'NORMAL',
  attachment_url TEXT,
  assigned_officer_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'RECEIVED',
  resolution_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS social_service_updates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES social_service_requests(id),
  status TEXT NOT NULL,
  note TEXT,
  updated_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_no TEXT UNIQUE NOT NULL,
  entry_type TEXT NOT NULL DEFAULT 'COMPLAINT',
  complainant_name TEXT NOT NULL,
  complainant_mobile TEXT NOT NULL,
  district_unit_id INTEGER REFERENCES org_units(id),
  user_id INTEGER REFERENCES users(id),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  attachment_url TEXT,
  assigned_officer_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'OPEN',
  resolution_details TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS news_articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  summary TEXT,
  body TEXT NOT NULL,
  cover_image_url TEXT,
  org_unit_id INTEGER REFERENCES org_units(id),
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  author_user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cms_pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_key TEXT UNIQUE NOT NULL,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  content_en TEXT NOT NULL,
  content_hi TEXT NOT NULL,
  updated_by INTEGER REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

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

CREATE TABLE IF NOT EXISTS payment_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT UNIQUE NOT NULL,
  purpose TEXT NOT NULL,
  payer_user_id INTEGER REFERENCES users(id),
  payer_name TEXT NOT NULL,
  payer_mobile TEXT NOT NULL,
  reference_type TEXT,
  reference_id INTEGER,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  gateway_name TEXT NOT NULL DEFAULT 'DISABLED',
  gateway_order_id TEXT,
  status TEXT NOT NULL DEFAULT 'DISABLED_PENDING',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES payment_orders(id),
  gateway_payment_id TEXT,
  payment_method TEXT,
  amount REAL NOT NULL,
  status TEXT NOT NULL,
  receipt_no TEXT UNIQUE,
  raw_webhook_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_refunds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL REFERENCES payment_transactions(id),
  refund_amount REAL NOT NULL,
  reason TEXT NOT NULL,
  gateway_refund_id TEXT,
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  processed_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_group TEXT NOT NULL,
  setting_value TEXT NOT NULL,
  description TEXT,
  updated_by INTEGER REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS api_integrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service_code TEXT UNIQUE NOT NULL,
  provider_name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'SIMULATED',
  endpoint_url TEXT,
  config_json TEXT NOT NULL DEFAULT '{}',
  is_enabled INTEGER NOT NULL DEFAULT 1,
  last_checked_at TEXT,
  updated_by INTEGER REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id INTEGER,
  actor_name TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  before_json TEXT,
  after_json TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_module_time ON audit_logs(module, created_at);

CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_no TEXT UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id),
  mobile TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  processed_by INTEGER REFERENCES users(id),
  processed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS i18n_strings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lang_code TEXT NOT NULL,
  string_key TEXT NOT NULL,
  string_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (lang_code, string_key)
);
