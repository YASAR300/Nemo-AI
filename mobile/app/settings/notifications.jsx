import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, Clock, Moon, Send, Sliders } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { notificationApi, queryKeys } from '@/api';
import {
  Badge,
  Button,
  Card,
  ChoiceChip,
  Divider,
  Header,
  ListItem,
  ProgressBar,
  ScreenContainer,
  SkeletonRow,
  Switch,
  Text,
  showToast,
} from '@/components/ui';
import { NemoPermissionPromptSheet } from '@/features/notifications/NemoPermissionPromptSheet';
import { useTheme } from '@/theme';
import { triggerHaptic } from '@/utils/haptics';
import {
  ensureNotificationPermissions,
  fireLocalNotification,
  getNotificationPermissionState,
  openSystemNotificationSettings,
} from '@/utils/notifications';

const GOAL_FREQ_OPTIONS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'off', label: 'Off' },
];

const CHECKIN_TIMES = ['09:00', '13:00', '19:00', '21:00', '22:00'];
const QUIET_PRESETS = [
  { label: '10 PM – 8 AM', start: '22:00', end: '08:00' },
  { label: '11 PM – 7 AM', start: '23:00', end: '07:00' },
];

export default function NotificationSettingsScreen() {
  const { colors, fonts, spacing } = useTheme();
  const queryClient = useQueryClient();
  const permSheetRef = useRef(null);

  const [permState, setPermState] = useState({ granted: true, canAskAgain: true });
  const [permLoading, setPermLoading] = useState(false);
  const [trackWidth, setTrackWidth] = useState(260);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    getNotificationPermissionState().then(setPermState).catch(() => {});
  }, []);

  const { data: prefs, isLoading } = useQuery({
    queryKey: queryKeys.notifications.preferences,
    queryFn: () => notificationApi.getPreferences(),
  });

  const updateMutation = useMutation({
    mutationFn: (patch) => notificationApi.updatePreferences(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications.preferences });
      const prev = queryClient.getQueryData(queryKeys.notifications.preferences);
      if (prev) {
        queryClient.setQueryData(queryKeys.notifications.preferences, { ...prev, ...patch });
      }
      return { prev };
    },
    onSuccess: (next) => {
      queryClient.setQueryData(queryKeys.notifications.preferences, next);
      triggerHaptic('select');
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(queryKeys.notifications.preferences, ctx.prev);
      }
      showToast.error('Could not save notification preference');
    },
  });

  const handleAllowOsPermission = async () => {
    setPermLoading(true);
    try {
      const ok = await ensureNotificationPermissions({ registerRemote: true });
      const refreshed = await getNotificationPermissionState();
      setPermState(refreshed);
      permSheetRef.current?.dismiss();
      if (ok) {
        showToast.success('Notifications enabled');
      } else {
        showToast.info('Permission blocked', 'You can allow notifications from system settings.');
      }
    } finally {
      setPermLoading(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      const state = await getNotificationPermissionState();
      if (!state.granted) {
        setPermState(state);
        permSheetRef.current?.present();
        setTesting(false);
        return;
      }

      await notificationApi.sendTest();
      await fireLocalNotification({
        title: 'Nemo says hi!',
        body: 'Test ping arrived cleanly. Tapping this opens your notification inbox.',
        data: { route: '/notifications', type: 'system' },
        channelId: 'nemo-reminders',
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      triggerHaptic('success');
      showToast.success('Test notification sent');
    } catch {
      showToast.error('Could not send test notification');
    } finally {
      setTesting(false);
    }
  };

  const threshold = Number(prefs?.alertThresholdPct ?? 80);
  const quietEnabled = Boolean(prefs?.quietHoursStart && prefs?.quietHoursEnd);

  const handleThresholdTouch = (evt) => {
    if (trackWidth <= 0) return;
    const x = Math.max(0, Math.min(trackWidth, evt.nativeEvent.locationX));
    const raw = 50 + (x / trackWidth) * 50;
    const snapped = Math.max(50, Math.min(100, Math.round(raw / 5) * 5));
    updateMutation.mutate({ alertThresholdPct: snapped });
  };

  return (
    <ScreenContainer
      scroll
      header={<Header title="Notifications" showBack />}
      contentContainerStyle={{ gap: spacing.base, paddingBottom: 40 }}
    >
      {!permState.granted && permState.available !== false ? (
        <Card
          variant="solid"
          elevation="sm"
          padding={14}
          style={{ backgroundColor: '#FEF8EB', borderColor: '#F7DDA4', gap: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <BellRing size={18} color={colors.warning} />
            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink, flex: 1 }}>
              OS notifications are paused
            </Text>
          </View>
          <Text variant="caption" color={colors.inkMuted}>
            Enable notifications so reminders and budget alerts reach your tray even when Nemo is closed.
          </Text>
          <Button
            title="Enable notifications"
            size="sm"
            onPress={() => permSheetRef.current?.present()}
          />
        </Card>
      ) : null}

      {isLoading || !prefs ? (
        <View style={{ gap: 12 }}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : (
        <>
          <Card variant="solid" elevation="sm" padding={0}>
            <ListItem
              title="All notifications"
              subtitle="Master switch for Nemo alerts and reminders"
              left={<Bell size={19} color={colors.brandDark} />}
              right={
                <Switch
                  value={prefs.enabled}
                  onValueChange={(val) => {
                    if (val && !permState.granted && permState.available !== false) {
                      permSheetRef.current?.present();
                    }
                    updateMutation.mutate({ enabled: val });
                  }}
                />
              }
            />
          </Card>

          {/* Per-type switches */}
          <Card variant="solid" elevation="sm" padding={0} style={{ opacity: prefs.enabled ? 1 : 0.55 }}>
            <ListItem
              title="Spending limit alerts"
              subtitle={`Notify when a category or total cap hits ${threshold}% & 100%`}
              right={
                <Switch
                  value={prefs.budgetAlerts}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ budgetAlerts: val })}
                />
              }
            />
            <Divider />
            <ListItem
              title="Monthly budget reminder"
              subtitle="1st of the month nudge to set or review limits"
              right={
                <Switch
                  value={prefs.monthlyBudgetReminder}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ monthlyBudgetReminder: val })}
                />
              }
            />
            <Divider />
            <ListItem
              title="Monthly financial summary"
              subtitle="End-of-month wrap-up with your real numbers"
              right={
                <Switch
                  value={prefs.monthlySummary}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ monthlySummary: val })}
                />
              }
            />
            <Divider />
            <ListItem
              title="Payday reminder"
              subtitle="Friendly check-in on expected salary dates"
              right={
                <Switch
                  value={prefs.paydayCheckins}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ paydayCheckins: val })}
                />
              }
            />
            <Divider />
            <ListItem
              title="Goal milestones"
              subtitle="Celebrate 25%, 50%, 75%, and 100% target progress"
              right={
                <Switch
                  value={prefs.goalMilestones}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ goalMilestones: val })}
                />
              }
            />
            <Divider />
            <ListItem
              title="Weekly Nemo recap"
              subtitle="Monday AI summary of spending & savings pace"
              right={
                <Switch
                  value={prefs.weeklyDigest}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ weeklyDigest: val })}
                />
              }
            />
            <Divider />
            <ListItem
              title="Statement ready alerts"
              subtitle="Ping when background PDF extraction finishes"
              right={
                <Switch
                  value={prefs.statementReady}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ statementReady: val })}
                />
              }
            />
            <Divider />
            <ListItem
              title="Upcoming bill reminders"
              subtitle="Nudge before recurring bills & EMIs hit"
              right={
                <Switch
                  value={prefs.billReminders}
                  disabled={!prefs.enabled}
                  onValueChange={(val) => updateMutation.mutate({ billReminders: val })}
                />
              }
            />
          </Card>

          {/* Threshold Slider */}
          <Card variant="solid" elevation="sm" padding={16} style={{ gap: 10 }}>
            <View style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Sliders size={17} color={colors.ink} />
                <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink }}>
                  Alert threshold
                </Text>
              </View>
              <Badge label={`${threshold}%`} tone="warning" />
            </View>
            <Text variant="caption" color={colors.inkMuted}>
              Nemo warns you when spending crosses this percentage of a budget (and again at 100%).
            </Text>
            <Pressable
              onPress={handleThresholdTouch}
              onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
              style={{ paddingVertical: 8 }}
              accessibilityLabel="Budget alert threshold slider"
            >
              <ProgressBar
                progress={(threshold - 50) / 50}
                height={10}
                color={colors.warning}
              />
            </Pressable>
            <View style={styles.rowBetween}>
              <Text variant="caption" color={colors.inkMuted}>50%</Text>
              <Text variant="caption" color={colors.inkMuted}>75%</Text>
              <Text variant="caption" color={colors.inkMuted}>100%</Text>
            </View>
          </Card>

          {/* Goal frequency + Daily Check-in */}
          <Card variant="solid" elevation="sm" padding={16} style={{ gap: 14 }}>
            <View style={{ gap: 8 }}>
              <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink }}>
                Savings goal nudges
              </Text>
              <View style={styles.chipRow}>
                {GOAL_FREQ_OPTIONS.map((opt) => (
                  <ChoiceChip
                    key={opt.value}
                    label={opt.label}
                    selected={prefs.goalReminderFrequency === opt.value}
                    onPress={() => updateMutation.mutate({ goalReminderFrequency: opt.value })}
                  />
                ))}
              </View>
            </View>

            <Divider />

            <ListItem
              title="Daily spending check-in"
              subtitle="Reminder to log today's cash or UPI expenses"
              left={<Clock size={18} color={colors.ink} />}
              style={{ paddingHorizontal: 0 }}
              right={
                <Switch
                  value={prefs.dailyCheckin}
                  onValueChange={(val) => updateMutation.mutate({ dailyCheckin: val })}
                />
              }
            />

            {prefs.dailyCheckin ? (
              <View style={styles.chipRow}>
                {CHECKIN_TIMES.map((timeStr) => (
                  <ChoiceChip
                    key={timeStr}
                    label={timeStr}
                    selected={prefs.dailyCheckinTime === timeStr}
                    onPress={() => updateMutation.mutate({ dailyCheckinTime: timeStr })}
                  />
                ))}
              </View>
            ) : null}

            <Divider />

            <ListItem
              title="Quiet hours"
              subtitle="Silence remote push alerts overnight (inbox still logs)"
              left={<Moon size={18} color={colors.ink} />}
              style={{ paddingHorizontal: 0 }}
              right={
                <Switch
                  value={quietEnabled}
                  onValueChange={(val) =>
                    updateMutation.mutate(
                      val
                        ? { quietHoursStart: '22:00', quietHoursEnd: '08:00' }
                        : { quietHoursStart: null, quietHoursEnd: null }
                    )
                  }
                />
              }
            />

            {quietEnabled ? (
              <View style={styles.chipRow}>
                {QUIET_PRESETS.map((p) => (
                  <ChoiceChip
                    key={p.label}
                    label={p.label}
                    selected={
                      prefs.quietHoursStart === p.start && prefs.quietHoursEnd === p.end
                    }
                    onPress={() =>
                      updateMutation.mutate({
                        quietHoursStart: p.start,
                        quietHoursEnd: p.end,
                      })
                    }
                  />
                ))}
              </View>
            ) : null}
          </Card>

          <Button
            title="Send test notification"
            variant="secondary"
            size="lg"
            fullWidth
            loading={testing}
            leftIcon={<Send size={16} color={colors.ink} />}
            onPress={handleSendTest}
          />
        </>
      )}

      <NemoPermissionPromptSheet
        sheetRef={permSheetRef}
        denied={permState.status === 'denied' && !permState.canAskAgain}
        loading={permLoading}
        onAllow={handleAllowOsPermission}
        onOpenSettings={openSystemNotificationSettings}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
