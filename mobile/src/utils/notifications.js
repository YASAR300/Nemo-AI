import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Linking, Platform, TurboModuleRegistry } from 'react-native';
import { notificationApi } from '@/api/notificationApi';
import { formatCurrency } from '@/utils/currency';

const PUSH_TOKEN_KEY = '@nemo/expo_push_token_v1';
let configured = false;

export function isNotificationsAvailable() {
  if (Platform.OS === 'web') return false;
  return Boolean(
    TurboModuleRegistry.get('ExpoNotificationsHandlerModule') ||
      TurboModuleRegistry.get('ExpoNotificationPresenter')
  );
}

export function getNotificationsModule() {
  if (!isNotificationsAvailable()) return null;
  try {
    return require('expo-notifications');
  } catch {
    return null;
  }
}

async function setupChannelsAndHandler(Notifications) {
  if (configured) return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });

  if (Platform.OS === 'android') {
    await Promise.all([
      Notifications.setNotificationChannelAsync('nemo-reminders', {
        name: 'Reminders & Check-ins',
        importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 180],
        lightColor: '#3FA66B',
      }),
      Notifications.setNotificationChannelAsync('nemo-alerts', {
        name: 'Spending & Statement Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 220, 100, 220],
        lightColor: '#F5A524',
      }),
      Notifications.setNotificationChannelAsync('nemo-summaries', {
        name: 'Weekly & Monthly Summaries',
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#3FA66B',
      }),
    ]);
  }

  configured = true;
}

export async function getNotificationPermissionState() {
  const Notifications = getNotificationsModule();
  if (!Notifications) return { available: false, status: 'unavailable', canAskAgain: false };
  try {
    const perms = await Notifications.getPermissionsAsync();
    return {
      available: true,
      status: perms.status,
      granted: perms.status === 'granted',
      canAskAgain: perms.canAskAgain ?? true,
    };
  } catch {
    return { available: false, status: 'unavailable', canAskAgain: false };
  }
}

/**
 * Configure channels, ask OS notification permission if needed, obtain Expo push token,
 * and persist it to POST /api/v1/notifications/token.
 */
