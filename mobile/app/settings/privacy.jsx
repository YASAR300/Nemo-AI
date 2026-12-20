import { useMutation } from '@tanstack/react-query';
import { EyeOff, FileText, Lock, Sparkles } from 'lucide-react-native';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { profileApi } from '@/api';
import { Button, Card, Divider, Header, ListItem, ScreenContainer, Sheet, Switch, Text, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

export default function PrivacySettingsScreen() {
  const { colors, fonts, spacing } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const policySheetRef = useRef(null);

  const toggleMutation = useMutation({
    mutationFn: (patch) => profileApi.updateProfile(patch),
    onMutate: (patch) => {
      if (profile) setProfile({ ...profile, ...patch });
    },
    onSuccess: (res) => {
      if (res?.profile) setProfile(res.profile);
      triggerHaptic('select');
    },
    onError: () => {
      showToast.error('Could not update privacy setting');
    },
  });

  return (
    <ScreenContainer
      scroll
      header={<Header title="Privacy & data" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 40 }}
    >
      <Card variant="solid" elevation="sm" padding={16} style={{ gap: 10 }}>
        <View style={styles.titleRow}>
          <Lock size={18} color={colors.brandDark} />
          <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink }}>
            Plain-language privacy
          </Text>
        </View>
        <Text variant="bodySmall" color={colors.inkMuted} style={{ lineHeight: 20 }}>
          • Only the profile, transactions, budgets, goals, and reminders you add live in your PostgreSQL database.{'\n'}
          • Uploaded bank PDFs are parsed cleanly and never logged or shared with third-party ad networks.{'\n'}
          • When you ask Nemo a question, only the relevant summary rows needed to answer are sent to the AI model.
        </Text>
      </Card>

      <Card variant="solid" elevation="sm" padding={0}>
        <ListItem
          title="Delete statement files after processing"
          subtitle="Automatically purge temporary PDF uploads once transactions are staged"
          left={<FileText size={19} color={colors.ink} />}
          right={
            <Switch
              value={profile?.deleteStatementAfterParse ?? true}
              onValueChange={(val) => toggleMutation.mutate({ deleteStatementAfterParse: val })}
            />
          }
        />
        <Divider />
        <ListItem
          title="Let Nemo remember things between chats"
          subtitle="Saves short financial facts (like goals) so you don't repeat yourself"
          left={<Sparkles size={19} color={colors.ink} />}
          right={
            <Switch
              value={profile?.aiMemoryOptIn ?? true}
              onValueChange={(val) => toggleMutation.mutate({ aiMemoryOptIn: val })}
            />
          }
        />
        <Divider />
        <ListItem
          title="Hide balances on Home screen"
          subtitle="Blur headline rupee figures when opening the dashboard in public"
          left={<EyeOff size={19} color={colors.ink} />}
          right={
            <Switch
              value={profile?.hideBalancesOnHome ?? false}
              onValueChange={(val) => toggleMutation.mutate({ hideBalancesOnHome: val })}
            />
          }
        />
      </Card>

      <Button
        title="Read Privacy Policy summary"
        variant="secondary"
        size="md"
        fullWidth
        onPress={() => policySheetRef.current?.present()}
      />

      <Sheet
        ref={policySheetRef}
        snapPoints={['54%']}
        title="Nemo AI Privacy Summary"
        subtitle="Built with zero-sale data principles"
      >
        <View style={{ gap: 10 }}>
          <Text variant="bodySmall" color={colors.inkMuted} style={{ lineHeight: 20 }}>
            1. You own 100% of your financial ledger and may export everything anytime in JSON or CSV from Account settings.{'\n\n'}
            2. Tokens are stored strictly inside device encrypted SecureStore, and account deletion permanently cascades through PostgreSQL.{'\n\n'}
            3. Privacy Policy full URL placeholder: https://nemo-ai.app/privacy
          </Text>
          <Button
            title="Got it"
            size="md"
            fullWidth
            onPress={() => policySheetRef.current?.dismiss()}
          />
        </View>
      </Sheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
