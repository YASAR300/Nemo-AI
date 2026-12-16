import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { Card, Text } from '@/components/ui';
import { useNemo } from '@/store/useNemo';
import { useTheme } from '@/theme';
import { Nemo } from './Nemo';

/**
 * Global Nemo overlay mounted in the root layout to render `useNemo().react(...)` moments.
 */
export function NemoGlobalOverlay() {
  const { colors, fonts, spacing } = useTheme();
  const activeReaction = useNemo((s) => s.activeReaction);
  const dismiss = useNemo((s) => s.dismiss);

  if (!activeReaction) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(180)}
      style={[styles.backdrop, { backgroundColor: colors.overlay }]}
    >
      <Pressable style={styles.backdropPress} onPress={dismiss}>
        <Animated.View entering={ZoomIn.springify().damping(14)} exiting={ZoomOut.duration(150)}>
          <Card padding={spacing.xl} elevation="lg" style={styles.card}>
            <View style={styles.inner}>
              <Nemo
                key={activeReaction.id}
                expression={activeReaction.expression}
                mood={activeReaction.mood}
                size={120}
                interactive={false}
              />
              {activeReaction.message ? (
                <Text
                  variant="h3"
                  align="center"
                  style={{ fontFamily: fonts.displaySemiBold }}
                >
                  {activeReaction.message}
                </Text>
              ) : null}
            </View>
          </Card>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdropPress: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    minWidth: 230,
    maxWidth: 310,
  },
  inner: {
    alignItems: 'center',
    gap: 10,
  },
});
