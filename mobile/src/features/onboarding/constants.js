export const ONBOARDING_CHAPTERS = [
  {
    id: 'about',
    step: 0,
    shortLabel: 'About',
    title: 'About you',
    expression: 'wave',
    prompt: 'First things first — tell Nemo a tiny bit about you so I can tailor your plan.',
  },
  {
    id: 'income',
    step: 1,
    shortLabel: 'Income',
    title: 'Your paycheck',
    expression: 'saving',
    prompt: 'How much lands in your account after tax, and when does payday usually hit?',
  },
  {
    id: 'expenses',
    step: 2,
    shortLabel: 'Expenses',
    title: 'Monthly expenses',
    expression: 'thinking',
    prompt: 'Tap any category you spend on each month — rough estimates are totally fine!',
  },
  {
    id: 'savings',
    step: 3,
    shortLabel: 'Safety',
    title: 'Savings & commitments',
    expression: 'saving',
    prompt: 'What cushion do you already have, and any loans or regular commitments to protect?',
  },
  {
    id: 'goals',
    step: 4,
    shortLabel: 'Goals',
    title: 'What matters most',
    expression: 'happy',
    prompt: 'What should we focus on over the next few months? Pick as many as fit.',
  },
  {
    id: 'challenges',
    step: 5,
    shortLabel: 'Focus',
    title: 'Money hurdles',
    expression: 'listening',
    prompt: 'Where does money feel trickiest right now? No judgment — this helps me guide you.',
  },
  {
    id: 'statement',
    step: 6,
    shortLabel: 'Statement',
    title: 'Bank statement',
    expression: 'scanning',
    prompt: 'Want an instant boost? Drop a recent bank PDF, or skip and do it later.',
  },
];

export const AGE_RANGES = ['18-24', '25-34', '35-44', '45-54', '55+'];

export const EMPLOYMENT_OPTIONS = [
  { value: 'salaried', label: 'Salaried', subtitle: 'Fixed monthly or bi-weekly pay', icon: 'briefcase' },
  { value: 'self_employed', label: 'Self-employed', subtitle: 'Independent practice or trade', icon: 'user-check' },
  { value: 'freelancer', label: 'Freelancer', subtitle: 'Project or client retainers', icon: 'laptop' },
  { value: 'business_owner', label: 'Business owner', subtitle: 'Running a company or shop', icon: 'store' },
  { value: 'student', label: 'Student', subtitle: 'College, internship, or allowance', icon: 'graduation-cap' },
  { value: 'unemployed', label: 'Between jobs', subtitle: 'Taking a break or job hunting', icon: 'compass' },
  { value: 'retired', label: 'Retired', subtitle: 'Pension, savings, or passive flow', icon: 'sun' },
];

export const OCCUPATION_SUGGESTIONS = [
  'Software Engineer',
  'Product Designer',
  'Product Manager',
  'Consultant',
  'Marketing',
  'Doctor',
  'Teacher',
  'Chartered Accountant',
  'Founder',
];

export const INCOME_TYPES = [
  { value: 'salary', label: 'Salary' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'business', label: 'Business' },
  { value: 'rental', label: 'Rental' },
  { value: 'dividend', label: 'Dividend' },
  { value: 'bonus', label: 'Allowance / Bonus' },
  { value: 'other', label: 'Other' },
];

export const PAY_FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-weekly' },
  { value: 'monthly', label: 'Monthly' },
];

export const EXPENSE_CATEGORIES = [
  { key: 'housing', label: 'Rent / Housing', icon: 'home', color: '#0F766E', max: 80000, step: 500 },
  { key: 'groceries', label: 'Groceries', icon: 'shopping-basket', color: '#10B981', max: 30000, step: 250 },
  { key: 'transport', label: 'Transport', icon: 'car', color: '#3B82F6', max: 20000, step: 250 },
  { key: 'utilities', label: 'Utilities & bills', icon: 'zap', color: '#6366F1', max: 20000, step: 200 },
  { key: 'shopping', label: 'Shopping', icon: 'shopping-bag', color: '#EC4899', max: 30000, step: 250 },
  { key: 'entertainment', label: 'Entertainment', icon: 'film', color: '#A855F7', max: 15000, step: 200 },
  { key: 'subscriptions', label: 'Subscriptions', icon: 'repeat', color: '#8B5CF6', max: 15000, step: 100 },
  { key: 'health', label: 'Healthcare', icon: 'heart-pulse', color: '#EF4444', max: 20000, step: 250 },
  { key: 'other', label: 'Other', icon: 'circle-ellipsis', color: '#64748B', max: 25000, step: 250 },
];

export const POPULAR_SUBSCRIPTIONS = [
  { key: 'netflix', name: 'Netflix', defaultAmount: 649, color: '#E50914' },
  { key: 'spotify', name: 'Spotify', defaultAmount: 119, color: '#1DB954' },
  { key: 'prime', name: 'Amazon Prime', defaultAmount: 299, color: '#00A8E1' },
  { key: 'youtube', name: 'YouTube Premium', defaultAmount: 149, color: '#FF0000' },
  { key: 'hotstar', name: 'JioHotstar', defaultAmount: 299, color: '#1F51FF' },
  { key: 'icloud', name: 'iCloud+', defaultAmount: 75, color: '#3B82F6' },
  { key: 'chatgpt', name: 'ChatGPT Plus', defaultAmount: 1699, color: '#10A37F' },
  { key: 'gym', name: 'Gym Membership', defaultAmount: 1500, color: '#3FA66B' },
];

export const COMMITMENT_PRESETS = [
  { name: 'Health / Term Insurance', kind: 'insurance', defaultAmount: 1500 },
  { name: 'Family Support', kind: 'other', defaultAmount: 5000 },
  { name: 'Monthly SIP / Mutual Fund', kind: 'other', defaultAmount: 5000 },
];

export const GOAL_OPTIONS = [
  {
    key: 'build_savings',
    title: 'Build savings',
    subtitle: 'Grow a steady emergency & rainy-day cushion',
    icon: 'piggy-bank',
    color: '#3FA66B',
  },
  {
    key: 'reduce_spending',
    title: 'Reduce unnecessary spending',
    subtitle: 'Spot impulse buys without feeling deprived',
    icon: 'scissors',
    color: '#F5A524',
  },
  {
    key: 'manage_expenses',
    title: 'Manage monthly expenses',
    subtitle: 'Keep bills & daily spends balanced cleanly',
    icon: 'sliders-horizontal',
    color: '#2E7D6B',
  },
  {
    key: 'reduce_debt',
    title: 'Reduce debt',
    subtitle: 'Pay down loans & cards faster on autopilot',
    icon: 'trending-down',
    color: '#E55353',
  },
  {
    key: 'major_purchase',
    title: 'Save for a major purchase',
    subtitle: 'Laptop, trip, wedding, bike, or home upgrade',
    icon: 'sparkles',
    color: '#12372A',
  },
  {
    key: 'financial_wellness',
    title: 'Improve overall financial wellness',
    subtitle: 'Feel calm and clear every payday',
    icon: 'heart-handshake',
    color: '#3FA66B',
  },
];

export const CHALLENGE_OPTIONS = [
  'Difficulty saving',
  'Spending more than planned',
  'No idea how to allocate my paycheck',
  'Hard to manage expenses',
  'No clear financial plan',
];
