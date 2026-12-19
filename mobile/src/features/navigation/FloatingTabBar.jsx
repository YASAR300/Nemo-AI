import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { Home, PiggyBank, User, Wallet } from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NEMO_ASSETS } from '@/components/nemo/nemoAssets';
import { Text } from '@/components/ui';
import { useTabBarStore } from '@/store/useTabBarStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

export const FLOATING_TAB_BAR_CLEARANCE = 104;

const TAB_CONFIG = {
  index: { label: 'Home', Icon: Home },
  money: { label: 'Money', Icon: Wallet },
  nemo: { label: 'Nemo', isCenter: true },
  plan: { label: 'Plan', Icon: PiggyBank },
  me: { label: 'Me', Icon: User },
};

const LIGHT_BLACK = '#22272B';

const SideTabItem = memo(function SideTabItem({ routeKey, isFocused, onPress, onLongPress }) {
  const { colors, fonts } = useTheme();
  const cfg = TAB_CONFIG[routeKey];
  const Icon = cfg?.Icon || Home;

  const scale = useSharedValue(isFocused ? 1.06 : 1);
  const pillOpacity = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    scale.value = withSpring(isFocused ? 1.08 : 1, { damping: 16, stiffness: 280, mass: 0.7 });
    pillOpacity.value = withTiming(isFocused ? 1 : 0, { duration: 180 });
  }, [isFocused, pillOpacity, scale]);

  const iconWrapStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const pillStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    transform: [{ scale: 0.88 + pillOpacity.value * 0.12 }],
  }));

  const tint = isFocused ? LIGHT_BLACK : colors.inkMuted;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={cfg?.label}
      style={styles.tabPressable}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.activePill,
          { backgroundColor: colors.surfaceMuted },
          pillStyle,
        ]}
      />
      <Animated.View style={[styles.iconWrap, iconWrapStyle]}>
        <Icon size={20} strokeWidth={isFocused ? 2.4 : 1.9} color={tint} />
      </Animated.View>
      <Text
        numberOfLines={1}
        style={{
          fontFamily: isFocused ? fonts.bodyBold : fonts.bodyMedium,
          fontSize: 10.5,
          color: tint,
          marginTop: 2,
        }}
      >
        {cfg?.label}
      </Text>
    </Pressable>
  );
});

const CenterNemoButton = memo(function CenterNemoButton({ isFocused, hasInsight, onPress, onLongPress }) {
  const { colors } = useTheme();
  const [blinking, setBlinking] = useState(false);

  const pressScale = useSharedValue(1);
  const dotPulse = useSharedValue(1);

  useEffect(() => {
    let active = true;
    let timer;
    let restore;
    const scheduleBlink = () => {
      const waitMs = 3400 + Math.random() * 2800;
      timer = setTimeout(() => {
        if (!active) return;
        setBlinking(true);
        restore = setTimeout(() => {
          if (active) {
            setBlinking(false);
            scheduleBlink();
          }
        }, 180);
      }, waitMs);
    };
    scheduleBlink();
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(restore);
    };
  }, []);

  useEffect(() => {
    if (hasInsight) {
      dotPulse.value = withRepeat(
        withSequence(withTiming(1.22, { duration: 750 }), withTiming(0.95, { duration: 750 })),
        -1,
        true
      );
    } else {
      dotPulse.value = 1;
    }
  }, [dotPulse, hasInsight]);

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: dotPulse.value }],
  }));

  return (
    <Pressable
      onPress={() => {
        triggerHaptic('tap');
        onPress();
      }}
      onLongPress={onLongPress}
      onPressIn={() => {
        pressScale.value = withSpring(0.9, { damping: 14, stiffness: 320 });
      }}
      onPressOut={() => {
        pressScale.value = withSpring(isFocused ? 1.05 : 1, { damping: 12, stiffness: 260 });
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel="Ask Nemo AI"
      style={styles.centerSlot}
    >
      <Animated.View
        style={[
          styles.centerOrbShadow,
          {
            backgroundColor: isFocused ? colors.brand : LIGHT_BLACK,
            borderColor: colors.surface,
          },
          buttonStyle,
        ]}
      >
        <View style={[styles.centerInnerGlow, { backgroundColor: colors.brandSoft }]}>
          <Image
            source={blinking ? NEMO_ASSETS.blink : isFocused ? NEMO_ASSETS.celebrating : NEMO_ASSETS.happy}
            style={styles.centerNemoImg}
            contentFit="contain"
          />
        </View>

        {hasInsight ? (
          <Animated.View
            style={[
              styles.insightDot,
              {
                backgroundColor: colors.accent,
                borderColor: colors.surface,
              },
              dotStyle,
            ]}
          />
        ) : null}
      </Animated.View>
    </Pressable>
  );
});

/**
 * Custom floating glassmorphic 5-tab navigation bar for Nemo AI.
 */
export function FloatingTabBar({ state, navigation }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const hasNewInsight = useTabBarStore((s) => s.hasNewInsight);
  const bottomOffset = Math.max(insets.bottom, 10) + 6;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrapper,
        { bottom: bottomOffset },
      ]}
    >
      <View
        style={[
          styles.pillShell,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        {/* Clipped BlurView background layer so shadow on pillShell never smears on Android */}
        <View pointerEvents="none" style={styles.blurClip}>
          <BlurView
            intensity={Platform.OS === 'ios' ? 40 : 22}
            tint="light"
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 255, 255, 0.92)' }]}
          />
        </View>

        <View style={styles.tabsRow}>
          {state.routes.map((route, index) => {
            const cfg = TAB_CONFIG[route.name];
            if (!cfg) return null;

            const isFocused = state.index === index;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                if (!cfg.isCenter) triggerHaptic('select');
                navigation.navigate(route.name, route.params);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            if (cfg.isCenter) {
              return (
                <CenterNemoButton
                  key={route.key}
                  isFocused={isFocused}
                  hasInsight={hasNewInsight}
                  onPress={onPress}
                  onLongPress={onLongPress}
                />
              );
            }

            return (
              <SideTabItem
                key={route.key}
                routeKey={route.name}
                isFocused={isFocused}
                onPress={onPress}
                onLongPress={onLongPress}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 50,
  },
  pillShell: {
    width: '100%',
    maxWidth: 460,
    height: 64,
    borderRadius: 28,
    borderWidth: 1,
    shadowColor: '#16191D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 16,
    elevation: 5,
    position: 'relative',
  },
  blurClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 27,
    overflow: 'hidden',
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  tabPressable: {
    flex: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 6,
    right: 6,
    borderRadius: 18,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerSlot: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
  },
  centerOrbShadow: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#16191D',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
  centerInnerGlow: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  centerNemoImg: {
    width: 44,
    height: 44,
  },
  insightDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
});
