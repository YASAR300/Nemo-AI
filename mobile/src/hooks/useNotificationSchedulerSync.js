import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { budgetApi, goalApi, notificationApi, profileApi, queryKeys } from '@/api';
import { useAuthStore } from '@/store/authStore';
import { reconcileScheduledNotifications, registerDevicePushToken } from '@/utils/notifications';

/**
 * Keeps offline local scheduled notifications and remote Expo push token synchronized
 * whenever preferences, budgets, goals, or income sources update for a signed-in user.
 */
export function useNotificationSchedulerSync() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const enabled = status === 'signedIn';

  const { data: prefs } = useQuery({
    queryKey: queryKeys.notifications.preferences,
    queryFn: () => notificationApi.getPreferences(),
    enabled,
  });

  const { data: budgetData } = useQuery({
    queryKey: queryKeys.budgets.month('current'),
    queryFn: () => budgetApi.getMonth(),
    enabled,
  });

  const { data: goalsData } = useQuery({
    queryKey: queryKeys.goals.list({ page: 1, limit: 25 }),
    queryFn: () => goalApi.list({ page: 1, limit: 25 }),
    enabled,
  });

  const { data: fpData } = useQuery({
    queryKey: queryKeys.profile.financial,
    queryFn: () => profileApi.getFinancialProfile(),
    enabled,
  });

  useEffect(() => {
    if (!enabled) return;
    registerDevicePushToken().catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !prefs) return;
    const firstName =
      String(user?.fullName || user?.name || '').trim().split(/\s+/)[0] || 'there';

    reconcileScheduledNotifications({
      prefs,
      budget: budgetData?.budget || null,
      goals: goalsData?.items || [],
      incomeSources: fpData?.incomeSources || [],
      firstName,
      currency: profile?.currency || 'INR',
    }).catch(() => {});
  }, [enabled, prefs, budgetData, goalsData, fpData, user, profile?.currency]);
}
