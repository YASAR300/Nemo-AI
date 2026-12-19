import { Image } from 'expo-image';
import { ArrowRight } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { NEMO_ASSETS } from '@/components/nemo/nemoAssets';
import { Badge, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Swipeable insights carousel powered by Nemo's rule-based financial engine.
 */
export const InsightsCarousel = memo(function InsightsCarousel({ insights = [], onPressCta }) {
  const { colors, fonts, shadows } = useTheme();

  if (!insights.length) return null;

  return (
    <View>
      <View style={styles.header}>
        <Text variant="h3">Nemo insights</Text>
        <Badge label={`${insights.length} live`} tone="brand" />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={272}
        contentContainerStyle={styles.carouselContent}
      >
        {insights.map((ins) => {
          const tone =
            ins.severity === 'alert'
              ? 'danger'
              : ins.severity === 'warning'
                ? 'warning'
                : ins.severity === 'positive'
                  ? 'success'
                  : 'brand';

          const accentColor =
            ins.severity === 'alert'
              ? colors.danger
              : ins.severity === 'warning'
                ? colors.warning
                : ins.severity === 'positive'
                  ? colors.success
                  : colors.brandDark;

          const exprAsset = NEMO_ASSETS[ins.nemoExpression] || NEMO_ASSETS.happy;

          return (
            <Card
              key={ins.id}
              variant="solid"
              elevation="sm"
              padding={14}
              style={[
                styles.card,
                {
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderLeftWidth: 4,
                  borderLeftColor: accentColor,
                  backgroundColor: colors.surface,
                  ...shadows.sm,
                },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={[styles.avatarBox, { backgroundColor: colors.brandSoft }]}>
                  <Image source={exprAsset} style={styles.avatarImg} contentFit="contain" />
                </View>
                <Badge
                  label={
                    ins.severity === 'alert'
                      ? 'Heads up'
                      : ins.severity === 'warning'
                        ? 'Watch'
                        : ins.severity === 'positive'
                          ? 'On track'
                          : 'Tip'
                  }
                  tone={tone}
                />
              </View>

              <Text variant="label" numberOfLines={2} style={{ marginTop: 10 }}>
                {ins.title}
              </Text>
              <Text
                variant="bodySmall"
                color={colors.inkMuted}
                numberOfLines={3}
                style={{ marginTop: 4, lineHeight: 18, flex: 1 }}
              >
                {ins.body}
              </Text>

              {ins.cta ? (
                <Pressable
                  onPress={() => {
                    triggerHaptic('tap');
                    onPressCta?.(ins);
                  }}
                  style={[styles.ctaBtn, { backgroundColor: colors.surfaceMuted }]}
                >
                  <Text
                    style={{
                      fontFamily: fonts.bodySemiBold,
                      fontSize: 12,
                      color: colors.brandDark,
                    }}
                  >
                    {ins.cta.label}
                  </Text>
                  <ArrowRight size={13} color={colors.brandDark} />
                </Pressable>
              ) : null}
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  carouselContent: {
    gap: 12,
    paddingVertical: 4,
    paddingRight: 8,
  },
  card: {
    width: 260,
    minHeight: 176,
    borderRadius: 20,
    justifyContent: 'space-between',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 32,
    height: 32,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    marginTop: 12,
    alignSelf: 'flex-start',
  },
});
