import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { FileUp, Mic } from 'lucide-react-native';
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
import { BasisBadge } from '@/features/dashboard/BasisBadge';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Light-black Cashflow Hero card for the Money tab.
 * Shows net monthly cashflow, Money In / Committed / Statements metrics, and instant upload + voice CTAs.
 */
export const MoneyHeroCard = memo(function MoneyHeroCard({
  currency = 'INR',
  netAmount = 0,
  incomeAmount = 0,
  committedAmount = 0,
  statementsCount = 0,
  basis = 'estimate',
  hasActualStatements = false,
  onUploadPress,
  onVoicePress,
}) {
  const { colors, fonts, radius } = useTheme();
  const reducedMotion = useReducedMotion();

  const drift = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion) return;
    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 5200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [drift, reducedMotion]);

  const blob1 = useDerivedValue(() => vec(260 + drift.value * 20, 30 - drift.value * 10));
  const blob2 = useDerivedValue(() => vec(45 - drift.value * 12, 165 + drift.value * 10));

  return (
    <View style={[styles.shadowShell, { borderRadius: radius.lg }]}>
      <View style={[styles.clipShell, { borderRadius: radius.lg }]}>
        <LinearGradient
          colors={['#262B30', '#1E2226', '#16191D']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Circle c={blob1} r={108}>
              <RadialGradient
                c={blob1}
                r={108}
                colors={['rgba(63, 166, 107, 0.25)', 'rgba(63, 166, 107, 0)']}
              />
            </Circle>
            <Circle c={blob2} r={88}>
              <RadialGradient
                c={blob2}
                r={88}
                colors={['rgba(245, 196, 67, 0.14)', 'rgba(245, 196, 67, 0)']}
              />
            </Circle>
          </Canvas>

          {/* Header row */}
          <View style={styles.topRow}>
            <Text
              style={{
                fontFamily: fonts.bodySemiBold,
                fontSize: 13.5,
                color: 'rgba(255, 255, 255, 0.82)',
              }}
            >
              {hasActualStatements ? 'Monthly net cashflow' : 'Estimated monthly cushion'}
            </Text>
            <BasisBadge basis={basis} inverted compact />
          </View>

          {/* Big animated net figure */}
          <AnimatedNumber
            value={netAmount}
            currency={currency}
            showSign={hasActualStatements}
            duration={600}
            color={netAmount < 0 ? '#FFD3D1' : '#FFFFFF'}
            style={{ fontSize: 34, lineHeight: 40, letterSpacing: -0.9, marginTop: 8 }}
          />
          <Text
            style={{
              fontFamily: fonts.bodyMedium,
              fontSize: 12,
              color: 'rgba(255, 255, 255, 0.68)',
              marginTop: 4,
            }}
          >
            {hasActualStatements
              ? 'Income minus expenses from verified cashflow'
              : 'Income minus recurring bills & EMIs'}
          </Text>

          {/* 3 dark glass stat tiles */}
          <View style={styles.metricsStrip}>
            <View style={styles.metricCell}>
              <Text style={[styles.metricLabel, { fontFamily: fonts.bodyMedium }]}>Money in</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.metricVal, { fontFamily: fonts.displaySemiBold, color: '#5EE396' }]}
              >
                {formatCurrency(incomeAmount, { currency, compact: true })}
              </Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCell}>
              <Text style={[styles.metricLabel, { fontFamily: fonts.bodyMedium }]}>Committed</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.metricVal, { fontFamily: fonts.displaySemiBold, color: colors.accent }]}
              >
                {formatCurrency(committedAmount, { currency, compact: true })}
              </Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCell}>
              <Text style={[styles.metricLabel, { fontFamily: fonts.bodyMedium }]}>Statements</Text>
              <Text
                numberOfLines={1}
                style={[styles.metricVal, { fontFamily: fonts.displaySemiBold, color: '#FFFFFF' }]}
              >
                {statementsCount} {statementsCount === 1 ? 'PDF' : 'PDFs'}
              </Text>
            </View>
          </View>

          {/* Hero primary actions */}
          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                onUploadPress?.();
              }}
              style={styles.primaryHeroBtn}
              accessibilityRole="button"
              accessibilityLabel="Upload Statement PDF"
            >
              <FileUp size={16} color="#16191D" strokeWidth={2.3} />
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#16191D' }}>
                Import PDF
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                onVoicePress?.();
              }}
              style={styles.secondaryHeroBtn}
              accessibilityRole="button"
              accessibilityLabel="Update income or bills by voice"
            >
              <Mic size={15} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 13, color: '#FFFFFF' }}>
                Voice update
              </Text>
            </Pressable>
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
    gap: 8,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 10,
    marginTop: 16,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  metricDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  metricLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.68)',
  },
  metricVal: {
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  primaryHeroBtn: {
    flex: 1.2,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryHeroBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
