import { useMutation } from '@tanstack/react-query';
import { Monitor, Moon, Sun, Vibrate, Volume2, Sparkles } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { profileApi } from '@/api';
import { Card, Divider, Header, ListItem, ScreenContainer, Switch, Text, showToast } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';

const THEMES = [
  { key: 'light', label: 'Light', desc: 'Soft warm cream', Icon: Sun },
  { key: 'dark', label: 'Dark', desc: 'Deep navy-teal', Icon: Moon },
  { key: 'system', label: 'System', desc: 'Match device', Icon: Monitor },
];

export default function AppearanceSettingsScreen() {
  const { colors, fonts, radius, spacing } = useTheme();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);

  const themePreference = usePreferencesStore((s) => s.themePreference);
  const hapticsEnabled = usePreferencesStore((s) => s.hapticsEnabled);
  const reduceMotion = usePreferencesStore((s) => s.reduceMotion);
  const nemoVoiceEnabled = usePreferencesStore((s) => s.nemoVoiceEnabled);
  const updatePrefs = usePreferencesStore((s) => s.updatePrefs);

  const syncMutation = useMutation({
    mutationFn: (patch) => profileApi.updateProfile(patch),
    onMutate: (patch) => {
      updatePrefs(patch);
      if (profile) setProfile({ ...profile, ...patch });
    },
    onSuccess: (res) => {
      if (res?.profile) setProfile(res.profile);
    },
    onError: () => {
      showToast.error('Could not sync preference');
    },
  });

  return (
    <ScreenContainer
      scroll
      header={<Header title="Appearance" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 40 }}
    >
      <View style={{ gap: 8 }}>
        <Text variant="label" color={colors.inkMuted} style={{ paddingHorizontal: 4 }}>
          Color theme
        </Text>
        <View style={styles.themeRow}>
          {THEMES.map((opt) => {
            const active = themePreference === opt.key;
            const ThemeIcon = opt.Icon;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  triggerHaptic('select');
                  syncMutation.mutate({ themePreference: opt.key });
                }}
                style={[
                  styles.themeCard,
                  {
                    backgroundColor: active ? colors.brandSoft : colors.surface,
                    borderColor: active ? colors.brand : colors.border,
                    borderRadius: radius.lg,
                  },
                ]}
              >
                <ThemeIcon size={20} color={active ? colors.brandDark : colors.ink} />
                <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 13.5, color: colors.ink }}>
                  {opt.label}
                </Text>
                <Text variant="caption" color={colors.inkMuted} style={{ textAlign: 'center', fontSize: 11 }}>
                  {opt.desc}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Card variant="solid" elevation="sm" padding={0}>
        <ListItem
          title="Haptic feedback"
          subtitle="Subtle vibrations on taps and milestones"
          left={<Vibrate size={19} color={colors.ink} />}
          right={
            <Switch
              value={hapticsEnabled}
              onValueChange={(val) => syncMutation.mutate({ hapticsEnabled: val })}
            />
          }
        />
        <Divider />
        <ListItem
          title="Reduce motion"
          subtitle="Use calm fades instead of springs and bounces"
          left={<Sparkles size={19} color={colors.ink} />}
          right={
            <Switch
              value={reduceMotion}
              onValueChange={(val) => {
                triggerHaptic('select');
                syncMutation.mutate({ reduceMotion: val });
              }}
            />
          }
        />
        <Divider />
        <ListItem
          title="Nemo voice playback"
          subtitle="Allow voice replies in Talk to Nemo & chat Read Aloud"
          left={<Volume2 size={19} color={colors.ink} />}
          right={
            <Switch
              value={nemoVoiceEnabled}
              onValueChange={(val) => {
                triggerHaptic('select');
                syncMutation.mutate({ nemoVoiceEnabled: val });
              }}
            />
          }
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  themeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderWidth: 1.5,
    gap: 5,
  },
});
