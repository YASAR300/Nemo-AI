# Nemo API Reference (`v1`)

Base URL (local): `http://localhost:4000`  
API prefix: `/api/v1`

All errors follow a consistent envelope:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description",
    "details": null
  }
}
```

Common auth/validation codes: `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `WEAK_PASSWORD`, `TOKEN_EXPIRED`, `TOKEN_REUSE_DETECTED`, `INVALID_TOKEN`, `UNAUTHORIZED`, `VALIDATION_ERROR`, `RATE_LIMITED`, `NOT_FOUND`.

---

## Health

### `GET /health`
```bash
curl -s http://localhost:4000/health
```

---

## Authentication

### `POST /api/v1/auth/signup`
Creates user, `profiles`, `notification_prefs`, and empty current-month `budgets` row. Password must be at least 8 characters with at least one letter and one number.
```bash
curl -s -X POST http://localhost:4000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Aarav Sharma",
    "email": "aarav@nemo.app",
    "password": "Password123"
  }'
```

### `POST /api/v1/auth/login`
```bash
curl -s -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@nemo.app",
    "password": "Demo@1234"
  }'
```

### `POST /api/v1/auth/refresh`
Rotates the 30-day refresh token and returns a fresh 15-minute access JWT. Replaying a previously rotated token revokes the entire token family (`TOKEN_REUSE_DETECTED`).
```bash
curl -s -X POST http://localhost:4000/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "<REFRESH_TOKEN>"
  }'
```

### `POST /api/v1/auth/logout`
```bash
curl -s -X POST http://localhost:4000/api/v1/auth/logout \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "<REFRESH_TOKEN>"
  }'
```

### `POST /api/v1/auth/forgot-password`
Requests password reset instructions for an email address (stub response ready for email delivery integration).
```bash
curl -s -X POST http://localhost:4000/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@nemo.app"
  }'
```

### `GET /api/v1/auth/me`
```bash
curl -s http://localhost:4000/api/v1/auth/me \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `POST /api/v1/auth/change-password`
```bash
curl -s -X POST http://localhost:4000/api/v1/auth/change-password \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "currentPassword": "Password123",
    "newPassword": "NewPassword123"
  }'
```

### `DELETE /api/v1/auth/account`
Requires password confirmation and cascades deletion across all user-owned tables.
```bash
curl -s -X DELETE http://localhost:4000/api/v1/auth/account \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "NewPassword123"
  }'
```

### `GET /api/v1/auth/google/config`
Returns `{ "configured": true|false }` depending on `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`.
```bash
curl -s http://localhost:4000/api/v1/auth/google/config
```

### `POST /api/v1/auth/google`
Verifies either a Supabase Auth session access token (`supabaseAccessToken`, recommended) or a direct Google ID token (`idToken`), and logs in or creates the user.
```bash
curl -s -X POST http://localhost:4000/api/v1/auth/google \
  -H "Content-Type: application/json" \
  -d '{
    "supabaseAccessToken": "<SUPABASE_ACCESS_TOKEN>"
  }'
```

---

## Profile & Financial Profile

### `GET /api/v1/profile`
```bash
curl -s http://localhost:4000/api/v1/profile \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `PATCH /api/v1/profile`
```bash
curl -s -X PATCH http://localhost:4000/api/v1/profile \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "occupation": "Product Designer",
    "currency": "INR",
    "monthStartDay": 1,
    "currentSavings": 165000,
    "hideBalancesOnHome": false
  }'
```

### `GET /api/v1/financial-profile`
Returns merged personal info, income sources, recurring items, debts, savings, goals, challenges, and computed monthly figures tagged with `source: "actual" | "estimate"`.
```bash
curl -s http://localhost:4000/api/v1/financial-profile \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

---

## Income Sources CRUD

### `GET /api/v1/income-sources`
```bash
curl -s "http://localhost:4000/api/v1/income-sources?page=1&limit=20" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `POST /api/v1/income-sources`
```bash
curl -s -X POST http://localhost:4000/api/v1/income-sources \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Monthly Salary",
    "type": "salary",
    "amount": 95000,
    "frequency": "monthly",
    "isPrimary": true,
    "nextPayDate": "2027-01-01",
    "source": "manual"
  }'
```

