export const shorthands = undefined;

/**
 * Create initial Nemo database schema.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    -- 1. Users & Auth
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text NOT NULL UNIQUE,
      password_hash text NOT NULL,
      full_name text,
      is_active boolean NOT NULL DEFAULT true,
      email_verified_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE refresh_tokens (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash text NOT NULL UNIQUE,
      device_info jsonb NOT NULL DEFAULT '{}'::jsonb,
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
    CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);

    -- 2. User Profiles
    CREATE TABLE profiles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      age_range text CHECK (age_range IS NULL OR age_range IN ('18-24','25-34','35-44','45-54','55+')),
      employment_status text CHECK (
        employment_status IS NULL OR
        employment_status IN ('salaried','self_employed','freelancer','student','business_owner','unemployed','retired','other')
      ),
      occupation text,
      currency text NOT NULL DEFAULT 'INR',
      month_start_day integer NOT NULL DEFAULT 1 CHECK (month_start_day BETWEEN 1 AND 28),
      onboarding_status text NOT NULL DEFAULT 'not_started'
        CHECK (onboarding_status IN ('not_started','in_progress','completed','skipped')),
      onboarding_step integer NOT NULL DEFAULT 0 CHECK (onboarding_step >= 0),
      onboarding_mode text CHECK (onboarding_mode IS NULL OR onboarding_mode IN ('manual','voice','statement')),
      challenges text[] NOT NULL DEFAULT '{}'::text[],
      goals_selected text[] NOT NULL DEFAULT '{}'::text[],
      current_savings numeric(14,2) NOT NULL DEFAULT 0 CHECK (current_savings >= 0),
      draft jsonb NOT NULL DEFAULT '{}'::jsonb,
      analytics_opt_in boolean NOT NULL DEFAULT true,
      ai_memory_opt_in boolean NOT NULL DEFAULT true,
      hide_balances_on_home boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    -- 3. Categories
    CREATE TABLE categories (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid REFERENCES users(id) ON DELETE CASCADE,
      slug text NOT NULL,
      name text NOT NULL,
      type text NOT NULL CHECK (type IN ('expense','income')),
      icon text NOT NULL,
      color text NOT NULL,
      is_system boolean NOT NULL DEFAULT false,
      sort_order integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE UNIQUE INDEX uq_categories_system_slug
      ON categories(slug) WHERE user_id IS NULL;
    CREATE UNIQUE INDEX uq_categories_user_slug
      ON categories(user_id, slug) WHERE user_id IS NOT NULL;
    CREATE INDEX idx_categories_user_type ON categories(user_id, type);

    -- 4. Income Sources, Recurring Items, Debts
    CREATE TABLE income_sources (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      type text NOT NULL DEFAULT 'salary'
        CHECK (type IN ('salary','freelance','business','rental','dividend','bonus','other')),
      amount numeric(14,2) NOT NULL CHECK (amount >= 0),
      frequency text NOT NULL DEFAULT 'monthly'
        CHECK (frequency IN ('weekly','biweekly','monthly','quarterly','yearly','irregular')),
      is_primary boolean NOT NULL DEFAULT false,
      next_pay_date date,
      source text NOT NULL DEFAULT 'manual'
        CHECK (source IN ('onboarding_estimate','manual','statement')),
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_income_sources_user_id ON income_sources(user_id);

    CREATE TABLE recurring_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
      name text NOT NULL,
      kind text NOT NULL DEFAULT 'bill'
        CHECK (kind IN ('rent','bill','subscription','emi','insurance','other')),
      amount numeric(14,2) NOT NULL CHECK (amount >= 0),
      frequency text NOT NULL DEFAULT 'monthly'
        CHECK (frequency IN ('weekly','biweekly','monthly','quarterly','yearly')),
      next_due_date date,
      source text NOT NULL DEFAULT 'manual'
        CHECK (source IN ('onboarding_estimate','manual','statement')),
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_recurring_items_user_due ON recurring_items(user_id, next_due_date);

    CREATE TABLE debts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      balance numeric(14,2) NOT NULL CHECK (balance >= 0),
      monthly_payment numeric(14,2) NOT NULL DEFAULT 0 CHECK (monthly_payment >= 0),
      interest_rate numeric(5,2) CHECK (interest_rate IS NULL OR (interest_rate >= 0 AND interest_rate <= 100)),
      due_day integer CHECK (due_day IS NULL OR (due_day BETWEEN 1 AND 31)),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_debts_user_id ON debts(user_id);

    -- 5. Statements & Transactions
    CREATE TABLE statements (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      file_name text NOT NULL,
      file_size integer,
      bank_name text,
      account_last4 text,
      period_start date,
      period_end date,
      status text NOT NULL DEFAULT 'uploaded'
        CHECK (status IN ('uploaded','parsing','ready_for_review','confirmed','failed')),
      error_message text,
      summary jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_statements_user_created ON statements(user_id, created_at DESC);

    CREATE TABLE statement_transactions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      statement_id uuid NOT NULL REFERENCES statements(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type text NOT NULL CHECK (type IN ('expense','income','transfer')),
      amount numeric(14,2) NOT NULL CHECK (amount >= 0),
      category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
      description text,
      merchant text,
      occurred_on date NOT NULL,
      external_hash text,
      confidence numeric(4,3) CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
      raw_line text,
      selected boolean NOT NULL DEFAULT true,
      confirmed boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_statement_tx_statement_id ON statement_transactions(statement_id);
    CREATE INDEX idx_statement_tx_user_id ON statement_transactions(user_id);

    CREATE TABLE transactions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type text NOT NULL CHECK (type IN ('expense','income')),
      amount numeric(14,2) NOT NULL CHECK (amount > 0),
      category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
      description text,
      merchant text,
      occurred_on date NOT NULL,
      source text NOT NULL DEFAULT 'manual'
        CHECK (source IN ('manual','statement','recurring')),
      statement_id uuid REFERENCES statements(id) ON DELETE SET NULL,
      excluded boolean NOT NULL DEFAULT false,
      external_hash text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE UNIQUE INDEX uq_transactions_user_external_hash
      ON transactions(user_id, external_hash) WHERE external_hash IS NOT NULL;
    CREATE INDEX idx_transactions_user_occurred_on ON transactions(user_id, occurred_on DESC);
    CREATE INDEX idx_transactions_user_category ON transactions(user_id, category_id);
    CREATE INDEX idx_transactions_statement_id ON transactions(statement_id);

    -- 6. Budgets
    CREATE TABLE budgets (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      month date NOT NULL,
      total_amount numeric(14,2) NOT NULL CHECK (total_amount >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_budgets_user_month UNIQUE (user_id, month)
    );

    CREATE TABLE category_budgets (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      budget_id uuid NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      allocated_amount numeric(14,2) NOT NULL CHECK (allocated_amount >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_category_budgets_budget_category UNIQUE (budget_id, category_id)
    );

    CREATE INDEX idx_category_budgets_user_id ON category_budgets(user_id);

    -- 7. Goals
    CREATE TABLE goals (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      icon text,
      color text,
      target_amount numeric(14,2) NOT NULL CHECK (target_amount > 0),
      current_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
      target_date date,
      monthly_contribution numeric(14,2) NOT NULL DEFAULT 0 CHECK (monthly_contribution >= 0),
      priority integer NOT NULL DEFAULT 1,
      status text NOT NULL DEFAULT 'active'
        CHECK (status IN ('active','paused','completed','archived')),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_goals_user_status ON goals(user_id, status);

    CREATE TABLE goal_contributions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      goal_id uuid NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount numeric(14,2) NOT NULL CHECK (amount <> 0),
      note text,
      contributed_on date NOT NULL DEFAULT CURRENT_DATE,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_goal_contributions_goal_id ON goal_contributions(goal_id);
    CREATE INDEX idx_goal_contributions_user_id ON goal_contributions(user_id);

    -- 8. AI Conversations, Messages & Memory
    CREATE TABLE conversations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title text,
      last_message_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_conversations_user_last_msg ON conversations(user_id, last_message_at DESC);

    CREATE TABLE messages (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role text NOT NULL CHECK (role IN ('user','assistant','system')),
      content text NOT NULL,
      blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
      expression text CHECK (
        expression IS NULL OR
        expression IN ('happy','thinking','saving','scanning','celebrating','worried','surprised','listening','sleeping','wave','blink','wink')
      ),
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_messages_conversation_created ON messages(conversation_id, created_at ASC);
    CREATE INDEX idx_messages_user_id ON messages(user_id);

    CREATE TABLE user_memories (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category text NOT NULL DEFAULT 'general',
      content text NOT NULL,
      source_message_id uuid REFERENCES messages(id) ON DELETE SET NULL,
      confidence numeric(4,3) NOT NULL DEFAULT 1.0 CHECK (confidence >= 0 AND confidence <= 1),
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_user_memories_user_active ON user_memories(user_id, is_active);

    -- 9. Notifications
    CREATE TABLE notification_prefs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      budget_alerts boolean NOT NULL DEFAULT true,
      bill_reminders boolean NOT NULL DEFAULT true,
      payday_checkins boolean NOT NULL DEFAULT true,
      goal_milestones boolean NOT NULL DEFAULT true,
      weekly_digest boolean NOT NULL DEFAULT true,
      quiet_hours_start time,
      quiet_hours_end time,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE push_tokens (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expo_push_token text NOT NULL UNIQUE,
      platform text NOT NULL CHECK (platform IN ('ios','android','web')),
      device_name text,
      is_active boolean NOT NULL DEFAULT true,
      last_used_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_push_tokens_user_id ON push_tokens(user_id);

    CREATE TABLE notifications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type text NOT NULL CHECK (type IN ('budget_alert','bill_reminder','payday_checkin','goal_milestone','weekly_digest','system')),
      title text NOT NULL,
      body text NOT NULL,
      data jsonb NOT NULL DEFAULT '{}'::jsonb,
      read_at timestamptz,
      sent_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX idx_notifications_user_created ON notifications(user_id, created_at DESC);
    CREATE INDEX idx_notifications_user_unread ON notifications(user_id) WHERE read_at IS NULL;
  `);
}

/**
 * Drop initial Nemo database schema.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    DROP TABLE IF EXISTS notifications;
    DROP TABLE IF EXISTS push_tokens;
    DROP TABLE IF EXISTS notification_prefs;
    DROP TABLE IF EXISTS user_memories;
    DROP TABLE IF EXISTS messages;
    DROP TABLE IF EXISTS conversations;
    DROP TABLE IF EXISTS goal_contributions;
    DROP TABLE IF EXISTS goals;
    DROP TABLE IF EXISTS category_budgets;
    DROP TABLE IF EXISTS budgets;
    DROP TABLE IF EXISTS transactions;
    DROP TABLE IF EXISTS statement_transactions;
    DROP TABLE IF EXISTS statements;
    DROP TABLE IF EXISTS debts;
    DROP TABLE IF EXISTS recurring_items;
    DROP TABLE IF EXISTS income_sources;
    DROP TABLE IF EXISTS categories;
    DROP TABLE IF EXISTS profiles;
    DROP TABLE IF EXISTS refresh_tokens;
    DROP TABLE IF EXISTS users;
  `);
}
