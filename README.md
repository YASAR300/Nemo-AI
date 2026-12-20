<div align="center">

<img src="mobile/assets/icon.png" alt="Nemo AI Logo" width="108" />

# Nemo AI

### **Your money, finally making sense.**
*An AI-powered personal finance companion that turns monthly paychecks, PDF bank statements, and natural voice conversations into clear daily spending decisions.*

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-22272B?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-3FA66B?style=for-the-badge&logo=react&logoColor=white)](https://reactnative.dev)
[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-12372A?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Live API](https://img.shields.io/badge/API-Live%20on%20Render-15803D?style=for-the-badge)](https://nemo-ai-62uv.onrender.com/health)

<p>
  <a href="#-what-nemo-ai-does">What It Does</a> •
  <a href="#-download--try-the-app">Download & Try</a> •
  <a href="#-end-to-end-user-flow">User Flow</a> •
  <a href="#-system-architecture">System Architecture</a> •
  <a href="#-core-feature-flowcharts">Feature Flowcharts</a> •
  <a href="#-uiux--design-architecture">UI/UX Design</a> •
  <a href="#-database-architecture">Database Schema</a>
</p>

</div>

---

## 💡 What Nemo AI Does

People who earn a monthly paycheck often struggle to answer simple everyday questions: *Where did my money go? How much can I safely spend today? Am I on track for my savings goals?*

**Nemo AI** solves this by combining automated bank statement extraction, voice-first financial onboarding, real-time budgeting, and a grounded AI companion into one warm mobile application:

| Capability | What It Does for the User |
| :--- | :--- |
| **1. Smart First Impression & Auth** | Animated coin-drop splash, 3-slide intro carousel, Email + Password auth with live strength rules, Password Reset flow, and native in-app Google Sign-In. |
| **2. Dual-Mode Onboarding (Manual + Voice)** | Collects age, employment, income sources, monthly expenses, savings, debts, goals, and challenges through either **7 conversational cards** or **"Talk to Nemo"** live English/Hinglish speech recognition + neural voice responses. |
| **3. PDF Bank Statement Intelligence** | Upload any Indian bank statement PDF (up to 10MB) -> preview thumbnail -> watch live 5-stage extraction -> review categorised transactions, fix rows, resolve conflicts with onboarding answers, and import cleanly into the ledger. |
| **4. Live "Safe to Spend" Dashboard** | Shows verified **Actual** figures separately from onboarding **Estimates**, daily safe-to-spend allowance, cashflow sparklines, interactive category donut chart, budget health carousels, goal progress rings, 6-month trend bars, and rule-based financial insights. |
| **5. Expenses, Income, Budgets & Goals** | Log expenses/income with a native numeric keypad & full month calendar, auto-materialise recurring bills via daily cron, get AI-suggested monthly budgets (`3-month avg -> estimates -> 50/30/20`), track goal contributions & milestones, and celebrate 100% goal completion. |
| **6. Grounded AI Financial Companion** | Ask Nemo natural money questions over live streaming chat. Every number comes from **12 Zod-validated SQL tools** (never guessed), returns inline charts & affordability gauges, remembers key preferences across chats, and reads answers aloud. |
| **7. Smart Alerts, Push & Privacy Controls** | Proactive 80%/100% budget alerts, bill/payday/goal reminders, weekly AI financial recaps, notification inbox, JSON + CSV data export, PDF auto-purge toggle, and complete account deletion. |

---

## 📥 Download & Try the App

Anyone can install the standalone Android build (connected directly to the hosted Render API at `https://nemo-ai-62uv.onrender.com`) or run the full stack locally.

### 1. Direct App Install (Android APK)
- Download the latest APK from [**GitHub Releases**](https://github.com/YASAR300/Nemo-AI/releases) and install directly on Android.
- **Or generate a fresh standalone APK anytime via Expo EAS:**
  ```bash
  git clone https://github.com/YASAR300/Nemo-AI.git
  cd nemo-ai/mobile
  npm install
  npx eas-cli build -p android --profile preview
  ```
  > Scan the EAS QR code on your Android device or install via `adb install -r nemo-preview.apk`.

### 2. Instant Demo Login (Pre-Seeded Data)
Skip manual setup and explore a complete 3-month Indian paycheck profile (**154 transactions, 5 category budgets, 3 active goals, AI chats & alerts**):
- **Email:** `demo@nemo.app`
- **Password:** `Demo@1234`
- **Production API Health Check:** [`https://nemo-ai-62uv.onrender.com/health`](https://nemo-ai-62uv.onrender.com/health)

<details>
<summary><strong>🛠️ Run Locally (Backend + Mobile Dev Client)</strong></summary>

```bash
# 1. Start API Server
cd server
cp .env.example .env      # Set DATABASE_URL, JWT secrets & GROQ_API_KEY
npm install
npm run migrate:up        # Apply PostgreSQL migrations & seed system categories
npm run seed:demo         # Seed demo@nemo.app account
npm run dev               # Runs Express + cron jobs on http://localhost:4000

# 2. Start Expo Mobile Client
cd ../mobile
npm install
# Create mobile/.env with EXPO_PUBLIC_API_URL=https://nemo-ai-62uv.onrender.com (or local IP)
npx expo start --dev-client --clear
```

</details>

---

## 🔄 End-to-End User Flow

```mermaid
flowchart LR
  Splash["1. Animated Splash\n(Fonts + JWT Bootstrap)"] --> Gate{"Session\nExists?"}
  Gate -- "No (1st Launch)" --> Intro["2. 3-Slide Intro Carousel"]
  Intro --> Auth["3. Sign Up / Login /\nGoogle Sign-In"]
  Gate -- "No (Returning)" --> Auth
  Gate -- "Yes (Incomplete)" --> Onboard["4. Financial Onboarding\n(Manual 7 Chapters OR Voice AI)"]
  Auth --> Onboard
  Onboard --> PDFOpt{"Upload Bank\nStatement PDF?"}
  PDFOpt -- "Yes" --> Stmt["5. Extract, Categorise &\nReview Transactions"]
  PDFOpt -- "Skip" --> Complete["6. Build Starter Budget &\nCelebration"]
  Stmt --> Complete
  Gate -- "Yes (Completed)" --> Home["7. Main 5-Tab Workspace"]
  Complete --> Home
  Home --> Tabs["Home Dashboard • Money Ledger • Nemo AI Chat • Budgets & Goals • Settings & Alerts"]
```

---

## 🏗️ System Architecture

```mermaid
flowchart TD
  subgraph Mobile["Mobile Application (Expo SDK 58 • React Native 0.88 • JavaScript)"]
    Router["Expo Router Navigation\n(Auth Guard • 5-Tab Floating Shell • Modal Sheets)"]
    UI["Custom Design System\n(Reanimated Worklets • Skia Blobs • SVG Donut • FlashList)"]
    Stores["State & Networking\n(Zustand Stores • TanStack Query • Axios Single-Flight JWT Refresh • expo/fetch SSE)"]
    Native["Device Capabilities\n(SecureStore • react-native-pdf • Speech Recognition • Local/Push Notifications)"]
  end

  subgraph Backend["API & Processing Server (Node.js 20+ ESM • Express • Render)"]
    Edge["Security Middleware\n(Helmet • CORS • Rate Limiters • Zod Validation)"]
    AuthSvc["Auth & Profile Service\n(bcrypt 12 • 15m Access JWT • 30d Rotating Refresh Families • Google OAuth)"]
    CoreSvc["Cashflow Engine\n(Transactions • Income • Budgets • Goals • Safe-to-Spend Aggregator)"]
    PdfSvc["Statement Pipeline\n(Multer 10MB • Magic-Byte Check • unpdf • Scanned Vision Fallback • Dedupe Hash)"]
    AiSvc["Nemo AI Companion\n(12 SQL Tools • Ungrounded-Number Guard • Rolling Summary • Long-Term Memory)"]
    VoiceSvc["Voice & Speech Pipeline\n(EN-IN / HI-IN / Hinglish NLU • Qwen3-TTS Synthesis)"]
    Jobs["Background Schedulers (node-cron)\n(Recurring Materializer • Budget Alerts • Weekly Recap • Push Delivery)"]
  end

  subgraph Cloud["Managed Data & AI Services"]
    DB[("PostgreSQL 16 (Neon)\nUUID Keys • Parameterized SQL • 9 Migrations")]
    Groq["Groq Inference\n(qwen/qwen3.8-27b • whisper-large-v3-turbo • Orpheus TTS)"]
    Claude["Anthropic API\n(Scanned PDF Document Fallback • Claude Chat Adapter)"]
    Qwen["Qwen3-TTS\n(Neural Companion Voice)"]
    OAuth["Supabase Auth / Google\n(Verified ID Token Flow)"]
    Push["Expo Push Service\n(FCM V1 & APNs)"]
  end

  Router --> UI --> Stores
  Native --> Router
  Stores -- "HTTPS / REST / SSE Streams" --> Edge
  Edge --> AuthSvc & CoreSvc & PdfSvc & AiSvc & VoiceSvc
  Jobs --> CoreSvc & Push
  AuthSvc --> DB & OAuth
  CoreSvc --> DB
  PdfSvc --> DB & Groq & Claude
  AiSvc --> DB & Groq & Claude
  VoiceSvc --> DB & Groq & Qwen
```

---

## ⚙️ Core Feature Flowcharts

<details>
<summary><strong>1️⃣ Bank Statement PDF Extraction & Reconciliation Pipeline</strong></summary>

```mermaid
flowchart LR
  Upload["Upload PDF\n(< 10MB, %PDF- Magic Bytes)"] --> Preview["First-Page Thumbnail\n(react-native-pdf + Zoom)"]
  Preview --> Stage1["Stage 1: Job Queued\n(DB-persisted stages)"]
  Stage1 --> Stage2["Stage 2: Read Pages\n(unpdf + Password Unlock)"]
  Stage2 -- "Digital Text Found" --> Parser["Deterministic Indian Parser\n(DD/MM/YYYY • Lakh Commas • Dr/Cr)"]
  Stage2 -- "Scanned PDF" --> Vision["Anthropic Vision Fallback\n(Strict JSON + Zod Retry)"]
  Parser --> Stage3["Stage 3: LLM Extraction\n& SHA-256 Dedupe Hash"]
  Vision --> Stage3
  Stage3 --> Stage4["Stage 4: Categorisation\n(Indian Merchant Rules + Batch LLM)"]
  Stage4 --> Stage5["Stage 5: Recurring Detection\n& Onboarding Conflict Check"]
  Stage5 --> Review["Interactive Review Screen\n(Edit • Swipe Exclude • Bulk Categorise • Conflict Resolver)"]
  Review --> Import["Confirm Import -> Ledger\n(Auto-delete PDF if privacy enabled)"]
```

- **Handles 6 Failure Modes Gracefully:** Non-PDF files, >10MB files, password-protected PDFs (prompts & retries), unreadable scans, empty statements, and AI provider outages.
- **What Was Built:** Deterministic Indian bank parsers, merchant keyword categoriser (Swiggy, Zomato, Uber, Netflix, UPI, NEFT, IMPS, ECS/EMI), background processing notifications, and conflict cards comparing statement averages against onboarding estimates.

</details>

<details>
<summary><strong>2️⃣ Grounded AI Companion & Tool-Calling Architecture</strong></summary>

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Chat as Nemo Chat Screen (FlashList + SSE)
  participant API as POST /chat/conversations/:id/messages
  participant LLM as Swappable LLM Adapter (Groq Qwen3 / Claude)
  participant SQL as 12 Zod-Validated SQL Tools
  participant PG as PostgreSQL 16

  User->>Chat: "Can I afford ₹4,500 dinner tonight?"
  Chat->>API: Stream request (JWT + conversation context)
  API->>PG: Load profile snapshot, last ~20 msgs, rolling summary & user_memories
  API->>LLM: Execute prompt + tool definitions
  LLM-->>API: Tool Call -> can_i_afford(4500, "dinner")
  API-->>Chat: SSE tool_start ("Checking your safe-to-spend...")
  API->>SQL: Validate inputs & compute deterministic financial position
  SQL->>PG: Query actual income, spent, unpaid bills & savings goal
  PG-->>SQL: Verified totals (tagged actual vs estimate)
  SQL-->>API: Affordability verdict + rich UI card block
  API-->>Chat: SSE blocks (Green/Amber/Red Gauge Card)
  LLM-->>API: Concise answer + expression mood + 2-3 follow-up chips
  API-->>Chat: SSE token deltas -> done
  API->>PG: Save messages, auto-title chat, extract durable memories
```

- **12 Live SQL Tools:** `get_financial_summary`, `get_spending_by_category`, `get_transactions`, `get_subscriptions`, `get_budget_status`, `get_goals`, `get_income_sources`, `get_commitments`, `compare_months`, `forecast_month_end`, `can_i_afford`, `suggest_savings_amount`.
- **Rich Inline Cards:** Conversations render category breakdown bars, budget progress cards, goal trackers, and green/amber/red affordability gauges directly inside message bubbles.

</details>

<details>
<summary><strong>3️⃣ Voice Onboarding ("Talk to Nemo") & Neural Speech Flow</strong></summary>

```mermaid
flowchart LR
  Mic["User Speaks (EN-IN / HI-IN / Hinglish)"] --> Live["Live Waveform & Partial Captions\n(expo-speech-recognition)"]
  Live -- "Barge-in" --> StopTTS["Interrupt Active Nemo Speech"]
  Live --> Turn["POST /onboarding/voice/turn"]
  Turn --> NLU["Groq Qwen3 NLU + Regex Fallback\n(Extracts multi-fact amounts like '60k', '1.2 lakh')"]
  NLU --> Patch["Validate with Zod & Save\n(profiles, income, recurring, debts, goals)"]
  Patch --> Chips["Animate Fact Chips into Tray\n(Tap any chip to edit)"]
  Turn --> Reply["Speak Confirmation via Qwen3-TTS\n(Groq Orpheus & expo-speech fallbacks)"]
```

</details>

<details>
<summary><strong>4️⃣ Dashboard "Safe-to-Spend" & Smart Alert Loop</strong></summary>

```mermaid
flowchart TD
  Ledger["Transactions + Income Sources + Recurring Items + Debts"] --> Calc["Safe-to-Spend Calculator"]
  Calc --> Formula["Safe to Spend = Received/Expected Income - Actual Spent - Unpaid Commitments - Savings Target"]
  Formula --> PerDay["Safe per Day = Safe to Spend / Days Remaining in Month"]
  Calc --> Basis["Tag Every Metric: Actual (solid dot) vs Estimate (sparkle pill)"]
  Calc --> Insights["Rule-Based Insights Engine\n(Top Category • Over Budget • Pace Warning • Subscriptions • Streaks)"]
  ExpenseMutation["New / Updated Expense"] --> AlertCheck["Deduplicated Budget Threshold Check (80% / 100%)"]
  AlertCheck --> Push["In-App Nemo Banner + Expo Push Notification"]
```

</details>

---

## 🎨 UI/UX & Design Architecture

- **Visual Direction ("Soft Finance"):** Warm `#FAFBF7` off-white canvas paired with pure `#FFFFFF` cards, matte charcoal (`#22272B`) primary actions, Money Green (`#3FA66B`) progress accents, and `#E8F7EF` pale mint highlights.
- **Typography System:** `Sora` for display headlines & money readouts (`tabular-nums` alignment) + `Plus Jakarta Sans` for crisp UI readability (`maxFontSizeMultiplier` capped cleanly for accessibility scaling up to 130%).
- **Custom 5-Tab Navigation:** Floating glassmorphic bottom pill (`Home`, `Money`, raised blinking center `Nemo` orb with insight dot, `Plan`, `Me`) with smooth spring pill indicators.
- **60fps Motion & Tactile Feedback:** Worklet animations via Reanimated + Skia radial gradients, interactive segmented SVG donut, staggered Moti list entrances, Swipe-to-Edit/Delete rows (`ReanimatedSwipeable`), haptic map (`tap`, `select`, `success`, `warning`, `error`), and OS reduced-motion support.
- **Living Character Integration:** Nemo responds across splash, password privacy (eyes closed), PDF scanning, voice listening levels, budget health insights, 100% goal celebrations, and a **5-tap Dashboard Nemo spin + coin confetti easter egg**.

---

## 🗄️ Database Architecture

```mermaid
erDiagram
  users ||--|| profiles : "has settings & onboarding state"
  users ||--o{ refresh_tokens : "rotates token families"
  users ||--o{ income_sources : "tracks salary & freelance"
  users ||--o{ recurring_items : "tracks rent, bills & subscriptions"
  users ||--o{ debts : "tracks loans & EMIs"
  users ||--o{ statements : "uploads PDF files"
  statements ||--o{ statement_transactions : "stages extracted rows"
  users ||--o{ transactions : "stores income & expense ledger"
  categories ||--o{ transactions : "classifies transactions"
  users ||--o{ budgets : "defines monthly cap"
  budgets ||--o{ category_budgets : "sets category caps"
  users ||--o{ goals : "tracks savings vaults"
  goals ||--o{ goal_contributions : "records deposits & withdrawals"
  users ||--o{ conversations : "saves chat threads"
  conversations ||--o{ messages : "stores messages, blocks & chips"
  users ||--o{ user_memories : "stores durable preferences"
  users ||--|| notification_prefs : "configures alerts & quiet hours"
  users ||--o{ push_tokens : "registers Expo devices"
  users ||--o{ notifications : "logs inbox & push history"
```

---

## 🧱 Tech Stack & Project Structure

| Layer | Technologies Used |
| :--- | :--- |
| **Mobile (`mobile/`)** | Expo SDK 58, React Native 0.88 (JavaScript), Expo Router, Zustand, TanStack Query, Axios, Reanimated 4, Skia, Moti, `@gorhom/bottom-sheet`, `@shopify/flash-list`, `react-native-svg`, `react-native-gifted-charts`, `react-native-pdf`, `expo-speech-recognition`, `expo-notifications`, `expo-secure-store` |
| **Backend (`server/`)** | Node.js 20+ ESM, Express, PostgreSQL 16 (`pg`), `node-pg-migrate` (9 migrations), Zod, JWT + `bcryptjs`, Helmet, CORS, `express-rate-limit`, Multer, `unpdf`, `node-cron`, Pino, `expo-server-sdk` |
| **AI & Voice** | Groq (`qwen/qwen3.8-27b`, `whisper-large-v3-turbo`, Orpheus TTS), Qwen3-TTS, Anthropic Claude (scanned PDF vision & chat adapter), Google Sign-In + Supabase |
| **Deployment** | Render (`render.yaml`), Docker (`server/Dockerfile`), Neon Serverless PostgreSQL, Expo EAS (`eas.json`) |

```text
nemo-ai/
├── mobile/                 # Expo React Native mobile app (JavaScript only)
│   ├── app/                # File-based routes ((auth), (onboarding), (tabs), statement, chat, settings)
│   ├── assets/             # App icon, adaptive icons, splash, 12 transparent Nemo GIFs
│   ├── plugins/            # Expo Android build memory config plugin
│   └── src/                # api/, components/, features/, hooks/, store/, theme/, utils/
├── server/                 # Node.js Express REST + SSE API server
│   ├── src/                # config/, controllers/, db/, jobs/, middleware/, migrations/, routes/, services/, validators/
│   ├── tests/              # Automated unit test suites (npm test -> 15 tests)
│   └── Dockerfile          # Production container with automatic migration boot
├── docs/                   # Test PDFs (sample HDFC & 12-month Bank of Baroda), API & deployment guides
└── render.yaml             # One-click Render Blueprint deployment specification
```

---

## 🛡️ Security Summary

- **Zero Client Secrets:** No AI keys or database strings exist in the mobile app; tokens reside solely in `expo-secure-store` with rotating 30-day refresh families and replay detection.
- **Strict API Hardening:** `helmet()`, CORS allowlists, route-level rate limiting, Zod validation on every request, 100% parameterized SQL queries, raw bank statement non-logging, and production startup fail-fast on weak JWT secrets.
- **User Privacy Controls:** Opt-out toggles for long-term AI memory, automatic deletion of PDF files after parsing, one-tap JSON + CSV data export, and permanent type-to-confirm account erasure.

---

<div align="center">
  <strong>Nemo AI</strong> — Built to make everyday money decisions calm, visual, and grounded.
</div>
