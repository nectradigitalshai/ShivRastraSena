# Shiv Rashtra Sena — Flutter Mobile App (Android & iOS)

Connected directly to the central Node.js REST API (`backend/`).

## Features Included
- Bilingual **Hindi / English** instant switcher
- Home dashboard with live KPIs & Latest News
- Free **Temporary Membership** registration with mandatory OTP verification & granular AI/WhatsApp consent
- **My Organization** 7-tier drill-down directory (India → State → District → Assembly → Mandal → Ward/GP)
- **Events & RSVP** with all 7 Hindi non-attendance reasons
- **Digital ID Card** with distinct Temporary (Amber) vs Final (Saffron-Navy) designs + live QR code (`qr_flutter`)
- **Official Notices** & **Central Media Gallery**
- Camera QR scanner dependency (`mobile_scanner`) ready for event check-in

## Build & Run
```bash
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1   # Android emulator
flutter build apk --release
flutter build ipa --release
```
