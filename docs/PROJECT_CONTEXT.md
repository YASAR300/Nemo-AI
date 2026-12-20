# Nemo AI — Project Context

> Living engineering reference for all 12 build steps. **Every subsequent step must read this file first and append to the Progress Log at the end.**

---

## 1. Product Summary
**Nemo AI** is an AI-powered personal finance companion mobile app for people who receive a monthly paycheck. It helps users understand where their money goes, how much they can safely spend, and how much to save.

- **Mascot / Companion:** Nemo, a mint-teal blob companion with expressive states (`happy`, `thinking`, `saving`, `scanning`, `celebrating`, `worried`, `surprised`, `listening`, `sleeping`, `wave`, `blink`, `wink`).
- **Core Journey (12 Steps):** Splash + Auth -> Manual & Voice Onboarding -> PDF Bank Statement Extraction -> Dashboard ("Safe to Spend") -> Income, Expenses, Recurring & Debt -> Budgets -> Goals -> AI Chat with persistent memory & rich UI blocks -> Notifications -> Settings.

---

## 2. Hard Rules (Apply to Every Step)
1. **JavaScript Only:** Every source file must be `.js` or `.jsx`. **No TypeScript**, no `tsconfig.json`, no `.ts`/`.tsx` files. Use `jsconfig.json` with the `@/*` path alias. Use JSDoc comments for complex shapes.
2. **Expo SDK & Compatibility:** Use the latest stable Expo SDK. Install every native package with `npx expo install` so versions stay compatible. Never guess versions.
3. **Development Build:** Use `expo-dev-client` (development build), **not** Expo Go, because native modules (Skia, Reanimated, Keyboard Controller, etc.) are required.
4. **Production Quality Code:** Small single-purpose components, no giant files, no dead code, no `console.log` left behind, consistent naming, and explicit error handling everywhere.
5. **UI Quality First:** Smooth 60fps animations with Reanimated / Moti, haptics on meaningful interactions, skeleton loaders, and thoughtfully designed empty and error states.
6. **Brand Name:** Always use **Nemo AI** (never "Nemo Finance") in all user-facing app titles, badges, and copy.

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

## 7. Design System, UI Kit & Nemo Mascot Engine

### Theme Tokens (`src/theme/`)
- **Light Palette (`lightColors` — Soft Finance):** `background #FAFBF7` (Off White), `surface #FFFFFF`, `surfaceMuted #EFF4F1`, `brand #3FA66B` (Money Green), `brandDark #12372A` (Deep Green), `brandSoft #E8F7EF` (Pale Mint), `accent #F5C443`, `blush #FF9AA2`, `ink #12372A` (Deep Green), `inkMuted #66736D` (Neutral Gray), `border #DCE5DF`, `success #3FA66B`, `warning #F5A524`, `danger #E55353`.
- **Dark Palette (`darkColors`):** `background #0B1A1F`, `surface #12262E`, `surfaceElevated #18323C`, `surfaceMuted #152B33`, `brand #3CE4BE`, `brandDark #1AB394`, `brandSoft #133A36`, `accent #FFD25A`, `blush #FFA6AE`, `ink #F5FBF9`, `inkMuted #92ADB5`, `border #213D47`, `success #2BD198`, `warning #F7B440`, `danger #F4726F`.
- **Hook & Provider:** Wrap app in `ThemeProvider` (locked to Light mode `#FAFBF7` per user preference) and read tokens via `useTheme()`.
- **Typography:** Display & numeric (`Sora_500Medium`, `Sora_600SemiBold`, `Sora_700Bold`), Body & UI (`PlusJakartaSans_400Regular`, `500Medium`, `600SemiBold`, `700Bold`). Scale: `display`, `h1`, `h2`, `h3`, `body`, `bodySmall`, `caption`, `label`, `numeric` (tabular numerals on `display` & `numeric`).
- **Spacing (4pt grid):** `xs: 4, sm: 8, md: 12, base: 16, lg: 20, xl: 24, xxl: 32, xxxl: 40`.
- **Radius:** `sm: 12, md: 16, lg: 24, xl: 32, pill: 999`.
- **Shadows / Elevation:** `createShadows(scheme)` provides `none`, `sm`, `md`, `lg` with iOS `shadow*` + Android `elevation`.
- **Motion & Haptics:** `motion.durations` (`instant: 110`, `fast: 180`, `normal: 280`, `slow: 450`), `motion.springs` (`gentle`, `bouncy`, `snappy`), `triggerHaptic('tap' | 'select' | 'success' | 'warning' | 'error' | 'heavy')`.

