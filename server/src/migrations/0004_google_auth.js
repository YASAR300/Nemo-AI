export const shorthands = undefined;

/**
 * Support Google OAuth accounts (nullable password_hash, auth_provider, google_sub, avatar_url).
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    ALTER TABLE users
      ALTER COLUMN password_hash DROP NOT NULL,
      ADD COLUMN IF NOT EXISTS auth_provider text NOT NULL DEFAULT 'local'
        CHECK (auth_provider IN ('local', 'google')),
      ADD COLUMN IF NOT EXISTS google_sub text UNIQUE,
      ADD COLUMN IF NOT EXISTS avatar_url text;
  `);
}

/**
 * Revert Google OAuth columns.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    ALTER TABLE users
      DROP COLUMN IF EXISTS avatar_url,
      DROP COLUMN IF EXISTS google_sub,
      DROP COLUMN IF EXISTS auth_provider;
  `);
}
