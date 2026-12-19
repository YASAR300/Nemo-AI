import { Sparkles } from 'lucide-react-native';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const FALLBACK_STARTERS = [
  'How much do I have left this month?',
  'Where am I spending most?',
  'How much should I save from my paycheck?',
  'Can I afford to spend more?',
  'How much do I spend on subscriptions?',
  'How can I reduce my expenses?',
  'What are my biggest commitments?',
  'Am I spending more than I earn?',
];

/**
 * Empty state for a fresh Nemo chat displaying personalised prompt chips derived from
 * real insights with graceful fallback to the core financial questions.
 */
export const ChatEmptyState = memo(function ChatEmptyState({
  firstName = 'there',
  insights = [],
  onSelectPrompt,
}) {
  const { colors, fonts, radius } = useTheme();

  const starterPrompts = useMemo(() => {
    const dynamicPrompts = [];
    for (const ins of insights) {
      if (ins?.title) {
        dynamicPrompts.push(`Explain "${ins.title}" in my numbers`);
      }
      if (dynamicPrompts.length >= 2) break;
    }

    const merged = [...dynamicPrompts, ...FALLBACK_STARTERS];
    return Array.from(new Set(merged)).slice(0, 8);
  }, [insights]);

  return (
    <View style={styles.container}>
      <View style={styles.heroCenter}>
        <Nemo expression="happy" size={112} interactive />
        <Text
          style={{
            fontFamily: fonts.displayBold,
            fontSize: 22,
            color: '#16191D',
            textAlign: 'center',
            marginTop: 8,
          }}
        >
          Hey {firstName}, ask me anything
        </Text>
        <Text
          variant="bodySmall"
          color={colors.inkMuted}
          style={{ textAlign: 'center', marginTop: 4, maxWidth: 300 }}
        >
          Every answer checks your real transactions, budgets, recurring bills, and savings goals — zero guesswork.
        </Text>
      </View>

      <Card variant="solid" elevation="sm" padding={14} style={{ borderColor: colors.border }}>
        <View style={styles.sectionLabelRow}>
          <Sparkles size={14} color={colors.brandDark} />
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: '#16191D' }}>
            Try asking Nemo
          </Text>
        </View>

        <View style={styles.chipsWrap}>
          {starterPrompts.map((prompt) => (
            <Pressable
              key={prompt}
              onPress={() => {
                triggerHaptic('selection');
                onSelectPrompt?.(prompt);
              }}
              style={({ pressed }) => [
                styles.promptPill,
                {
                  backgroundColor: pressed ? colors.brandSoft : colors.surfaceMuted,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13, color: '#16191D' }}>
                {prompt}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingTop: 12,
    paddingBottom: 20,
    gap: 18,
  },
  heroCenter: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  chipsWrap: {
    gap: 8,
  },
  promptPill: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
});
