import { useRouter } from 'expo-router';
import { FileText, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Nemo, NemoBubble } from '@/components/nemo';
import { Badge, Button, Card, Header, ScreenContainer, Text } from '@/components/ui';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { useTheme } from '@/theme';

export default function StatementPlaceholderScreen() {
  const router = useRouter();
  const { colors, fonts, spacing } = useTheme();
  const setStatementStatus = useOnboardingStore((s) => s.setStatementStatus);
  const goToChapter = useOnboardingStore((s) => s.goToChapter);

  const handleContinueReview = () => {
    setStatementStatus('skipped');
    goToChapter('review');
    router.back();
  };

  return (
    <ScreenContainer
      header={<Header title="Bank Statement" subtitle="Coming in Step 6" showBack />}
      contentContainerStyle={{ gap: spacing.lg }}
    >
      <View style={styles.hero}>
        <Nemo expression="scanning" size={112} />
        <NemoBubble
          tail="top"
          text="PDF bank statement parsing launches in Step 6! Right now we can lock in your manual estimates so you can jump straight into your dashboard."
        />
      </View>

      <Card padding={spacing.lg} elevation="md">
        <View style={{ gap: spacing.md }}>
          <View style={styles.rowTop}>
            <Badge label="Step 6 Preview" tone="brand" dot />
            <FileText size={18} color={colors.brandDark} />
          </View>
          <Text variant="h3" style={{ fontFamily: fonts.displaySemiBold }}>
            What PDF extraction will do
          </Text>
          <Text variant="bodySmall" muted style={{ lineHeight: 20 }}>
            • Read multi-page bank statements cleanly with `unpdf`{'\n'}
            • Match merchants into Groceries, Rent, Dining & Subscriptions{'\n'}
            • Tag actual figures alongside your onboarding estimates
          </Text>

          <Button
            title="Continue to Final Review"
            size="lg"
            fullWidth
            leftIcon={<Sparkles size={17} color={colors.white} />}
            onPress={handleContinueReview}
          />
          <Button
            title="Back"
            variant="secondary"
            size="md"
            fullWidth
            onPress={() => router.back()}
          />
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 10,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
