import {
  Briefcase,
  Car,
  CircleEllipsis,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Plane,
  PlusCircle,
  Repeat,
  RotateCcw,
  ShoppingBag,
  ShoppingBasket,
  Store,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react-native';

export const CATEGORY_META = {
  housing: { name: 'Housing & Rent', icon: Home, color: '#0F766E' },
  groceries: { name: 'Groceries', icon: ShoppingBasket, color: '#10B981' },
  dining: { name: 'Dining & Coffee', icon: Utensils, color: '#F59E0B' },
  transport: { name: 'Transport & Fuel', icon: Car, color: '#3B82F6' },
  utilities: { name: 'Bills & Utilities', icon: Zap, color: '#6366F1' },
  subscriptions: { name: 'Subscriptions', icon: Repeat, color: '#8B5CF6' },
  shopping: { name: 'Shopping', icon: ShoppingBag, color: '#EC4899' },
  health: { name: 'Health & Fitness', icon: HeartPulse, color: '#EF4444' },
  entertainment: { name: 'Entertainment', icon: Film, color: '#A855F7' },
  travel: { name: 'Travel', icon: Plane, color: '#0EA5E9' },
  education: { name: 'Education', icon: GraduationCap, color: '#14B8A6' },
  emi_debt: { name: 'EMI & Debt', icon: Landmark, color: '#F97316' },
  family_gifts: { name: 'Family & Gifts', icon: Gift, color: '#F43F5E' },
  other_expense: { name: 'Other Expense', icon: CircleEllipsis, color: '#64748B' },
  salary: { name: 'Salary', icon: Briefcase, color: '#059669' },
  freelance: { name: 'Freelance & Side Gig', icon: Laptop, color: '#0D9488' },
  business: { name: 'Business Income', icon: Store, color: '#2563EB' },
  investments: { name: 'Dividends & Interest', icon: TrendingUp, color: '#16A34A' },
  refunds: { name: 'Refunds & Cashback', icon: RotateCcw, color: '#22C55E' },
  other_income: { name: 'Other Income', icon: PlusCircle, color: '#64748B' },
};

/**
 * Look up Lucide icon component & accent color for a category slug.
 * @param {string} slug
 */
export function getCategoryMeta(slug) {
  return CATEGORY_META[slug] || CATEGORY_META.other_expense;
}
