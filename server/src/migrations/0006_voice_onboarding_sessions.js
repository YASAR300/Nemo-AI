export const shorthands = undefined;

/**
 * Create voice_onboarding_sessions table for multi-turn Talk to Nemo state.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS voice_onboarding_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_key text NOT NULL,
      locale text NOT NULL DEFAULT 'en-IN',
      active_topic text NOT NULL DEFAULT 'about',
      pending_confirmation jsonb,
      skipped_topics text[] NOT NULL DEFAULT '{}'::text[],
      history jsonb NOT NULL DEFAULT '[]'::jsonb,
      turn_count integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_voice_sessions_user_key UNIQUE (user_id, session_key)
    );

    CREATE INDEX IF NOT EXISTS idx_voice_sessions_user_updated
      ON voice_onboarding_sessions(user_id, updated_at DESC);
  `);
}

/**
 * Drop voice_onboarding_sessions table.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_voice_sessions_user_updated;
    DROP TABLE IF EXISTS voice_onboarding_sessions;
  `);
}
