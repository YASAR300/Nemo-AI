import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { Text } from './Text';
import { subscribeWebToast } from './toastBus';

/**
 * Lightweight web-safe Toaster fallback (avoids worklet initialization order issues on web).
 */
export function Toaster() {
  const { colors, fonts, radius, shadows, spacing } = useTheme();
  const [current, setCurrent] = useState(null);

  useEffect(() => {
    let timer;
    const unsubscribe = subscribeWebToast((payload) => {
      setCurrent(payload);
      clearTimeout(timer);
      timer = setTimeout(() => setCurrent(null), 2800);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  if (!current) return null;

  const accentMap = {
    success: colors.success,
    error: colors.danger,
    warning: colors.warning,
    info: colors.brandDark,
  };

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View
        style={[
          styles.toast,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: accentMap[current.type] || colors.border,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.base,
            paddingVertical: spacing.md,
          },
          shadows.md,
        ]}
      >
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink }}>
          {current.title}
        </Text>
        {current.description ? (
          <Text variant="caption" muted>
            {current.description}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 20,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 9999,
  },
  toast: {
    borderWidth: 1.2,
    minWidth: 260,
    maxWidth: 420,
    gap: 2,
  },
});
