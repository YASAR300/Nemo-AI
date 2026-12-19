import { LinearGradient } from 'expo-linear-gradient';
import { FileSpreadsheet, MessageCircle, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react-native';
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Nemo } from '@/components/nemo';
import { Badge, Text } from '@/components/ui';
import { useTheme } from '@/theme';

function TypingDot({ delay, color, paused }) {
  const opacity = useSharedValue(0.35);
  const y = useSharedValue(0);

  useEffect(() => {
    if (paused) {
      opacity.value = 0.45;
      y.value = 0;
      return;
    }
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1, { duration: 300 }), withTiming(0.3, { duration: 300 })),
        -1,
        false
      )
    );
    y.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(-3, { duration: 300 }), withTiming(0, { duration: 300 })),
        -1,
        false
      )
    );
  }, [delay, paused, opacity, y]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }],
  }));

  return <Animated.View style={[styles.typingDot, { backgroundColor: color }, style]} />;
}

/**
 * Slide 1 visual: Meet Nemo with floating payday and safe-spend snapshot pills.
 */
export const IntroMeetNemoVisual = memo(function IntroMeetNemoVisual({ isActive = true }) {
  const { colors, fonts, shadows } = useTheme();
  const reducedMotion = useReducedMotion();
  const bob = useSharedValue(0);
  const paused = !isActive;

  useEffect(() => {
    if (reducedMotion || paused) {
      bob.value = 0;
      return;
    }
    bob.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reducedMotion, paused, bob]);

  const floatA = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));
  const floatB = useAnimatedStyle(() => ({ transform: [{ translateY: -bob.value * 0.8 }] }));

  return (
    <View style={styles.visualStage}>
      <View
        style={[
          styles.haloCircle,
          { backgroundColor: colors.brandSoft, borderColor: colors.border },
        ]}
      />
      <View style={styles.meetNemoWrap}>
        <Nemo expression="wave" size={146} paused={paused} />
      </View>

      <Animated.View
        renderToHardwareTextureAndroid
        style={[
          styles.floatPill,
          styles.floatTopLeft,
          shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
          floatA,
        ]}
      >
        <TrendingUp size={14} color={colors.brand} />
        <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
          Safe today ₹1,420
        </Text>
      </Animated.View>

      <Animated.View
        renderToHardwareTextureAndroid
        style={[
          styles.floatPill,
          styles.floatBottomRight,
          shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
          floatB,
        ]}
      >
        <ShieldCheck size={14} color={colors.brandDark} />
        <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
          Bills covered
        </Text>
      </Animated.View>
    </View>
  );
});

/**
 * Slide 2 visual: Statement scan card turning into organized category chips.
 */
export const IntroStatementVisual = memo(function IntroStatementVisual({ isActive = true }) {
  const { colors, fonts, radius, shadows } = useTheme();
  const reducedMotion = useReducedMotion();
  const scanY = useSharedValue(0);
  const paused = !isActive;

  useEffect(() => {
    if (reducedMotion || paused) {
      scanY.value = 18;
      return;
    }
    scanY.value = withRepeat(
      withSequence(
        withTiming(56, { duration: 1350, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1350, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      false
    );
  }, [reducedMotion, paused, scanY]);

  const beamStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanY.value }],
  }));

  const categories = [
    { label: 'Rent ₹18k', tone: 'brand' },
    { label: 'Food ₹4.2k', tone: 'accent' },
    { label: 'Rides ₹1.8k', tone: 'neutral' },
    { label: 'Saved ₹9.5k', tone: 'success' },
  ];

  return (
    <View style={styles.visualStage}>
      <View style={styles.statementHeader}>
        <Nemo expression="scanning" size={104} paused={paused} />

        <View
          style={[
            styles.miniDoc,
            shadows.sm,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.docTop}>
            <FileSpreadsheet size={15} color={colors.brand} />
            <Text variant="caption" style={{ fontFamily: fonts.bodyBold }}>
              Statement.pdf
            </Text>
          </View>
          <View style={[styles.docLine, { backgroundColor: colors.surfaceMuted, width: '88%' }]} />
          <View style={[styles.docLine, { backgroundColor: colors.surfaceMuted, width: '68%' }]} />
          <View style={[styles.docLine, { backgroundColor: colors.surfaceMuted, width: '78%' }]} />

          <Animated.View pointerEvents="none" style={[styles.scanBeamWrap, beamStyle]}>
            <LinearGradient
              colors={['rgba(63, 166, 107, 0)', 'rgba(63, 166, 107, 0.45)', 'rgba(63, 166, 107, 0)']}
              style={styles.scanBeam}
            />
          </Animated.View>
        </View>
      </View>

      <View style={styles.chipsGrid}>
        {categories.map((cat) => (
          <Badge key={cat.label} label={cat.label} tone={cat.tone} dot />
        ))}
      </View>
    </View>
  );
});

