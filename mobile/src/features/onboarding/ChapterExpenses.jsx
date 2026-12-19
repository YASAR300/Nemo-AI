import { Check } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AnimatedNumber, Badge, Button, CategoryIcon, Text } from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { EXPENSE_CATEGORIES } from './constants';
import { ExpenseSliderSheet } from './ExpenseSliderSheet';

/**
 * Chapter 3: Monthly Expenses — category card grid with live total + slider/subscriptions sheet.
 */
export function ChapterExpenses({ onNext, returnToReview, currency = 'INR' }) {
  const { colors, fonts, radius } = useTheme();
  const expenseEstimates = useOnboardingStore((s) => s.expenseEstimates);
  const subscriptions = useOnboardingStore((s) => s.subscriptions);
  const setExpenseCategory = useOnboardingStore((s) => s.setExpenseCategory);
  const upsertSubscriptionItem = useOnboardingStore((s) => s.upsertSubscriptionItem);
  const removeSubscriptionItem = useOnboardingStore((s) => s.removeSubscriptionItem);
  const scheduleDraftSync = useOnboardingStore((s) => s.scheduleDraftSync);

  const sheetRef = useRef(null);
  const [activeCategory, setActiveCategory] = useState(null);

  const totalMonthly = Object.values(expenseEstimates || {}).reduce(
    (sum, item) => sum + (item && !item.na ? Number(item.amount || 0) : 0),
    0
  );

  const openCategory = (cat) => {
    triggerHaptic('tap');
    setActiveCategory(cat);
    sheetRef.current?.present();
  };

  const handleContinue = () => {
    scheduleDraftSync({ expensesDone: true }, returnToReview ? 7 : 3);
    onNext?.();
  };

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.totalBanner,
          {
            backgroundColor: colors.brandSoft,
            borderColor: '#CBE8D6',
            borderRadius: radius.lg,
          },
        ]}
      >
        <View style={styles.totalLeft}>
          <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brandDark }}>
            ESTIMATED MONTHLY EXPENSES
          </Text>
          <AnimatedNumber
            value={totalMonthly}
            currency={currency}
            variant="h1"
            color={colors.ink}
            duration={260}
          />
        </View>
        <Badge label="Estimate" tone="brand" />
      </View>

      <View style={styles.grid}>
        {EXPENSE_CATEGORIES.map((cat) => {
          const entry = expenseEstimates[cat.key];
          const isSet = Boolean(entry && (entry.amount > 0 || entry.na));
          const isNA = Boolean(entry?.na);
          const slug = cat.key === 'other' ? 'other_expense' : cat.key;

          return (
            <Pressable
              key={cat.key}
              onPress={() => openCategory(cat)}
              accessibilityRole="button"
              accessibilityLabel={`${cat.label}${entry?.amount ? `, ${entry.amount}` : isNA ? ', Not applicable' : ''}`}
              style={({ pressed }) => [
                styles.catCard,
                {
                  backgroundColor: isSet ? colors.surface : colors.surfaceMuted,
                  borderColor: entry?.amount > 0 ? colors.brandDark : colors.border,
                  borderRadius: radius.md,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={styles.catTop}>
                <CategoryIcon slug={slug} color={cat.color} size={36} />
                {isSet ? (
                  <View
                    style={[
                      styles.doneCircle,
                      {
                        backgroundColor: isNA ? colors.surfaceMuted : colors.brandSoft,
                        borderColor: isNA ? colors.border : colors.brand,
                      },
                    ]}
                  >
                    <Check size={11} color={isNA ? colors.inkMuted : colors.brandDark} strokeWidth={2.8} />
                  </View>
                ) : null}
              </View>

              <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }} numberOfLines={1}>
                {cat.label}
              </Text>

              <Text
                variant="caption"
                tabular
                style={{
                  fontFamily: entry?.amount > 0 ? fonts.bodyBold : fonts.bodyMedium,
                  color: entry?.amount > 0 ? colors.brandDark : colors.inkMuted,
                }}
              >
                {isNA
                  ? 'Not applicable'
                  : entry?.amount > 0
                    ? `${formatCurrency(entry.amount, { currency })}/mo`
                    : cat.key === 'subscriptions' && subscriptions.length > 0
                      ? `${subscriptions.length} selected`
                      : 'Tap to estimate'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Button
        title={returnToReview ? 'Save & Back to Review' : 'Continue'}
        size="lg"
        fullWidth
        onPress={handleContinue}
        accessibilityLabel="Save monthly expenses and continue"
      />

      <ExpenseSliderSheet
        sheetRef={sheetRef}
        category={activeCategory}
        entry={activeCategory ? expenseEstimates[activeCategory.key] : null}
        currency={currency}
        subscriptions={subscriptions}
        onSaveEstimate={setExpenseCategory}
        onUpsertSubscription={upsertSubscriptionItem}
        onRemoveSubscription={removeSubscriptionItem}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  totalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
  },
  totalLeft: {
    gap: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catCard: {
    width: '48.5%',
    padding: 12,
    borderWidth: 1.2,
    gap: 6,
  },
  catTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  doneCircle: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
