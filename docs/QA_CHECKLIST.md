# Nemo AI — End-to-End QA Checklist

Use this checklist to verify a clean release candidate (Android APK / iOS TestFlight) against the production API (`https://nemo-ai-62uv.onrender.com`).

## Demo Account
- **Email:** `demo@nemo.app`
- **Password:** `Demo@1234`
- Seed command (server): `npm run seed:demo`

---

## 1. First Launch, Splash & Intro Carousel
- [ ] **Native Splash -> In-App Splash:** Cream (`#FAFBF7`) native splash transitions smoothly into `AnimatedSplash` (Nemo drops with squash-and-stretch, ripple + 6 golden coins + `"nemo ai"` wordmark, < 2.6s). Tap anywhere skips cleanly.
- [ ] **Intro Carousel (Fresh Install):** Shows 3 parallax slides (*Meet Nemo*, *Drop a statement, get the picture*, *Ask anything about your money*), stretching pagination dots, haptic ticks, *Skip*, *Get started*, and *I already have an account*.
- [ ] **Returning User:** Force-close and reopen -> Splash routes directly into `(tabs)` (or `(onboarding)` if incomplete) with zero flash of auth screens.

## 2. Authentication (`(auth)`)
- [ ] **Sign Up Validation:** Type password -> checklist reveals (`8+ chars`, `1 number`, `1 letter`) with Cross -> Check transitions. Nemo covers eyes (`sleeping`) when password input is focused and hops happily when valid.
- [ ] **Sign Up Error Mapping:** Existing email returns `EMAIL_TAKEN` mapped cleanly to the email input; invalid credentials on login trigger worried Nemo shake + human toast (no raw `"Error 401"` strings).
- [ ] **Forgot Password:** Enter email -> shows confirmation state cleanly.
- [ ] **Google Sign-In:** Opens in-app Google Account Picker (always prompts account selection), authenticates via Supabase/Google `idToken`, and routes cleanly.
- [ ] **Token Refresh & Offline:** Leave access token stale or offline -> `OfflineBanner` animates down when disconnected; expired access tokens silently refresh via `POST /api/v1/auth/refresh`.

## 3. Manual & Voice Onboarding (`(onboarding)`)
- [ ] **Manual 7 Chapters:** Navigate all 7 chapters using `OnboardingHeader` segmented bar:
  1. About you (name, age range, employment, occupation)
  2. Income (monthly/annual toggle, native `decimal-pad` input, multiple sources, swipe-to-delete, payday picker with full month calendar)
  3. Monthly expenses (category grid, slider + exact entry sheet, quick-add subscriptions)
  4. Savings & commitments (savings, debt toggle + items, recurring items)
  5. Goals (multi-select + major purchase target builder)
  6. Challenges (multi-select chips)
  7. Bank statement card (Upload or Skip)
- [ ] **Persistence:** Force-close mid-onboarding -> reopen -> resumes on exact last chapter with saved answers.
- [ ] **Talk to Nemo (Voice Mode):** Switch top-right toggle to voice -> grant mic permission -> speak *"I earn 85 thousand monthly and pay 18 thousand rent"* (EN-IN or Hinglish) -> live transcript, pulsing mic rings, chips animate into tray, tap chip to correct, Qwen3-TTS/speech plays with barge-in, `"Type instead"` fallback works cleanly with keyboard avoidance.
- [ ] **Review & Complete:** Edit an answer from review -> returns to review -> Finish plays celebration overlay and enters Dashboard.

