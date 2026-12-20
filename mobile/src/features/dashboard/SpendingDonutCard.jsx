import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';
import { Card, CategoryIcon, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { getCategoryMeta } from '@/utils/categories';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';
import { BasisBadge } from './BasisBadge';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const DONUT_SIZE = 200;
const CENTER = DONUT_SIZE / 2;
const RADIUS = 74;
const STROKE_BASE = 20;
const STROKE_SELECTED = 24;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function DonutSlice({ seg, index, isSelected, hasMultiple, sweep, onSelect }) {
  const gap = hasMultiple ? Math.min(3, seg.arcLen * 0.25) : 0;
  const targetVisible = Math.max(hasMultiple ? 2 : 0, seg.arcLen - gap);
  const animatedProps = useAnimatedProps(() => {
    const visibleLength = targetVisible * sweep.value;
    return {
      strokeDashoffset: CIRCUMFERENCE - visibleLength,
    };
  }, [targetVisible]);

  const rotationDeg = -90 + ((seg.startOffset + gap / 2) / CIRCUMFERENCE) * 360;

  return (
    <G rotation={rotationDeg} originX={CENTER} originY={CENTER}>
      <AnimatedCircle
        cx={CENTER}
        cy={CENTER}
        r={RADIUS}
        fill="none"
        stroke={seg.color}
        strokeWidth={isSelected ? STROKE_SELECTED : STROKE_BASE}
        strokeLinecap="butt"
        strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
        animatedProps={animatedProps}
        opacity={isSelected ? 1 : 0.86}
        onPress={() => onSelect(index)}
      />
    </G>
  );
}

/**
 * Animated SVG + Reanimated spending breakdown donut with interactive segment selection.
 */
export const SpendingDonutCard = memo(function SpendingDonutCard({
  currency = 'INR',
  categoryBreakdown = [],
  totalSpent = 0,
  onOpenLegend,
}) {
  const { colors, fonts, spacing } = useTheme();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const sweep = useSharedValue(0);

  const visibleCats = categoryBreakdown.slice(0, 6);
  const otherCats = categoryBreakdown.slice(6);
  const merged = [...visibleCats];
  if (otherCats.length > 0) {
    const otherAmt = otherCats.reduce((s, c) => s + Number(c.amount || 0), 0);
    const otherPrev = otherCats.reduce((s, c) => s + Number(c.prevAmount || 0), 0);
    const otherShare = totalSpent > 0 ? Math.round((otherAmt / totalSpent) * 1000) / 10 : 0;
    merged.push({
      categoryId: 'other-grouped',
      slug: 'other_expense',
      name: 'More categories',
      color: '#64748B',
      amount: otherAmt,
      prevAmount: otherPrev,
      deltaPct: otherPrev > 0 ? Math.round(((otherAmt - otherPrev) / otherPrev) * 100) : null,
      share: otherShare,
      basis: 'actual',
    });
  }

  useEffect(() => {
    setSelectedIndex(0);
    sweep.value = 0;
    sweep.value = withTiming(1, { duration: 720, easing: Easing.out(Easing.cubic) });
  }, [totalSpent, categoryBreakdown.length, sweep]);

  const totalForArcs = merged.reduce((sum, item) => sum + Number(item.amount || 0), 0) || 1;
  let runningOffset = 0;
  const segments = merged.map((item) => {
    const meta = getCategoryMeta(item.slug);
    const ratio = Number(item.amount || 0) / totalForArcs;
    const arcLen = ratio * CIRCUMFERENCE;
    const seg = {
      ...item,
      color: item.color || meta.color,
      arcLen,
      startOffset: runningOffset,
    };
    runningOffset += arcLen;
    return seg;
  });

  const activeSeg = segments[selectedIndex] || segments[0];

  const handleSelect = (idx) => {
    triggerHaptic('select');
    setSelectedIndex(idx);
  };

  return (
    <Card variant="solid" elevation="sm" padding={18}>
      <View style={styles.headerRow}>
        <View>
          <Text variant="h3">Spending breakdown</Text>
          <Text variant="caption" color={colors.inkMuted}>
            Tap any slice to inspect
          </Text>
        </View>
        <BasisBadge basis="actual" compact onPress={onOpenLegend} />
      </View>

      {segments.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text variant="bodySmall" color={colors.inkMuted} style={{ textAlign: 'center' }}>
            No expenses recorded for this month yet. Upload a statement or log an expense to see your category mix.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.donutStage}>
            <Svg width={DONUT_SIZE} height={DONUT_SIZE}>
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={colors.surfaceMuted}
                strokeWidth={STROKE_BASE}
              />
              <G>
                {segments.map((seg, idx) => (
                  <DonutSlice
                    key={seg.categoryId || seg.slug || String(idx)}
                    seg={seg}
                    index={idx}
                    isSelected={idx === selectedIndex}
                    hasMultiple={segments.length > 1}
                    sweep={sweep}
                    onSelect={handleSelect}
                  />
                ))}
              </G>
            </Svg>

            <View pointerEvents="none" style={styles.centerOverlay}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: fonts.bodySemiBold,
                  fontSize: 11.5,
                  color: colors.inkMuted,
                  maxWidth: 108,
                  textAlign: 'center',
                }}
              >
                {activeSeg?.name}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: fonts.displayBold,
                  fontSize: 19,
                  color: '#16191D',
                  fontVariant: ['tabular-nums'],
                  marginTop: 2,
                }}
              >
                {formatCurrency(activeSeg?.amount || 0, { currency, compact: true })}
              </Text>
              <Text
                style={{
                  fontFamily: fonts.bodyBold,
                  fontSize: 11.5,
                  color: activeSeg?.color || '#22272B',
                  marginTop: 1,
                }}
              >
                {activeSeg?.share || 0}% of spend
              </Text>
            </View>
          </View>

          <View style={[styles.legendList, { marginTop: spacing.xs }]}>
            {segments.map((seg, idx) => {
              const selected = idx === selectedIndex;
              const deltaPct = seg.deltaPct;
              const deltaUp = typeof deltaPct === 'number' && deltaPct > 0;
              const deltaDown = typeof deltaPct === 'number' && deltaPct < 0;

              return (
                <Pressable
                  key={seg.categoryId || seg.slug || String(idx)}
                  onPress={() => handleSelect(idx)}
                  style={[
                    styles.legendRow,
                    selected && {
                      backgroundColor: colors.surfaceMuted,
                      borderRadius: 14,
                    },
                  ]}
                >
                  <CategoryIcon slug={seg.slug} color={seg.color} size={34} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontFamily: fonts.bodySemiBold, fontSize: 13.5, color: colors.ink }}
                    >
                      {seg.name}
                    </Text>
                    <View style={styles.subMetaRow}>
                      <Text variant="caption" color={colors.inkMuted}>
                        {seg.share}%
                      </Text>
                      {typeof deltaPct === 'number' && deltaPct !== 0 ? (
                        <Text
                          style={{
                            fontFamily: fonts.bodySemiBold,
                            fontSize: 10.5,
                            color: deltaUp ? colors.danger : deltaDown ? colors.success : colors.inkMuted,
                          }}
                        >
                          {deltaUp ? `+${deltaPct}%` : `${deltaPct}%`} vs last mo
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <Text
                    style={{
                      fontFamily: fonts.bodyBold,
                      fontSize: 14,
                      color: '#16191D',
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {formatCurrency(seg.amount, { currency })}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Card>
  );
});

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyBox: {
    paddingVertical: 24,
    paddingHorizontal: 10,
  },
  donutStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
    position: 'relative',
  },
  centerOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: 112,
  },
  legendList: {
    gap: 4,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 1,
  },
});