export async function ensureNotificationPermissions({ registerRemote = true } = {}) {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;

  try {
    await setupChannelsAndHandler(Notifications);
    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;
    if (finalStatus !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      finalStatus = req.status;
    }
    if (finalStatus !== 'granted') return false;

    if (registerRemote) {
      await registerDevicePushToken().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export async function registerDevicePushToken() {
  const Notifications = getNotificationsModule();
  if (!Notifications) return null;

  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ||
      Constants?.easConfig?.projectId;
    if (!projectId) return null;

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const expoPushToken = tokenData?.data;
    if (!expoPushToken) return null;

    await AsyncStorage.setItem(PUSH_TOKEN_KEY, expoPushToken);
    await notificationApi.registerToken({
      expoPushToken,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      deviceName: Constants.deviceName || undefined,
    });
    return expoPushToken;
  } catch {
    return null;
  }
}

export async function unregisterDevicePushToken() {
  try {
    const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    await notificationApi.unregisterToken(token || undefined).catch(() => {});
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY).catch(() => {});
  } catch {
    // Best-effort cleanup
  }
}

export async function openSystemNotificationSettings() {
  try {
    await Linking.openSettings();
  } catch {
    // Ignore on unsupported simulators
  }
}

/**
 * Fire an immediate local notification (e.g. background statement ready or manual test).
 */
export async function fireLocalNotification({ title, body, data = {}, channelId = 'nemo-alerts' }) {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;

  try {
    const granted = await ensureNotificationPermissions({ registerRemote: false });
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
        ...(Platform.OS === 'android' ? { channelId } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelAllScheduledNotifications() {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore failures
  }
}

/**
 * Reconcile reliable offline local scheduled notifications from preferences and cached user data
 * so reminders fire accurately even when the app is killed.
 */
export async function reconcileScheduledNotifications({
  prefs,
  budget = null,
  goals = [],
  incomeSources = [],
  firstName = 'there',
  currency = 'INR',
} = {}) {
  const Notifications = getNotificationsModule();
  if (!Notifications) return { scheduled: 0 };

  try {
    const perms = await Notifications.getPermissionsAsync();
    if (perms.status !== 'granted') return { scheduled: 0 };

    await setupChannelsAndHandler(Notifications);

    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of existing) {
      if (item?.content?.data?.scheduledBy === 'nemo') {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
      }
    }

    if (!prefs || prefs.enabled === false) {
      return { scheduled: 0 };
    }

    let scheduled = 0;
    const scheduleLocal = async ({ title, body, data, trigger, channelId = 'nemo-reminders' }) => {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          data: { ...(data || {}), scheduledBy: 'nemo' },
          ...(Platform.OS === 'android' ? { channelId } : {}),
        },
        trigger,
      });
      scheduled += 1;
    };

    // 1. Monthly budget review reminder (1st of month, 09:30)
    if (prefs.monthlyBudgetReminder !== false) {
      await scheduleLocal({
        title: `Hey ${firstName}, time for a fresh monthly budget`,
        body: 'Review or adjust your category limits for this month in 30 seconds.',
        data: { route: '/(tabs)/plan', type: 'monthly_budget_reminder' },
        channelId: 'nemo-reminders',
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
          day: 1,
          hour: 9,
          minute: 30,
        },
      });
    }

    // 2. Monthly financial summary (next occurrence of month's final day at 20:00)
    if (prefs.monthlySummary !== false) {
      const now = new Date();
      const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 20, 0, 0);
      const targetEnd =
        endOfThisMonth.getTime() > now.getTime() + 60000
          ? endOfThisMonth
          : new Date(now.getFullYear(), now.getMonth() + 2, 0, 20, 0, 0);

      const spentStr =
        budget?.totalSpent > 0 ? formatCurrency(budget.totalSpent, { currency }) : null;
      await scheduleLocal({
        title: 'Monthly money wrap-up is ready',
        body: spentStr
          ? `You've logged ${spentStr} so far this month. Tap to view your full summary.`
          : 'Tap to inspect your monthly cashflow and leftover savings.',
        data: { route: '/(tabs)', type: 'monthly_summary' },
        channelId: 'nemo-summaries',
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: targetEnd,
        },
      });
    }

    // 3. Savings goal nudge (weekly or monthly)
    if (prefs.goalReminderFrequency !== 'off' && Array.isArray(goals) && goals.length > 0) {
      const topGoal = goals.find((g) => g.status === 'active') || goals[0];
      const remaining = Math.max(
        0,
        Number(topGoal.targetAmount || 0) - Number(topGoal.currentAmount || 0)
      );
      const body =
        remaining > 0
          ? `${formatCurrency(remaining, { currency })} left to reach "${topGoal.name}". Keep the streak alive!`
          : `Check in on "${topGoal.name}" and keep building momentum.`;

      if (prefs.goalReminderFrequency === 'monthly') {
        await scheduleLocal({
          title: `Goal check-in: ${topGoal.name}`,
          body,
          data: { route: `/goals/${topGoal.id}`, goalId: topGoal.id, type: 'goal_reminder' },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
            day: 5,
            hour: 10,
            minute: 0,
          },
        });
      } else {
        await scheduleLocal({
          title: `Weekly nudge: ${topGoal.name}`,
          body,
          data: { route: `/goals/${topGoal.id}`, goalId: topGoal.id, type: 'goal_reminder' },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: 2, // Monday in Expo (1=Sun..7=Sat)
            hour: 10,
            minute: 0,
          },
        });
      }
    }

    // 4. Optional daily spending check-in at user-selected HH:MM
    if (prefs.dailyCheckin && prefs.dailyCheckinTime) {
      const [hh, mm] = String(prefs.dailyCheckinTime).split(':').map(Number);
      if (Number.isFinite(hh) && Number.isFinite(mm)) {
        await scheduleLocal({
          title: 'Quick evening check-in',
          body: "Log today's spending in 10 seconds to keep Safe-to-Spend spot on.",
          data: { route: '/(tabs)/money', action: 'add_expense', type: 'daily_checkin' },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: hh,
            minute: mm,
          },
        });
      }
    }

    // 5. Payday reminder from nextPayDate
    if (prefs.paydayCheckins !== false && Array.isArray(incomeSources)) {
      const now = Date.now();
      for (const src of incomeSources) {
        if (!src?.isActive || !src?.nextPayDate) continue;
        const payDt = new Date(`${String(src.nextPayDate).slice(0, 10)}T09:15:00`);
        if (Number.isNaN(payDt.getTime()) || payDt.getTime() <= now + 60000) continue;

        await scheduleLocal({
          title: `Payday check-in: ${src.name}`,
          body: `Expecting ${formatCurrency(src.amount || 0, { currency })}? Tap to mark it received.`,
          data: { route: '/(tabs)/money', incomeSourceId: src.id, type: 'payday_checkin' },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: payDt,
          },
        });
      }
    }

    return { scheduled };
  } catch {
    return { scheduled: 0 };
  }
}

