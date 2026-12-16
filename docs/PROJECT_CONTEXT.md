# Nemo — Project Context

> Living engineering reference for all 12 build steps. **Every subsequent step must read this file first and append to the Progress Log at the end.**

---

## 1. Product Summary
**Nemo** is an AI-powered personal finance companion mobile app for people who receive a monthly paycheck. It helps users understand where their money goes, how much they can safely spend, and how much to save.

- **Mascot / Companion:** Nemo, a mint-teal blob companion with expressive states (`happy`, `thinking`, `saving`, `scanning`, `celebrating`, `worried`, `surprised`, `listening`, `sleeping`, `wave`, `blink`, `wink`).
- **Core Journey (12 Steps):** Splash + Auth -> Manual & Voice Onboarding -> PDF Bank Statement Extraction -> Dashboard ("Safe to Spend") -> Income, Expenses, Recurring & Debt -> Budgets -> Goals -> AI Chat with persistent memory & rich UI blocks -> Notifications -> Settings.

---

## 2. Hard Rules (Apply to Every Step)
1. **JavaScript Only:** Every source file must be `.js` or `.jsx`. **No TypeScript**, no `tsconfig.json`, no `.ts`/`.tsx` files. Use `jsconfig.json` with the `@/*` path alias. Use JSDoc comments for complex shapes.
2. **Expo SDK & Compatibility:** Use the latest stable Expo SDK. Install every native package with `npx expo install` so versions stay compatible. Never guess versions.
3. **Development Build:** Use `expo-dev-client` (development build), **not** Expo Go, because native modules (Skia, Reanimated, Keyboard Controller, etc.) are required.
4. **Production Quality Code:** Small single-purpose components, no giant files, no dead code, no `console.log` left behind, consistent naming, and explicit error handling everywhere.
5. **UI Quality First:** Smooth 60fps animations with Reanimated / Moti, haptics on meaningful interactions, skeleton loaders, and thoughtfully designed empty and error states.

---

## 3. Monorepo Folder Structure

```text
nemo-ai/
├── assets/nemo/                  # Source mascot PNGs & GIFs
├── docs/
│   └── PROJECT_CONTEXT.md        # This file
├── mobile/                       # Expo React Native (JS + Expo Router)
│   ├── app/                      # File-based routes (_layout.jsx, index.jsx)
│   ├── assets/
│   │   ├── fonts/
│   │   ├── lottie/
│   │   └── nemo/                 # App-bundled mascot images/animations
│   ├── src/
│   │   ├── api/                  # Axios client & API modules
│   │   ├── components/
│   │   │   ├── ui/               # Primitives (Button, Card, Text, Input, Skeleton)
│   │   │   ├── nemo/             # Nemo mascot expressions & speech bubbles
│   │   │   ├── charts/           # Skia & Gifted Charts wrappers
│   │   │   └── feedback/         # EmptyState, ErrorState, Toast helpers
│   │   ├── features/             # Domain modules:
│   │   │   ├── auth/
│   │   │   ├── onboarding/
│   │   │   ├── statement/
│   │   │   ├── dashboard/
│   │   │   ├── money/
│   │   │   ├── budget/
│   │   │   ├── goals/
│   │   │   ├── chat/
│   │   │   ├── notifications/
│   │   │   └── settings/
│   │   ├── hooks/                # Shared React hooks
│   │   ├── store/                # Zustand global stores
│   │   ├── theme/                # Design tokens (colors, typography, spacing)
│   │   └── utils/                # Formatters, currency, date helpers
│   ├── app.json
│   ├── babel.config.js
│   ├── eas.json
│   ├── jsconfig.json
│   ├── metro.config.js
│   └── package.json
└── server/                       # Node.js 20+ Express API (ESM)
    ├── src/
    │   ├── config/               # Env validation (zod) & pino logger
    │   ├── controllers/          # Route controllers
    │   ├── db/                   # pg connection pool & transaction helpers
    │   ├── jobs/                 # node-cron scheduled jobs
    │   ├── middleware/           # Zod validation, error handler, auth (later)
    │   ├── migrations/           # node-pg-migrate SQL/JS migrations & seeds
    │   ├── routes/               # Express routers (/health, /api/v1)
    │   ├── services/             # Business logic, LLM, PDF parsing
    │   ├── utils/                # AppError, asyncHandler
    │   ├── validators/           # Zod request schemas
    │   ├── app.js                # Express app factory
    │   └── server.js             # HTTP server & graceful shutdown
    ├── .env.example
    ├── docker-compose.yml
    └── package.json
```

---

## 4. Tech Stack & Libraries

