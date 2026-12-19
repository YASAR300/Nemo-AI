import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractOnboardingFactsDeterministic,
  parseSpokenAmount,
} from '../src/services/voice/voiceNlu.js';

test('parseSpokenAmount handles Indian, English, and Hinglish numbers accurately', () => {
  assert.equal(parseSpokenAmount('60k'), 60000);
  assert.equal(parseSpokenAmount('1.2 lakh'), 120000);
  assert.equal(parseSpokenAmount('1.5 crore'), 15000000);
  assert.equal(parseSpokenAmount('sixty thousand'), 60000);
  assert.equal(parseSpokenAmount('ek lakh'), 100000);
  assert.equal(parseSpokenAmount('dedh lakh'), 150000);
  assert.equal(parseSpokenAmount('pachas hazaar'), 50000);
  assert.equal(parseSpokenAmount('two lakh fifty thousand'), 250000);
  assert.equal(parseSpokenAmount('not a number'), null);
});

test('extractOnboardingFactsDeterministic parses multi-fact sentences and corrections', () => {
  const multi = extractOnboardingFactsDeterministic({
    transcript: 'I earn 60k, rent is 15k and I pay 5k EMI',
    activeTopic: 'income',
  });
  assert.equal(multi.intent, 'answer');
  assert.equal(multi.extracted.primaryIncome?.amount, 60000);
  assert.equal(multi.extracted.expenseEstimates?.housing, 15000);
  assert.equal(multi.extracted.hasDebt, true);
  assert.equal(multi.extracted.debts?.[0]?.monthlyPayment, 5000);

  const correction = extractOnboardingFactsDeterministic({
    transcript: 'no, make it 16k',
    activeTopic: 'expenses',
    pendingConfirmation: { field: 'expense', categoryKey: 'housing', amount: 15000 },
  });
  assert.equal(correction.intent, 'correction');
  assert.equal(correction.extracted.expenseEstimates?.housing, 16000);

  const about = extractOnboardingFactsDeterministic({
    transcript: 'I am 27 years old and I work as a Product Designer',
    activeTopic: 'about',
  });
  assert.equal(about.extracted.ageRange, '25-34');
  assert.equal(about.extracted.employmentStatus, 'salaried');
  assert.equal(about.extracted.occupation, 'Product Designer');

  const skip = extractOnboardingFactsDeterministic({
    transcript: 'pata nahi skip karo',
    activeTopic: 'savings',
  });
  assert.equal(skip.intent, 'skip');
});
