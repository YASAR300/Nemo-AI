import { useRouter } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { memo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Button, Text } from '@/components/ui';
import {
  IntroChatVisual,
  IntroMeetNemoVisual,
  IntroStatementVisual,
  SkiaAmbientBlobs,
} from '@/features/auth';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const SLIDES = [
  {
    key: 'meet',
    badge: 'PAYCHECK CLARITY',
    title: 'Meet Nemo',
    body: 'Your friendly money companion that turns every paycheck into a calm, daily safe-to-spend plan.',
    Visual: IntroMeetNemoVisual,
  },
  {
    key: 'statement',
    badge: 'SMART EXTRACTION',
    title: 'Drop a statement, get the picture',
    body: 'Upload a bank PDF in seconds. Nemo sorts your rent, food, subscriptions, and hidden leaks automatically.',
    Visual: IntroStatementVisual,
  },
  {
    key: 'chat',
    badge: 'ALWAYS IN YOUR CORNER',
    title: 'Ask anything about your money',
    body: 'Wonder if a purchase fits this month? Ask Nemo in plain words and get an honest, math-backed answer.',
    Visual: IntroChatVisual,
  },
];

const PaginationDot = memo(function PaginationDot({ index, scrollX, width }) {
  const { colors } = useTheme();

  const dotStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const dotWidth = interpolate(scrollX.value, inputRange, [8, 28, 8], Extrapolation.CLAMP);
    const backgroundColor = interpolateColor(scrollX.value, inputRange, [
      colors.border,
      colors.brandDark,
      colors.border,
    ]);
    return { width: dotWidth, backgroundColor };
  });

  return <Animated.View style={[styles.dot, dotStyle]} />;
});

const SlideItem = memo(function SlideItem({ item, index, width, height, scrollX, isActive }) {
  const { colors, fonts } = useTheme();
  const Visual = item.Visual;

  const visualParallaxStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const translateX = interpolate(scrollX.value, inputRange, [width * 0.14, 0, -width * 0.14]);
    const scale = interpolate(scrollX.value, inputRange, [0.92, 1, 0.92], Extrapolation.CLAMP);
    const opacity = interpolate(scrollX.value, inputRange, [0.45, 1, 0.45], Extrapolation.CLAMP);
    return { opacity, transform: [{ translateX }, { scale }] };
  });

  const copyParallaxStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const translateX = interpolate(scrollX.value, inputRange, [width * 0.28, 0, -width * 0.28]);
    const opacity = interpolate(scrollX.value, inputRange, [0.25, 1, 0.25], Extrapolation.CLAMP);
    return { opacity, transform: [{ translateX }] };
  });

  return (
    <View style={[styles.slide, { width }, height ? { height } : null]}>
      <View style={styles.slideInner}>
        <Animated.View style={[styles.visualWrap, visualParallaxStyle]}>
          <Visual isActive={isActive} />
        </Animated.View>

        <Animated.View style={[styles.copyWrap, copyParallaxStyle]}>
          <Badge label={item.badge} tone="brand" dot />
          <Text
            variant="h1"
            align="center"
            style={[styles.slideTitle, { fontFamily: fonts.displayBold, color: colors.ink }]}
          >
            {item.title}
          </Text>
          <Text
            variant="body"
            align="center"
            color={colors.inkMuted}
            style={styles.slideBody}
          >
            {item.body}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
});