### UI Kit (`src/components/ui/`) & Formatters (`src/utils/`)
- **Typography & Layout:** `Text`, `ScreenContainer`, `Header`, `Divider`, `Card` (`solid`, `glass`, `gradient`).
- **Actions & Forms:** `Button` (`primary`, `secondary`, `ghost`, `danger`, loading dots), `IconButton`, `Input` (floating label, focus ring, shake error, secure toggle), `AmountInput`, `Chip`, `ChoiceChip`, `SegmentedControl`, `Switch`.
- **Data Display & Feedback:** `Avatar`, `Badge`, `CategoryIcon`, `ListItem`, `ProgressBar`, `ProgressRing`, `AnimatedNumber`, `Skeleton`, `SkeletonRow`, `EmptyState`, `ErrorState`, `Sheet` (`@gorhom/bottom-sheet`), `Toaster` & `showToast`.
- **Currency Util (`src/utils/currency.js`):** `formatCurrency(amount, { currency: 'INR', compact, showSign, decimals })` using `Intl.NumberFormat('en-IN')` + compact Indian formatting (`₹1.2L`, `₹12.4K`, `₹1.5Cr`) with pure-JS fallback.
- **Showcase Route:** `/dev/design-system` (`mobile/app/dev/design-system.jsx`).

### Nemo Mascot Engine (`src/components/nemo/` & `src/store/useNemo.js`)
- **Assets (`nemoAssets.js`):** Maps all 12 expressions (`wave`, `saving`, `happy`, `blink`, `thinking`, `listening`, `celebrating`, `worried`, `sleeping`, `surprised`, `scanning`, `wink`) to `mobile/assets/nemo/*.gif` + `NemoFallbackVector` SVG safety fallback.
- **Components:** `Nemo` (`expression`, `size`, `mood`, `speaking`, `interactive`, breathing, floating + opposite-scaling ground shadow, 3–6s random blink, tap sparkle burst, reduced-motion fallback), `NemoBubble` (SVG tail, typewriter, rich text segments, quick-reply chips), `NemoLoader`, `NemoEmptyState`, `NemoToast`, `NemoGlobalOverlay`.

```jsx
import { Nemo, NemoBubble } from '@/components/nemo';
import { Button, Card, ScreenContainer } from '@/components/ui';
import { useNemo } from '@/store/useNemo';

// Trigger a global celebratory overlay from any screen
useNemo.getState().react({ mood: 'celebrate', message: 'Goal reached!' });
```

---

## 8. Progress Log

### Step 1 — Project Foundation
- Created monorepo structure (`mobile/`, `server/`, `docs/PROJECT_CONTEXT.md`).
- Scaffolded `mobile/` on Expo SDK 58 (JavaScript only, `jsconfig.json` with `@/*` alias, Expo Router entry, Reanimated Babel plugin, Metro config, `app.json`, `eas.json`, placeholder home route with `Sora` and `Plus Jakarta Sans` font loading, `NemoAvatar` wired to the 12 transparent animated `.gif` expressions in `mobile/assets/nemo/`).
- Scaffolded `server/` on Node.js ESM + Express with Zod env/request validation, Pino logging, central error handler, `asyncHandler`, `GET /health`, `docker-compose.yml` (PostgreSQL 16), and `node-pg-migrate` migrations (`0001_initial_schema.js`, `0002_seed_categories.js`).

