import { ChevronRight, Target } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Card, ProgressRing, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Horizontal goals strip with animated SVG ProgressRings.
 */
export const GoalsCarousel = memo(function GoalsCarousel({
  currency = 'INR',
  goals = [],
  onPressSeePlan,
}) {
  const { colors, fonts, shadows } = useTheme();

  if (!goals.length) return null;

  return (
    <View>
      <View style={styles.sectionHeader}>
        <Text variant="h3">Savings goals</Text>
        <Pressable
          onPress={() => {
            triggerHaptic('tap');
            onPressSeePlan?.();
          }}
          hitSlop={8}
          style={styles.linkBtn}
        >
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.brandDark }}>
            Manage
          </Text>
          <ChevronRight size={14} color={colors.brandDark} />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carouselContent}
      >
        {goals.map((g) => {
          const pct = Math.round(Number(g.progress || 0) * 100);
          const ringColor = g.color || colors.brand;
          return (
            <Card
              key={g.id}
              variant="solid"
              elevation="sm"
              padding={14}
              style={[
                styles.card,
                {
                  borderColor: colors.border,
                  borderWidth: 1,
                  backgroundColor: colors.surface,
                  ...shadows.sm,
                },
              ]}
            >
              <View style={styles.row}>
                <ProgressRing
                  progress={g.progress}
                  size={58}
                  strokeWidth={6}
                  color={ringColor}
                >
                  <Text
                    style={{
                      fontFamily: fonts.bodyBold,
                      fontSize: 12,
                      color: colors.ink,
                    }}
                  >
                    {pct}%
                  </Text>
                </ProgressRing>

                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.titleRow}>
                    <Target size={13} color={ringColor} />
                    <Text variant="label" numberOfLines={1} style={{ flex: 1 }}>
                      {g.name}
                    </Text>
                  </View>

                  <Text
                    style={{
                      fontFamily: fonts.bodyBold,
                      fontSize: 14.5,
                      color: colors.ink,
                      fontVariant: ['tabular-nums'],
                      marginTop: 4,
                    }}
                  >
                    {formatCurrency(g.currentAmount, currency, { compact: true })}
                  </Text>
                  <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                    of {formatCurrency(g.targetAmount, currency, { compact: true })}
                    {g.targetDate ? ` · ${g.targetDate.slice(0, 7)}` : ''}
                  </Text>
                </View>
              </View>
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  carouselContent: {
    gap: 12,
    paddingVertical: 4,
    paddingRight: 8,
  },
  card: {
    width: 224,
    borderRadius: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
