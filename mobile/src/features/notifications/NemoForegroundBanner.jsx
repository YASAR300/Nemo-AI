import { X } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Nemo } from '@/components/nemo';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

/**
 * Custom animated Nemo in-app foreground notification banner rendered above all routes.
 */
export function NemoForegroundBanner({ notification, onPress, onDismiss }) {
  const insets = useSafeAreaInsets();
  const { colors, fonts, shadows, radius } = useTheme();

  useEffect(() => {
    if (!notification) return undefined;
    triggerHaptic('tap');
    const timer = setTimeout(() => {
      onDismiss?.();
    }, 5200);
    return () => clearTimeout(timer);
  }, [notification, onDismiss]);

  if (!notification) return null;

  return (
    <Animated.View
      entering={FadeInUp.duration(240)}
      exiting={FadeOutUp.duration(200)}
      style={[
        styles.wrapper,
        { top: Math.max(insets.top, 12) + 8 },
      ]}
    >
      <Pressable
        onPress={() => {
          triggerHaptic('select');
          onPress?.(notification);
        }}
        style={[
          styles.card,
          shadows.lg,
          {
            backgroundColor: colors.surface,
            borderColor: colors.brand,
            borderRadius: radius.lg,
          },
        ]}
      >
        <View style={[styles.nemoBadge, { backgroundColor: colors.brandSoft }]}>
          <Nemo
            expression={notification?.data?.type === 'budget_alert' ? 'surprised' : 'happy'}
            size={36}
            interactive={false}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13.5, color: colors.ink }} numberOfLines={1}>
            {notification.title}
          </Text>
          {notification.body ? (
            <Text variant="caption" color={colors.inkMuted} numberOfLines={2} style={{ marginTop: 2 }}>
              {notification.body}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            onDismiss?.();
          }}
          hitSlop={10}
          accessibilityLabel="Dismiss notification"
          style={styles.closeBtn}
        >
          <X size={16} color={colors.inkMuted} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1.5,
  },
  nemoBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    padding: 4,
  },
});
