import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarClock, Info } from 'lucide-react-native';
import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { AnimatedNumber, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { BasisBadge } from './BasisBadge';

/**
 * Hero card in Nemo's signature light-black palette showing Safe-to-Spend,
 * per-day allowance, days left, and segmented cashflow bar.
 */
export const SafeToSpendHero = memo(function SafeToSpendHero({
  currency = 'INR',
  safeToSpend,
  safeToSpendPerDay,
  availableBalance,
  income,
  expenses,
  daysLeft = 0,
  onOpenLegend,
}) {
  const { colors, fonts, radius } = useTheme();
  const reducedMotion = useReducedMotion();

  const drift = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion) return;
    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4800, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 4800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [drift, reducedMotion]);

  const blob1Center = useDerivedValue(() => vec(255 + drift.value * 24, 34 - drift.value * 10));
  const blob2Center = useDerivedValue(() => vec(42 - drift.value * 14, 155 + drift.value * 12));

  const safeAmount = Number(safeToSpend?.amount || 0);
  const perDayAmount = Math.round(Number(safeToSpendPerDay?.amount || 0));
  const basis = safeToSpend?.basis || 'estimate';

  const received = Number(income?.received?.amount || 0);
  const expected = Number(income?.expected?.amount || 0);
  const effectiveIncome = Math.max(received > 0 ? received : expected, 1);

  const spent = Number(expenses?.spent?.amount || 0);
  const committed = Number(expenses?.upcomingCommitted?.amount || 0);
  const safePositive = Math.max(0, safeAmount);

  const barDenom = Math.max(effectiveIncome, spent + committed + safePositive, 1);
  const spentPct = Math.min(100, Math.round((spent / barDenom) * 100));
  const committedPct = Math.min(Math.max(0, 100 - spentPct), Math.round((committed / barDenom) * 100));
  const safePct = Math.max(0, 100 - spentPct - committedPct);

  const isNegative = safeAmount < 0;

  return (
    /* Outer view holds crisp shadow only (no overflow: hidden so Android never clips/smears elevation) */
    <View style={[styles.shadowShell, { borderRadius: radius.lg }]}>
      <View style={[styles.clipShell, { borderRadius: radius.lg }]}>
        <LinearGradient
          colors={['#262B30', '#1E2226', '#16191D']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          {/* Lightweight Skia ambient glow blobs */}
          <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Circle c={blob1Center} r={112}>
              <RadialGradient
                c={blob1Center}
                r={112}
                colors={['rgba(63, 166, 107, 0.24)', 'rgba(63, 166, 107, 0)']}
              />
            </Circle>
            <Circle c={blob2Center} r={90}>
              <RadialGradient
                c={blob2Center}
                r={90}
                colors={['rgba(245, 196, 67, 0.14)', 'rgba(245, 196, 67, 0)']}
              />
            </Circle>
          </Canvas>

          {/* Top header row */}
          <View style={styles.topRow}>
            <View style={styles.titleCluster}>
              <Text
                style={{
                  fontFamily: fonts.bodySemiBold,
                  fontSize: 13.5,
                  color: 'rgba(255, 255, 255, 0.84)',
                }}
              >
                Safe to spend
              </Text>
              <BasisBadge basis={basis} inverted compact onPress={onOpenLegend} />
            </View>

            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                onOpenLegend?.();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Explain Actual vs Estimate"
              style={styles.infoBtn}
            >
              <Info size={15} color="rgba(255, 255, 255, 0.85)" />
            </Pressable>
          </View>

          {/* Hero display figure */}
          <View style={styles.amountBlock}>
            <AnimatedNumber
              value={safeAmount}
              currency={currency}
              duration={650}
              color={isNegative ? '#FFD3D1' : '#FFFFFF'}
              style={{ fontSize: 36, lineHeight: 42, letterSpacing: -1 }}
            />
            <View style={styles.subPillRow}>
              <View style={styles.perDayChip}>
                <CalendarClock size={13} color={colors.accent} />
                <Text
                  style={{
                    fontFamily: fonts.bodySemiBold,
                    fontSize: 12,
                    color: '#FFFFFF',
                  }}
                >
                  {daysLeft > 0
                    ? `${formatCurrency(perDayAmount, { currency, decimals: 0 })} / day · ${daysLeft}d left`
                    : `${formatCurrency(Math.max(0, safeAmount), { currency, decimals: 0 })} end-of-month`}
                </Text>
              </View>

              <Text
                style={{
                  fontFamily: fonts.bodyMedium,
                  fontSize: 12,
                  color: 'rgba(255, 255, 255, 0.72)',
                }}
              >
                Net cash: {formatCurrency(Number(availableBalance?.amount || 0), { currency })}
              </Text>
            </View>
          </View>

          {/* Thin segmented allocation bar */}
          <View style={styles.barSection}>
            <View style={styles.track}>
              {spentPct > 0 ? (
                <View style={[styles.segSpent, { width: `${spentPct}%`, backgroundColor: '#5EE396' }]} />
              ) : null}
              {committedPct > 0 ? (
                <View style={[styles.segCommitted, { width: `${committedPct}%`, backgroundColor: colors.accent }]} />
              ) : null}
              {safePct > 0 ? (
                <View style={[styles.segSafe, { width: `${safePct}%`, backgroundColor: 'rgba(255,255,255,0.2)' }]} />
              ) : null}
            </View>

            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#5EE396' }]} />
                <Text style={[styles.legendText, { fontFamily: fonts.bodyMedium }]}>
                  Spent {formatCurrency(spent, { currency, compact: true })}
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
                <Text style={[styles.legendText, { fontFamily: fonts.bodyMedium }]}>
                  Committed {formatCurrency(committed, { currency, compact: true })}
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: 'rgba(255,255,255,0.5)' }]} />
                <Text style={[styles.legendText, { fontFamily: fonts.bodyMedium }]}>
                  Income {formatCurrency(received > 0 ? received : expected, { currency, compact: true })}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  shadowShell: {
    backgroundColor: '#1E2226',
    shadowColor: '#16191D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  clipShell: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  gradient: {
    padding: 20,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountBlock: {
    marginTop: 10,
  },
  subPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  perDayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  barSection: {
    marginTop: 16,
  },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  segSpent: {
    height: '100%',
    borderRadius: 999,
  },
  segCommitted: {
    height: '100%',
    borderRadius: 999,
  },
  segSafe: {
    height: '100%',
    borderRadius: 999,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
  },
});