### Step 2 — Design System & Animated Nemo Mascot Engine
- Built complete light (`#FFF8F1` cream) & dark (`#0B1A1F` navy-teal) design tokens, Sora + Plus Jakarta Sans type scale, elevation presets, motion springs, haptic map, `ThemeProvider` & `useTheme()` hook in `mobile/src/theme/`.
- Added Indian & multi-currency formatter (`formatCurrency`) in `mobile/src/utils/currency.js` and category icon mapping in `mobile/src/utils/categories.js`.
- Built the full animated UI kit in `mobile/src/components/ui/` (`Text`, `Button`, `IconButton`, `Input`, `AmountInput`, `Chip`, `ChoiceChip`, `SegmentedControl`, `Card`, `Avatar`, `Badge`, `ProgressBar`, `ProgressRing`, `Switch`, `ListItem`, `Divider`, `Sheet`, `Toaster`/`showToast`, `Skeleton`, `EmptyState`, `ErrorState`, `ScreenContainer`, `Header`, `AnimatedNumber`, `CategoryIcon`).
- Built the Nemo Mascot Engine (`Nemo`, `nemoAssets.js` with `NemoFallbackVector`, `NemoParticles.jsx`, `NemoBubble`, `NemoLoader`, `NemoEmptyState`, `NemoToast`, `NemoGlobalOverlay`, and `useNemo` Zustand store).
- Created the interactive `/dev/design-system` showcase route and updated `/` and `_layout.jsx`.

### Step 3 — Authentication & Data-Access Foundation
- Locked mobile theme to **Light mode only** (`app.json` `userInterfaceStyle: "light"` and `ThemeProvider`).
- Added migration `0003_auth_token_families.js` (case-insensitive `LOWER(email)` unique index + `refresh_tokens.family_id` & `replaced_by_id`).
- Built server auth (`signup`, `login`, `refresh` with rotating tokens & family reuse revocation, `logout`, `me`, `change-password`, `delete account`), `requireAuth` middleware, rate limiting, money normalizer & pagination helpers, profile/financial-profile/onboarding APIs, CRUD for `income_sources`, `recurring_items`, `debts`, and `npm run seed:demo` (`demo@nemo.app` / `Demo@1234`).
- Built mobile `tokenStorage.js` (`expo-secure-store`), Axios single-flight refresh & NetInfo offline interceptor in `src/api/client.js`, TanStack Query client + `AppState` focus manager + `queryKeys`, `authApi`/`profileApi`/`onboardingApi`, `useAuthStore` Zustand store, `OfflineBanner`, `GlobalErrorBoundary`, Expo Router route guard (`(auth)` / `(onboarding)` / `(tabs)`), and temporary auth/onboarding/home screens.
- Documented every endpoint with `curl` examples in `docs/API.md`.
- Added Google OAuth via Supabase (`POST /api/v1/auth/google` accepting `supabaseAccessToken` or `idToken`, migration `0004_google_auth.js`, mobile `GoogleButton`, deep-link handler in `_layout.jsx` & `(auth)/google.jsx`), live password rules revealed after typing with Cross/Check pills, Soft Finance light-only palette with matte light-black CTAs, and **Nemo AI** branding across app & docs.
- Switched Google OAuth mobile sign-in from external Chrome browser to an in-app Native Google Account Picker (`@react-native-google-signin/google-signin` via `mobile/src/utils/nativeGoogleAuth.js` with `TurboModuleRegistry` fallback guard) sending the Google `idToken` directly to `POST /api/v1/auth/google`, verified via Supabase `grant_type=id_token` (or Google `tokeninfo` fallback).
- Redesigned the global celebrating UI (`mobile/src/components/nemo/NemoGlobalOverlay.jsx`, `NemoParticles.jsx`, `mobile/src/store/useNemo.js`) with a frosted `BlurView` backdrop, full-screen 28-piece 60fps `CelebrationConfettiShower`, layered pulsing spotlight halo around Nemo, staged Sora/Plus Jakarta Sans milestone copy, matte light-black CTA button, and countdown progress strip. Configured `mobile/eas.json` `development` profile for `arm64-v8a` (`--max-workers=2`) to avoid EAS 45-minute Android CMake timeouts.

