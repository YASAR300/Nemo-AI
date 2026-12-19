import assert from 'node:assert/strict';
import test from 'node:test';
import {
  categoriseByRules,
  detectRecurringIndices,
  extractMerchant,
} from '../src/services/statement/categoriser.js';
import {
  computeExternalHash,
  isSummaryOrNoiseLine,
  parseStatementAmount,
  parseStatementDate,
  parseTextTransactionsDeterministic,
} from '../src/services/statement/parsers.js';

test('parseStatementDate handles Indian and ISO formats and rejects invalid dates', () => {
  assert.equal(parseStatementDate('05/03/2026'), '2026-03-05');
  assert.equal(parseStatementDate('05-Mar-26'), '2026-03-05');
  assert.equal(parseStatementDate('14 Feb 2025'), '2025-02-14');
  assert.equal(parseStatementDate('2026-01-31'), '2026-01-31');
  assert.equal(parseStatementDate('31/02/2025'), null);
  assert.equal(parseStatementDate('not-a-date'), null);
});

test('parseStatementAmount handles Indian lakh commas, currency symbols, and Dr/Cr suffixes', () => {
  assert.deepEqual(parseStatementAmount('1,25,450.50'), {
    amount: 125450.5,
    directionHint: null,
  });
  assert.deepEqual(parseStatementAmount('₹ 2,499.00 Dr'), {
    amount: 2499,
    directionHint: 'debit',
  });
  assert.deepEqual(parseStatementAmount('Rs. 85,000 Cr'), {
    amount: 85000,
    directionHint: 'credit',
  });
  assert.deepEqual(parseStatementAmount('(1,200.25)'), {
    amount: 1200.25,
    directionHint: 'debit',
  });
  assert.equal(parseStatementAmount('0.00'), null);
});

test('isSummaryOrNoiseLine drops opening/closing balances and page headers/footers', () => {
  assert.equal(isSummaryOrNoiseLine('Opening Balance as on 01/03/2026: 45,000.00'), true);
  assert.equal(isSummaryOrNoiseLine('Closing Balance: 1,02,340.00'), true);
  assert.equal(isSummaryOrNoiseLine('Page 2 of 4'), true);
  assert.equal(isSummaryOrNoiseLine('02/03/2026 UPI/SWIGGY/49382910 450.00 Dr 44,550.00'), false);
});

test('parseTextTransactionsDeterministic parses mixed Indian debit/credit columns and balances', () => {
  const pages = [
    [
      'HDFC Bank Statement Account No: XXXXXXXX4821',
      'Statement Period: 01/03/2026 to 31/03/2026',
      'Opening Balance: 50,000.00',
      'Date Narration Amount Balance',
      '01/03/2026 NEFT-ACME TECH-SALARY CREDIT 85,000.00 1,35,000.00',
      '02-Mar-26 UPI/DR/98765432/SWIGGY/swiggy@ybl 480.00 Dr 1,34,520.00',
      '05/03/2026 ATM WDL MUMBAI 2,000.00 1,32,520.00',
      'Closing Balance: 1,32,520.00',
    ].join('\n'),
  ];

  const { meta, transactions } = parseTextTransactionsDeterministic(pages);
  assert.equal(meta.bankName, 'HDFC Bank');
  assert.equal(meta.accountLast4, '4821');
  assert.equal(meta.openingBalance, 50000);
  assert.equal(meta.closingBalance, 132520);
  assert.equal(transactions.length, 3);
  assert.equal(transactions[0].direction, 'credit');
  assert.equal(transactions[0].amount, 85000);
  assert.equal(transactions[1].direction, 'debit');
  assert.equal(transactions[1].amount, 480);
  assert.equal(transactions[2].direction, 'debit');
  assert.equal(transactions[2].amount, 2000);
});

test('categoriseByRules matches Indian merchants and computes deterministic external hashes', () => {
  const categories = new Map([
    ['dining', { id: 'c1', slug: 'dining', type: 'expense' }],
    ['transport', { id: 'c2', slug: 'transport', type: 'expense' }],
    ['subscriptions', { id: 'c3', slug: 'subscriptions', type: 'expense' }],
    ['salary', { id: 'c4', slug: 'salary', type: 'income' }],
    ['other_expense', { id: 'c5', slug: 'other_expense', type: 'expense' }],
  ]);

  const swiggy = categoriseByRules(
    { description: 'UPI/DR/48291029/SWIGGY/swiggy@icici', direction: 'debit' },
    categories
  );
  assert.equal(swiggy.categorySlug, 'dining');
  assert.ok(swiggy.confidence >= 0.9);
  assert.equal(extractMerchant('UPI/DR/48291029/SWIGGY/swiggy@icici'), 'Swiggy');

  const uber = categoriseByRules({ description: 'UBER INDIA SYSTEMS PVT', direction: 'debit' }, categories);
  assert.equal(uber.categorySlug, 'transport');

  const netflix = categoriseByRules({ description: 'NETFLIX.COM MUMBAI', direction: 'debit' }, categories);
  assert.equal(netflix.categorySlug, 'subscriptions');

  const salary = categoriseByRules({ description: 'NEFT SALARY CREDIT', direction: 'credit' }, categories);
  assert.equal(salary.categorySlug, 'salary');

  const unknown = categoriseByRules({ description: 'UPI/XYZ TRADERS/9988', direction: 'debit' }, categories);
  assert.equal(unknown.categorySlug, 'other_expense');
  assert.ok(unknown.confidence < 0.72);

  const recurring = detectRecurringIndices([
    { merchant: 'Netflix', description: 'NETFLIX', amount: 649, occurredOn: '2026-03-04', categorySlug: 'subscriptions', direction: 'debit' },
    { merchant: 'Local Cafe', description: 'LOCAL CAFE', amount: 220, occurredOn: '2026-02-01', categorySlug: 'dining', direction: 'debit' },
    { merchant: 'Local Cafe', description: 'LOCAL CAFE', amount: 220, occurredOn: '2026-03-02', categorySlug: 'dining', direction: 'debit' },
  ]);
  assert.equal(recurring.has(0), true);
  assert.equal(recurring.has(1), true);
  assert.equal(recurring.has(2), true);

  const h1 = computeExternalHash({ occurredOn: '2026-03-01', amount: 450, direction: 'debit', description: 'Swiggy' });
  const h2 = computeExternalHash({ occurredOn: '2026-03-01', amount: 450, direction: 'debit', description: 'Swiggy' });
  assert.equal(h1, h2);
});
