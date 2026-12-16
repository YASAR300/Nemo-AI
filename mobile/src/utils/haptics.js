import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Trigger light tactile feedback on native platforms.
 */
export async function hapticLight() {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignore haptic failures on unsupported devices.
  }
}

/**
 * Trigger success notification haptic on native platforms.
 */
export async function hapticSuccess() {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Ignore haptic failures on unsupported devices.
  }
}
