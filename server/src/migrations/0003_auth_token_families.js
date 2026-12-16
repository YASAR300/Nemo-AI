export const shorthands = undefined;

/**
 * Add case-insensitive unique email index and refresh token family tracking for reuse detection.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
      ON users (LOWER(email));

    ALTER TABLE refresh_tokens
      ADD COLUMN IF NOT EXISTS family_id uuid NOT NULL DEFAULT gen_random_uuid(),
      ADD COLUMN IF NOT EXISTS replaced_by_id uuid REFERENCES refresh_tokens(id) ON DELETE SET NULL;

    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id
      ON refresh_tokens(family_id);
  `);
}

/**
 * Revert case-insensitive email index and refresh token family columns.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_refresh_tokens_family_id;
    ALTER TABLE refresh_tokens
      DROP COLUMN IF EXISTS replaced_by_id,
      DROP COLUMN IF EXISTS family_id;
    DROP INDEX IF EXISTS uq_users_email_lower;
  `);
}