export default function IntroCarouselScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, fonts } = useTheme();
  const markIntroSeen = useAuthStore((s) => s.markIntroSeen);

  const scrollRef = useRef(null);
  const scrollX = useSharedValue(0);
  const lastPageRef = useSharedValue(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pagerHeight, setPagerHeight] = useState(0);

  const handlePageChanged = (nextIdx) => {
    setActiveIndex(nextIdx);
    triggerHaptic('select');
  };

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
      const page = Math.round(event.contentOffset.x / Math.max(width, 1));
      if (page !== lastPageRef.value && page >= 0 && page < SLIDES.length) {
        lastPageRef.value = page;
        runOnJS(handlePageChanged)(page);
      }
    },
  });

  const finishIntro = async (targetRoute) => {
    triggerHaptic('tap');
    await markIntroSeen();
    router.replace(targetRoute);
  };

  const goNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      triggerHaptic('tap');
      scrollRef.current?.scrollTo({ x: (activeIndex + 1) * width, animated: true });
    } else {
      finishIntro('/(auth)/signup');
    }
  };

  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <SkiaAmbientBlobs variant="intro" />

      <View
        style={[
          styles.safeArea,
          { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right },
        ]}
      >
        <View style={styles.topBar}>
          <View style={styles.brandTag}>
            <Text variant="h3" style={{ fontFamily: fonts.displayBold, color: colors.ink }}>
              nemo
            </Text>
            <Text variant="h3" style={{ fontFamily: fonts.displayBold, color: colors.brand }}>
              {' ai'}
            </Text>
          </View>

          {!isLast ? (
            <Pressable
              onPress={() => finishIntro('/(auth)/signup')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Skip introduction"
              style={({ pressed }) => [
                styles.skipBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <Text variant="caption" style={{ fontFamily: fonts.bodyBold, color: colors.inkMuted }}>
                Skip
              </Text>
            </Pressable>
          ) : (
            <View style={{ width: 52 }} />
          )}
        </View>

        <View
          style={styles.pager}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h > 0 && h !== pagerHeight) setPagerHeight(h);
          }}
        >
          <Animated.ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            bounces={false}
            scrollEventThrottle={16}
            onScroll={scrollHandler}
            style={styles.pagerScroll}
            contentContainerStyle={styles.pagerContent}
          >
            {SLIDES.map((item, idx) => (
              <SlideItem
                key={item.key}
                item={item}
                index={idx}
                width={width}
                height={pagerHeight}
                scrollX={scrollX}
                isActive={activeIndex === idx}
              />
            ))}
          </Animated.ScrollView>
        </View>

        <Animated.View
          entering={FadeInDown.duration(240)}
          style={styles.bottomControls}
        >
          <View
            style={styles.dotsRow}
            accessibilityLabel={`Slide ${activeIndex + 1} of ${SLIDES.length}`}
          >
            {SLIDES.map((item, idx) => (
              <PaginationDot key={item.key} index={idx} scrollX={scrollX} width={width} />
            ))}
          </View>

          {isLast ? (
            <View style={styles.finalActions}>
              <Button
                title="Get started"
                size="lg"
                fullWidth
                onPress={() => finishIntro('/(auth)/signup')}
                rightIcon={<ArrowRight size={18} color={colors.white} />}
                accessibilityLabel="Get started and create an account"
              />
              <Pressable
                onPress={() => finishIntro('/(auth)/login')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="I already have an account. Go to log in"
                style={styles.alreadyBtn}
              >
                <Text variant="bodySmall" muted>
                  I already have an account
                </Text>
              </Pressable>
            </View>
          ) : (
            <Button
              title="Next"
              size="lg"
              fullWidth
              onPress={goNext}
              rightIcon={<ArrowRight size={18} color={colors.white} />}
              accessibilityLabel={`Next slide (${activeIndex + 2} of ${SLIDES.length})`}
            />
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 4,
  },
  brandTag: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  skipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  pager: {
    flex: 1,
  },
  pagerScroll: {
    flex: 1,
  },
  pagerContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  slide: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  slideInner: {
    width: '100%',
    maxWidth: 460,
    alignItems: 'center',
    gap: 20,
  },
  visualWrap: {
    width: '100%',
    alignItems: 'center',
  },
  copyWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  slideTitle: {
    fontSize: 28,
    lineHeight: 34,
  },
  slideBody: {
    maxWidth: 330,
    lineHeight: 22,
  },
  bottomControls: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 18,
    gap: 18,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  dot: {
    height: 8,
    borderRadius: 999,
  },
  finalActions: {
    gap: 12,
    alignItems: 'center',
  },
  alreadyBtn: {
    paddingVertical: 4,
  },
});
