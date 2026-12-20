import bcrypt from 'bcryptjs';
import { logger } from '../config/logger.js';
import { pool, withTransaction } from './pool.js';

const DEMO_EMAIL = 'demo@nemo.app';
const DEMO_PASS = 'Demo@1234';

function toIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function clampDay(year, monthIndex, day) {
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const d = Math.min(day, daysInMonth);
  return new Date(Date.UTC(year, monthIndex, d));
}

function buildDemoTransactions(catBySlug, todayUtc) {
  const rows = [];
  const y = todayUtc.getUTCFullYear();
  const m = todayUtc.getUTCMonth();
  const todayDay = todayUtc.getUTCDate();

  const addTx = ({
    type,
    amount,
    slug,
    merchant,
    description,
    date,
    source = 'statement',
    note = null,
  }) => {
    if (date.getTime() > todayUtc.getTime()) return;
    rows.push({
      type,
      amount,
      categoryId: catBySlug[slug] || catBySlug.other_expense || null,
      merchant,
      description,
      occurredOn: toIsoDate(date),
      source,
      note,
    });
  };

  // Seed 3 calendar months: m-2, m-1, and current month m
  for (let offset = -2; offset <= 0; offset += 1) {
    const base = new Date(Date.UTC(y, m + offset, 1));
    const yr = base.getUTCFullYear();
    const mo = base.getUTCMonth();
    const isCurrent = offset === 0;
    const maxDay = isCurrent ? todayDay : new Date(Date.UTC(yr, mo + 1, 0)).getUTCDate();

    // 1) Fixed monthly salary, freelance & core commitments
    addTx({
      type: 'income',
      amount: 95000,
      slug: 'salary',
      merchant: 'TechCraft Labs',
      description: 'NEFT Salary Credit — TechCraft Labs Pvt Ltd',
      date: clampDay(yr, mo, 1),
      source: 'statement',
    });

    if (maxDay >= 14) {
      addTx({
        type: 'income',
        amount: offset === -1 ? 18500 : 14000,
        slug: 'freelance',
        merchant: 'Studio K Design',
        description: 'UI Design Sprint Retainer',
        date: clampDay(yr, mo, 14),
        source: 'manual',
      });
    }

    if (maxDay >= 3) {
      addTx({
        type: 'expense',
        amount: 22000,
        slug: 'housing',
        merchant: 'Apartment Rent',
        description: 'Monthly Rent Transfer — Indiranagar Flat',
        date: clampDay(yr, mo, 3),
        source: 'recurring',
      });
    }

    if (maxDay >= 5) {
      addTx({
        type: 'expense',
        amount: 4800,
        slug: 'emi_debt',
        merchant: 'Scooter Loan EMI',
        description: 'Auto-debit ECS — Ather Scooter EMI',
        date: clampDay(yr, mo, 5),
        source: 'recurring',
      });
    }

    // 2) Subscriptions & utilities
    const subs = [
      { day: 4, amount: 649, merchant: 'Netflix', desc: 'Netflix Ultra HD Monthly' },
      { day: 8, amount: 149, merchant: 'Spotify', desc: 'Spotify Duo Plan' },
      { day: 11, amount: 219, merchant: 'Apple iCloud+', desc: 'iCloud+ 2TB Storage' },
      { day: 15, amount: 149, merchant: 'YouTube Premium', desc: 'YouTube Individual Plan' },
    ];
    for (const s of subs) {
      if (maxDay >= s.day) {
        addTx({
          type: 'expense',
          amount: s.amount,
          slug: 'subscriptions',
          merchant: s.merchant,
          description: s.desc,
          date: clampDay(yr, mo, s.day),
          source: 'recurring',
        });
      }
    }

    if (maxDay >= 9) {
      addTx({
        type: 'expense',
        amount: offset === -1 ? 1890 : 1740,
        slug: 'utilities',
        merchant: 'BESCOM Power',
        description: 'BESCOM Electricity Bill UPI',
        date: clampDay(yr, mo, 9),
        source: 'recurring',
      });
    }
    if (maxDay >= 10) {
      addTx({
        type: 'expense',
        amount: 1179,
        slug: 'utilities',
        merchant: 'ACT Fibernet',
        description: 'ACT Broadband 300Mbps Plan',
        date: clampDay(yr, mo, 10),
        source: 'recurring',
      });
    }
    if (maxDay >= 12) {
      addTx({
        type: 'expense',
        amount: 799,
        slug: 'utilities',
        merchant: 'Airtel Postpaid',
        description: 'Airtel Mobile Postpaid Bill',
        date: clampDay(yr, mo, 12),
        source: 'statement',
      });
    }

    // 3) Varied day-to-day Indian merchant expenses (~42 per full month, ~150 total across 3 months)
    const diningItems = isCurrent
      ? [
          { merchant: 'Swiggy', desc: 'Swiggy Lunch Bowl', amount: 460 },
          { merchant: 'Blue Tokai Coffee', desc: 'Iced Pour Over & Croissant', amount: 540 },
          { merchant: 'Zomato', desc: 'Zomato Dinner Order', amount: 720 },
          { merchant: 'Chai Point', desc: 'Evening Masala Chai & Bun', amount: 240 },
          { merchant: 'Social Indiranagar', desc: 'Weekend Dinner with Friends', amount: 1890 },
          { merchant: 'Swiggy', desc: 'Late Night Biryani', amount: 590 },
          { merchant: 'Third Wave Coffee', desc: 'Sea Salt Mocha & Bagel', amount: 490 },
          { merchant: 'Truffles', desc: 'Burgers & Fries', amount: 980 },
          { merchant: 'Zomato', desc: 'Sunday South Indian Thali', amount: 640 },
          { merchant: 'Haldirams', desc: 'Snacks & Sweets Box', amount: 430 },
        ]
      : [
          { merchant: 'Swiggy', desc: 'Swiggy Dinner Order', amount: 420 },
          { merchant: 'Blue Tokai Coffee', desc: 'Cold Brew & Sandwich', amount: 480 },
          { merchant: 'Zomato', desc: 'Zomato Lunch Bowl', amount: 510 },
          { merchant: 'Chai Point', desc: 'Ginger Tea & Poha', amount: 190 },
          { merchant: 'Barbeque Nation', desc: 'Team Dinner Buffet', amount: 1650 },
          { merchant: 'Third Wave Coffee', desc: 'Cortado & Muffin', amount: 390 },
          { merchant: 'Swiggy', desc: 'Weekend Pizza Order', amount: 760 },
          { merchant: 'Truffles', desc: 'Pasta & Iced Tea', amount: 840 },
          { merchant: 'Zomato', desc: 'Rolls & Momos', amount: 340 },
          { merchant: 'Haldirams', desc: 'Chole Bhature Lunch', amount: 320 },
          { merchant: 'Swiggy', desc: 'Paneer Tikka Bowl', amount: 460 },
          { merchant: 'Chai Point', desc: 'Filter Coffee & Samosa', amount: 170 },
        ];

    const groceryItems = isCurrent
      ? [
          { merchant: 'Zepto', desc: 'Zepto Fresh Veggies & Milk', amount: 920 },
          { merchant: 'BigBasket', desc: 'BigBasket Monthly Staples', amount: 2640 },
          { merchant: 'Blinkit', desc: 'Blinkit Fruits & Curd', amount: 680 },
          { merchant: 'DMart', desc: 'DMart Household & Pantry', amount: 1980 },
          { merchant: 'Licious', desc: 'Licious Fresh Protein Pack', amount: 880 },
        ]
      : [
          { merchant: 'Zepto', desc: 'Zepto Quick Groceries', amount: 780 },
          { merchant: 'BigBasket', desc: 'BigBasket Staples & Oil', amount: 2450 },
          { merchant: 'Blinkit', desc: 'Blinkit Morning Essentials', amount: 540 },
          { merchant: 'DMart', desc: 'DMart Pantry Restock', amount: 2180 },
          { merchant: 'Natures Basket', desc: 'Organic Produce & Cheese', amount: 1120 },
          { merchant: 'MilkBasket', desc: 'Dairy & Bread Top-up', amount: 430 },
          { merchant: 'Zepto', desc: 'Coffee Beans & Oats', amount: 690 },
        ];

    const transportItems = [
      { merchant: 'Uber India', desc: 'Uber Auto to Office', amount: 240 },
      { merchant: 'Namma Metro', desc: 'Metro Smart Card Recharge', amount: 500 },
      { merchant: 'BPCL Fuel', desc: 'Petrol Refill UPI', amount: 620 },
      { merchant: 'Ola Cabs', desc: 'Ola Prime Airport Drop', amount: 890 },
      { merchant: 'Rapido', desc: 'Rapido Bike Quick Ride', amount: 135 },
      { merchant: 'Uber India', desc: 'Uber Go Evening Return', amount: 310 },
      { merchant: 'Namma Metro', desc: 'Metro QR Ticket', amount: 90 },
    ];

    const shoppingItems = isCurrent
      ? [
          { merchant: 'Amazon India', desc: 'USB-C Hub & Desk Mat', amount: 1690 },
          { merchant: 'Myntra', desc: 'Linen Casual Shirt', amount: 1499 },
          { merchant: 'Blinkit', desc: 'Phone Tempered Glass', amount: 299 },
        ]
      : [
          { merchant: 'Amazon India', desc: 'Kindle Case & Batteries', amount: 1290 },
          { merchant: 'Flipkart', desc: 'Running Socks & Bottle', amount: 899 },
          { merchant: 'Zudio', desc: 'Everyday Tees & Chinos', amount: 1796 },
          { merchant: 'Myntra', desc: 'Sneakers Sale Order', amount: 2890 },
          { merchant: 'Decathlon', desc: 'Yoga Mat & Resistance Band', amount: 1399 },
        ];

    const extraItems = [
      { slug: 'health', merchant: 'Apollo Pharmacy', desc: 'Vitamins & First Aid', amount: 640 },
      { slug: 'health', merchant: 'Cult.fit', desc: 'Monthly Fitness Pass', amount: 1490 },
      { slug: 'entertainment', merchant: 'PVR Cinemas', desc: 'IMAX Movie & Popcorn', amount: 980 },
      { slug: 'entertainment', merchant: 'BookMyShow', desc: 'Weekend Standup Show', amount: 799 },
      { slug: 'education', merchant: 'Udemy', desc: 'Design Systems Course', amount: 549 },
      { slug: 'family_gifts', merchant: 'IGP Gifts', desc: 'Parents Anniversary Flowers', amount: 1250 },
    ];

    const allVar = [
      ...diningItems.map((x) => ({ ...x, slug: 'dining' })),
      ...groceryItems.map((x) => ({ ...x, slug: 'groceries' })),
      ...transportItems.map((x) => ({ ...x, slug: 'transport' })),
      ...shoppingItems.map((x) => ({ ...x, slug: 'shopping' })),
      ...extraItems,
    ];

    // Distribute across days 1..maxDay sequentially
    allVar.forEach((item, idx) => {
      const targetDay = isCurrent
        ? Math.max(1, ((idx * 3) % Math.max(1, maxDay)) + 1)
        : Math.min(28, ((idx * 2) % 28) + 1);
      if (targetDay <= maxDay) {
        addTx({
          type: 'expense',
          amount: item.amount,
          slug: item.slug,
          merchant: item.merchant,
          description: item.desc,
          date: clampDay(yr, mo, targetDay),
          source: idx % 3 === 0 ? 'manual' : 'statement',
        });
      }
    });

    // Ensure enough density in past months & current month to hit ~145-160 transactions
    if (!isCurrent) {
      const microMerchants = [
        { slug: 'dining', merchant: 'Swiggy', desc: 'Evening Filter Coffee', amount: 165 },
        { slug: 'transport', merchant: 'Uber India', desc: 'Metro Feeder Auto', amount: 110 },
        { slug: 'groceries', merchant: 'Blinkit', desc: 'Eggs & Fresh Coriander', amount: 220 },
        { slug: 'dining', merchant: 'Zomato', desc: 'Tiffin Lunch Order', amount: 295 },
        { slug: 'shopping', merchant: 'Flipkart', desc: 'Notebook & Gel Pens', amount: 349 },
        { slug: 'health', merchant: 'Tata 1mg', desc: 'Electrolytes & Pain Balm', amount: 380 },
        { slug: 'travel', merchant: 'IRCTC', desc: 'Weekend Mysuru Train', amount: 520 },
        { slug: 'entertainment', merchant: 'BookMyShow', desc: 'Indie Film Screening', amount: 420 },
      ];
      microMerchants.forEach((item, idx) => {
        const d = ((idx * 3 + 2) % 27) + 1;
        addTx({
          type: 'expense',
          amount: item.amount,
          slug: item.slug,
          merchant: item.merchant,
          description: item.desc,
          date: clampDay(yr, mo, d),
          source: 'statement',
        });
      });
    } else if (rows.length < 130) {
      // Pad evenly across earlier days in current month if month just started
      const extraToday = [
        { slug: 'dining', merchant: 'Blue Tokai Coffee', desc: 'Cold Brew Pack', amount: 320 },
        { slug: 'transport', merchant: 'Namma Metro', desc: 'Commute Top-up', amount: 250 },
        { slug: 'groceries', merchant: 'Zepto', desc: 'Fresh Fruit Basket', amount: 410 },
      ];
      extraToday.forEach((item, idx) => {
        addTx({
          type: 'expense',
          amount: item.amount,
          slug: item.slug,
          merchant: item.merchant,
          description: item.desc,
          date: clampDay(yr, mo, Math.max(1, todayDay - (idx % Math.max(1, todayDay)))),
          source: 'manual',
        });
      });
    }
  }

  return rows;
}

