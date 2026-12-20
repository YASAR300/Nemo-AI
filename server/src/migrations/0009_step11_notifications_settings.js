/**
 * Step 11 schema additions for notification preferences, deduplicated notification logs,
 * and persisted profile appearance/avatar preferences.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    ALTER TABLE profiles
      ADD COLUMN IF NOT EXISTS avatar_expression text NOT NULL DEFAULT 'happy',
      ADD COLUMN IF NOT EXISTS theme_preference text NOT NULL DEFAULT 'light'
        CHECK (theme_preference IN ('system','light','dark')),
      ADD COLUMN IF NOT EXISTS haptics_enabled boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS reduce_motion boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS nemo_voice_enabled boolean NOT NULL DEFAULT true;

    ALTER TABLE notification_prefs
      ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS monthly_budget_reminder boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS goal_reminder_frequency text NOT NULL DEFAULT 'weekly'
        CHECK (goal_reminder_frequency IN ('weekly','monthly','off')),
      ADD COLUMN IF NOT EXISTS monthly_summary boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS daily_checkin boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS daily_checkin_time text NOT NULL DEFAULT '21:00',
      ADD COLUMN IF NOT EXISTS alert_threshold_pct integer NOT NULL DEFAULT 80
        CHECK (alert_threshold_pct BETWEEN 50 AND 100),
      ADD COLUMN IF NOT EXISTS statement_ready boolean NOT NULL DEFAULT true;

    ALTER TABLE notifications
      ADD COLUMN IF NOT EXISTS dedupe_key text;

    ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
    ALTER TABLE notifications
      ADD CONSTRAINT notifications_type_check CHECK (
        type IN (
          'budget_alert',
          'bill_reminder',
          'payday_checkin',
          'goal_milestone',
          'weekly_digest',
          'monthly_budget_reminder',
          'goal_reminder',
          'monthly_summary',
          'daily_checkin',
          'statement_ready',
          'weekly_recap',
          'system'
        )
      );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_dedupe_key
      ON notifications(user_id, dedupe_key)
      WHERE dedupe_key IS NOT NULL;
  `);
}

/**
 * Revert Step 11 additions cleanly.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_notifications_user_dedupe_key;
    ALTER TABLE notifications DROP COLUMN IF EXISTS dedupe_key;
    ALTER TABLE notification_prefs
      DROP COLUMN IF EXISTS enabled,
      DROP COLUMN IF EXISTS monthly_budget_reminder,
      DROP COLUMN IF EXISTS goal_reminder_frequency,
      DROP COLUMN IF EXISTS monthly_summary,
      DROP COLUMN IF EXISTS daily_checkin,
      DROP COLUMN IF EXISTS daily_checkin_time,
      DROP COLUMN IF EXISTS alert_threshold_pct,
      DROP COLUMN IF EXISTS statement_ready;
    ALTER TABLE profiles
      DROP COLUMN IF EXISTS avatar_expression,
      DROP COLUMN IF EXISTS theme_preference,
      DROP COLUMN IF EXISTS haptics_enabled,
      DROP COLUMN IF EXISTS reduce_motion,
      DROP COLUMN IF EXISTS nemo_voice_enabled;
  `);
}
