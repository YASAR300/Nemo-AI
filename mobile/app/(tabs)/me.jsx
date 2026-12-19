import { useRouter } from 'expo-router';
import { Bell, LogOut, Mic, Palette, ShieldCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { NemoEmptyState } from '@/components/nemo';
import { Avatar, Badge, Button, Card, Divider, ListItem, ScreenContainer, Text } from '@/components/ui';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/features/navigation/FloatingTabBar';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

export default function MeTabPlaceholderScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const logOut = useAuthStore((s) => s.logOut);

  const handleLogout = async () => {
    triggerHaptic('warning');
    await logOut();
  };

  return (
    <ScreenContainer scroll contentContainerStyle={{ paddingBottom: FLOATING_TAB_BAR_CLEARANCE }}>
      <View style={styles.header}>
        <Avatar name={user?.fullName || 'Nemo User'} size={54} />
        <View style={{ flex: 1 }}>
          <Text variant="h2">{user?.fullName || 'Nemo Member'}</Text>
          <Text variant="bodySmall" color={colors.inkMuted}>
            {user?.email || ''} · {profile?.currency || 'INR'}
          </Text>
        </View>
        <Badge label="Step 11" tone="brand" />
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <NemoEmptyState
          expression="wink"
          title="Settings & Notifications arrive in Step 11"
          description="In the meantime, you can update your financial profile or inspect the design system below."
        />
      </View>

      <Card variant="solid" elevation="sm" padding={0} style={{ marginTop: spacing.md }}>
        <ListItem
          title="Update financial info with Nemo"
          subtitle="Speak or type to refresh income, bills & goals"
          left={<Mic size={19} color={colors.brandDark} />}
          onPress={() => router.push('/(onboarding)/voice')}
        />
        <Divider />
        <ListItem
          title="Notification preferences"
          subtitle="Smart nudges & budget alerts (coming in Step 11)"
          left={<Bell size={19} color={colors.inkMuted} />}
        />
        <Divider />
        <ListItem
          title="Privacy & data controls"
          subtitle="Delete PDFs after import & security settings"
          left={<ShieldCheck size={19} color={colors.inkMuted} />}
        />
        {__DEV__ ? (
          <>
            <Divider />
            <ListItem
              title="Open Design System Preview"
              subtitle="Developer UI & Nemo mascot showcase"
              left={<Palette size={19} color={colors.brandDark} />}
              onPress={() => router.push('/dev/design-system')}
            />
          </>
        ) : null}
      </Card>

      <Button
        title="Log Out"
        variant="secondary"
        leftIcon={<LogOut size={17} color={colors.danger} />}
        onPress={handleLogout}
        style={{ marginTop: spacing.lg }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 8,
  },
});