### Step 4 — First-Impression Experience (Splash, Intro Carousel & Full Auth UI)
- Configured cream (`#FAFBF7`) native splash (`mobile/app.json` + `expo-splash-screen` plugin) held until fonts, session bootstrap, and AsyncStorage `@nemo/intro_seen_v1` (`mobile/src/utils/onboardingPrefs.js`) complete.
- Built `AnimatedSplash` (`mobile/src/features/auth/AnimatedSplash.jsx`) with Reanimated + Skia `SkiaAmbientBlobs` radial glow, Nemo top-drop squash-and-stretch impact, expanding floor ripple, 6 staggered golden coin springs, letter-by-letter `"nemo ai"` fade-in, tagline `"Your money, finally making sense."`, and tap-to-skip under 2.5s.
- Built 3-slide horizontal paging `IntroCarouselScreen` (`mobile/app/(auth)/intro.jsx`) with Skia drifting gradient blobs, `scrollX` parallax, animated stretching pagination dots, haptic page ticks, `Skip`, `"Get started"` CTA, and `"I already have an account"` link (`IntroMeetNemoVisual`, `IntroStatementVisual`, `IntroChatVisual`).
- Built full `SignupScreen` (`mobile/app/(auth)/signup.jsx` + `PasswordChecklist`) with Full Name, Email, Password (3-segment strength bar + Cross/Check checklist), Confirm Password, next-field focus handling, `EMAIL_TAKEN` / `WEAK_PASSWORD` field error mapping, Terms & Privacy copy, Google Sign-Up, Moti staggered entrances, and focus-reactive Nemo (`listening` on text fields, `sleeping` eyes-closed on password fields, happy hop when valid, celebrate overlay on success).
- Upgraded `LoginScreen` (`mobile/app/(auth)/login.jsx`) and added `ForgotPasswordScreen` (`mobile/app/(auth)/forgot-password.jsx` backed by `POST /api/v1/auth/forgot-password` stub + `docs/API.md`), worried Nemo shake + human error toast on `INVALID_CREDENTIALS`, `__DEV__`-only `"Use demo account"` button, tablet-safe `ScreenContainer` (`maxWidth: 520`), and accessibility labels across all inputs and buttons.

### Step 5 — Guided Manual Onboarding
- Upgraded server `POST /api/v1/onboarding/complete` (`server/src/services/profileService.js`) to generate starter current-month `budgets` + `category_budgets` from declared expenses (falling back to 50/30/20 allocation from monthly income), persist major-purchase `goals`, and return `goals` + `draft` in `GET /api/v1/financial-profile`. Added `/api/v1/goals` CRUD (`server/src/services/goalService.js`, `profileController.js`, `profileRoutes.js`, `profileValidators.js`).
- Built shared Zustand onboarding draft store (`mobile/src/store/useOnboardingStore.js`) with server hydration, debounced `PATCH /onboarding/progress`, and live sync to `profiles`, `income_sources`, `recurring_items`, `debts`, and `goals`.
- Built 7-chapter conversational manual onboarding UI (`mobile/app/(onboarding)/index.jsx`, `statement-placeholder.jsx`, and `mobile/src/features/onboarding/*`) with tappable segmented progress bar (`OnboardingHeader`), top-right `"Talk to Nemo"` mode switch stub, custom `AmountKeypad`, Reanimated slider + quick-add popular subscriptions sheet (`ExpenseSliderSheet`), swipe-to-delete lists (`SwipeableItemRow`), `QuickDateSheet`, Goals + Major Purchase goal builder, Challenges, Statement preview, and editable `OnboardingReview` snapshot with dynamic Nemo reactions and celebratory plan completion.

### Step 6 — Bank Statement PDF Extraction, Review & Import Pipeline
- Added migration `0005_statements_pipeline.js` (`profiles.delete_statement_after_parse`, `statements.stage`, `error_code`, `page_count`, `opening_balance`, `closing_balance`, and `statement_transactions.direction`, `running_balance`, `needs_review`, `is_recurring`, `updated_at`).
- Built server extraction & categorisation pipeline (`server/src/services/statement/{parsers,categoriser,llmExtractor,pipeline,statementService}.js`, `statementValidators.js`, `statementController.js`, `statementRoutes.js`):
  - `POST /api/v1/statements` (Multer 10MB memory upload + `%PDF-` magic-bytes validation + async extraction job with DB-persisted stages), `POST /api/v1/statements/:id/retry` (password unlock), `GET /api/v1/statements`, `GET /api/v1/statements/:id`, `PATCH/DELETE /api/v1/statements/:id/transactions/:txId`, `PATCH /api/v1/statements/:id/transactions/bulk`, `POST /api/v1/statements/:id/transactions`, `POST /api/v1/statements/:id/confirm`, `DELETE /api/v1/statements/:id`, `GET /api/v1/categories`.
  - Handles text extraction via `unpdf` (with `PASSWORD_REQUIRED` detection), scanned-PDF document fallback via Anthropic `LLM_MODEL_FAST` + Zod retry, Indian date/lakh-comma/`Dr|Cr`/multi-column parsing, rule-based + batched-LLM categorisation with confidence scoring, recurring detection, onboarding conflict comparison, deduped transaction import (`external_hash`), and automatic temp PDF deletion per `delete_statement_after_parse`.
