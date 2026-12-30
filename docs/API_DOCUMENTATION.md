# SHIV RASHTRA SENA — REST API DOCUMENTATION (v2.0)

Base URL: `http://localhost:4500/api/v1`  
Auth Header: `Authorization: Bearer <jwt_token>`

## 1. Health
- `GET /api/health` — Service status, isolated DB list, payment flag.

## 2. Authentication & Security
- `POST /auth/otp/send` `{ mobile, purpose: "REGISTRATION"|"LOGIN" }`
- `POST /auth/otp/verify` `{ mobile, otp, purpose }` (returns JWT for `LOGIN`)
- `POST /auth/register-temp` — Open OTP-verified Temporary Membership (duplicate mobile blocked!)
- `POST /auth/login` `{ identifier, password, platform }`
- `POST /auth/logout`
- `GET /auth/me` — Current user, scopes, Temp/Final records, Digital ID cards, Consents
- `GET /auth/login-history`

## 3. Organization Hierarchy
- `GET /org/levels` | `POST /org/levels` (Admin-extensible custom hierarchy tiers)
- `GET /org/units?level_code=&parent_id=&q=` | `POST /org/units` | `PUT /org/units/:id`
- `GET /org/directory/:unitId` — Breadcrumbs, child units, office bearers, member counts, vacancies

## 4. Membership Management
- `GET /members/rules` | `PUT /members/rules/:type`
- `GET /members/status-lookup?q=<mobile_or_member_no>`
- `GET /members/temporary` | `POST /members/temporary/:id/action` (`HOLD`, `REJECT`, `REQUEST_CORRECTION`, `DEACTIVATE`, **`PROMOTE_TO_FINAL`** — HO only!)
- `GET /members/final` | `PATCH /members/final/:id`
- `GET /members/consents` | `PUT /members/consents`

## 5. Digital ID Cards & QR Verification
- `GET /cards` — Admin registry
- `GET /cards/qr/:token` — Live PNG QR Data URL
- `GET /cards/verify/:qrToken` — Public verification for ID Cards & Appointment Letters
- `GET /cards/:id/certificate-pdf` — Printable Final Certificate / Letter PDF (Hindi Devanagari TTF!)

## 6. Positions, Appointments & Vacancies
- `GET /appointments/positions` | `POST /appointments/positions`
- `POST /appointments/allocations`
- `GET /appointments/vacancies/summary?district_unit_id=`
- `GET /appointments` | `POST /appointments` (Single-active-seat enforced!) | `POST /appointments/:id/revoke`
- `POST /appointments/apply` | `GET /appointments/applications`
- `GET /appointments/:id/letter-pdf`

## 7. Events, RSVP & QR Attendance
- `GET /events` | `GET /events/:id` | `POST /events`
- `GET /events/members/selectable?district_unit_id=`
- `POST /events/:id/invite`
- `POST /events/:id/rsvp` (Separate intent table with 7 decline reasons!)
- `POST /events/:id/attendance/qr-checkin` (Separate actual venue attendance!)
- `GET /events/:id/reports/export?kind=rsvp|attendance&format=xlsx|pdf`

## 8. AI Voice Calling & WhatsApp Automation
- `GET /comms/ai-calls/campaigns` | `GET /comms/ai-calls/campaigns/:id/logs`
- `POST /comms/ai-calls/launch` — "CALL ALL SELECTED MEMBERS" (DNC/Consent enforced!)
- `POST /comms/ai-calls/logs/:logId/retry`
- `GET /comms/whatsapp/templates` | `GET /comms/whatsapp/campaigns` | `GET /comms/whatsapp/campaigns/:id/logs`
- `POST /comms/whatsapp/send`
- `POST /comms/webhooks/whatsapp` — Interactive buttons (`RSVP_YES`, `RSVP_NO`, `RSVP_MAYBE`, `STOP`)

## 9. Central Media Gallery (Single Upload)
- `GET /media?scope=national|state|district|event&unit_id=&event_id=&include_pending=`
- `POST /media/upload` (multipart/form-data, SHA-256 duplicate protection!)
- `POST /media/:id/approve` | `DELETE /media/:id`

## 10. Notices, Group Chat, Social Services, Complaints & CMS
- `GET/POST /notices`, `POST /notices/:id/read`, `POST /notices/:id/archive`
- `GET/POST /chat/groups`, `GET/POST /chat/groups/:id/messages`, `POST /chat/groups/:id/mute`, `POST /chat/messages/:id/report`, `DELETE /chat/messages/:id`
- `GET/POST /social-services`, `PATCH /social-services/:id`
- `GET/POST /complaints`, `GET /complaints/track/:trackingNo`, `PATCH /complaints/:id`
- `GET/POST /news`, `GET/PUT /cms/:pageKey`

## 11. Analytics, Reports, Settings, Isolated Civic & Election DBs
- `GET /analytics/dashboard`
- `GET /reports/:type/export?format=xlsx|pdf` (`members`, `vacancies`, `communications`)
- `GET /payments/config` | `POST /payments/orders` (Returns `403` while `online_payment_enabled=false`)
- `GET/PUT /settings`, `GET/PUT /integrations`, `GET /admin/users`, `GET /audit-logs`, `GET /admin/backup-status`, `GET/POST /privacy/deletion-requests`
- **Isolated `srs_civic.db`**: `GET /civic/overview`, `POST /civic/jan-samasya`, `POST /civic/feedback`
- **Isolated `srs_election.db`**: `GET /election/compliance-summary`, `POST /election/expenses`
