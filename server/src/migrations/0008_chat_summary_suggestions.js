export const shorthands = undefined;

/**
 * Add rolling conversation summary tracking and persisted message quick-reply suggestions.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  pgm.sql(`
    ALTER TABLE conversations
      ADD COLUMN IF NOT EXISTS summary text,
      ADD COLUMN IF NOT EXISTS summarized_message_count integer NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS memory_extracted_at timestamptz;

    ALTER TABLE messages
      ADD COLUMN IF NOT EXISTS suggestions jsonb NOT NULL DEFAULT '[]'::jsonb;
  `);
}

/**
 * Revert Step 10 chat columns.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  pgm.sql(`
    ALTER TABLE messages DROP COLUMN IF EXISTS suggestions;
    ALTER TABLE conversations
      DROP COLUMN IF EXISTS memory_extracted_at,
      DROP COLUMN IF EXISTS summarized_message_count,
      DROP COLUMN IF EXISTS summary;
  `);
}
