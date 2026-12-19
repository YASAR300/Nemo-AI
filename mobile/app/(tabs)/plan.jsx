import { useRouter } from 'expo-router';
import { PiggyBank, Target } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { NemoEmptyState } from '@/components/nemo';
import { Badge, Button, Card, ScreenContainer, Text } from '@/components/ui';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useTheme } from '@/theme';

export default function PlanTabPlaceholderScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();

  return (
    <ScreenContainer scroll contentContainerStyle={{ paddingBottom: FLOATING_TAB_BAR_CLEARANCE }}>
      <View style={styles.header}>
        <Badge label="Step 9" tone="brand" />
        <Text variant="h1" style={{ marginTop: spacing.xs }}>
          Budgets & Goals
        </Text>
        <Text variant="body" color={colors.inkMuted} style={{ marginTop: 4 }}>
          Dedicated budget tuning, recurring bills and savings goals land in Step 9.
        </Text>
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <NemoEmptyState
          expression="saving"
          title="Your plan workspace is getting ready"
          description="Your starter monthly budget and active goals already power the Home dashboard!"
        />
      </View>

      <Card variant="solid" elevation="sm" padding={18} style={{ marginTop: spacing.md }}>
        <View style={styles.row}>
          <PiggyBank size={20} color={colors.brandDark} />
          <Text variant="h3" style={{ flex: 1 }}>
            View live budget & goals on Home
          </Text>
        </View>
        <Button
          title="Open Dashboard"
          onPress={() => router.navigate('/(tabs)')}
          style={{ marginTop: spacing.md }}
        />
        <Button
          title="Update Financial Info"
          variant="secondary"
          leftIcon={<Target size={16} color={colors.brandDark} />}
          onPress={() => router.push('/(onboarding)/voice')}
          style={{ marginTop: spacing.sm }}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