- Added unit tests (`server/tests/statement.test.js`, `npm test`) and a 2-page Indian sample bank statement PDF (`docs/sample-hdfc-statement.pdf`).
- Installed native mobile modules (`expo-document-picker`, `expo-notifications`, `react-native-pdf`, `react-native-blob-util`), updated `app.json`, updated `RouteGuard` for `/statement/*`, added Bottom Tabs (`Home` + `Money`), and built upload, first-page PDF preview + full-screen viewer, 5-stage processing timeline + background polling & local notifications (`useStatementStore`), all 6 worried-Nemo error states, FlashList review screen with animated top-5 category stacked bar, `"Nemo noticed"` conflict cards, edit/add/bulk-categorise bottom sheets, swipe-to-delete, and celebratory post-import summary.

### Step 7 — Voice Onboarding ("Talk to Nemo")
- Added migration `0006_voice_onboarding_sessions.js` (`voice_onboarding_sessions` table for session history, active topic, skipped topics, and pending confirmation state).
- Built server conversational NLU & turn engine (`server/src/services/voice/voiceNlu.js`, `voiceOnboardingService.js`, `POST /api/v1/onboarding/voice/turn`) supporting multi-fact sentences, Indian/Hinglish/English spoken numbers (`60k`, `1.2 lakh`, `1.5 crore`, `ek lakh`, `pachas hazaar`), corrections, skips, Anthropic LLM strict-JSON extraction with Zod validation & deterministic fallback, writing confirmed facts directly to `profiles`, `income_sources`, `recurring_items`, `debts`, and `goals` (`source: 'onboarding_estimate'`). Added unit tests (`server/tests/voice.test.js`).
- Installed `expo-speech-recognition` and `expo-speech`, wrapped cleanly in `mobile/src/utils/voiceSpeech.js` (`requireOptionalNativeModule` guards + barge-in support), and built the full-screen `"Talk to Nemo"` route (`mobile/app/(onboarding)/voice.jsx`) with concentric pulsing mic rings + live volume waveform (`VoiceMicVisualiser`), typewriter captions (`VoiceCaptions`), spring-in tappable `CapturedChipsTray` + `EditCapturedChipSheet`, English (IN) / Hinglish / Hindi locale switch, `"Type instead"`, `"Switch to manual"`, mute toggle, mic permission denied fallback (`Open Settings`), no-speech re-prompt, network retry, and `AppState` background cleanup.