### Mobile (`mobile/`)
- **Core / Navigation:** Expo SDK 58, React 19, React Native 0.88, `expo-router`, `expo-dev-client`, `expo-constants`, `react-native-safe-area-context`, `react-native-screens`
- **Animations & Graphics:** `react-native-reanimated`, `react-native-gesture-handler`, `moti`, `@shopify/react-native-skia`, `lottie-react-native`, `react-native-svg`, `expo-image`, `expo-blur`, `expo-linear-gradient`, `expo-haptics`
- **Typography & Icons:** `expo-font`, `@expo-google-fonts/plus-jakarta-sans`, `@expo-google-fonts/sora`, `lucide-react-native`
- **UI & Charts:** `@gorhom/bottom-sheet`, `@shopify/flash-list`, `react-native-gifted-charts`, `react-native-keyboard-controller`, `sonner-native`
- **State, Data & Storage:** `@tanstack/react-query`, `zustand`, `axios`, `react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, `expo-secure-store`, `@react-native-async-storage/async-storage`, `@react-native-community/netinfo`

### Server (`server/`)
- **Runtime & HTTP:** Node.js 20+ (ESM), `express`, `helmet`, `cors`, `express-rate-limit`, `multer`, `dotenv`
- **Database:** `pg`, `node-pg-migrate` (PostgreSQL 16)
- **Validation, Auth & Logging:** `zod`, `jsonwebtoken`, `bcryptjs`, `pino`, `pino-http`
- **AI, PDF & Push:** `@anthropic-ai/sdk`, `unpdf`, `node-cron`, `expo-server-sdk`

---

## 5. PostgreSQL Schema Summary

All tables use `UUID` primary keys (`gen_random_uuid()`), `timestamptz` timestamps, `ON DELETE CASCADE` on user-owned foreign keys, `CHECK` constraints instead of PostgreSQL enums, and `NUMERIC(14,2)` for money.

- **Auth:** `users`, `refresh_tokens`
- **Profile & Onboarding:** `profiles` (`age_range`, `employment_status`, `occupation`, `currency` default `'INR'`, `month_start_day`, `onboarding_status`, `onboarding_step`, `onboarding_mode`, `challenges text[]`, `goals_selected text[]`, `current_savings`, `draft jsonb`, privacy flags)
- **Cashflow Baseline:** `income_sources`, `recurring_items`, `debts`
- **Categories & Ledger:** `categories` (seeded system expense & income categories with `icon` + `color`), `statements`, `statement_transactions` (staging rows before user confirmation), `transactions` (`source` manual|statement|recurring, `excluded`, unique `(user_id, external_hash)` partial index for dedupe)
- **Planning:** `budgets`, `category_budgets`, `goals`, `goal_contributions`
- **AI Companion:** `conversations`, `messages` (`role`, `content`, `blocks jsonb`, `expression`), `user_memories`
- **Notifications:** `notification_prefs`, `push_tokens`, `notifications`

---

## 6. API Conventions
- **Base Paths:** `/health` for infrastructure liveness + DB ping; `/api/v1/*` for application endpoints.
- **Error Envelope:** All errors return:
  ```json
  {
    "error": {
      "code": "ERROR_CODE",
      "message": "Human-readable description",
      "details": null
    }
  }
  ```
- **Validation:** Every route validates `params`, `query`, and `body` via `validate(schemas)` middleware powered by `zod`.
- **Async Handling:** All async controllers are wrapped in `asyncHandler(...)` so rejections flow to the central `errorHandler`.
- **Mobile Env:** API base URL configured via `EXPO_PUBLIC_API_URL`.

---

## 7. Design Tokens Placeholder
> Full light/dark theme tokens will be expanded in Step 2. Placeholder baseline:

- **Brand Accent:** Mint-Teal (`#14B8A6` primary, `#0F766E` deep, `#CCFBF1` soft tint)
- **Neutrals (Light):** Surface `#F8FAFC`, Card `#FFFFFF`, Ink `#0F172A`, Muted `#64748B`, Border `#E2E8F0`
- **Neutrals (Dark):** Surface `#090E17`, Card `#111827`, Ink `#F8FAFC`, Muted `#94A3B8`, Border `#1E293B`
- **Semantic:** Success `#10B981`, Warning `#F59E0B`, Danger `#EF4444`, Info `#3B82F6`
- **Typography:** Display / Headings: `Sora` (`Sora_600SemiBold`, `Sora_700Bold`); Body / UI / Numbers: `Plus Jakarta Sans` (`PlusJakartaSans_400Regular`, `PlusJakartaSans_500Medium`, `PlusJakartaSans_600SemiBold`, `PlusJakartaSans_700Bold`)
- **Spacing Scale (4pt grid):** `4, 8, 12, 16, 20, 24, 32, 40`
- **Radius:** `sm: 10`, `md: 16`, `lg: 24`, `pill: 999`

---

## 8. Progress Log

### Step 1 — Project Foundation
- Created monorepo structure (`mobile/`, `server/`, `docs/PROJECT_CONTEXT.md`).
- Scaffolded `mobile/` on Expo SDK 58 (JavaScript only, `jsconfig.json` with `@/*` alias, Expo Router entry, Reanimated Babel plugin, Metro config, `app.json`, `eas.json`, placeholder home route with `Sora` and `Plus Jakarta Sans` font loading, `NemoAvatar` wired to the 12 transparent animated `.gif` expressions in `mobile/assets/nemo/`).
- Scaffolded `server/` on Node.js ESM + Express with Zod env/request validation, Pino logging, central error handler, `asyncHandler`, `GET /health`, `docker-compose.yml` (PostgreSQL 16), and `node-pg-migrate` migrations (`0001_initial_schema.js`, `0002_seed_categories.js`).
