import { Platform } from 'react-native';
import { toast as sonnerToast } from 'sonner-native';
import { triggerHaptic } from '@/utils/haptics';
import { emitWebToast } from './toastBus';

function dispatch(type, title, description) {
  if (Platform.OS === 'web') {
    emitWebToast({ type, title, description });
    return;
  }
  const opts = description ? { description } : undefined;
  if (type === 'success') sonnerToast.success(title, opts);
  else if (type === 'error') sonnerToast.error(title, opts);
  else if (type === 'warning') sonnerToast.warning(title, opts);
  else sonnerToast.info(title, opts);
}

/**
 * Themed toast helper wrapping sonner-native with semantic haptics.
 */
export const showToast = {
  success: (title, description) => {
    triggerHaptic('success');
    dispatch('success', title, description);
  },
  error: (title, description) => {
    triggerHaptic('error');
    dispatch('error', title, description);
  },
  warning: (title, description) => {
    triggerHaptic('warning');
    dispatch('warning', title, description);
  },
  info: (title, description) => {
    triggerHaptic('tap');
    dispatch('info', title, description);
  },
};
