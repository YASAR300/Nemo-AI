import {
  Calendar,
  Car,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Minus,
  Plane,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Wallet,
} from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Card, ProgressBar, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_DARK_SECONDARY = '#2D343B';

const ICON_MAP = {
  sparkle: Sparkles,
  sparkles: Sparkles,
  home: Home,
  house: Home,
  shield: ShieldCheck,
  emergency: ShieldCheck,
  laptop: Laptop,
  tech: Laptop,
  car: Car,
  vehicle: Car,
  plane: Plane,
  travel: Plane,
  wallet: Wallet,
  savings: Wallet,
  education: GraduationCap,
  health: HeartPulse,
  target: Target,
};

function GoalBadgeVisual({ icon, color }) {
  const key = String(icon || '').trim().toLowerCase();
  const MappedIcon = ICON_MAP[key];
  if (MappedIcon) {
    return <MappedIcon size={22} color={color} />;
  }
  // If string looks like plain ASCII word (e.g. "custom_icon"), fall back to Target instead of wrapping word text
  if (!key || /^[a-z0-9_-]{3,}$/i.test(key)) {
    return <Target size={22} color={color} />;
  }
  return <Text style={{ fontSize: 22 }}>{icon}</Text>;
}

/**
 * Vault-style goal card featuring a crisp icon/emoji badge, horizontal progress meter
 * with 25/50/75 milestone ticks, monthly pace badge, and light-dark secondary actions.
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
  const accent = isCompleted ? colors.accent : goal.color || colors.brand;
  const remaining = Math.max(0, Number(goal.targetAmount || 0) - Number(goal.currentAmount || 0));

  return (
    <Card
      variant="solid"
      elevation="sm"
      padding={16}
      style={{ borderColor: isCompleted ? colors.accent : colors.border }}
    >
      {/* Header strip */}
      <View style={styles.headerRow}>
        <View style={[styles.emojiBox, { backgroundColor: `${accent}18` }]}>
          <GoalBadgeVisual icon={goal.icon} color={accent} />
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{ fontFamily: fonts.displaySemiBold, fontSize: 16, color: colors.ink }}
          >
            {goal.name}
          </Text>
          <View style={styles.metaRow}>
            {goal.targetDate ? (
              <View style={styles.dateRow}>
                <Calendar size={11} color={colors.inkMuted} />
                <Text variant="caption" color={colors.inkMuted}>
                  {goal.targetDate}
                </Text>
              </View>
            ) : (
              <Text variant="caption" color={colors.inkMuted}>
                Flexible timeline
              </Text>
            )}
          </View>
        </View>

        <Badge
          label={isCompleted ? 'Reached!' : `${pct}%`}
          tone={isCompleted ? 'accent' : 'brand'}
        />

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

      {/* Saved / Target Hero Figures */}
      <View style={styles.amountSplit}>
        <View>
          <Text
            tabular
            style={{ fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink }}
          >
            {formatCurrency(goal.currentAmount, { currency })}
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            of {formatCurrency(goal.targetAmount, { currency })} target
          </Text>
        </View>

        <View style={{ alignItems: 'flex-end' }}>
          <Text
            tabular
            style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink }}
          >
            {isCompleted ? 'Complete' : formatCurrency(remaining, { currency, compact: true })}
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            {isCompleted ? 'Target unlocked' : 'still to go'}
          </Text>
        </View>
      </View>

      {/* Full-width animated bar with 25/50/75 milestone ticks */}
      <View style={styles.progressWrap}>
        <ProgressBar progress={goal.progress} height={9} color={accent} />
        <View style={styles.ticksOverlay} pointerEvents="none">
          <View style={[styles.tickMark, { left: '25%' }]} />
          <View style={[styles.tickMark, { left: '50%' }]} />
          <View style={[styles.tickMark, { left: '75%' }]} />
        </View>
      </View>

      {!isCompleted && goal.monthlyNeeded !== null && goal.monthlyNeeded > 0 ? (
        <View style={[styles.pacePill, { backgroundColor: colors.surfaceMuted }]}>
          <Sparkles size={12} color={goal.onTrack ? colors.success : colors.warning} />
          <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.ink }}>
            Needs{' '}
            <Text style={{ fontFamily: fonts.bodyBold }}>
              {formatCurrency(goal.monthlyNeeded, { currency, compact: true })}/mo
            </Text>{' '}
            to hit target date
          </Text>
        </View>
      ) : null}

      {/* Bottom Action Bar */}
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
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  opacity: goal.currentAmount <= 0 ? 0.5 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Withdraw from ${goal.name}`}
            >
              <Minus size={14} color={colors.ink} strokeWidth={2.5} />
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.ink }}>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  emojiBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trashBtn: {
    padding: 6,
  },
  amountSplit: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  progressWrap: {
    marginTop: 10,
    position: 'relative',
  },
  ticksOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  tickMark: {
    position: 'absolute',
    top: 1,
    bottom: 1,
    width: 1.5,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  pacePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  addMoneyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LIGHT_DARK_SECONDARY,
    borderRadius: 14,
    paddingVertical: 11,
    minHeight: 44,
  },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 11,
    minHeight: 44,
  },
  reachedBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: LIGHT_DARK_SECONDARY,
    borderRadius: 14,
    paddingVertical: 11,
    minHeight: 44,
  },
});
