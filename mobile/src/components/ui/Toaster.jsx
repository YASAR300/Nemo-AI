import { Toaster as SonnerToaster } from 'sonner-native';
import { useTheme } from '@/theme';

/**
 * Native Toaster configured with Nemo theme styles.
 */
export function Toaster() {
  const { colors, fonts, radius } = useTheme();

  return (
    <SonnerToaster
      position="top-center"
      toastOptions={{
        style: {
          backgroundColor: colors.surfaceElevated,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.lg,
        },
        titleStyle: {
          fontFamily: fonts.bodyBold,
          color: colors.ink,
          fontSize: 14,
        },
        descriptionStyle: {
          fontFamily: fonts.bodyRegular,
          color: colors.inkMuted,
          fontSize: 12,
        },
      }}
    />
  );
}
