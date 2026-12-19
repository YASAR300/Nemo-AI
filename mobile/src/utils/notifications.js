import { Platform, TurboModuleRegistry } from 'react-native';

let configured = false;

export function isNotificationsAvailable() {
  if (Platform.OS === 'web') return false;
  return Boolean(
    TurboModuleRegistry.get('ExpoNotificationsHandlerModule') ||
      TurboModuleRegistry.get('ExpoNotificationPresenter')
  );
}

function getNotificationsModule() {
  if (!isNotificationsAvailable()) return null;
  try {
    return require('expo-notifications');
  } catch {
    return null;
  }
}

/**
 * Configure foreground notification presentation & Android channel once.
 */
export async function ensureNotificationPermissions() {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;

  try {
    if (!configured) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('nemo-statements', {
          name: 'Statement Updates',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      configured = true;
    }

    const perms = await Notifications.getPermissionsAsync();
    if (perms.status === 'granted') return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Fire an immediate local notification (used when background statement processing finishes).
 * @param {{ title: string, body: string, data?: Record<string, unknown> }} params
 */
export async function fireLocalNotification({ title, body, data = {} }) {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;

  try {
    const granted = await ensureNotificationPermissions();
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
