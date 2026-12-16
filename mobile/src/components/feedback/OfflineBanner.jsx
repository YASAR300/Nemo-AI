import NetInfo from '@react-native-community/netinfo';
import { WifiOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { SlideInUp, SlideOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Animated slide-down global offline banner powered by NetInfo.
 */
export function OfflineBanner() {
  const { colors, fonts, shadows, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOffline(state.isConnected === false);
    });
    return () => unsubscribe();
  }, []);

  if (!isOffline) return null;

  return (
    <Animated.View
      entering={SlideInUp.duration(220)}
      exiting={SlideOutUp.duration(200)}
      pointerEvents="none"
      style={[
        styles.container,
        {
          paddingTop: insets.top + 6,
          paddingBottom: 10,
          paddingHorizontal: spacing.base,
          backgroundColor: colors.warning,
        },
        shadows.md,
      ]}
    >
      <View style={styles.row}>
        <WifiOff size={16} color={colors.ink} />
        <Text variant="bodySmall" style={{ fontFamily: fonts.bodyBold, color: colors.ink }}>
          You are offline — changes will wait until you reconnect
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 998,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
