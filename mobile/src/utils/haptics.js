import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { usePreferencesStore } from '@/store/usePreferencesStore';

/**
 * Trigger a semantic haptic feedback pattern on native platforms when enabled in Appearance settings.
 * @param {'tap' | 'select' | 'success' | 'warning' | 'error' | 'heavy'} [type='tap']
 */
export async function triggerHaptic(type = 'tap') {
  if (Platform.OS === 'web') return;
  if (!usePreferencesStore.getState().hapticsEnabled) return;
  try {
    switch (type) {
      case 'select':
        await Haptics.selectionAsync();
        break;
      case 'success':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      case 'heavy':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'tap':
      default:
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
    }
  } catch {
    // Ignore haptic failures on unsupported devices or simulators.
  }
}

export function hapticLight() {
  return triggerHaptic('tap');
}

export function hapticSuccess() {
  return triggerHaptic('success');
}
