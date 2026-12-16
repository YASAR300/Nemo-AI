export const shorthands = undefined;

const SYSTEM_CATEGORIES = [
  // Expense categories
  { slug: 'housing', name: 'Housing & Rent', type: 'expense', icon: 'home', color: '#0F766E', sort_order: 1 },
  { slug: 'groceries', name: 'Groceries', type: 'expense', icon: 'shopping-basket', color: '#10B981', sort_order: 2 },
  { slug: 'dining', name: 'Dining & Coffee', type: 'expense', icon: 'utensils', color: '#F59E0B', sort_order: 3 },
  { slug: 'transport', name: 'Transport & Fuel', type: 'expense', icon: 'car', color: '#3B82F6', sort_order: 4 },
  { slug: 'utilities', name: 'Bills & Utilities', type: 'expense', icon: 'zap', color: '#6366F1', sort_order: 5 },
  { slug: 'subscriptions', name: 'Subscriptions', type: 'expense', icon: 'repeat', color: '#8B5CF6', sort_order: 6 },
  { slug: 'shopping', name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#EC4899', sort_order: 7 },
  { slug: 'health', name: 'Health & Fitness', type: 'expense', icon: 'heart-pulse', color: '#EF4444', sort_order: 8 },
  { slug: 'entertainment', name: 'Entertainment', type: 'expense', icon: 'film', color: '#A855F7', sort_order: 9 },
  { slug: 'travel', name: 'Travel', type: 'expense', icon: 'plane', color: '#0EA5E9', sort_order: 10 },
  { slug: 'education', name: 'Education', type: 'expense', icon: 'graduation-cap', color: '#14B8A6', sort_order: 11 },
  { slug: 'emi_debt', name: 'EMI & Debt', type: 'expense', icon: 'landmark', color: '#F97316', sort_order: 12 },
  { slug: 'family_gifts', name: 'Family & Gifts', type: 'expense', icon: 'gift', color: '#F43F5E', sort_order: 13 },
  { slug: 'other_expense', name: 'Other Expense', type: 'expense', icon: 'circle-ellipsis', color: '#64748B', sort_order: 99 },

  // Income categories
  { slug: 'salary', name: 'Salary', type: 'income', icon: 'briefcase', color: '#059669', sort_order: 1 },
  { slug: 'freelance', name: 'Freelance & Side Gig', type: 'income', icon: 'laptop', color: '#0D9488', sort_order: 2 },
  { slug: 'business', name: 'Business Income', type: 'income', icon: 'store', color: '#2563EB', sort_order: 3 },
  { slug: 'investments', name: 'Dividends & Interest', type: 'income', icon: 'trending-up', color: '#16A34A', sort_order: 4 },
  { slug: 'refunds', name: 'Refunds & Cashback', type: 'income', icon: 'rotate-ccw', color: '#22C55E', sort_order: 5 },
  { slug: 'other_income', name: 'Other Income', type: 'income', icon: 'plus-circle', color: '#64748B', sort_order: 99 },
];

/**
 * Seed system expense and income categories.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function up(pgm) {
  const values = SYSTEM_CATEGORIES.map(
    (c) =>
      `(NULL, '${c.slug}', '${c.name.replace(/'/g, "''")}', '${c.type}', '${c.icon}', '${c.color}', true, ${c.sort_order})`
  ).join(',\n      ');

  pgm.sql(`
    INSERT INTO categories (user_id, slug, name, type, icon, color, is_system, sort_order)
    VALUES
      ${values}
    ON CONFLICT (slug) WHERE user_id IS NULL DO UPDATE SET
      name = EXCLUDED.name,
      type = EXCLUDED.type,
      icon = EXCLUDED.icon,
      color = EXCLUDED.color,
      sort_order = EXCLUDED.sort_order,
      updated_at = now();
  `);
}

/**
 * Remove seeded system categories.
 * @param {import('node-pg-migrate').MigrationBuilder} pgm
 */
export async function down(pgm) {
  const slugs = SYSTEM_CATEGORIES.map((c) => `'${c.slug}'`).join(', ');
  pgm.sql(`
    DELETE FROM categories
    WHERE user_id IS NULL AND is_system = true AND slug IN (${slugs});
  `);
}