async function seedDemo() {
  const passwordHash = await bcrypt.hash(DEMO_PASS, 12);
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const currentMonthStart = toIsoDate(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));

  let txCount = 0;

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
         current_savings, avatar_expression, theme_preference, draft
       )
       VALUES ($1, '25-34', 'salaried', 'Product Designer', 'INR', 1, 'completed', 7, 'manual',
               $2::text[], $3::text[], 165000, 'happy', 'light', '{"completedBy":"seed:demo"}'::jsonb)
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
         avatar_expression = EXCLUDED.avatar_expression,
         theme_preference = EXCLUDED.theme_preference,
         updated_at = now()`,
      [userId, ['difficulty_saving', 'overspending', 'no_clear_plan'], ['build_savings', 'reduce_spending', 'major_purchase']]
    );

    await client.query(
      'INSERT INTO notification_prefs (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING',
      [userId]
    );

    const catRes = await client.query(
      `SELECT id, slug FROM categories WHERE user_id IS NULL`
    );
    const catBySlug = Object.fromEntries(catRes.rows.map((r) => [r.slug, r.id]));

    // Clear previous demo data idempotently
    await client.query('DELETE FROM transactions WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM income_sources WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM recurring_items WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM debts WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM budgets WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM goals WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM conversations WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM user_memories WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM notifications WHERE user_id = $1', [userId]);

    // Income sources
    await client.query(
      `INSERT INTO income_sources (user_id, name, type, amount, frequency, is_primary, next_pay_date, source)
       VALUES
         ($1, 'TechCraft Labs Salary', 'salary', 95000, 'monthly', true, (date_trunc('month', CURRENT_DATE) + interval '1 month')::date, 'manual'),
         ($1, 'UI Design Retainer', 'freelance', 14000, 'monthly', false, (date_trunc('month', CURRENT_DATE) + interval '14 days')::date, 'onboarding_estimate')`,
      [userId]
    );

    // Recurring commitments & subscriptions
    await client.query(
      `INSERT INTO recurring_items (user_id, category_id, name, kind, amount, frequency, next_due_date, source)
       VALUES
         ($1, $2, 'Apartment Rent', 'rent', 22000, 'monthly', (date_trunc('month', CURRENT_DATE) + interval '1 month + 2 days')::date, 'manual'),
         ($1, $3, 'BESCOM & ACT Fiber', 'bill', 3250, 'monthly', (date_trunc('month', CURRENT_DATE) + interval '1 month + 9 days')::date, 'manual'),
         ($1, $4, 'Netflix Ultra HD', 'subscription', 649, 'monthly', (date_trunc('month', CURRENT_DATE) + interval '1 month + 3 days')::date, 'statement'),
         ($1, $4, 'Spotify Duo', 'subscription', 149, 'monthly', (date_trunc('month', CURRENT_DATE) + interval '1 month + 7 days')::date, 'statement'),
         ($1, $4, 'Apple iCloud+ 2TB', 'subscription', 219, 'monthly', (date_trunc('month', CURRENT_DATE) + interval '1 month + 10 days')::date, 'statement'),
         ($1, $4, 'YouTube Premium', 'subscription', 149, 'monthly', (date_trunc('month', CURRENT_DATE) + interval '1 month + 14 days')::date, 'statement')`,
      [userId, catBySlug.housing || null, catBySlug.utilities || null, catBySlug.subscriptions || null]
    );

    // Debts
    await client.query(
      `INSERT INTO debts (user_id, name, balance, monthly_payment, interest_rate, due_day)
       VALUES
         ($1, 'Scooter Loan EMI', 68000, 4800, 9.5, 5),
         ($1, 'HDFC Millennia Card', 14500, 3500, 36.0, 18)`,
      [userId]
    );

    // 3 months of ~150 varied transactions
    const txRows = buildDemoTransactions(catBySlug, todayUtc);
    txCount = txRows.length;
    for (let i = 0; i < txRows.length; i += 1) {
      const tx = txRows[i];
      await client.query(
        `INSERT INTO transactions
           (user_id, type, amount, category_id, description, merchant, occurred_on, source, external_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8, $9)`,
        [
          userId,
          tx.type,
          tx.amount,
          tx.categoryId,
          tx.description,
          tx.merchant,
          tx.occurredOn,
          tx.source,
          `seed_demo_${i}_${tx.occurredOn}`,
        ]
      );
    }

    // Current-month budget + 5 category budgets (Dining exceeded, Groceries close to limit, others healthy)
    const budgetInsert = await client.query(
      `INSERT INTO budgets (user_id, month, total_amount)
       VALUES ($1, $2::date, 52000)
       RETURNING id`,
      [userId, currentMonthStart]
    );
    const budgetId = budgetInsert.rows[0].id;

    const categoryCaps = [
      ['housing', 22000],
      ['groceries', 8000],
      ['dining', 6000],
      ['transport', 4500],
      ['shopping', 6500],
    ];
    for (const [slug, cap] of categoryCaps) {
      if (!catBySlug[slug]) continue;
      await client.query(
        `INSERT INTO category_budgets (budget_id, user_id, category_id, allocated_amount)
         VALUES ($1, $2, $3, $4)`,
        [budgetId, userId, catBySlug[slug], cap]
      );
    }

    // 3 Savings goals with contribution history
    const goalsData = [
      {
        name: 'Emergency Fund',
        icon: 'shield',
        color: '#10B981',
        target: 200000,
        current: 145000,
        monthly: 12000,
        targetOffsetMonths: 6,
      },
      {
        name: 'Japan Autumn Trip',
        icon: 'plane',
        color: '#3B82F6',
        target: 180000,
        current: 72000,
        monthly: 10000,
        targetOffsetMonths: 10,
      },
      {
        name: 'MacBook Pro Upgrade',
        icon: 'laptop',
        color: '#8B5CF6',
        target: 150000,
        current: 28000,
        monthly: 8000,
        targetOffsetMonths: 14,
      },
    ];

    for (const g of goalsData) {
      const targetDt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + g.targetOffsetMonths, 15));
      const gRes = await client.query(
        `INSERT INTO goals (user_id, name, icon, color, target_amount, current_amount, target_date, monthly_contribution, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8, 'active')
         RETURNING id`,
        [userId, g.name, g.icon, g.color, g.target, g.current, toIsoDate(targetDt), g.monthly]
      );
      await client.query(
        `INSERT INTO goal_contributions (goal_id, user_id, amount, note, contributed_on)
         VALUES ($1, $2, $3, $4, $5::date)`,
        [gRes.rows[0].id, userId, g.current, 'Opening goal balance', currentMonthStart]
      );
    }

    // Past Nemo conversations & durable AI memories
    const conv1 = await client.query(
      `INSERT INTO conversations (user_id, title, summary, last_message_at)
       VALUES ($1, 'Dining & Coffee Check', 'Reviewed dining spend and Swiggy/Zomato orders against the ₹6,000 monthly cap.', now() - interval '1 day')
       RETURNING id`,
      [userId]
    );
    await client.query(
      `INSERT INTO messages (conversation_id, user_id, role, content, blocks, expression, suggestions, created_at)
       VALUES
         ($1, $2, 'user', 'Where am I overspending this month?', '[]'::jsonb, NULL, '[]'::jsonb, now() - interval '1 day'),
         ($1, $2, 'assistant',
          'Aarav, your **Dining & Coffee** spend has crossed your ₹6,000 monthly cap, while **Groceries** is at ~89% of its ₹8,000 limit. Apartment rent (₹22,000) remains your largest fixed cost — both are from **actual** logged transactions this month.\n\nTrimming 2 weekend delivery orders could save roughly ₹1,400 before month-end.',
          '[]'::jsonb,
          'worried',
          '["How much can I spend safely today?", "Show my subscription total", "Suggest a dining cap for next month"]'::jsonb,
          now() - interval '23 hours 59 minutes')`,
      [conv1.rows[0].id, userId]
    );

    const conv2 = await client.query(
      `INSERT INTO conversations (user_id, title, summary, last_message_at)
       VALUES ($1, 'Japan Trip Savings Pace', 'Checked Emergency Fund (72%) and Japan Autumn Trip (40%) savings pace.', now() - interval '3 days')
       RETURNING id`,
      [userId]
    );
    await client.query(
      `INSERT INTO messages (conversation_id, user_id, role, content, blocks, expression, suggestions, created_at)
       VALUES
         ($1, $2, 'user', 'Am I on track for my Japan trip?', '[]'::jsonb, NULL, '[]'::jsonb, now() - interval '3 days'),
         ($1, $2, 'assistant',
          'You have **₹72,000 saved** toward your **₹1,80,000 Japan Autumn Trip** target (40% complete, actual goal ledger). At ₹10,000/month you need ~11 months to close the remaining ₹1,08,000.\n\nKeeping your ₹14,000 consulting retainer flowing into the trip vault keeps you right on schedule.',
          '[]'::jsonb,
          'happy',
          '["Add ₹5,000 to Japan Trip", "Check my Emergency Fund progress", "What are my biggest commitments?"]'::jsonb,
          now() - interval '71 hours 58 minutes')`,
      [conv2.rows[0].id, userId]
    );

    await client.query(
      `INSERT INTO user_memories (user_id, category, content, confidence)
       VALUES
         ($1, 'goal', 'Saving ₹10,000/month toward a Japan Autumn Trip (₹1,80,000 target).', 0.95),
         ($1, 'commitment', 'Pays ₹22,000 apartment rent on the 3rd of each month.', 0.98),
         ($1, 'preference', 'Prefers concrete rupee amounts and clear action steps.', 0.90),
         ($1, 'habit', 'Watches Swiggy/Zomato orders closely when Dining nears ₹6,000.', 0.88)`,
      [userId]
    );

    // Unread & read notifications
    await client.query(
      `INSERT INTO notifications (user_id, type, title, body, data, dedupe_key, read_at, created_at)
       VALUES
         ($1, 'budget_alert', 'Dining & Coffee exceeded budget', 'You have crossed your ₹6,000 Dining & Coffee limit this month. Tap to review or adjust.', '{"route":"/(tabs)/plan"}'::jsonb, 'demo_dining_alert', NULL, now() - interval '2 hours'),
         ($1, 'budget_alert', 'Groceries at 89% of budget', 'Groceries is close to your ₹8,000 monthly cap with days remaining.', '{"route":"/(tabs)/plan"}'::jsonb, 'demo_groceries_warn', NULL, now() - interval '6 hours'),
         ($1, 'goal_milestone', 'Emergency Fund hit 72%!', 'Great consistency — only ₹55,000 left to reach ₹2,00,000.', '{"route":"/(tabs)/plan"}'::jsonb, 'demo_goal_milestone', NULL, now() - interval '1 day'),
         ($1, 'weekly_recap', 'Your weekly Nemo recap is ready', 'Income is strong and housing stayed flat. See top insights inside.', '{"route":"/notifications"}'::jsonb, 'demo_weekly_recap', now() - interval '2 days', now() - interval '2 days')`,
      [userId]
    );
  });

  logger.info({ email: DEMO_EMAIL, transactions: txCount }, 'Demo user seeded successfully');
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