/**
 * Translate notification deep-link payload paths (/budgets, /goals/:id, /chat?prompt=..., /statements/:id)
 * into Expo Router navigation targets.
 */
export function resolveNotificationRoute(data = {}) {
  const rawRoute = String(data?.route || '').trim();
  if (!rawRoute) {
    if (data?.statementId) return { pathname: `/statement/${data.statementId}` };
    if (data?.goalId) {
      return { pathname: '/(tabs)/plan', params: { segment: 'goals', goalId: String(data.goalId) } };
    }
    return { pathname: '/notifications' };
  }

  if (rawRoute === '/budgets') return { pathname: '/(tabs)/plan', params: { segment: 'budgets' } };
  if (rawRoute.startsWith('/goals/')) {
    const goalId = rawRoute.split('/goals/')[1];
    return { pathname: '/(tabs)/plan', params: { segment: 'goals', goalId } };
  }
  if (rawRoute.startsWith('/statements/')) {
    const statementId = rawRoute.split('/statements/')[1];
    return { pathname: `/statement/${statementId}` };
  }
  if (rawRoute.startsWith('/chat')) {
    const queryIdx = rawRoute.indexOf('?');
    let prompt = data?.prompt || '';
    if (queryIdx >= 0) {
      const sp = new URLSearchParams(rawRoute.slice(queryIdx + 1));
      prompt = sp.get('prompt') || prompt;
    }
    return { pathname: '/(tabs)/nemo', params: prompt ? { prompt } : {} };
  }

  return { pathname: rawRoute, ...(data?.action ? { params: { action: data.action } } : {}) };
}

/**
 * Attach foreground listener, tap response listener, and cold-start tap check.
 */
export function attachNotificationListeners({ onForegroundNotification, onTapNotification }) {
  const Notifications = getNotificationsModule();
  if (!Notifications) return () => {};

  setupChannelsAndHandler(Notifications).catch(() => {});

  const fgSub = Notifications.addNotificationReceivedListener((notification) => {
    const content = notification?.request?.content;
    if (content) {
      onForegroundNotification?.({
        title: content.title || 'Nemo AI',
        body: content.body || '',
        data: content.data || {},
      });
    }
  });

  const respSub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response?.notification?.request?.content?.data || {};
    onTapNotification?.(data);
  });

  Notifications.getLastNotificationResponseAsync()
    .then((lastResp) => {
      if (lastResp) {
        const data = lastResp?.notification?.request?.content?.data || {};
        if (Object.keys(data).length > 0) {
          onTapNotification?.(data);
        }
      }
    })
    .catch(() => {});

  return () => {
    fgSub?.remove?.();
    respSub?.remove?.();
  };
}
