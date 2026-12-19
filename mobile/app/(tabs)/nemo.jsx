import { useLocalSearchParams, useRouter } from 'expo-router';
import { MessageCircleHeart, Sparkles } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Nemo, NemoBubble } from '@/components/nemo';
import { Badge, Button, Card, ScreenContainer, Text } from '@/components/ui';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useTabBarStore } from '@/store/useTabBarStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

export default function NemoChatPlaceholderScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const storedPrompt = useTabBarStore((s) => s.insightPrompt);
  const setHasNewInsight = useTabBarStore((s) => s.setHasNewInsight);
  const activePrompt = typeof params.prompt === 'string' && params.prompt ? params.prompt : storedPrompt;

  useEffect(() => {
    setHasNewInsight(false);
  }, [setHasNewInsight]);

  return (
    <ScreenContainer scroll contentContainerStyle={{ paddingBottom: FLOATING_TAB_BAR_CLEARANCE }}>
      <View style={styles.header}>
        <Badge label="Nemo AI" tone="brand" />
        <Text variant="h1" style={{ marginTop: spacing.xs }}>
          Ask Nemo anything
        </Text>
        <Text variant="body" color={colors.inkMuted} style={{ marginTop: 4 }}>
          Full conversational AI chat with memory and charts arrives in Step 10.
        </Text>
      </View>

      <View style={styles.mascotStage}>
        <Nemo expression={activePrompt ? 'happy' : 'wave'} size={156} mood="idle" interactive />
      </View>

      <NemoBubble
        text={
          activePrompt
            ? `You tapped: "${activePrompt}". In Step 10 I'll unpack this with your live numbers and actionable next steps!`
            : "Hey! Soon you'll be able to ask me things like \"Can I afford a weekend trip?\" or \"Why did dining jump this month?\""
        }
        tail="none"
        typewriter={false}
      />

      <Card variant="solid" elevation="sm" padding={18} style={{ marginTop: spacing.lg }}>
        <View style={styles.cardRow}>
          <View style={[styles.iconBox, { backgroundColor: colors.brandSoft }]}>
            <MessageCircleHeart size={20} color={colors.brandDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="h3">Voice & Text Intelligence</Text>
            <Text variant="bodySmall" color={colors.inkMuted} style={{ marginTop: 3 }}>
              Want to update your income, rent, or financial goals with Nemo right now?
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Button
            title="Talk to Nemo"
            leftIcon={<Sparkles size={16} color={colors.white} />}
            onPress={() => {
              triggerHaptic('tap');
              router.push('/(onboarding)/voice');
            }}
          />
          <Button
            title="Back to Dashboard"
            variant="secondary"
            onPress={() => router.navigate('/(tabs)')}
            style={{ marginTop: spacing.sm }}
          />
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: 8,
  },
  mascotStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    marginTop: 16,
  },
});