### Step 8 — Custom 5-Tab Floating Navigation & Personalised Dashboard
- Implemented `GET /api/v1/dashboard?month=YYYY-MM` (`server/src/services/dashboardService.js`, `dashboardValidators.js`, `dashboardController.js`, `dashboardRoutes.js`) using 13 parallel indexed SQL queries returning actual income/expenses, expected income, upcoming unpaid recurring/debt commitments (word-boundary matched), available balance, safe-to-spend + daily allowance, savings rate, category breakdown with MoM deltas, category budgets with under/warning/over status, 6-month trend, goals, 5 recent transactions, and rule-based insights (`server/src/services/insights.js`). Every figure carries `basis: 'actual' | 'estimate'`.
- Built custom glassmorphic floating bottom tab bar (`mobile/src/features/navigation/FloatingTabBar.jsx`, `mobile/src/store/useTabBarStore.js`) with 5 tabs (`Home`, `Money`, raised blinking center `Nemo` orb with unread insight dot, `Plan`, `Me`), Reanimated sliding active pill, scroll-responsive hide-on-scroll, and placeholder routes for `nemo.jsx`, `plan.jsx`, and `me.jsx` in `mobile/app/(tabs)/_layout.jsx`.
- Built modular dashboard widgets in `mobile/src/features/dashboard/`: `DashboardHeader` (greeting + animated `< YYYY-MM >` switcher + bell badge), `NemoInsightCard` (cycling insight bubbles + chat launch), `SafeToSpendHero` (gradient + Skia radial blobs + `AnimatedNumber` + segmented cashflow bar), `BasisBadge` + `BasisLegendSheet`, `StatTrioRow` with SVG sparklines, interactive animated SVG `SpendingDonutCard`, `BudgetCarousel` (green <75%, amber 75–100%, red >100%), `GoalsCarousel` (`ProgressRing`), `CashflowTrendCard` (`react-native-gifted-charts` grouped bar chart), `QuickActionsAndRecent`, `InsightsCarousel`, `DashboardSkeleton`, and per-block `DashboardBlockBoundary` composed cleanly inside `mobile/app/(tabs)/index.jsx`.
- **Voice & AI Providers Update:** Wired `GROQ_API_KEY` (`server/src/services/llm/groqClient.js`, using `qwen/qwen3.8-27b` for low-latency voice NLU & text-PDF statement extraction/categorisation + `whisper-large-v3-turbo` STT helper) and `Qwen3-TTS` (`server/src/services/voice/ttsService.js`, `POST /api/v1/onboarding/voice/tts` with `Qwen3-TTS` primary, Groq `canopylabs/orpheus-v1-english` fallback, and guarded `expo-audio` / `expo-speech` mobile playback in `mobile/src/utils/voiceSpeech.js`).

### Step 9 — Full Management of Income, Expenses, Budgets & Goals
- Added migration `0007_step9_transactions_goals.js` (`transactions.note`, `transactions.recurring_item_id`, `goals.completed_at`, expanded `income_sources` types & frequencies including `investment`, `gift`, `one_time`).
- Built server APIs:
  - Transactions (`server/src/services/transactionService.js`, `transactionRoutes.js`): cursor-paginated `GET /api/v1/transactions` (type, category, date range, search, amount range, sort), `GET /api/v1/transactions/summary?range=week|month|3m|custom`, `POST / PATCH / DELETE`, automatic recurring item creation when `repeats=true`, and daily `node-cron` (`server/src/jobs/recurringCron.js`, wired into `server.js`) materialising due items with deterministic dedupe hashes (`rec:<id>:<date>`).
  - Income (`server/src/services/profileService.js`): `POST /api/v1/income-sources/:id/mark-received` creating an actual income transaction and advancing `nextPayDate`.
  - Budgets (`server/src/services/budgetService.js`, `budgetRoutes.js`): `GET /api/v1/budgets?month`, `PUT /api/v1/budgets/:month`, `GET /api/v1/budgets/suggest` (3-month actual average -> onboarding estimates -> 50/30/20 rule), plus linear-pace `projectedSpend` and `"will exceed on"` day predictions.
  - Goals (`server/src/services/goalService.js`): `POST /api/v1/goals/:id/contributions` (positive/negative), `monthlyNeeded`, `onTrack`, milestone detection (25/50/75/100%), and automatic `completedAt` stamping; plus `onFinancialMutation` budget-alert hook (`server/src/services/spendingAlerts.js`).
- Built mobile Money (`mobile/app/(tabs)/money.jsx`, `mobile/src/features/money/*`) with `Expenses | Income` switcher, period/custom-range/search/category filters, proportional category bar, day-grouped sticky `FlashList` with infinite scroll, swipe-to-edit / swipe-to-delete + Undo banner, long-press actions, FAB + `AddExpenseSheet` (with `AmountKeypad`, recently used categories, repeats toggle, budget-aware Nemo toast), `AddIncomeSheet`, and `ExpectedIncomeCard` with `"Mark received"`.
- Built mobile Plan (`mobile/app/(tabs)/plan.jsx`, `mobile/src/features/budget/*`, `mobile/src/features/goals/*`) with `Budgets | Goals` switcher, month cap ring, slider + exact `BudgetEditSheet`, `"Let Nemo suggest a budget"` preview & apply (`BudgetSuggestSheet`), pace warnings, goal creation (`CreateGoalSheet`), `GoalContributeSheet`, milestone nudges, and celebratory `"Goal reached"` modal (`GoalCelebrationModal`), all wired through `invalidateFinanceQueries`.


