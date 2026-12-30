-- ============================================================================
-- SHIV RASHTRA SENA — DIGITAL ORGANIZATION MANAGEMENT SYSTEM (SRS v2.0)
-- PRODUCTION POSTGRESQL 16+ SCHEMA DDL (3 PHYSICALLY ISOLATED SCHEMAS)
-- Schemas: srs_core | srs_civic | srs_election
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS srs_core;
CREATE SCHEMA IF NOT EXISTS srs_civic;
CREATE SCHEMA IF NOT EXISTS srs_election;

-- ============================================================================
-- SCHEMA 1: srs_core (Organizational & Membership Operations)
-- ============================================================================
SET search_path TO srs_core;

CREATE TABLE IF NOT EXISTS org_levels (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(40) UNIQUE NOT NULL,
  name_en VARCHAR(100) NOT NULL,
  name_hi VARCHAR(150) NOT NULL,
  rank_order INTEGER UNIQUE NOT NULL,
  is_system_level BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS org_units (
  id BIGSERIAL PRIMARY KEY,
  level_id BIGINT NOT NULL REFERENCES org_levels(id),
  parent_id BIGINT REFERENCES org_units(id),
  code VARCHAR(60) UNIQUE NOT NULL,
  name_en VARCHAR(150) NOT NULL,
  name_hi VARCHAR(200) NOT NULL,
  materialized_path VARCHAR(500) NOT NULL,
  pincode VARCHAR(10),
  geo_lat DOUBLE PRECISION,
  geo_lng DOUBLE PRECISION,
  office_address TEXT,
  contact_phone VARCHAR(20),
  contact_email VARCHAR(150),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_org_units_parent ON org_units(parent_id);
CREATE INDEX IF NOT EXISTS idx_org_units_level ON org_units(level_id);
CREATE INDEX IF NOT EXISTS idx_org_units_path ON org_units(materialized_path text_pattern_ops);

CREATE TABLE IF NOT EXISTS roles (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  name_en VARCHAR(100) NOT NULL,
  name_hi VARCHAR(150) NOT NULL,
  scope_level_code VARCHAR(40),
  permissions_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  uuid UUID UNIQUE NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  mobile VARCHAR(15) UNIQUE NOT NULL,
  email VARCHAR(150) UNIQUE,
  password_hash VARCHAR(255),
  photo_url VARCHAR(500),
  preferred_lang VARCHAR(10) NOT NULL DEFAULT 'hi',
  primary_org_unit_id BIGINT REFERENCES org_units(id),
  member_tier VARCHAR(20) NOT NULL DEFAULT 'NONE',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deactivated_at TIMESTAMPTZ,
  deactivation_reason TEXT,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_org_unit ON users(primary_org_unit_id);

CREATE TABLE IF NOT EXISTS user_role_scopes (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  role_id BIGINT NOT NULL REFERENCES roles(id),
  org_unit_id BIGINT REFERENCES org_units(id),
  granted_by BIGINT REFERENCES users(id),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_id, org_unit_id)
);

CREATE TABLE IF NOT EXISTS otp_verifications (
  id BIGSERIAL PRIMARY KEY,
  mobile VARCHAR(15) NOT NULL,
  purpose VARCHAR(40) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_otp_mobile_purpose ON otp_verifications(mobile, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS login_history (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id),
  mobile_attempted VARCHAR(15),
  auth_method VARCHAR(30) NOT NULL,
  status VARCHAR(20) NOT NULL,
  ip_address VARCHAR(64),
  user_agent TEXT,
  device_info TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  token_jti VARCHAR(64) UNIQUE NOT NULL,
  platform VARCHAR(20) NOT NULL DEFAULT 'WEB',
  push_token VARCHAR(500),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_rules (
  id BIGSERIAL PRIMARY KEY,
  membership_type VARCHAR(30) UNIQUE NOT NULL,
  display_name_en VARCHAR(100) NOT NULL,
  display_name_hi VARCHAR(150) NOT NULL,
  fee_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  validity_months INTEGER,
  renewal_reminder_days INTEGER NOT NULL DEFAULT 30,
  requires_ho_approval BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by BIGINT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS temporary_members (
  id BIGSERIAL PRIMARY KEY,
  temp_member_no VARCHAR(40) UNIQUE NOT NULL,
  user_id BIGINT REFERENCES users(id),
  full_name VARCHAR(150) NOT NULL,
  father_or_husband_name VARCHAR(150) NOT NULL,
  dob DATE NOT NULL,
  gender VARCHAR(20),
  mobile VARCHAR(15) UNIQUE NOT NULL,
  email VARCHAR(150),
  photo_url VARCHAR(500),
  address TEXT NOT NULL,
  state_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  district_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  assembly_unit_id BIGINT REFERENCES org_units(id),
  mandal_unit_id BIGINT REFERENCES org_units(id),
  ward_unit_id BIGINT REFERENCES org_units(id),
  pincode VARCHAR(10) NOT NULL,
  requested_type VARCHAR(30) NOT NULL DEFAULT 'ORDINARY',
  declaration_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  otp_verified BOOLEAN NOT NULL DEFAULT FALSE,
  otp_verified_at TIMESTAMPTZ,
  status VARCHAR(40) NOT NULL DEFAULT 'PENDING_APPROVAL',
  review_remarks TEXT,
  reviewed_by BIGINT REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  promoted_final_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_temp_status ON temporary_members(status);
CREATE INDEX IF NOT EXISTS idx_temp_district ON temporary_members(district_unit_id);

CREATE TABLE IF NOT EXISTS final_members (
  id BIGSERIAL PRIMARY KEY,
  permanent_member_no VARCHAR(40) UNIQUE NOT NULL,
  promoted_from_temp_id BIGINT UNIQUE REFERENCES temporary_members(id),
  user_id BIGINT REFERENCES users(id),
  full_name VARCHAR(150) NOT NULL,
  father_or_husband_name VARCHAR(150) NOT NULL,
  dob DATE NOT NULL,
  gender VARCHAR(20),
  mobile VARCHAR(15) UNIQUE NOT NULL,
  email VARCHAR(150),
  photo_url VARCHAR(500),
  address TEXT NOT NULL,
  state_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  district_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  assembly_unit_id BIGINT REFERENCES org_units(id),
  mandal_unit_id BIGINT REFERENCES org_units(id),
  ward_unit_id BIGINT REFERENCES org_units(id),
  pincode VARCHAR(10) NOT NULL,
  membership_category VARCHAR(30) NOT NULL DEFAULT 'FINAL',
  fee_amount_due NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  fee_payment_status VARCHAR(30) NOT NULL DEFAULT 'WAIVED',
  fee_verified_by BIGINT REFERENCES users(id),
  fee_verified_at TIMESTAMPTZ,
  fee_receipt_ref VARCHAR(100),
  ho_approved_by BIGINT NOT NULL REFERENCES users(id),
  ho_approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_from DATE NOT NULL,
  valid_until DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  deactivation_reason TEXT,
  certificate_no VARCHAR(50) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_final_district ON final_members(district_unit_id);
CREATE INDEX IF NOT EXISTS idx_final_status ON final_members(status);

CREATE TABLE IF NOT EXISTS membership_status_history (
  id BIGSERIAL PRIMARY KEY,
  member_tier VARCHAR(20) NOT NULL,
  member_record_id BIGINT NOT NULL,
  from_status VARCHAR(40),
  to_status VARCHAR(40) NOT NULL,
  action_type VARCHAR(40) NOT NULL,
  remarks TEXT,
  actor_user_id BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS member_consents (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id),
  mobile VARCHAR(15) NOT NULL,
  consent_channel VARCHAR(40) NOT NULL,
  is_granted BOOLEAN NOT NULL DEFAULT FALSE,
  is_dnc BOOLEAN NOT NULL DEFAULT FALSE,
  source VARCHAR(40) NOT NULL,
  policy_version VARCHAR(20) NOT NULL DEFAULT 'v2.0',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (mobile, consent_channel)
);

CREATE TABLE IF NOT EXISTS digital_cards (
  id BIGSERIAL PRIMARY KEY,
  card_type VARCHAR(40) NOT NULL,
  card_number VARCHAR(60) UNIQUE NOT NULL,
  qr_token VARCHAR(100) UNIQUE NOT NULL,
  member_tier VARCHAR(20),
  member_record_id BIGINT,
  appointment_id BIGINT,
  holder_name VARCHAR(150) NOT NULL,
  designation_snapshot VARCHAR(150),
  org_unit_snapshot VARCHAR(250) NOT NULL,
  photo_url VARCHAR(500),
  design_variant VARCHAR(30) NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until DATE,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  revoked_reason TEXT,
  issued_by BIGINT REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS positions_master (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(60) UNIQUE NOT NULL,
  name_en VARCHAR(150) NOT NULL,
  name_hi VARCHAR(200) NOT NULL,
  level_id BIGINT NOT NULL REFERENCES org_levels(id),
  default_seat_count INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS position_allocations (
  id BIGSERIAL PRIMARY KEY,
  org_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  position_id BIGINT NOT NULL REFERENCES positions_master(id),
  approved_count INTEGER NOT NULL DEFAULT 1 CHECK (approved_count >= 1),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (org_unit_id, position_id)
);

CREATE TABLE IF NOT EXISTS appointment_applications (
  id BIGSERIAL PRIMARY KEY,
  application_no VARCHAR(50) UNIQUE NOT NULL,
  allocation_id BIGINT NOT NULL REFERENCES position_allocations(id),
  applicant_user_id BIGINT REFERENCES users(id),
  final_member_id BIGINT REFERENCES final_members(id),
  temp_member_id BIGINT REFERENCES temporary_members(id),
  statement_of_purpose TEXT,
  experience_summary TEXT,
  attachment_url VARCHAR(500),
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  review_remarks TEXT,
  reviewed_by BIGINT REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
  id BIGSERIAL PRIMARY KEY,
  appointment_no VARCHAR(60) UNIQUE NOT NULL,
  allocation_id BIGINT NOT NULL REFERENCES position_allocations(id),
  seat_slot_no INTEGER NOT NULL DEFAULT 1,
  org_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  position_id BIGINT NOT NULL REFERENCES positions_master(id),
  user_id BIGINT REFERENCES users(id),
  final_member_id BIGINT REFERENCES final_members(id),
  holder_name VARCHAR(150) NOT NULL,
  holder_mobile VARCHAR(15) NOT NULL,
  holder_photo_url VARCHAR(500),
  show_phone_publicly BOOLEAN NOT NULL DEFAULT FALSE,
  appointed_by BIGINT NOT NULL REFERENCES users(id),
  appointment_date DATE NOT NULL,
  tenure_start DATE NOT NULL,
  tenure_end DATE,
  previous_appointment_id BIGINT REFERENCES appointments(id),
  qr_token VARCHAR(100) UNIQUE NOT NULL,
  letter_pdf_url VARCHAR(500),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  revoke_reason TEXT,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Strictly prevents more than one active appointee on the same seat slot
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_seat_slot
  ON appointments(allocation_id, seat_slot_no)
  WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  event_code VARCHAR(50) UNIQUE NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  title_hi VARCHAR(250) NOT NULL,
  objective TEXT,
  event_type VARCHAR(40) NOT NULL DEFAULT 'MEETING',
  org_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  state_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  district_unit_id BIGINT REFERENCES org_units(id),
  assembly_unit_id BIGINT REFERENCES org_units(id),
  mandal_unit_id BIGINT REFERENCES org_units(id),
  event_date DATE NOT NULL,
  start_time VARCHAR(10) NOT NULL,
  end_time VARCHAR(10),
  venue_name VARCHAR(250) NOT NULL,
  venue_address TEXT,
  google_maps_url TEXT,
  organizer_name VARCHAR(150) NOT NULL,
  chief_guest VARCHAR(200),
  special_guests TEXT,
  poster_url VARCHAR(500),
  checkin_qr_token VARCHAR(100) UNIQUE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'UPCOMING',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_invitees (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id),
  member_tier VARCHAR(20) NOT NULL,
  member_record_id BIGINT NOT NULL,
  user_id BIGINT REFERENCES users(id),
  member_name VARCHAR(150) NOT NULL,
  member_mobile VARCHAR(15) NOT NULL,
  district_unit_id BIGINT REFERENCES org_units(id),
  personal_qr_token VARCHAR(100) UNIQUE NOT NULL,
  invited_via VARCHAR(100) NOT NULL DEFAULT 'APP',
  invited_by BIGINT REFERENCES users(id),
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, member_mobile)
);

CREATE TABLE IF NOT EXISTS event_rsvps (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id),
  invitee_id BIGINT REFERENCES event_invitees(id),
  member_mobile VARCHAR(15) NOT NULL,
  member_name VARCHAR(150) NOT NULL,
  response_status VARCHAR(30) NOT NULL,
  decline_reason_code VARCHAR(40),
  decline_notes TEXT,
  response_channel VARCHAR(30) NOT NULL DEFAULT 'APP',
  responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, member_mobile)
);

CREATE TABLE IF NOT EXISTS event_attendance (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES events(id),
  invitee_id BIGINT REFERENCES event_invitees(id),
  member_tier VARCHAR(20),
  member_record_id BIGINT,
  member_name VARCHAR(150) NOT NULL,
  member_mobile VARCHAR(15) NOT NULL,
  checkin_method VARCHAR(30) NOT NULL DEFAULT 'QR_SCAN',
  scanned_by BIGINT REFERENCES users(id),
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, member_mobile)
);

CREATE TABLE IF NOT EXISTS ai_call_campaigns (
  id BIGSERIAL PRIMARY KEY,
  campaign_code VARCHAR(50) UNIQUE NOT NULL,
  event_id BIGINT REFERENCES events(id),
  org_unit_id BIGINT REFERENCES org_units(id),
  title VARCHAR(200) NOT NULL,
  language VARCHAR(10) NOT NULL DEFAULT 'hi',
  voice_mode VARCHAR(20) NOT NULL DEFAULT 'TTS',
  script_text TEXT NOT NULL,
  personalized_greeting BOOLEAN NOT NULL DEFAULT TRUE,
  audio_file_url VARCHAR(500),
  caller_id_dlt VARCHAR(50) NOT NULL,
  dlt_template_id VARCHAR(80),
  provider_name VARCHAR(40) NOT NULL DEFAULT 'SIMULATOR',
  disclosure_prefix TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ,
  max_retries INTEGER NOT NULL DEFAULT 2,
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  total_selected INTEGER NOT NULL DEFAULT 0,
  total_eligible INTEGER NOT NULL DEFAULT 0,
  total_dnc_skipped INTEGER NOT NULL DEFAULT 0,
  total_success INTEGER NOT NULL DEFAULT 0,
  total_failed INTEGER NOT NULL DEFAULT 0,
  total_not_answered INTEGER NOT NULL DEFAULT 0,
  created_by BIGINT NOT NULL REFERENCES users(id),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_call_logs (
  id BIGSERIAL PRIMARY KEY,
  campaign_id BIGINT NOT NULL REFERENCES ai_call_campaigns(id),
  event_id BIGINT REFERENCES events(id),
  recipient_name VARCHAR(150) NOT NULL,
  recipient_mobile VARCHAR(15) NOT NULL,
  district_unit_id BIGINT REFERENCES org_units(id),
  consent_verified BOOLEAN NOT NULL DEFAULT FALSE,
  dnc_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  rendered_script TEXT NOT NULL,
  call_status VARCHAR(30) NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  retry_count INTEGER NOT NULL DEFAULT 0,
  provider_call_sid VARCHAR(120),
  failure_reason TEXT,
  called_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id BIGSERIAL PRIMARY KEY,
  template_code VARCHAR(80) UNIQUE NOT NULL,
  category VARCHAR(40) NOT NULL,
  language VARCHAR(10) NOT NULL DEFAULT 'hi',
  body_text TEXT NOT NULL,
  buttons_json JSONB,
  bsp_template_id VARCHAR(100),
  approval_status VARCHAR(30) NOT NULL DEFAULT 'APPROVED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_campaigns (
  id BIGSERIAL PRIMARY KEY,
  campaign_code VARCHAR(50) UNIQUE NOT NULL,
  template_id BIGINT REFERENCES whatsapp_templates(id),
  event_id BIGINT REFERENCES events(id),
  org_unit_id BIGINT REFERENCES org_units(id),
  target_scope VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message_body TEXT NOT NULL,
  provider_name VARCHAR(40) NOT NULL DEFAULT 'SIMULATOR',
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  total_sent INTEGER NOT NULL DEFAULT 0,
  total_delivered INTEGER NOT NULL DEFAULT 0,
  total_read INTEGER NOT NULL DEFAULT 0,
  total_failed INTEGER NOT NULL DEFAULT 0,
  total_opted_out INTEGER NOT NULL DEFAULT 0,
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_message_logs (
  id BIGSERIAL PRIMARY KEY,
  campaign_id BIGINT REFERENCES whatsapp_campaigns(id),
  event_id BIGINT REFERENCES events(id),
  recipient_name VARCHAR(150) NOT NULL,
  recipient_mobile VARCHAR(15) NOT NULL,
  direction VARCHAR(15) NOT NULL DEFAULT 'OUTBOUND',
  provider_message_id VARCHAR(120) UNIQUE,
  message_body TEXT NOT NULL,
  delivery_status VARCHAR(30) NOT NULL,
  interactive_reply_code VARCHAR(40),
  failure_reason TEXT,
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media_assets (
  id BIGSERIAL PRIMARY KEY,
  asset_uuid UUID UNIQUE NOT NULL,
  event_id BIGINT REFERENCES events(id),
  org_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  state_unit_id BIGINT REFERENCES org_units(id),
  district_unit_id BIGINT REFERENCES org_units(id),
  materialized_path VARCHAR(500) NOT NULL,
  media_type VARCHAR(20) NOT NULL,
  title VARCHAR(200),
  caption TEXT,
  file_url VARCHAR(500) NOT NULL,
  thumbnail_url VARCHAR(500),
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  sha256_hash VARCHAR(64) UNIQUE NOT NULL,
  media_date DATE NOT NULL,
  publish_consent_ok BOOLEAN NOT NULL DEFAULT TRUE,
  approval_status VARCHAR(25) NOT NULL DEFAULT 'PENDING',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  uploaded_by BIGINT REFERENCES users(id),
  approved_by BIGINT REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  download_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_media_approval_path ON media_assets(approval_status, materialized_path text_pattern_ops);

CREATE TABLE IF NOT EXISTS notices (
  id BIGSERIAL PRIMARY KEY,
  notice_no VARCHAR(50) UNIQUE NOT NULL,
  notice_type VARCHAR(30) NOT NULL,
  org_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  title_en VARCHAR(200) NOT NULL,
  title_hi VARCHAR(250) NOT NULL,
  body TEXT NOT NULL,
  attachment_url VARCHAR(500),
  priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notice_reads (
  id BIGSERIAL PRIMARY KEY,
  notice_id BIGINT NOT NULL REFERENCES notices(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (notice_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_groups (
  id BIGSERIAL PRIMARY KEY,
  group_code VARCHAR(50) UNIQUE NOT NULL,
  group_type VARCHAR(30) NOT NULL,
  org_unit_id BIGINT REFERENCES org_units(id),
  name_en VARCHAR(150) NOT NULL,
  name_hi VARCHAR(200) NOT NULL,
  description TEXT,
  only_admins_can_post BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_group_members (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES chat_groups(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  member_role VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
  is_muted BOOLEAN NOT NULL DEFAULT FALSE,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES chat_groups(id),
  sender_user_id BIGINT NOT NULL REFERENCES users(id),
  sender_name VARCHAR(150) NOT NULL,
  message_type VARCHAR(20) NOT NULL DEFAULT 'TEXT',
  content_text TEXT,
  attachment_url VARCHAR(500),
  attachment_name VARCHAR(255),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_message_reports (
  id BIGSERIAL PRIMARY KEY,
  message_id BIGINT NOT NULL REFERENCES chat_messages(id),
  reported_by BIGINT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  reviewed_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_service_requests (
  id BIGSERIAL PRIMARY KEY,
  ref_no VARCHAR(50) UNIQUE NOT NULL,
  category VARCHAR(40) NOT NULL,
  applicant_name VARCHAR(150) NOT NULL,
  applicant_mobile VARCHAR(15) NOT NULL,
  district_unit_id BIGINT NOT NULL REFERENCES org_units(id),
  assembly_unit_id BIGINT REFERENCES org_units(id),
  user_id BIGINT REFERENCES users(id),
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  urgency VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
  attachment_url VARCHAR(500),
  assigned_officer_id BIGINT REFERENCES users(id),
  status VARCHAR(25) NOT NULL DEFAULT 'RECEIVED',
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_service_updates (
  id BIGSERIAL PRIMARY KEY,
  request_id BIGINT NOT NULL REFERENCES social_service_requests(id),
  status VARCHAR(25) NOT NULL,
  note TEXT,
  updated_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS complaints (
  id BIGSERIAL PRIMARY KEY,
  tracking_no VARCHAR(50) UNIQUE NOT NULL,
  entry_type VARCHAR(20) NOT NULL DEFAULT 'COMPLAINT',
  complainant_name VARCHAR(150) NOT NULL,
  complainant_mobile VARCHAR(15) NOT NULL,
  district_unit_id BIGINT REFERENCES org_units(id),
  user_id BIGINT REFERENCES users(id),
  subject VARCHAR(250) NOT NULL,
  description TEXT NOT NULL,
  attachment_url VARCHAR(500),
  assigned_officer_id BIGINT REFERENCES users(id),
  status VARCHAR(25) NOT NULL DEFAULT 'OPEN',
  resolution_details TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS news_articles (
  id BIGSERIAL PRIMARY KEY,
  slug VARCHAR(160) UNIQUE NOT NULL,
  category VARCHAR(30) NOT NULL,
  title_en VARCHAR(250) NOT NULL,
  title_hi VARCHAR(300) NOT NULL,
  summary TEXT,
  body TEXT NOT NULL,
  cover_image_url VARCHAR(500),
  org_unit_id BIGINT REFERENCES org_units(id),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  author_user_id BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_pages (
  id BIGSERIAL PRIMARY KEY,
  page_key VARCHAR(80) UNIQUE NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  title_hi VARCHAR(250) NOT NULL,
  content_en TEXT NOT NULL,
  content_hi TEXT NOT NULL,
  updated_by BIGINT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_editor_permissions (
  user_id BIGINT PRIMARY KEY REFERENCES users(id),
  can_branding BOOLEAN NOT NULL DEFAULT FALSE,
  can_pages BOOLEAN NOT NULL DEFAULT TRUE,
  can_events BOOLEAN NOT NULL DEFAULT FALSE,
  can_media BOOLEAN NOT NULL DEFAULT FALSE,
  can_news BOOLEAN NOT NULL DEFAULT FALSE,
  can_notices BOOLEAN NOT NULL DEFAULT FALSE,
  granted_by BIGINT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_orders (
  id BIGSERIAL PRIMARY KEY,
  order_no VARCHAR(60) UNIQUE NOT NULL,
  purpose VARCHAR(40) NOT NULL,
  payer_user_id BIGINT REFERENCES users(id),
  payer_name VARCHAR(150) NOT NULL,
  payer_mobile VARCHAR(15) NOT NULL,
  reference_type VARCHAR(40),
  reference_id BIGINT,
  amount NUMERIC(10,2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  gateway_name VARCHAR(40) NOT NULL DEFAULT 'DISABLED',
  gateway_order_id VARCHAR(120),
  status VARCHAR(30) NOT NULL DEFAULT 'DISABLED_PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES payment_orders(id),
  gateway_payment_id VARCHAR(120),
  payment_method VARCHAR(30),
  amount NUMERIC(10,2) NOT NULL,
  status VARCHAR(30) NOT NULL,
  receipt_no VARCHAR(60) UNIQUE,
  raw_webhook_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_refunds (
  id BIGSERIAL PRIMARY KEY,
  transaction_id BIGINT NOT NULL REFERENCES payment_transactions(id),
  refund_amount NUMERIC(10,2) NOT NULL,
  reason TEXT NOT NULL,
  gateway_refund_id VARCHAR(120),
  status VARCHAR(25) NOT NULL DEFAULT 'REQUESTED',
  processed_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(100) PRIMARY KEY,
  setting_group VARCHAR(50) NOT NULL,
  setting_value TEXT NOT NULL,
  description TEXT,
  updated_by BIGINT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_integrations (
  id BIGSERIAL PRIMARY KEY,
  service_code VARCHAR(50) UNIQUE NOT NULL,
  provider_name VARCHAR(80) NOT NULL,
  mode VARCHAR(20) NOT NULL DEFAULT 'SIMULATED',
  endpoint_url VARCHAR(300),
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_checked_at TIMESTAMPTZ,
  updated_by BIGINT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id BIGINT,
  actor_name VARCHAR(150),
  actor_role VARCHAR(50),
  action VARCHAR(60) NOT NULL,
  module VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60),
  entity_id VARCHAR(60),
  before_json JSONB,
  after_json JSONB,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_module_time ON audit_logs(module, created_at DESC);

CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id BIGSERIAL PRIMARY KEY,
  request_no VARCHAR(50) UNIQUE NOT NULL,
  user_id BIGINT REFERENCES users(id),
  mobile VARCHAR(15) NOT NULL,
  requester_name VARCHAR(150) NOT NULL,
  reason TEXT,
  status VARCHAR(25) NOT NULL DEFAULT 'REQUESTED',
  processed_by BIGINT REFERENCES users(id),
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS i18n_strings (
  id BIGSERIAL PRIMARY KEY,
  lang_code VARCHAR(10) NOT NULL,
  string_key VARCHAR(150) NOT NULL,
  string_value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lang_code, string_key)
);

-- ============================================================================
-- SCHEMA 2: srs_civic (ISOLATED Public Leadership & Civic Engagement)
-- Zero foreign keys to srs_core
-- ============================================================================
SET search_path TO srs_civic;

CREATE TABLE IF NOT EXISTS civic_public_profiles (
  id BIGSERIAL PRIMARY KEY,
  slug VARCHAR(120) UNIQUE NOT NULL,
  leader_name VARCHAR(150) NOT NULL,
  designation_title VARCHAR(200) NOT NULL,
  bio_en TEXT,
  bio_hi TEXT,
  vision_statement TEXT,
  photo_url VARCHAR(500),
  constituency_area VARCHAR(200),
  office_address TEXT,
  public_email VARCHAR(150),
  social_links_json JSONB DEFAULT '{}'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS civic_social_work_archive (
  id BIGSERIAL PRIMARY KEY,
  title_en VARCHAR(200) NOT NULL,
  title_hi VARCHAR(250) NOT NULL,
  category VARCHAR(50) NOT NULL,
  area_name VARCHAR(200) NOT NULL,
  work_date DATE NOT NULL,
  summary TEXT NOT NULL,
  impact_metrics_json JSONB DEFAULT '{}'::jsonb,
  media_url VARCHAR(500),
  source_ref VARCHAR(150),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS civic_public_events (
  id BIGSERIAL PRIMARY KEY,
  title_en VARCHAR(200) NOT NULL,
  title_hi VARCHAR(250) NOT NULL,
  event_date DATE NOT NULL,
  venue VARCHAR(250) NOT NULL,
  area_name VARCHAR(200) NOT NULL,
  description TEXT,
  poster_url VARCHAR(500),
  status VARCHAR(30) NOT NULL DEFAULT 'UPCOMING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS civic_jan_samasya_records (
  id BIGSERIAL PRIMARY KEY,
  ref_no VARCHAR(50) UNIQUE NOT NULL,
  citizen_name VARCHAR(150) NOT NULL,
  citizen_mobile VARCHAR(15) NOT NULL,
  ward_or_area VARCHAR(200) NOT NULL,
  issue_category VARCHAR(80) NOT NULL,
  issue_summary VARCHAR(250) NOT NULL,
  issue_details TEXT NOT NULL,
  photo_url VARCHAR(500),
  consent_for_followup BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(25) NOT NULL DEFAULT 'RECEIVED',
  resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS civic_public_feedback (
  id BIGSERIAL PRIMARY KEY,
  citizen_name VARCHAR(150) NOT NULL,
  area_name VARCHAR(200),
  topic VARCHAR(150) NOT NULL,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  feedback_text TEXT NOT NULL,
  consent_recorded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS civic_press_documents (
  id BIGSERIAL PRIMARY KEY,
  doc_type VARCHAR(40) NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  title_hi VARCHAR(250) NOT NULL,
  published_date DATE NOT NULL,
  summary TEXT,
  file_url VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SCHEMA 3: srs_election (ISOLATED Future Election Compliance)
-- Zero foreign keys to srs_core
-- ============================================================================
SET search_path TO srs_election;

CREATE TABLE IF NOT EXISTS election_campaigns (
  id BIGSERIAL PRIMARY KEY,
  campaign_code VARCHAR(50) UNIQUE NOT NULL,
  election_type VARCHAR(60) NOT NULL,
  constituency_name VARCHAR(200) NOT NULL,
  candidate_name VARCHAR(150) NOT NULL,
  election_date DATE,
  spending_limit_inr NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'PLANNING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS election_expense_entries (
  id BIGSERIAL PRIMARY KEY,
  voucher_no VARCHAR(60) UNIQUE NOT NULL,
  campaign_id BIGINT NOT NULL REFERENCES election_campaigns(id),
  expense_category VARCHAR(40) NOT NULL,
  vendor_name VARCHAR(200) NOT NULL,
  vendor_gst_or_pan VARCHAR(50),
  expense_date DATE NOT NULL,
  description TEXT NOT NULL,
  amount_inr NUMERIC(12,2) NOT NULL CHECK (amount_inr >= 0),
  payment_mode VARCHAR(30) NOT NULL,
  payment_receipt_ref VARCHAR(120),
  bill_document_url VARCHAR(500),
  mcmc_approval_ref VARCHAR(120),
  approval_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  member_data_used_flag BOOLEAN NOT NULL DEFAULT FALSE,
  entered_by_name VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS election_compliance_documents (
  id BIGSERIAL PRIMARY KEY,
  campaign_id BIGINT NOT NULL REFERENCES election_campaigns(id),
  doc_type VARCHAR(50) NOT NULL,
  title VARCHAR(250) NOT NULL,
  file_url VARCHAR(500),
  filed_date DATE,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS election_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_name VARCHAR(150) NOT NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60),
  entity_id VARCHAR(60),
  details_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
