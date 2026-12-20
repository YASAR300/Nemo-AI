import Constants from 'expo-constants';
import { Cpu, Heart, Shield, Smartphone } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { Badge, Card, Divider, Header, ListItem, ScreenContainer, Text } from '@/components/ui';
import { useTheme } from '@/theme';

export default function AboutSettingsScreen() {
  const { colors, fonts, spacing } = useTheme();
  const version = Constants.expoConfig?.version || '1.0.0';

  return (
    <ScreenContainer
      scroll
      header={<Header title="About Nemo AI" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 40 }}
    >
      <View style={styles.hero}>
        <Nemo expression="wave" size={92} interactive />
        <Text style={{ fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink }}>
          Nemo AI
        </Text>
        <Text variant="bodySmall" color={colors.inkMuted}>
          Your money, finally making sense.
        </Text>
        <Badge label={`Version ${version}`} tone="brand" />
      </View>

      <Card variant="solid" elevation="sm" padding={0}>
        <ListItem
          title="Mobile runtime"
          subtitle="Expo SDK 58 · Reanimated · Skia · Expo Router"
          left={<Smartphone size={19} color={colors.ink} />}
        />
        <Divider />
        <ListItem
          title="AI & Voice stack"
          subtitle="Groq Tool-Calling · Qwen3-TTS · PostgreSQL SQL grounding"
          left={<Cpu size={19} color={colors.ink} />}
        />
        <Divider />
        <ListItem
          title="Security"
          subtitle="SecureStore tokens · Rotating refresh families · Cascade deletion"
          left={<Shield size={19} color={colors.ink} />}
        />
        <Divider />
        <ListItem
          title="Crafted with care"
          subtitle="Personal finance built to stay calm, human, and honest"
          left={<Heart size={19} color={colors.brandDark} />}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 6,
  },
});
