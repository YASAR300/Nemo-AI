import { ArrowUpRight } from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { Nemo } from '@/components/nemo';
import { Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Living Nemo card cycling through top insights; expression reflects financial health.
 * Tapping navigates straight to Nemo AI chat pre-seeded with the active insight.
 */
export const NemoInsightCard = memo(function NemoInsightCard({ insights = [], safeToSpend = 0, onAskInsight }) {
  const { colors, fonts, shadows } = useTheme();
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
          : colors.brandDark;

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
      <Card
        variant="solid"
        elevation="sm"
        padding={14}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          ...shadows.sm,
        }}
      >
        <View style={styles.row}>
          <View style={[styles.nemoWrap, { backgroundColor: colors.brandSoft }]}>
            <Nemo
              expression={active.nemoExpression || 'happy'}
              size={64}
              mood={mood}
              showShadow={false}
              interactive={false}
            />
          </View>

          <View style={styles.bubbleCol}>
            <Animated.View
              key={active.id || String(idx)}
              entering={FadeInDown.duration(220)}
              exiting={FadeOutUp.duration(160)}
            >
              <View style={styles.titleRow}>
                <View style={[styles.toneDot, { backgroundColor: severityTone }]} />
                <Text
                  variant="label"
                  numberOfLines={1}
                  style={{ flex: 1, fontFamily: fonts.bodyBold, color: colors.ink }}
                >
                  {active.title}
                </Text>
                <ArrowUpRight size={15} color={colors.brandDark} />
              </View>

              <Text
                variant="bodySmall"
                color={colors.inkMuted}
                numberOfLines={2}
                style={{ marginTop: 3, lineHeight: 18 }}
              >
                {active.body}
              </Text>
            </Animated.View>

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
                        backgroundColor: i === idx ? colors.brandDark : colors.border,
                      },
                    ]}
                  />
                ))}
                <Text
                  style={{
                    fontFamily: fonts.bodyMedium,
                    fontSize: 10.5,
                    color: colors.brandDark,
                    marginLeft: 'auto',
                  }}
                >
                  Tap to chat
                </Text>
              </View>
            ) : null}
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
    width: 68,
    height: 68,
    borderRadius: 20,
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
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  dot: {
    height: 5,
    borderRadius: 3,
  },
});
