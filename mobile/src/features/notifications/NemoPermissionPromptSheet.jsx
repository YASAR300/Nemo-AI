import { BellRing, ShieldCheck, Settings2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Nemo } from '@/components/nemo';
import { Button, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/**
 * Friendly Nemo pre-permission bottom sheet shown prior to OS notification permission prompt,
 * with graceful fallback to system settings when permission was denied.
 */
export function NemoPermissionPromptSheet({
  sheetRef,
  denied = false,
  loading = false,
  onAllow,
  onOpenSettings,
  onDismiss,
}) {
  const { colors, fonts, spacing } = useTheme();

  return (
    <Sheet
      ref={sheetRef}
      snapPoints={['54%']}
      title={denied ? 'Notifications are turned off' : 'Stay ahead without noise'}
      subtitle={
        denied
          ? 'Open Android Settings so Nemo can send budget alerts and reminders.'
          : 'Nemo only nudges when something matters — like nearing a budget cap, paydays, or goal milestones.'
      }
    >
      <View style={{ gap: spacing.base, alignItems: 'center' }}>
        <Nemo expression={denied ? 'worried' : 'happy'} size={84} interactive={false} />

        <View style={[styles.bulletsBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <View style={styles.bulletRow}>
            <BellRing size={16} color={colors.brandDark} />
            <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink, flex: 1 }}>
              Alerts at 80% and 100% of category budgets
            </Text>
          </View>
          <View style={styles.bulletRow}>
            <ShieldCheck size={16} color={colors.brandDark} />
            <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink, flex: 1 }}>
              Respects quiet hours & stays 100% toggleable anytime
            </Text>
          </View>
        </View>

        {denied ? (
          <Button
            title="Open device settings"
            size="lg"
            fullWidth
            leftIcon={<Settings2 size={17} color="#FFFFFF" />}
            onPress={() => {
              sheetRef.current?.dismiss();
              onOpenSettings?.();
            }}
          />
        ) : (
          <Button
            title="Allow notifications"
            size="lg"
            fullWidth
            loading={loading}
            onPress={onAllow}
          />
        )}

        <Button
          title="Not now"
          variant="ghost"
          size="md"
          fullWidth
          onPress={() => {
            sheetRef.current?.dismiss();
            onDismiss?.();
          }}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bulletsBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
});