### `PATCH /api/v1/income-sources/:id`
```bash
curl -s -X PATCH http://localhost:4000/api/v1/income-sources/<INCOME_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 100000
  }'
```

### `DELETE /api/v1/income-sources/:id`
```bash
curl -s -X DELETE http://localhost:4000/api/v1/income-sources/<INCOME_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

---

## Recurring Items CRUD

### `GET /api/v1/recurring-items`
```bash
curl -s "http://localhost:4000/api/v1/recurring-items?page=1&limit=20" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `POST /api/v1/recurring-items`
```bash
curl -s -X POST http://localhost:4000/api/v1/recurring-items \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Apartment Rent",
    "kind": "rent",
    "amount": 22000,
    "frequency": "monthly",
    "nextDueDate": "2027-01-05",
    "source": "manual"
  }'
```

### `PATCH /api/v1/recurring-items/:id`
```bash
curl -s -X PATCH http://localhost:4000/api/v1/recurring-items/<RECURRING_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 23000
  }'
```

### `DELETE /api/v1/recurring-items/:id`
```bash
curl -s -X DELETE http://localhost:4000/api/v1/recurring-items/<RECURRING_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

---

## Debts CRUD

### `GET /api/v1/debts`
```bash
curl -s "http://localhost:4000/api/v1/debts?page=1&limit=20" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `POST /api/v1/debts`
```bash
curl -s -X POST http://localhost:4000/api/v1/debts \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Scooter Loan EMI",
    "balance": 68000,
    "monthlyPayment": 4800,
    "interestRate": 9.5,
    "dueDay": 5
  }'
```

### `PATCH /api/v1/debts/:id`
```bash
curl -s -X PATCH http://localhost:4000/api/v1/debts/<DEBT_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "balance": 63200
  }'
```

### `DELETE /api/v1/debts/:id`
```bash
curl -s -X DELETE http://localhost:4000/api/v1/debts/<DEBT_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

---

## Onboarding

### `PATCH /api/v1/onboarding/progress`
```bash
curl -s -X PATCH http://localhost:4000/api/v1/onboarding/progress \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "step": 3,
    "mode": "manual",
    "status": "in_progress",
    "draft": { "incomeEntered": true }
  }'
```

### `POST /api/v1/onboarding/complete`
Marks onboarding completed, generates the starter monthly `budgets` + `category_budgets` rows from declared expenses (falling back to 50/30/20 allocation from monthly income when none are declared), and persists any major-purchase savings goal.
```bash
curl -s -X POST http://localhost:4000/api/v1/onboarding/complete \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "manual",
    "profile": {
      "occupation": "Product Designer",
      "currency": "INR"
    }
  }'
```

---

## Goals

### `GET /api/v1/goals`
```bash
curl -s "http://localhost:4000/api/v1/goals?page=1&limit=20" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `POST /api/v1/goals`
```bash
curl -s -X POST http://localhost:4000/api/v1/goals \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Emergency Fund",
    "targetAmount": 150000,
    "targetDate": "2027-06-01"
  }'
```

---

## Bank Statements

### `POST /api/v1/statements`
Upload a PDF statement (`multipart/form-data`, field `file`, max 10MB, optional `password`). Returns `202` with `statement` (`status: "parsing"`, `stage: "uploading"`).
```bash
curl -s -X POST http://localhost:4000/api/v1/statements \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -F "file=@docs/sample-hdfc-statement.pdf"
```

### `POST /api/v1/statements/:id/retry`
Unlock and re-run extraction when a statement failed with `PASSWORD_REQUIRED`.
```bash
curl -s -X POST http://localhost:4000/api/v1/statements/<STATEMENT_ID>/retry \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "password": "your-pdf-password" }'
```