### Step 10 — AI Financial Companion ("Ask Nemo") & Conversation History
- Added migration `0008_chat_summary_suggestions.js` (`conversations.summary`, `conversations.summarized_message_count`, `conversations.last_message_at`, `messages.suggestions`).
- Built server AI companion engine (`server/src/services/ai/*`, `chatValidators.js`, `chatController.js`, `chatRoutes.js`):
  - Swappable LLM adapter (`llmAdapter.js`) defaulting to free **Groq** (`qwen/qwen3.8-27b` with automatic rate/error fallback across `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`) alongside `@anthropic-ai/sdk` support.
  - 12 Zod-validated SQL tools (`financialTools.js`: `get_financial_summary`, `get_spending_by_category`, `get_transactions`, `get_subscriptions`, `get_budget_status`, `get_goals`, `get_income_sources`, `get_commitments`, `compare_months`, `forecast_month_end`, `can_i_afford`, `suggest_savings_amount`) plus ungrounded-number guard in `llmAdapter.js` so quantitative answers always read real PostgreSQL rows and label `actual` vs `estimate`.
  - SSE streaming endpoint `POST /api/v1/chat/conversations/:id/messages` emitting `user_message`, `tool_start`, `tool_result`, `token`, `blocks` (`category_chart`, `budget_status`, `goal_progress`, `affordability_verdict`), `done` (with `expression` & 2–3 follow-up `suggestions`), and `error`, plus REST endpoints for conversations & durable memories (`/api/v1/chat/conversations*`, `/api/v1/chat/memories*`), 3–5 word auto-titling, rolling conversation summary (>20 messages), and deduped long-term `user_memories` extraction (max 30, respecting `ai_memory_opt_in`). Added unit tests in `server/tests/step10.test.js`.
- Built mobile AI companion UI (`mobile/src/api/chatApi.js` using `expo/fetch` SSE streaming with 401 refresh retry, `mobile/src/features/chat/*`, `mobile/app/(tabs)/nemo.jsx`, `mobile/app/chat/history.jsx`, and `RouteGuard` `/chat/*` allowlist):
  - Live header `<Nemo>` avatar, markdown responses (`react-native-markdown-display` + `punycode`), live tool-status pills, inline rich cards (`category_chart`, `budget_status`, `goal_progress`, `affordability_verdict`), long-press Copy/Share, Read aloud (`speakNemoLine`), Regenerate, quick-reply chips, voice input (`expo-speech-recognition`), scroll-to-bottom button, `KeyboardAvoidingView` above `FloatingTabBar`, offline guard, grouped Today/Yesterday/Earlier history search with swipe-to-delete + Undo + Delete All, and `"Ask Nemo about this"` entry points from Dashboard, Money (`TransactionActionSheet`), and Plan (`BudgetEditSheet`).


### Step 11 — Notifications, Reminders & Complete Settings
- Added migration `0009_step11_notifications_settings.js` (`profiles`: `avatar_expression`, `theme_preference`, `haptics_enabled`, `reduce_motion`, `nemo_voice_enabled`; `notification_prefs`: `enabled`, `monthly_budget_reminder`, `goal_reminder_frequency`, `monthly_summary`, `daily_checkin`, `daily_checkin_time`, `alert_threshold_pct`, `statement_ready`; `notifications`: expanded `type` constraint + unique `dedupe_key` index).
- Built server notifications, alert engine, weekly recap & account endpoints:
  - `server/src/services/notificationService.js`, `notificationValidators.js`, `notificationController.js`, `notificationRoutes.js` (`/api/v1/notifications*`, `/api/v1/notifications/preferences`, `/api/v1/notifications/token`, `/api/v1/notifications/test`, `/api/v1/insights/weekly-recap`). Sends remote pushes via `expo-server-sdk`, enforces `enabled` master toggle, per-type switches & quiet hours, and checks pending Expo receipts.
  - Replaced Step 9 stub in `server/src/services/spendingAlerts.js` with deduplicated category & total monthly budget threshold alerts (`alertThresholdPct` default `80%` and `100%`) fired after expense mutations; wired `'statement_ready'` push/inbox notifications into `server/src/services/statement/pipeline.js`; added `server/src/services/recapService.js` (`generateWeeklyRecap` via Groq from real SQL aggregates); wired `server/src/jobs/notificationCron.js` (`startNotificationCron`) into `server.js`.
  - Extended `server/src/services/authService.js`, `authValidators.js`, `authController.js`, `authRoutes.js`, `profileService.js`, and `profileValidators.js` with `PATCH /api/v1/auth/email`, `GET /api/v1/auth/export` (JSON + CSV), `DELETE /api/v1/auth/account` (`password` or `confirmation: 'DELETE'`), and profile appearance/avatar sync. Added unit tests in `server/tests/step11.test.js`.
