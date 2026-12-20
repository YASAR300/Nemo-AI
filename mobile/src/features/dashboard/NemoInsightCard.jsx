import { ArrowUpRight } from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Nemo } from '@/components/nemo';
import { Card, Text, showToast } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_BLACK = '#22272B';

/**
 * Living Nemo card cycling through top insights; expression reflects financial health.
 * Tapping navigates straight to Nemo AI chat pre-seeded with the active insight.
 */
export const NemoInsightCard = memo(function NemoInsightCard({ insights = [], safeToSpend = 0, onAskInsight }) {
  const { colors, fonts } = useTheme();
  const topInsights = insights.slice(0, 4);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [topInsights.length]);

  useEffect(() => {
    if (topInsights.length <= 1) return undefined;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % topInsights.length);
    }, 6200);
    return () => clearInterval(timer);
  }, [topInsights.length]);

  const active = topInsights[idx] || {
    title: safeToSpend >= 0 ? 'Looking steady this month' : 'Let us rebalance together',
    body:
      safeToSpend >= 0
        ? 'Tap me anytime to check if a purchase fits your monthly plan.'
        : 'Upcoming commitments exceed expected room — ask me where to trim.',
    nemoExpression: safeToSpend >= 0 ? 'happy' : 'worried',
  };

  const severityTone =
    active.severity === 'alert'
      ? colors.danger
      : active.severity === 'warning'
        ? colors.warning
        : active.severity === 'positive'
          ? colors.brand
          : LIGHT_BLACK;

  const mood =
    active.nemoExpression === 'worried'
      ? 'worried'
      : active.nemoExpression === 'celebrating'
        ? 'celebrate'
        : 'idle';

  return (
    <Pressable
      onPress={() => {
        triggerHaptic('tap');
        onAskInsight?.(active);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Nemo insight: ${active.title}. Tap to ask Nemo.`}
    >
      <Card variant="solid" elevation="sm" padding={14}>
        <View style={styles.row}>
          <View style={[styles.nemoWrap, { backgroundColor: colors.brandSoft }]}>
            <Nemo
              expression={active.nemoExpression || 'happy'}
              size={60}
              mood={mood}
              showShadow={false}
              interactive
              onEasterEgg={() =>
                showToast.success('Lucky coin shower!', 'Nemo did a celebratory spin for you.')
              }
            />
          </View>

          <View style={styles.bubbleCol}>
            <Animated.View key={active.id || String(idx)} entering={FadeInDown.duration(220)}>
              <View style={styles.titleRow}>
                <View style={[styles.toneDot, { backgroundColor: severityTone }]} />
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    fontFamily: fonts.bodyBold,
                    fontSize: 13.5,
                    color: LIGHT_BLACK,
                  }}
                >
                  {active.title}
                </Text>
                <View style={[styles.arrowPill, { backgroundColor: colors.surfaceMuted }]}>
                  <ArrowUpRight size={13} color={LIGHT_BLACK} />
                </View>
              </View>

              <Text
                variant="bodySmall"
                color={colors.inkMuted}
                numberOfLines={3}
                style={{ marginTop: 4, lineHeight: 18.5 }}
              >
                {active.body}
              </Text>
            </Animated.View>

            <View style={styles.footerRow}>
              {topInsights.length > 1 ? (
                <View style={styles.dotsRow}>
                  {topInsights.map((item, i) => (
                    <Pressable
                      key={item.id || String(i)}
                      onPress={(e) => {
                        e.stopPropagation();
                        triggerHaptic('select');
                        setIdx(i);
                      }}
                      hitSlop={6}
                      style={[
                        styles.dot,
                        {
                          width: i === idx ? 16 : 6,
                          backgroundColor: i === idx ? LIGHT_BLACK : colors.border,
                        },
                      ]}
                    />
                  ))}
                </View>
              ) : (
                <View />
              )}

              <Text
                style={{
                  fontFamily: fonts.bodySemiBold,
                  fontSize: 11,
                  color: LIGHT_BLACK,
                }}
              >
                Tap to ask Nemo →
              </Text>
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nemoWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bubbleCol: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toneDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  arrowPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    height: 5,
    borderRadius: 3,
  },
});