### `GET /api/v1/statements` & `GET /api/v1/statements/:id`
Poll `GET /api/v1/statements/:id` every 1.5s to track `stage` (`uploading` -> `reading_pages` -> `finding_transactions` -> `categorising` -> `building_summary` -> `ready`) and inspect staged `transactions` + `conflicts`.
```bash
curl -s http://localhost:4000/api/v1/statements/<STATEMENT_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `PATCH /api/v1/statements/:id/transactions/:txId` & `PATCH .../transactions/bulk`
```bash
curl -s -X PATCH http://localhost:4000/api/v1/statements/<STATEMENT_ID>/transactions/<TX_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "categorySlug": "dining", "merchant": "Swiggy" }'
```

### `POST /api/v1/statements/:id/transactions` & `DELETE /api/v1/statements/:id/transactions/:txId`
Add a missing transaction or exclude a staged row before confirming.

### `POST /api/v1/statements/:id/confirm`
Move staged rows into `transactions` (`source: "statement"`, deduped on `external_hash`) and apply conflict resolutions.
```bash
curl -s -X POST http://localhost:4000/api/v1/statements/<STATEMENT_ID>/confirm \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "conflictResolutions": [] }'
```

---

## Voice Onboarding ("Talk to Nemo")

### `POST /api/v1/onboarding/voice/turn`
Process one conversational turn (`en-IN`, `hi-IN`, or `hinglish`) via Groq (`qwen/qwen3.8-27b`) / Anthropic / deterministic NLU, persisting confirmed facts into onboarding tables (`source: 'onboarding_estimate'`) and returning `{ assistantText, extracted, capturedChips, nextTopic, needsConfirmation, done, financialProfile }`.
```bash
curl -s -X POST http://localhost:4000/api/v1/onboarding/voice/turn \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "voice-session-1",
    "locale": "en-IN",
    "transcript": "I earn 60k, rent is 15k and I pay 5k EMI"
  }'
```

### `POST /api/v1/onboarding/voice/tts`
Synthesize Nemo's spoken line using `Qwen3-TTS` (primary) with `Groq Orpheus` / on-device fallback. Returns `{ provider, speaker, mimeType, audioUrl, audioBase64, fallback }`.
```bash
curl -s -X POST http://localhost:4000/api/v1/onboarding/voice/tts \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Got it, 60,000 a month! What about monthly bills?",
    "locale": "en-IN"
  }'
```

---

## Dashboard

### `GET /api/v1/dashboard?month=YYYY-MM`
Returns all monthly financial aggregates, category breakdowns, category budgets, 6-month trend, goals, recent transactions, and rule-based Nemo insights in one payload, with every metric tagged `basis: "actual" | "estimate"`.
```bash
curl -s "http://localhost:4000/api/v1/dashboard?month=2026-03" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

---

## Transactions, Budgets & Goals (Step 9)

### `GET /api/v1/transactions` & `GET /api/v1/transactions/summary`
Cursor-paginated ledger (`type`, `categorySlug`, `dateFrom`, `dateTo`, `search`, `minAmount`, `maxAmount`, `sort`, `cursor`, `limit`) and period summary (`range=week|month|3m|custom`).
```bash
curl -s "http://localhost:4000/api/v1/transactions?type=expense&limit=20" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s "http://localhost:4000/api/v1/transactions/summary?range=month&type=expense" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `POST /api/v1/transactions`, `PATCH /api/v1/transactions/:id`, `DELETE /api/v1/transactions/:id`
```bash
curl -s -X POST http://localhost:4000/api/v1/transactions \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "type": "expense", "amount": 450, "categorySlug": "dining", "description": "Coffee & lunch", "repeats": false }'
```

### `POST /api/v1/income-sources/:id/mark-received`
```bash
curl -s -X POST http://localhost:4000/api/v1/income-sources/<SOURCE_ID>/mark-received \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### `GET /api/v1/budgets?month=YYYY-MM`, `GET /api/v1/budgets/suggest`, `PUT /api/v1/budgets/:month`
```bash
curl -s "http://localhost:4000/api/v1/budgets?month=2026-12" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s "http://localhost:4000/api/v1/budgets/suggest?month=2026-12" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s -X PUT http://localhost:4000/api/v1/budgets/2026-12 \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "totalAmount": 25000, "categories": [{ "categorySlug": "dining", "allocatedAmount": 4000 }] }'
```