/**
 * Slide 3 visual: Animated Nemo AI chat preview with typing indicator.
 */
export const IntroChatVisual = memo(function IntroChatVisual({ isActive = true }) {
  const { colors, fonts, radius, shadows } = useTheme();
  const paused = !isActive;

  return (
    <View style={styles.visualStage}>
      <View style={styles.chatTop}>
        <Nemo expression="happy" size={102} paused={paused} />
      </View>

      <View
        style={[
          styles.chatCard,
          shadows.sm,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
          },
        ]}
      >
        <View style={[styles.userBubble, { backgroundColor: colors.brandDark }]}>
          <MessageCircle size={13} color={colors.white} />
          <Text variant="caption" style={{ color: colors.white, fontFamily: fonts.bodySemiBold }}>
            Can I afford a ₹4,000 weekend trip?
          </Text>
        </View>

        <View
          style={[
            styles.nemoReply,
            { backgroundColor: colors.brandSoft, borderColor: '#CBE8D6' },
          ]}
        >
          <View style={styles.replyHeader}>
            <Sparkles size={13} color={colors.brandDark} />
            <Text variant="caption" style={{ color: colors.brandDark, fontFamily: fonts.bodyBold }}>
              Nemo AI
            </Text>
            <View style={styles.typingDotsRow}>
              <TypingDot delay={0} color={colors.brand} paused={paused} />
              <TypingDot delay={180} color={colors.brand} paused={paused} />
              <TypingDot delay={360} color={colors.brand} paused={paused} />
            </View>
          </View>
          <Text variant="caption" style={{ color: colors.ink, lineHeight: 18 }}>
            Yes! Rent & bills are covered — you still have ₹11,400 safe to spend.
          </Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  visualStage: {
    width: '100%',
    minHeight: 236,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  haloCircle: {
    position: 'absolute',
    width: 196,
    height: 196,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  meetNemoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
  },
  floatPill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  floatTopLeft: {
    top: 14,
    left: 10,
  },
  floatBottomRight: {
    bottom: 18,
    right: 10,
  },
  statementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 14,
  },
  miniDoc: {
    width: 144,
    padding: 12,
    borderWidth: 1,
    gap: 8,
    overflow: 'hidden',
  },
  docTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docLine: {
    height: 8,
    borderRadius: 999,
  },
  scanBeamWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 10,
    height: 18,
  },
  scanBeam: {
    flex: 1,
  },
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    maxWidth: 290,
  },
  chatTop: {
    marginBottom: 6,
  },
  chatCard: {
    width: '100%',
    maxWidth: 316,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  userBubble: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderBottomRightRadius: 4,
  },
  nemoReply: {
    alignSelf: 'flex-start',
    width: '100%',
    padding: 12,
    borderRadius: 16,
    borderTopLeftRadius: 4,
    borderWidth: 1,
    gap: 5,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  typingDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 6,
  },
  typingDot: {
    width: 4,
    height: 4,
    borderRadius: 999,
  },
});
