import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import { Text } from './Text';

/**
 * Animated segmented control with a sliding pill indicator.
 * @param {Object} props
 * @param {Array<{ label: string, value: string }>} props.options
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 */
export function SegmentedControl({ options = [], value, onChange, style }) {
  const { colors, fonts, motion, radius, shadows } = useTheme();
  const [width, setWidth] = useState(0);

  const selectedIndex = Math.max(
    0,
    options.findIndex((item) => item.value === value)
  );
  const padding = 4;
  const segmentWidth = width > 0 && options.length > 0 ? (width - padding * 2) / options.length : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (segmentWidth <= 0) return;
    translateX.value = withSpring(selectedIndex * segmentWidth, motion.springs.snappy);
  }, [selectedIndex, segmentWidth, translateX, motion.springs.snappy]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: segmentWidth,
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        styles.track,
        {
          backgroundColor: colors.surfaceMuted,
          borderRadius: radius.pill,
          borderColor: colors.border,
          padding,
        },
        style,
      ]}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          style={[
            styles.indicator,
            {
              backgroundColor: colors.surface,
              borderRadius: radius.pill,
            },
            shadows.sm,
            indicatorStyle,
          ]}
        />
      ) : null}

      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              if (!active) {
                triggerHaptic('select');
                onChange?.(option.value);
              }
            }}
            style={styles.segment}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text
              variant="bodySmall"
              style={{
                fontFamily: active ? fonts.bodyBold : fonts.bodySemiBold,
                color: active ? colors.ink : colors.inkMuted,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    position: 'relative',
    minHeight: 44,
  },
  indicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    zIndex: 1,
  },
});
