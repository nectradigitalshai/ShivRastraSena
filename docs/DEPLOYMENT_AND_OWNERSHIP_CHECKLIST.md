# Deployment, Compliance, Store Publishing & Ownership Transfer Checklist

## 1. Production Hosting Stack
- **Web (Next.js)**: Node.js 22+ container behind Nginx/Cloudflare TLS (or Vercel).
- **API (Node.js)**: PM2 / Docker cluster behind Load Balancer with horizontal autoscaling.
- **Database**: PostgreSQL 16+ running `database/schema_postgres.sql` across 3 isolated databases/schemas (`srs_core`, `srs_civic`, `srs_election`) + PgBouncer + Read Replicas.
- **Cache / Queue**: Redis + BullMQ for large district/state AI Calling & WhatsApp campaigns.
- **Media Storage**: AWS S3 / Cloudflare R2 private/public buckets with CDN.
- **Automated Backups**: Nightly encrypted `pg_dump` + WAL archiving to off-site region; quarterly restore verification drill.

## 2. Third-Party Activation Checklist
1. **SMS OTP**: Register DLT Entity ID & OTP Template; set `SMS_OTP_PROVIDER=LIVE`.
2. **WhatsApp Business API**: Verify Meta Business account, approve interactive templates (`EVT_INVITE_DEORIA_HI`, etc.), configure webhook URL `/api/v1/comms/webhooks/whatsapp`, set `WHATSAPP_PROVIDER=META_CLOUD`.
3. **AI Voice Calling**: Register TRAI/DLT header & caller ID, connect Exotel/Knowlarity/Sarvam Voice + Hindi TTS, keep mandatory automated AI disclosure enabled.
4. **Payment Gateway (Future)**: Enable only when authorized (`online_payment_enabled=true`), supply Razorpay/UPI keys & verify webhook signatures.

## 3. App Store & Google Play Store Publishing
- Update `applicationId` / `BUNDLE_IDENTIFIER` to organization-owned domain (e.g. `org.shivrashtrasena.app`).
- Build signed Android AAB: `flutter build appbundle --release --dart-define=API_BASE_URL=https://api.shivrashtrasena.org/api/v1`.
- Build iOS IPA on macOS Xcode: `flutter build ipa --release --dart-define=API_BASE_URL=https://api.shivrashtrasena.org/api/v1`.
- Attach Privacy Policy (`/privacy`), Data Deletion URL (`/member` DPDP flow), and camera/notification permissions rationale.

## 4. Complete Ownership Transfer Agreement Items (SRS Sec 31)
- [x] Website (Next.js) source code ownership
- [x] Android & iOS (Flutter) source code ownership
- [x] Backend API (Node.js) source code ownership
- [x] Database schemas (`SCHEMA_DESIGN.txt` + PostgreSQL + SQLite DDL)
- [x] Domain DNS, Cloud Server, Database, Play Console & Apple Developer accounts transferred to Organization
- [x] Technical, API, Admin & Member Manuals delivered