- Installed `expo-file-system` and `expo-sharing` via `npx expo install` (`app.json` updated with `expo-sharing` plugin — requires dev-client rebuild for native file export).
- Built mobile notifications, scheduler & complete Settings hub (`mobile/src/store/usePreferencesStore.js`, `mobile/src/api/notificationApi.js`, `mobile/src/utils/notifications.js`, `mobile/src/hooks/useNotificationSchedulerSync.js`, `mobile/src/features/notifications/*`, `mobile/app/notifications.jsx`, `mobile/app/(tabs)/me.jsx`, `mobile/app/settings/{profile,financial,notifications,appearance,memories,account,privacy,about}.jsx`, and `(onboarding)` edit mode support):
  - Android channels (`nemo-reminders`, `nemo-alerts`, `nemo-summaries`), Nemo pre-permission sheet with system settings fallback, offline scheduled reminders (monthly budget 1st, end-of-month summary, weekly/monthly goals, daily check-in time, payday from `income_sources`), cold/background/foreground notification tap deep-linking, custom animated `NemoForegroundBanner`, notification center inbox with unread badge on Dashboard bell + Weekly Nemo Recap, theme (`system/light/dark`), haptics/reduce-motion/Nemo-voice toggles, JSON+CSV export, type-to-confirm account deletion, and full logout cleanup (push token unregister, scheduled notification clear, SecureStore + QueryClient + local prefs wipe).

### Step 12 — Final Hardening, Demo Dataset, QA & Release Delivery
- **Full Audit Fixes:** Upgraded chat list in `mobile/app/(tabs)/nemo.jsx` from `FlatList` to `FlashList`, added `maxFontSizeMultiplier={1.35}` scaling guard in `Text.jsx`, enforced minimum 44px touch targets and reduced-motion guards in `Button.jsx`, `Input.jsx`, and `DashboardHeader.jsx`.
- **Nemo Character & Easter Egg:** Verified all 12 Nemo GIF expressions (`nemoAssets.js`), added `showShadow` guard and 5-tap celebratory 360° spin + confetti easter egg on `Nemo.jsx` wired into Dashboard `NemoInsightCard.jsx` (`Lucky coin shower!` toast).
- **Upgraded Demo Dataset (`server/src/db/seedDemo.js`):** Expanded `npm run seed:demo` for `demo@nemo.app` / `Demo@1234` with 3 months of ~154 realistic Indian transactions (salary credits, freelance, rent, EMI, subscriptions, dining, groceries, utilities, transport, shopping, health, entertainment), 5 category budgets (Dining exceeded, Groceries near limit), 3 active goals with contributions, 2 past Nemo AI conversations, 4 `user_memories`, and unread/read notifications.
- **Release & Documentation:** Added `server/Dockerfile`, `server/.dockerignore`, root `render.yaml` Blueprint, production weak-JWT-secret fail-fast in `server/src/config/env.js`, production CORS allowlist warning in `server/src/app.js`, Android/iOS release permissions & `versionCode`/`buildNumber` in `mobile/app.json`, `docs/QA_CHECKLIST.md`, `docs/DEPLOYMENT.md`, and `docs/DEMO_SCRIPT.md`.