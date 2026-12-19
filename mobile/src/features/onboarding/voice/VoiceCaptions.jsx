import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Typewriter spoken captions for Nemo + streaming partial user transcript.
 */
export function VoiceCaptions({
  nemoText,
  userTranscript,
  isListening,
  isThinking,
}) {
  const { colors, fonts, radius } = useTheme();
  const [visibleChars, setVisibleChars] = useState(0);

  useEffect(() => {
    const full = nemoText || '';
    if (!full) {
      setVisibleChars(0);
      return;
    }
    setVisibleChars(0);
    const interval = setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= full.length) {
          clearInterval(interval);
          return prev;
        }
        return prev + 2;
      });
    }, 18);
    return () => clearInterval(interval);
  }, [nemoText]);

  const shownText = (nemoText || '').slice(0, visibleChars);

  return (
    <View style={styles.wrap}>
      <Card padding={16} elevation="sm" style={{ borderColor: '#CBE8D6', backgroundColor: colors.surface }}>
        <Text
          variant="body"
          align="center"
          style={{ fontFamily: fonts.bodySemiBold, color: colors.ink, lineHeight: 22 }}
        >
          {shownText || 'Say hello to get started...'}
        </Text>
      </Card>

      {(userTranscript || isListening || isThinking) ? (
        <Animated.View
          entering={FadeIn.duration(160)}
          style={[
            styles.transcriptBox,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: isListening ? colors.brand : colors.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View
            style={[
              styles.liveDot,
              { backgroundColor: isListening ? colors.brand : colors.inkMuted },
            ]}
          />
          <Text
            variant="bodySmall"
            numberOfLines={3}
            style={{
              flex: 1,
              fontFamily: userTranscript ? fonts.bodySemiBold : fonts.body,
              color: userTranscript ? colors.ink : colors.inkMuted,
            }}
          >
            {userTranscript || (isThinking ? 'Nemo is thinking...' : 'Listening for your voice...')}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    gap: 10,
  },
  transcriptBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
});
