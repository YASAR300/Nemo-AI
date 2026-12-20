# Nemo AI — Production Deployment & Mobile Release Guide

## 1. Backend Deployment (Render + Managed PostgreSQL)

### Architecture Overview
- **Runtime:** Node.js 20+ ESM (`server/`)
- **Database:** Managed PostgreSQL 16 (Neon, Supabase, or Render Postgres)
- **Health Check:** `GET /health` -> returns HTTP `200` (`{ "status": "ok", "ok": true, "service": "nemo-api", "database": "connected" }`) or `503` when DB is unreachable.
- **Deploy-Time Migrations:** `npm run migrate:up` runs idempotently before `npm start`.
- **Graceful Shutdown:** Handles `SIGINT` and `SIGTERM`, stops `node-cron` jobs (`recurringCron`, `notificationCron`), drains HTTP connections, and closes the `pg` pool.
- **Security Middleware:** `helmet()`, `cors()` allowlist via `CORS_ORIGIN`, `express-rate-limit` (300 req / 15m global, 30 req / 15m on auth routes), `express.json({ limit: '1mb' })`, Zod request validation, parameterized SQL everywhere, and startup fail-fast in `env.js` if `NODE_ENV=production` has weak JWT secrets.

### Required Production Environment Variables
| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `4000` (or platform-injected port) |
| `DATABASE_URL` | PostgreSQL connection string (`?sslmode=require`) |
| `JWT_SECRET` | 32+ char random secret for access JWTs |
| `JWT_REFRESH_SECRET` | 32+ char distinct random secret for refresh tokens |
| `CORS_ORIGIN` | Comma-separated allowlist for web clients (or `*` for mobile-only APIs) |
| `GROQ_API_KEY` | Primary free-tier LLM (`qwen/qwen3.8-27b`) & Whisper STT (`whisper-large-v3-turbo`) |
| `ANTHROPIC_API_KEY` | Scanned PDF direct-document fallback & optional Claude chat adapter |
| `LLM_MODEL_CHAT` | `claude-sonnet-4-20250514` |
| `LLM_MODEL_FAST` | `claude-haiku-4-5-20251001` |
| `GROQ_MODEL_CHAT` | `qwen/qwen3.8-27b` |
| `GROQ_MODEL_FAST` | `qwen/qwen3.8-27b` |
| `TTS_PROVIDER` | `qwen3` (falls back to Groq Orpheus or device TTS automatically) |
| `SUPABASE_URL` | Supabase project URL for Google OAuth verification |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key |
| `GOOGLE_CLIENT_ID` | Google OAuth Web Client ID |

### Option A: Deploy via Render Blueprint (`render.yaml`)
1. Push repository to GitHub (confirm `.env` files are gitignored).
2. In Render Dashboard -> **New -> Blueprint** -> select the `nemo-ai` repo (reads root [render.yaml](../render.yaml)).
3. Fill in the secret values (`DATABASE_URL`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GOOGLE_CLIENT_ID`).
4. Deploy and verify `https://<your-service>.onrender.com/health`.

### Option B: Deploy via Docker (`server/Dockerfile`)
```bash
cd server
docker build -t nemo-ai-api .
docker run -p 4000:4000 --env-file .env nemo-ai-api
```

### Free-Tier Keep-Warm Note
Render Free instances spin down after 15 minutes of inactivity, causing a 20–45s cold start on the first API/SSE request. For live demos or hackathon judging:
- Upgrade to Render **Starter (\$7/mo)** to disable sleep and enable `node-cron` jobs 24/7, **or**
- Add an external uptime monitor (e.g., UptimeRobot / cron-job.org) pinging `GET https://nemo-ai-62uv.onrender.com/health` every 10 minutes before recording/judging.

### Seed Demo Account on Production
```bash
cd server
# Ensure DATABASE_URL points to your production DB
npm run migrate:up
npm run seed:demo
```

---

## 2. Mobile Build & Release (`mobile/`)

### Pre-Build Verification (`mobile/app.json` & `mobile/eas.json`)
- **App Name:** `Nemo AI` | **Package / Bundle ID:** `com.nemo.app` | **Version:** `1.0.0` (`versionCode: 1`, `buildNumber: "1"`).
- **Assets:** Uses Nemo icon (`./assets/icon.png`), adaptive foreground/background/monochrome icons (`./assets/android-icon-*.png`), and splash icon (`./assets/splash-icon.png`).
- **Permissions Configured:**
  - Android: `RECORD_AUDIO`, `POST_NOTIFICATIONS`, `MODIFY_AUDIO_SETTINGS`.
  - iOS: `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`, `UIFileSharingEnabled`, `LSSupportsOpeningDocumentsInPlace`.
- **Production API URL:** `EXPO_PUBLIC_API_URL=https://nemo-ai-62uv.onrender.com` configured in `eas.json` (`preview` and `production` profiles) and `mobile/.env`.
- **EAS Secrets (set once before building):**
  ```bash
  cd mobile
  npx eas-cli env:create --name EXPO_PUBLIC_API_URL --value https://nemo-ai-62uv.onrender.com --environment preview --visibility plaintext
  npx eas-cli env:create --name EXPO_PUBLIC_API_URL --value https://nemo-ai-62uv.onrender.com --environment production --visibility plaintext
  npx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_URL --value <YOUR_SUPABASE_URL> --environment preview --visibility plaintext
  npx eas-cli env:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <YOUR_SUPABASE_KEY> --environment preview --visibility plaintext
  npx eas-cli env:create --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value <YOUR_WEB_CLIENT_ID> --environment preview --visibility plaintext
  ```

### Android Push Notifications Setup (FCM V1 via EAS)
Remote push notifications on Android require an FCM Service Account Key linked to `com.nemo.app`:
1. In Firebase Console, create/open your project and register Android app `com.nemo.app`.
2. Download `google-services.json` -> place inside `mobile/google-services.json` and add `"googleServicesFile": "./google-services.json"` under `expo.android` in `mobile/app.json` (or upload via EAS Credentials).
3. In Firebase Console -> **Project Settings -> Service accounts -> Generate new private key** (JSON).
4. Upload it to EAS for Android Push (FCM V1):
   ```bash
   cd mobile
   npx eas-cli credentials -p android
   # Select: production/preview -> Google Service Account -> Manage your Google Service Account Key for Push Notifications (FCM V1)
   ```

### Build & Submit Commands

1. **Android Installable APK (`preview` profile):**
   ```bash
   cd mobile
   npx eas-cli build -p android --profile preview
   ```
   - When the build completes, download the `.apk` link or scan the QR code on an Android device, allow installing from browser/files, and open **Nemo AI**.
   - Or install directly via USB debugging (`adb`):
     ```bash
     adb install -r path/to/nemo-preview.apk
     ```

2. **iOS App Store / TestFlight (`production` profile):**
   ```bash
   cd mobile
   npx eas-cli build -p ios --profile production
   npx eas-cli submit -p ios --profile production
   ```

### Release-Mode Smoke Checks on Physical Device
1. **Animations:** Confirm 60fps hero splash drop, coin springs, donut sweep, tab bar pill slide, and 5-tap Dashboard Nemo spin.
2. **Voice:** Confirm OS mic prompt appears -> English/Hinglish live speech captions capture facts and Qwen3-TTS/speech responds cleanly.
3. **PDF Preview:** Upload `docs/sample-hdfc-statement.pdf` -> confirm first-page PDF thumbnail and full-screen zoom render with `react-native-pdf`.
4. **Notifications:** Grant notification permission -> tap **Send test notification** in Settings -> confirm foreground banner + OS tray alert, and tap a background notification to verify cold-start deep linking.
