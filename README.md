# SHIV RASHTRA SENA — Digital Organization Management System (v2.0)

> **ONE ORGANIZATION – ONE DIGITAL PLATFORM**

Complete digital platform managing **National HQ → State → District → Assembly → Mandal → Ward → Gram Panchayat** operations with **Official Website (Next.js)**, **Member Portal (Next.js)**, **30-Module Central Admin Panel (Next.js)**, **Central REST API (Node.js)**, and **Android + iOS Mobile App (Flutter)**.

---

## Project Structure

```text
e:\project1\
├── SCHEMA_DESIGN.txt              # Complete Master Database Schema Design Structure (TXT)
├── database/
│   ├── schema_postgres.sql        # Production PostgreSQL 16+ DDL (3 isolated schemas)
│   ├── schema_sqlite_core.sql     # Runtime SQLite DDL: srs_core.db
│   ├── schema_sqlite_civic.sql    # Runtime SQLite DDL: srs_civic.db (Isolated)
│   └── schema_sqlite_election.sql # Runtime SQLite DDL: srs_election.db (Isolated)
├── backend/                       # Node.js + Express + node:sqlite Central REST API (:4500)
│   ├── src/routes/                # auth, org, members, cards, appointments, events, comms, media, community, admin_and_isolated
│   ├── src/providers/             # AI Voice, WhatsApp Cloud API, Payment (Disabled) adapters
│   ├── src/utils/                 # Security (scrypt + HMAC JWT), ExcelJS + PDFKit (Hindi Nirmala.ttf)
│   └── src/seed.js                # Rich realistic seed data (Deoria 25 Dec meeting, vacancies, DNC samples)
├── web/                           # Next.js 15 App Router + Tailwind CSS (:3000)
│   └── src/app/                   # /, /about, /directory, /events, /gallery, /news, /membership,
│                                  # /verify/[token], /services, /civic, /privacy, /login, /member, /admin (30 Modules!)
├── mobile_flutter/                # Flutter Android & iOS Mobile App (connected to same Node.js API)
├── docs/
│   ├── API_DOCUMENTATION.md
│   └── DEPLOYMENT_AND_OWNERSHIP_CHECKLIST.md
├── docker-compose.yml             # Production PostgreSQL + Redis + Backend + Web compose spec
└── start.ps1                      # One-command Windows startup script
```

---

## Quick Start (Windows PowerShell)

```powershell
# Start both Node.js Backend (:4000) and Next.js Web App (:3000):
.\start.ps1
```

Or run manually in two terminals:

```powershell
# Terminal 1 — Node.js Backend
cd backend
npm.cmd start

# Terminal 2 — Next.js Web App
cd web
npm.cmd run dev
```

Open **http://localhost:3000** in your browser.

---

## Demo Accounts (Seeded Locally)

| Role | Mobile | Password | Access |
|------|--------|----------|--------|
| **Super Admin** | `9000000001` | `Admin@123` | All 30 modules, Settings, APIs, Audit, DBs, Election Compliance |
| **National Admin** | `9000000002` | `National@123` | Head Office Final Approval, AI Calling, WhatsApp, Vacancies |
| **UP State Admin** | `9000000003` | `State@123` | Uttar Pradesh scoped admin |
| **Deoria District Admin** | `9000000004` | `District@123` | Deoria District scoped admin |
| **Media Incharge** | `9000000005` | `Media@123` | Single-upload Central Media Gallery |
| **Final Member** | `9800000001` | `Member@123` | Member Portal, QR ID Card, RSVP, Notices, Group Chat |

> **Dev OTP Simulator:** During local testing, OTP for registration & login is `123456`.

---

## Flutter Mobile App (Android & iOS)

```bash
cd mobile_flutter
flutter pub get
# Android Emulator (auto-uses http://10.0.2.2:4000/api/v1):
flutter run
# Physical device / Production API:
flutter run --dart-define=API_BASE_URL=https://api.shivrashtrasena.org/api/v1
```
*(Note: Flutter SDK is required on your workstation/CI to compile APK/AAB/IPA binaries.)*

---

## Key Architecture & Compliance Guarantees

1. **Three Physically Isolated Databases**: `srs_core.db`, `srs_civic.db`, and `srs_election.db` (PostgreSQL schemas in production) — zero uncontrolled cross-DB joins.
2. **Separate Temporary & Final Membership Tables**: Final approval restricted exclusively to National Head Office (`SUPER_ADMIN` / `NATIONAL_ADMIN`).
3. **Single Active Appointee Per Seat**: Enforced by partial unique index `uq_active_seat_slot` on `appointments(allocation_id, seat_slot_no) WHERE status = 'ACTIVE'`.
4. **Separate RSVP vs Actual Venue QR Attendance**: Non-attendance is never used automatically for disciplinary action.
5. **Consent & DNC Enforcement**: AI Voice Calls include automated disclosure and skip DNC / non-consented numbers automatically; WhatsApp honors `STOP` opt-out webhooks.
6. **Single-Upload Multi-Gallery Media**: SHA-256 duplicate protection; once approved, automatically visible in Event, District, State & National galleries.
7. **Online Payment Disabled by Default**: `online_payment_enabled = false` with full gateway-ready schema & API stubs.