### `POST /api/v1/goals/:id/contributions`
```bash
curl -s -X POST http://localhost:4000/api/v1/goals/<GOAL_ID>/contributions \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "amount": 2500, "note": "Monthly save" }'
```


---

## AI Chat & Memories (Step 10)

### `POST /api/v1/chat/conversations` & `GET /api/v1/chat/conversations?search=...`
Create a conversation or list recent conversations grouped with `lastMessagePreview` and `lastExpression`.
```bash
curl -s -X POST http://localhost:4000/api/v1/chat/conversations \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" -d '{}'
curl -s "http://localhost:4000/api/v1/chat/conversations?search=budget" \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `POST /api/v1/chat/conversations/:id/messages` (SSE stream)
Streams `event: user_message`, `tool_start`, `tool_result`, `token`, `blocks`, `done`, `error`.
```bash
curl -N -X POST http://localhost:4000/api/v1/chat/conversations/<CONV_ID>/messages \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "content": "How much do I have left this month?" }'
```

### `GET /api/v1/chat/conversations/:id/messages`, `PATCH /api/v1/chat/conversations/:id`, `DELETE`
```bash
curl -s http://localhost:4000/api/v1/chat/conversations/<CONV_ID>/messages \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s -X PATCH http://localhost:4000/api/v1/chat/conversations/<CONV_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" -d '{ "title": "March Check-in" }'
curl -s -X DELETE http://localhost:4000/api/v1/chat/conversations/<CONV_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s -X DELETE http://localhost:4000/api/v1/chat/conversations \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `GET /api/v1/chat/memories` & `DELETE /api/v1/chat/memories/:id`
```bash
curl -s http://localhost:4000/api/v1/chat/memories \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s -X DELETE http://localhost:4000/api/v1/chat/memories/<MEMORY_ID> \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```


---

## Notifications, Weekly Recap & Account Export (Step 11)

### `GET /api/v1/notifications`, `PATCH .../read`, `POST .../read-all`, `DELETE /api/v1/notifications/:id`
```bash
curl -s http://localhost:4000/api/v1/notifications -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s -X PATCH http://localhost:4000/api/v1/notifications/<ID>/read -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s -X POST http://localhost:4000/api/v1/notifications/read-all -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `GET /api/v1/notifications/preferences` & `PATCH /api/v1/notifications/preferences`
```bash
curl -s -X PATCH http://localhost:4000/api/v1/notifications/preferences \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "enabled": true, "alertThresholdPct": 80, "dailyCheckin": true, "dailyCheckinTime": "21:00" }'
```

### `POST /api/v1/notifications/token`, `DELETE /api/v1/notifications/token`, `POST /api/v1/notifications/test`
```bash
curl -s -X POST http://localhost:4000/api/v1/notifications/token \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "expoPushToken": "ExponentPushToken[...]", "platform": "android" }'
curl -s -X POST http://localhost:4000/api/v1/notifications/test -H "Authorization: Bearer <ACCESS_TOKEN>"
```

### `GET /api/v1/insights/weekly-recap`, `PATCH /api/v1/auth/email`, `GET /api/v1/auth/export`
```bash
curl -s http://localhost:4000/api/v1/insights/weekly-recap -H "Authorization: Bearer <ACCESS_TOKEN>"
curl -s -X PATCH http://localhost:4000/api/v1/auth/email \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{ "newEmail": "updated@nemo.app", "password": "<PASSWORD>" }'
curl -s http://localhost:4000/api/v1/auth/export -H "Authorization: Bearer <ACCESS_TOKEN>"
```