import { Calendar, Minus, Plus, Sparkles, Trash2, Trophy } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Card, ProgressRing, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Goal card with animated SVG progress ring, pace metrics, and accessible add/withdraw buttons.
 */
export const GoalCardItem = memo(function GoalCardItem({
  goal,
  currency = 'INR',
  onAddMoney,
  onWithdraw,
  onDelete,
  onCelebrateView,
}) {
  const { colors, fonts } = useTheme();
  const isCompleted = goal.status === 'completed' || Number(goal.progress || 0) >= 1;
  const pct = Math.min(100, Math.round(Number(goal.progress || 0) * 100));
  const ringColor = isCompleted ? colors.accent : goal.color || colors.brand;

  return (
    <Card variant="solid" elevation="sm" padding={16}>
      <View style={styles.topRow}>
        <ProgressRing progress={goal.progress} size={74} strokeWidth={7} color={ringColor}>
          <Text style={{ fontSize: 22 }}>{goal.icon || '🎯'}</Text>
        </ProgressRing>

        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              style={{ flex: 1, fontFamily: fonts.displaySemiBold, fontSize: 16, color: '#16191D' }}
            >
              {goal.name}
            </Text>
            <Pressable
              onPress={() => {
                triggerHaptic('warning');
                onDelete?.(goal);
              }}
              hitSlop={8}
              style={styles.trashBtn}
              accessibilityLabel={`Delete goal ${goal.name}`}
            >
              <Trash2 size={15} color={colors.inkMuted} />
            </Pressable>
          </View>

          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: '#16191D', fontVariant: ['tabular-nums'] }}>
            {formatCurrency(goal.currentAmount, { currency })}{' '}
            <Text style={{ fontFamily: fonts.bodyRegular, fontSize: 13, color: colors.inkMuted }}>
              of {formatCurrency(goal.targetAmount, { currency })}
            </Text>
          </Text>

          <View style={styles.badgesRow}>
            <Badge
              label={isCompleted ? 'Goal reached!' : `${pct}% saved`}
              tone={isCompleted ? 'accent' : 'brand'}
              dot
            />
            {!isCompleted && goal.monthlyNeeded !== null && goal.monthlyNeeded > 0 ? (
              <Badge
                label={`Needs ${formatCurrency(goal.monthlyNeeded, { currency, compact: true })}/mo`}
                tone={goal.onTrack ? 'success' : 'warning'}
              />
            ) : null}
          </View>

          {goal.targetDate ? (
            <View style={styles.dateRow}>
              <Calendar size={12} color={colors.inkMuted} />
              <Text variant="caption" color={colors.inkMuted}>
                Target: {goal.targetDate}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.actionsRow}>
        {isCompleted ? (
          <Pressable
            onPress={() => {
              triggerHaptic('tap');
              onCelebrateView?.(goal);
            }}
            style={styles.reachedBtn}
            accessibilityRole="button"
          >
            <Trophy size={16} color={colors.accent} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#FFFFFF' }}>
              View Goal Reached card
            </Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                onAddMoney?.(goal);
              }}
              style={styles.addMoneyBtn}
              accessibilityRole="button"
              accessibilityLabel={`Add money to ${goal.name}`}
            >
              <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#FFFFFF' }}>
                Add money
              </Text>
            </Pressable>

            <Pressable
              disabled={goal.currentAmount <= 0}
              onPress={() => {
                triggerHaptic('tap');
                onWithdraw?.(goal);
              }}
              style={[
                styles.withdrawBtn,
                { borderColor: colors.border, opacity: goal.currentAmount <= 0 ? 0.45 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Withdraw from ${goal.name}`}
            >
              <Minus size={15} color="#16191D" />
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: '#16191D' }}>
                Withdraw
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trashBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  addMoneyBtn: {
    flex: 1.4,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: '#22272B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  withdrawBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  reachedBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: '#22272B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
