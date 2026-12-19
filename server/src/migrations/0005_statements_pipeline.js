export const shorthands = undefined;

/**
 * Extend statements, statement_transactions, and profiles for the Step 6 statement pipeline.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    ALTER TABLE profiles
      ADD COLUMN IF NOT EXISTS delete_statement_after_parse boolean NOT NULL DEFAULT true;

    ALTER TABLE statements
      ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'uploading'
        CHECK (stage IN ('uploading','reading_pages','finding_transactions','categorising','building_summary','ready','failed')),
      ADD COLUMN IF NOT EXISTS error_code text,
      ADD COLUMN IF NOT EXISTS page_count integer,
      ADD COLUMN IF NOT EXISTS opening_balance numeric(14,2),
      ADD COLUMN IF NOT EXISTS closing_balance numeric(14,2);

    ALTER TABLE statement_transactions
      ADD COLUMN IF NOT EXISTS direction text CHECK (direction IS NULL OR direction IN ('debit','credit')),
      ADD COLUMN IF NOT EXISTS running_balance numeric(14,2),
      ADD COLUMN IF NOT EXISTS needs_review boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS is_recurring boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

    CREATE INDEX IF NOT EXISTS idx_statement_tx_statement_occurred
      ON statement_transactions(statement_id, occurred_on DESC, created_at ASC);
  `);
}

/**
 * Revert Step 6 statement pipeline columns.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_statement_tx_statement_occurred;

    ALTER TABLE statement_transactions
      DROP COLUMN IF EXISTS updated_at,
      DROP COLUMN IF EXISTS is_recurring,
      DROP COLUMN IF EXISTS needs_review,
      DROP COLUMN IF EXISTS running_balance,
      DROP COLUMN IF EXISTS direction;

    ALTER TABLE statements
      DROP COLUMN IF EXISTS closing_balance,
      DROP COLUMN IF EXISTS opening_balance,
      DROP COLUMN IF EXISTS page_count,
      DROP COLUMN IF EXISTS error_code,
      DROP COLUMN IF EXISTS stage;

    ALTER TABLE profiles
      DROP COLUMN IF EXISTS delete_statement_after_parse;
  `);
}
