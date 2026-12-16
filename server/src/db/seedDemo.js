import bcrypt from 'bcryptjs';
import { logger } from '../config/logger.js';
import { pool, withTransaction } from './pool.js';

const DEMO_EMAIL = 'demo@nemo.app';
const DEMO_PASS = 'Demo@1234';

async function seedDemo() {
  const passwordHash = await bcrypt.hash(DEMO_PASS, 12);

  await withTransaction(async (client) => {
    const existing = await client.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [
      DEMO_EMAIL,
    ]);

    let userId;
    if (existing.rows[0]) {
      userId = existing.rows[0].id;
      await client.query(
        'UPDATE users SET full_name = $1, password_hash = $2, is_active = true, updated_at = now() WHERE id = $3',
        ['Aarav Sharma', passwordHash, userId]
      );
    } else {
      const inserted = await client.query(
        `INSERT INTO users (email, password_hash, full_name)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [DEMO_EMAIL, passwordHash, 'Aarav Sharma']
      );
      userId = inserted.rows[0].id;
    }

    await client.query(
      `INSERT INTO profiles (
         user_id, age_range, employment_status, occupation, currency, month_start_day,
         onboarding_status, onboarding_step, onboarding_mode, challenges, goals_selected,
         current_savings, draft
       )
       VALUES ($1, '25-34', 'salaried', 'Product Designer', 'INR', 1, 'completed', 6, 'manual',
               $2::text[], $3::text[], 165000, '{"completedBy":"seed:demo"}'::jsonb)
       ON CONFLICT (user_id) DO UPDATE SET
         age_range = EXCLUDED.age_range,
         employment_status = EXCLUDED.employment_status,
         occupation = EXCLUDED.occupation,
         currency = EXCLUDED.currency,
         month_start_day = EXCLUDED.month_start_day,
         onboarding_status = EXCLUDED.onboarding_status,
         onboarding_step = EXCLUDED.onboarding_step,
         onboarding_mode = EXCLUDED.onboarding_mode,
         challenges = EXCLUDED.challenges,
         goals_selected = EXCLUDED.goals_selected,
         current_savings = EXCLUDED.current_savings,
         updated_at = now()`,
      [userId, ['impulse_dining', 'irregular_bills'], ['emergency_fund', 'japan_trip']]
    );

    await client.query(
      'INSERT INTO notification_prefs (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING',
      [userId]
    );

    await client.query(
      `INSERT INTO budgets (user_id, month, total_amount)
       VALUES ($1, date_trunc('month', CURRENT_DATE)::date, 45000)
       ON CONFLICT (user_id, month) DO UPDATE SET total_amount = EXCLUDED.total_amount`,
      [userId]
    );

    // Replace baseline cashflow rows idempotently for demo account
    await client.query('DELETE FROM income_sources WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM recurring_items WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM debts WHERE user_id = $1', [userId]);

    await client.query(
      `INSERT INTO income_sources (user_id, name, type, amount, frequency, is_primary, next_pay_date, source)
       VALUES
         ($1, 'Monthly Salary', 'salary', 95000, 'monthly', true, (date_trunc('month', CURRENT_DATE) + interval '1 month')::date, 'manual'),
         ($1, 'Design Consulting', 'freelance', 12000, 'monthly', false, NULL, 'onboarding_estimate')`,
      [userId]
    );

    const catRes = await client.query(
      `SELECT id, slug FROM categories WHERE user_id IS NULL AND slug IN ('housing', 'utilities', 'subscriptions', 'emi_debt')`
    );
    const catBySlug = Object.fromEntries(catRes.rows.map((r) => [r.slug, r.id]));

    await client.query(
      `INSERT INTO recurring_items (user_id, category_id, name, kind, amount, frequency, source)
       VALUES
         ($1, $2, 'Apartment Rent', 'rent', 22000, 'monthly', 'manual'),
         ($1, $3, 'Electricity & Fiber Wi-Fi', 'bill', 3200, 'monthly', 'manual'),
         ($1, $4, 'Streaming & Cloud Apps', 'subscription', 1199, 'monthly', 'manual')`,
      [userId, catBySlug.housing || null, catBySlug.utilities || null, catBySlug.subscriptions || null]
    );

    await client.query(
      `INSERT INTO debts (user_id, name, balance, monthly_payment, interest_rate, due_day)
       VALUES
         ($1, 'Scooter Loan EMI', 68000, 4800, 9.5, 5),
         ($1, 'Credit Card Balance', 14500, 3500, 36.0, 18)`,
      [userId]
    );
  });

  logger.info({ email: DEMO_EMAIL }, 'Demo user seeded successfully');
}

seedDemo()
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    logger.error({ err }, 'Failed to seed demo user');
    await pool.end();
    process.exit(1);
  });
