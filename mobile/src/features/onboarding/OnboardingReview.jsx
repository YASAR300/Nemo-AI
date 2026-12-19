import { Check, Pencil, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { onboardingApi } from '@/api';
import { AnimatedNumber, Badge, Button, Divider, Text, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useNemo } from '@/store/useNemo';
import { computeOnboardingTotals, useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { EMPLOYMENT_OPTIONS, GOAL_OPTIONS } from './constants';

function SnapshotRow({ label, amount, currency, highlightColor }) {
  const { fonts } = useTheme();
  return (
    <View style={styles.snapRow}>
      <View style={styles.snapLeft}>
        <Text variant="bodySmall" muted>
          {label}
        </Text>
        <Badge label="Estimate" tone="neutral" />
      </View>
      <AnimatedNumber
        value={amount}
        currency={currency}
        variant="h3"
        color={highlightColor}
        style={{ fontFamily: fonts.displaySemiBold }}
      />
    </View>
  );
}

function SummarySectionCard({ title, summary, chapterIndex, onEdit }) {
  const { colors, fonts, radius } = useTheme();
  return (
    <Pressable
      onPress={() => {
        triggerHaptic('tap');
        onEdit(chapterIndex);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${title}. Current: ${summary}`}
      style={({ pressed }) => [
        styles.summaryCard,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.border,
          borderRadius: radius.md,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.summaryText}>
        <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.inkMuted }}>
          {title}
        </Text>
        <Text variant="bodySmall" style={{ fontFamily: fonts.bodySemiBold }} numberOfLines={2}>
          {summary}
        </Text>
      </View>
      <View style={[styles.editChip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pencil size={12} color={colors.brandDark} />
        <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brandDark }}>
          Edit
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * Onboarding Review dashboard: live financial snapshot with Estimate tags,
 * editable summary cards per chapter, and Finish CTA creating the starter budget.
 */
export function OnboardingReview({ onEditChapter, currency = 'INR' }) {
  const { colors, fonts, radius } = useTheme();
  const state = useOnboardingStore();
  const setProfile = useAuthStore((s) => s.setProfile);
  const refreshMe = useAuthStore((s) => s.refreshMe);
  const reactNemo = useNemo((s) => s.react);

  const [finishing, setFinishing] = useState(false);

  const totals = computeOnboardingTotals(state);
  const isTight =
    totals.leftover <= 0 ||
    (totals.monthlyIncome > 0 && totals.leftover < totals.monthlyIncome * 0.1);

  const empLabel =
    EMPLOYMENT_OPTIONS.find((e) => e.value === state.employmentStatus)?.label || 'Not specified';

  const goalNames = (state.goalsSelected || []).map(
    (key) => GOAL_OPTIONS.find((g) => g.key === key)?.title || key
  );

  const handleFinish = async () => {
    setFinishing(true);
    try {
      const data = await onboardingApi.complete({
        mode: 'manual',
        profile: {
          name: state.name?.trim() || undefined,
          ageRange: state.ageRange || null,
          employmentStatus: state.employmentStatus || null,
          occupation: state.occupation?.trim() || null,
          currentSavings: Number(state.currentSavings || 0),
          goalsSelected: state.goalsSelected || [],
          challenges: state.challenges || [],
        },
        expenseEstimates: state.expenseEstimates || {},
        majorPurchase:
          state.goalsSelected.includes('major_purchase') &&
          state.majorPurchase?.name?.trim() &&
          Number(state.majorPurchase?.targetAmount) > 0
            ? {
                name: state.majorPurchase.name.trim(),
                targetAmount: Number(state.majorPurchase.targetAmount),
                targetDate: state.majorPurchase.targetDate || null,
              }
            : null,
      });

      triggerHaptic('success');
      await refreshMe().catch(() => {
        if (data?.profile) setProfile(data.profile);
      });
      if (data?.profile) {
        setProfile(data.profile);
      }

      const budgetMsg =
        data?.starterBudget?.strategy === '50_30_20_fallback'
          ? 'Built a balanced 50/30/20 starter budget from your paycheck.'
          : 'Built your starter monthly budget from your expense estimates.';

      reactNemo({
        mood: 'celebrate',
        badge: 'PLAN UNLOCKED',
        title: 'You are all set!',
        subtitle: budgetMsg,
        ctaLabel: 'Explore Nemo AI',
        duration: 2800,
      });
    } catch (err) {
      showToast.error('Could not finish setup', err?.message || 'Please try again.');
    } finally {
      setFinishing(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Live Snapshot Card */}
      <View
        style={[
          styles.snapshotCard,
          {
            backgroundColor: isTight ? colors.warningSoft : colors.brandSoft,
            borderColor: isTight ? '#F8D49A' : '#CBE8D6',
            borderRadius: radius.lg,
          },
        ]}
      >
        <View style={styles.snapshotTop}>
          <Text variant="label" style={{ color: isTight ? '#945B0A' : colors.brandDark }}>
            YOUR MONTHLY SNAPSHOT
          </Text>
          <Badge label="All numbers estimated" tone={isTight ? 'warning' : 'brand'} />
        </View>

        <View style={{ gap: 10 }}>
          <SnapshotRow label="Monthly income" amount={totals.monthlyIncome} currency={currency} />
          <SnapshotRow
            label="Estimated expenses"
            amount={totals.estimatedExpenses}
            currency={currency}
          />
          <SnapshotRow
            label="Debt repayments"
            amount={totals.monthlyDebtPayments}
            currency={currency}
          />
          <Divider />
          <SnapshotRow
            label="Monthly leftover"
            amount={totals.leftover}
            currency={currency}
            highlightColor={totals.leftover >= 0 ? colors.brandDark : colors.danger}
          />
        </View>
      </View>

      {/* Editable Chapter Summary Cards */}
      <View style={styles.section}>
        <Text variant="label" muted>
          Tap any section to edit before finishing
        </Text>

        <SummarySectionCard
          title="1. About you"
          summary={`${state.name || 'Friend'} • ${empLabel}${state.occupation ? ` (${state.occupation})` : ''}`}
          chapterIndex={0}
          onEdit={onEditChapter}
        />

        <SummarySectionCard
          title="2. Income"
          summary={`${formatCurrency(totals.monthlyIncome, { currency })}/mo (${1 + (state.extraIncomes?.length || 0)} source${state.extraIncomes?.length ? 's' : ''})`}
          chapterIndex={1}
          onEdit={onEditChapter}
        />

        <SummarySectionCard
          title="3. Monthly expenses"
          summary={`${formatCurrency(totals.estimatedExpenses, { currency })}/mo across ${Object.values(state.expenseEstimates || {}).filter((e) => e?.amount > 0).length} categories`}
          chapterIndex={2}
          onEdit={onEditChapter}
        />

        <SummarySectionCard
          title="4. Savings & commitments"
          summary={`Savings ${formatCurrency(state.currentSavings, { currency })} • ${state.debts.length} debt(s) • ${state.commitments.length} commitment(s)`}
          chapterIndex={3}
          onEdit={onEditChapter}
        />

        <SummarySectionCard
          title="5. Goals"
          summary={goalNames.length > 0 ? goalNames.join(', ') : 'No specific goals chosen yet'}
          chapterIndex={4}
          onEdit={onEditChapter}
        />

        <SummarySectionCard
          title="6. Challenges"
          summary={
            state.challenges.length > 0
              ? state.challenges.join(', ')
              : 'No hurdles selected (optional)'
          }
          chapterIndex={5}
          onEdit={onEditChapter}
        />

        <SummarySectionCard
          title="7. Bank statement"
          summary={
            state.statementStatus === 'uploaded'
              ? 'Statement linked'
              : 'Skipped for now — can upload anytime'
          }
          chapterIndex={6}
          onEdit={onEditChapter}
        />
      </View>

      <Button
        title="Finish & Build My Plan"
        size="lg"
        fullWidth
        loading={finishing}
        leftIcon={<Sparkles size={18} color={colors.white} />}
        rightIcon={<Check size={18} color={colors.white} />}
        onPress={handleFinish}
        accessibilityLabel="Finish onboarding and build starter budget"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  snapshotCard: {
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  snapshotTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  snapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  snapLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  section: {
    gap: 8,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  summaryText: {
    flex: 1,
    gap: 2,
  },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});