## 4. PDF Bank Statement Pipeline (`/statement/upload` & `/statement/[id]`)
- [ ] **Client Validation:** Non-PDF or >10MB file shows Nemo worried error state.
- [ ] **Preview & Password:** Upload `docs/sample-hdfc-statement.pdf` -> shows name, size, page count, first-page PDF preview (tap for full-screen). Password-protected PDF prompts for password and unlocks on retry.
- [ ] **5-Stage Timeline:** Watch Uploading -> Reading pages -> Finding transactions -> Categorising -> Building summary progress smoothly. Background exit keeps processing and fires local notification when done.
- [ ] **Review & Import:** Verify category stacked bar, FlashList date grouping, search/filter/*Needs review*, tap row edit sheet, swipe to exclude, bulk categorise, *"Add missing transaction"*, *"Nemo noticed"* onboarding conflict card, and *"Looks right, import"* celebration.

## 5. Dashboard (`(tabs)/index`)
- [ ] **Numbers & Basis:** Hero *Safe to Spend* (`AnimatedNumber`), Income/Expenses/Savings trio with sparklines, and Actual (`•`) vs Estimate (`✦`) pills + Legend (`i`) sheet all match SQL totals.
- [ ] **Analytics Donut (`SpendingDonutCard`):** Clean circular segments with `strokeLinecap="butt"` (no overlapping blobs on small slices), center readout fits cleanly, tap slices updates active breakdown.
- [ ] **Carousels & Trend:** Category budgets (<75% green, 75–100% amber, >100% red), Goals progress rings, 6-month grouped bar chart, Recent transactions, Quick actions, and Insights carousel scroll smoothly.
- [ ] **Nemo Easter Egg:** Tap the Nemo avatar on the Dashboard *NemoInsightCard* **5 times** quickly -> triggers 360° spin, confetti shower, `celebrating` expression, haptic, and celebratory toast.
- [ ] **Offline / Pull-to-Refresh / Empty:** Pull to refresh updates all blocks; skeleton loaders render during initial load; individual block error boundaries isolate failures.

## 6. Income, Expenses, Budgets & Goals (`(tabs)/money` & `(tabs)/plan`)
- [ ] **Money Tab:** Switch *Expenses | Income*, period chips, custom calendar date range (`CustomRangeSheet`), search bar, category chips. Swipe right to Edit, swipe left to Delete + Undo banner, long press opens quick actions sheet.
- [ ] **Add Expense / Income:** Native numeric keypad (`decimal-pad`), category selection, full month calendar picker, Repeats toggle -> optimistic update + budget-aware Nemo toast + instant Dashboard refresh. Mark expected income received on payday.
- [ ] **Plan Tab (Budgets & Goals):** Set total cap + category limits (`BudgetEditSheet`), run *"Let Nemo suggest a budget"* (`GET /api/v1/budgets/suggest`), create a goal (`CreateGoalSheet`), contribute money (`GoalContributeSheet`) and verify 25/50/75% milestones and 100% Goal Celebration modal.

## 7. AI Companion (`(tabs)/nemo` & `/chat/history`)
Verify grounded SQL tool answers (no invented numbers, clear `actual` vs `estimate` labeling) for all 8 core prompts + follow-ups:
1. *"How much money do I have left this month?"*
2. *"Where am I spending most of my money?"*
3. *"How much should I save from my paycheck?"*
4. *"Can I afford to spend ₹5,000 more this month?"* (renders affordability gauge block)
5. *"How much am I spending on subscriptions?"*
6. *"How can I reduce my monthly expenses?"*
7. *"What are my biggest financial commitments?"*
8. *"Am I spending more than I earn?"*
- [ ] Follow-up question maintains conversation context and renders quick-reply suggestion chips.
- [ ] Live tool-status chips, streaming tokens (`expo/fetch` + XHR fallback), long-press Copy/Share, Read aloud, Regenerate, voice mic input.
- [ ] **History (`/chat/history`):** Today/Yesterday/Earlier grouping, search, swipe-to-delete with Undo, open existing thread, Delete All.

## 8. Notifications & Settings (`/notifications` & `(tabs)/me`)
- [ ] **Permissions & Channels:** Friendly Nemo pre-permission sheet before OS prompt; Android channels created; *"Send test notification"* delivers in-app `NemoForegroundBanner` + OS notification.
- [ ] **Scheduled & Server Triggers:** Log expense crossing 80%/100% budget threshold -> creates deduplicated spending alert; tap opens `/(tabs)/plan` cleanly even from cold start.
- [ ] **Notification Center (`/notifications`):** Unread badge on Dashboard bell, Weekly Nemo Recap, mark all read, swipe to remove, tap deep-links to route.
- [ ] **Settings (`Me` tab):** Profile + 12-expression avatar picker, Financial info chapters (edit mode), Notification toggles & quiet hours, Appearance (haptics, reduce motion, Nemo voice), AI Memories (view/delete), Privacy toggles (`delete_statement_after_parse`, `ai_memory_opt_in`), Export Data (JSON + CSV share sheet), Delete Account confirmation, and Logout (clears SecureStore, QueryCache, scheduled local notifications, and unregisters push token).
