export const shorthands = undefined;

/**
 * Add transaction notes/recurring links, goal completed_at, and expanded income types/frequencies.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    ALTER TABLE transactions
      ADD COLUMN IF NOT EXISTS note text,
      ADD COLUMN IF NOT EXISTS recurring_item_id uuid REFERENCES recurring_items(id) ON DELETE SET NULL;

    CREATE INDEX IF NOT EXISTS idx_transactions_user_type_occurred
      ON transactions(user_id, type, occurred_on DESC);

    ALTER TABLE goals
      ADD COLUMN IF NOT EXISTS completed_at timestamptz;

    ALTER TABLE income_sources DROP CONSTRAINT IF EXISTS income_sources_type_check;
    ALTER TABLE income_sources
      ADD CONSTRAINT income_sources_type_check
      CHECK (type IN ('salary','freelance','business','rental','dividend','investment','gift','bonus','other'));

    ALTER TABLE income_sources DROP CONSTRAINT IF EXISTS income_sources_frequency_check;
    ALTER TABLE income_sources
      ADD CONSTRAINT income_sources_frequency_check
      CHECK (frequency IN ('one_time','weekly','biweekly','monthly','quarterly','yearly','irregular'));

    CREATE INDEX IF NOT EXISTS idx_recurring_items_active_due
      ON recurring_items(is_active, next_due_date) WHERE is_active = true;
  `);
}

/**
 * Revert Step 9 schema additions.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_recurring_items_active_due;
    DROP INDEX IF EXISTS idx_transactions_user_type_occurred;
    ALTER TABLE goals DROP COLUMN IF EXISTS completed_at;
    ALTER TABLE transactions
      DROP COLUMN IF EXISTS recurring_item_id,
      DROP COLUMN IF EXISTS note;
  `);
}
