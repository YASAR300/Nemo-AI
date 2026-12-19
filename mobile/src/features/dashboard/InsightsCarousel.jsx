import { Image } from 'expo-image';
import { ArrowRight, Sparkles } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { NEMO_ASSETS } from '@/components/nemo/nemoAssets';
import { Badge, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const LIGHT_BLACK = '#22272B';

/**
 * Redesigned editorial fintech Nemo Insights cards with full-width single layout,
 * two-zone soft header strip, Title Case headlines, and light-black CTA bar.
 */
export const InsightsCarousel = memo(function InsightsCarousel({ insights = [], onPressCta }) {
  const { colors, fonts } = useTheme();
  const { width } = useWindowDimensions();

  if (!insights.length) return null;

  const isSingle = insights.length === 1;
  const maxContentW = Math.min(width - 40, 540);
  const cardWidth = isSingle ? maxContentW : Math.min(Math.round(maxContentW * 0.88), 320);

  const renderCard = (ins, index) => {
    const tone =
      ins.severity === 'alert'
        ? 'danger'
        : ins.severity === 'warning'
          ? 'warning'
          : ins.severity === 'positive'
            ? 'success'
            : 'brand';

    const headerBg =
      ins.severity === 'alert'
        ? '#FDF2F2'
        : ins.severity === 'warning'
          ? '#FEF8EB'
          : ins.severity === 'positive'
            ? '#EFFAF3'
            : colors.surfaceMuted;

    const badgeLabel =
      ins.severity === 'alert'
        ? 'Needs attention'
        : ins.severity === 'warning'
          ? 'Watch closely'
          : ins.severity === 'positive'
            ? 'On track'
            : 'Smart tip';

    const exprAsset = NEMO_ASSETS[ins.nemoExpression] || NEMO_ASSETS.happy;

    return (
      <Card
        key={ins.id}
        variant="solid"
        elevation="sm"
        padding={0}
        style={{ width: isSingle ? '100%' : cardWidth }}
      >
        {/* Top soft-tinted editorial header band */}
        <View
          style={[
            styles.cardBand,
            {
              backgroundColor: headerBg,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <View style={styles.bandLeft}>
            <View
              style={[
                styles.avatarSquircle,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Image source={exprAsset} style={styles.avatarImg} contentFit="contain" />
            </View>
            <Badge label={badgeLabel} tone={tone} dot />
          </View>

          <View style={[styles.countPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Sparkles size={11} color={LIGHT_BLACK} />
            <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 11, color: colors.inkMuted }}>
              {index + 1}/{insights.length}
            </Text>
          </View>
        </View>

        {/* Main insight body */}
        <View style={styles.cardBody}>
          <Text
            numberOfLines={2}
            style={{
              fontFamily: fonts.displaySemiBold,
              fontSize: 16,
              lineHeight: 22,
              color: '#16191D',
            }}
          >
            {ins.title}
          </Text>

          <Text
            variant="bodySmall"
            color={colors.inkMuted}
            numberOfLines={3}
            style={{ marginTop: 6, lineHeight: 20, fontSize: 13.5 }}
          >
            {ins.body}
          </Text>

          {ins.cta ? (
            <Pressable
              onPress={() => {
                triggerHaptic('tap');
                onPressCta?.(ins);
              }}
              accessibilityRole="button"
              accessibilityLabel={ins.cta.label}
              style={styles.ctaBar}
            >
              <Text
                style={{
                  fontFamily: fonts.bodyBold,
                  fontSize: 13.5,
                  color: '#FFFFFF',
                }}
              >
                {ins.cta.label}
              </Text>
              <View style={styles.ctaArrowCircle}>
                <ArrowRight size={14} color={LIGHT_BLACK} strokeWidth={2.5} />
              </View>
            </Pressable>
          ) : null}
        </View>
      </Card>
    );
  };

  return (
    <View>
      <View style={styles.header}>
        <View>
          <Text variant="h3">Nemo insights</Text>
          <Text variant="caption" color={colors.inkMuted}>
            Personalised signals from your numbers
          </Text>
        </View>
        <Badge label={`${insights.length} live`} tone="neutral" dot />
      </View>

      {isSingle ? (
        <View style={{ marginTop: 4 }}>{renderCard(insights[0], 0)}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={cardWidth + 12}
          contentContainerStyle={styles.carouselContent}
        >
          {insights.map((ins, i) => renderCard(ins, i))}
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  carouselContent: {
    gap: 12,
    paddingVertical: 4,
    paddingRight: 8,
  },
  cardBand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  bandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarSquircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 34,
    height: 34,
  },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  cardBody: {
    padding: 16,
  },
  ctaBar: {
    marginTop: 14,
    height: 44,
    borderRadius: 999,
    backgroundColor: LIGHT_BLACK,
    paddingLeft: 18,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ctaArrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E8F7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
