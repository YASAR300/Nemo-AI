import {
  Calendar,
  Check,
  HeartHandshake,
  PiggyBank,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
} from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { profileApi } from '@/api';
import { AmountInput, Button, Input, Text, showToast } from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { GOAL_OPTIONS } from './constants';
import { QuickDateSheet } from './QuickDateSheet';

const GOAL_ICONS = {
  'piggy-bank': PiggyBank,
  scissors: Scissors,
  'sliders-horizontal': SlidersHorizontal,
  'trending-down': TrendingDown,
  sparkles: Sparkles,
  'heart-handshake': HeartHandshake,
};

/**
 * Chapter 5: Multi-select goal cards + real savings goal creation for "Save for a major purchase".
 */
export function ChapterGoals({ onNext, returnToReview, currency = 'INR' }) {
  const { colors, fonts, radius } = useTheme();
  const goalsSelected = useOnboardingStore((s) => s.goalsSelected);
  const majorPurchase = useOnboardingStore((s) => s.majorPurchase);
  const setGoalsState = useOnboardingStore((s) => s.setGoalsState);
  const syncMajorPurchaseGoal = useOnboardingStore((s) => s.syncMajorPurchaseGoal);
  const scheduleDraftSync = useOnboardingStore((s) => s.scheduleDraftSync);

  const dateSheetRef = useRef(null);
  const [targetText, setTargetText] = useState(
    majorPurchase?.targetAmount > 0 ? String(Math.round(majorPurchase.targetAmount)) : ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [goalErr, setGoalErr] = useState('');

  const hasMajorPurchase = goalsSelected.includes('major_purchase');

  const toggleGoal = (key) => {
    triggerHaptic('select');
    const exists = goalsSelected.includes(key);
    const next = exists ? goalsSelected.filter((k) => k !== key) : [...goalsSelected, key];
    setGoalsState({ goalsSelected: next });
    profileApi.updateProfile({ goalsSelected: next }).catch(() => {});
  };

  const handleContinue = async () => {
    if (hasMajorPurchase) {
      if (!majorPurchase.name?.trim() || Number(targetText || 0) <= 0) {
        setGoalErr('Tell Nemo what you are saving for and your target amount');
        return;
      }
    }
    setGoalErr('');
    setSubmitting(true);
    try {
      await profileApi.updateProfile({ goalsSelected });
      if (hasMajorPurchase) {
        await syncMajorPurchaseGoal();
      }
      scheduleDraftSync({ goalsDone: true }, returnToReview ? 7 : 5);
      onNext?.();
    } catch (err) {
      showToast.error('Could not save goals', err?.message || 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.grid}>
        {GOAL_OPTIONS.map((goal) => {
          const selected = goalsSelected.includes(goal.key);
          const IconComp = GOAL_ICONS[goal.icon] || Sparkles;

          return (
            <Pressable
              key={goal.key}
              onPress={() => toggleGoal(goal.key)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${goal.title}. ${goal.subtitle}`}
              style={({ pressed }) => [
                styles.goalCard,
                {
                  backgroundColor: selected ? colors.brandSoft : colors.surfaceMuted,
                  borderColor: selected ? colors.brandDark : colors.border,
                  borderRadius: radius.md,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <View style={styles.goalTop}>
                <View style={[styles.iconTile, { backgroundColor: `${goal.color}1C` }]}>
                  <IconComp size={18} color={goal.color} strokeWidth={2.2} />
                </View>
                <View
                  style={[
                    styles.checkBox,
                    {
                      backgroundColor: selected ? colors.brandDark : colors.surface,
                      borderColor: selected ? colors.brandDark : colors.border,
                    },
                  ]}
                >
                  {selected ? <Check size={12} color={colors.white} strokeWidth={3} /> : null}
                </View>
              </View>

              <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold }}>
                {goal.title}
              </Text>
              <Text variant="caption" muted numberOfLines={2}>
                {goal.subtitle}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {hasMajorPurchase ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          style={[
            styles.majorCard,
            {
              backgroundColor: colors.brandSoft,
              borderColor: '#CBE8D6',
              borderRadius: radius.lg,
            },
          ]}
        >
          <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold, color: colors.brandDark }}>
            Major purchase goal details
          </Text>

          <Input
            label="What are you saving for?"
            value={majorPurchase.name}
            onChangeText={(txt) => {
              if (goalErr) setGoalErr('');
              setGoalsState({
                majorPurchase: { ...majorPurchase, name: txt },
              });
            }}
            placeholder="e.g. MacBook Air or Goa Trip"
            error={goalErr && !majorPurchase.name?.trim() ? goalErr : ''}
          />

          <AmountInput
            label="Target amount"
            value={targetText}
            currency={currency}
            onChangeText={(txt) => {
              if (goalErr) setGoalErr('');
              setTargetText(txt);
              setGoalsState({
                majorPurchase: {
                  ...majorPurchase,
                  targetAmount: txt ? Number(txt) || 0 : 0,
                },
              });
            }}
            error={goalErr && Number(targetText || 0) <= 0 ? goalErr : ''}
          />

          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              dateSheetRef.current?.present();
            }}
            accessibilityRole="button"
            accessibilityLabel="Choose target date for major purchase"
            style={[
              styles.dateBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={styles.dateLeft}>
              <Calendar size={16} color={colors.brandDark} />
              <Text variant="bodySmall" style={{ fontFamily: fonts.bodySemiBold }}>
                {majorPurchase.targetDate || 'Target date (optional)'}
              </Text>
            </View>
            <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.brand }}>
              Pick date
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}

      <Button
        title={
          returnToReview
            ? 'Save & Back to Review'
            : goalsSelected.length > 0
              ? 'Continue'
              : 'Skip for now'
        }
        variant={goalsSelected.length > 0 || returnToReview ? 'primary' : 'secondary'}
        size="lg"
        fullWidth
        loading={submitting}
        onPress={handleContinue}
      />

      <QuickDateSheet
        sheetRef={dateSheetRef}
        mode="future"
        value={majorPurchase.targetDate}
        onSelect={(dateStr) => {
          setGoalsState({
            majorPurchase: { ...majorPurchase, targetDate: dateStr },
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalCard: {
    width: '48.5%',
    padding: 12,
    borderWidth: 1.2,
    gap: 6,
  },
  goalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  majorCard: {
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  dateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
