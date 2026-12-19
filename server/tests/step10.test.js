import test from 'node:test';
import assert from 'node:assert/strict';
import { FINANCIAL_TOOLS_DEFINITIONS, executeFinancialTool } from '../src/services/ai/financialTools.js';
import { buildNemoSystemPrompt, parseAssistantMetadata } from '../src/services/ai/nemoPrompt.js';

test('parseAssistantMetadata extracts expression, suggestions, and strips partial markers', () => {
  const raw =
    'You spent **₹12,400** on Dining (Actual).\n\n[EXPRESSION: worried]\n[SUGGESTIONS: "Cut dining by 10%" | "Show top merchants" | "How much left?"]';
  const parsed = parseAssistantMetadata(raw);
  assert.equal(parsed.expression, 'worried');
  assert.deepEqual(parsed.suggestions, [
    'Cut dining by 10%',
    'Show top merchants',
    'How much left?',
  ]);
  assert.equal(parsed.content.includes('[EXPRESSION:'), false);
  assert.equal(parsed.content.includes('[SUGGESTIONS:'), false);
  assert.ok(parsed.content.includes('₹12,400'));

  const partial = parseAssistantMetadata('Hello\n[SUGGESTIONS: "Half');
  assert.equal(partial.content, 'Hello');
  assert.equal(partial.suggestions.length, 3);
});

test('buildNemoSystemPrompt injects compact snapshot, currency, memories, and safety rules', () => {
  const prompt = buildNemoSystemPrompt({
    user: { fullName: 'Aarav Sharma' },
    fp: {
      personal: { currency: 'INR' },
      computed: {
        monthlyIncome: { amount: 85000 },
        monthlyCommittedExpenses: { amount: 22000 },
        monthlyDebtRepayments: { amount: 5000 },
      },
      savings: { currentSavings: 120000 },
      goals: [{ status: 'active' }],
      challenges: ['Difficulty saving'],
    },
    memories: [{ category: 'goal', content: 'Saving for a bike by December' }],
    summary: 'User checked March rent earlier.',
  });

  assert.ok(prompt.includes('Aarav'));
  assert.ok(prompt.includes('85000'));
  assert.ok(prompt.includes('Saving for a bike by December'));
  assert.ok(prompt.includes('Earlier conversation summary'));
  assert.ok(prompt.includes('Actual'));
  assert.ok(prompt.includes('Estimate'));
});

test('FINANCIAL_TOOLS_DEFINITIONS exposes all 12 tools and validates invalid args safely', async () => {
  assert.equal(FINANCIAL_TOOLS_DEFINITIONS.length, 12);

  const badUnknown = await executeFinancialTool('00000000-0000-0000-0000-000000000000', 'nonexistent_tool', {});
  assert.ok(badUnknown.data.error);

  const badAfford = await executeFinancialTool('00000000-0000-0000-0000-000000000000', 'can_i_afford', {
    amount: -500,
  });
  assert.equal(badAfford.data.error, 'Invalid tool arguments');
});
