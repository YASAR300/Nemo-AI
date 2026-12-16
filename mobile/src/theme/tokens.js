/**
 * Core Nemo design tokens supporting light and dark color schemes.
 */

export const palette = {
  mint50: '#F0FDFA',
  mint100: '#CCFBF1',
  mint400: '#2DD4BF',
  mint500: '#14B8A6',
  mint600: '#0D9488',
  mint700: '#0F766E',
  slate50: '#F8FAFC',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',
  slate950: '#090E17',
  white: '#FFFFFF',
  emerald500: '#10B981',
  amber500: '#F59E0B',
  red500: '#EF4444',
  blue500: '#3B82F6',
};

export const lightTheme = {
  scheme: 'light',
  bg: palette.slate50,
  card: palette.white,
  cardElevated: palette.white,
  text: palette.slate900,
  textMuted: palette.slate500,
  border: palette.slate200,
  primary: palette.mint500,
  primaryDeep: palette.mint700,
  primarySoft: palette.mint50,
  success: palette.emerald500,
  warning: palette.amber500,
  danger: palette.red500,
  info: palette.blue500,
};

export const darkTheme = {
  scheme: 'dark',
  bg: palette.slate950,
  card: palette.slate900,
  cardElevated: palette.slate800,
  text: palette.slate50,
  textMuted: palette.slate400,
  border: palette.slate800,
  primary: palette.mint400,
  primaryDeep: palette.mint500,
  primarySoft: '#112A2A',
  success: palette.emerald500,
  warning: palette.amber500,
  danger: palette.red500,
  info: palette.blue500,
};

export const fonts = {
  displaySemiBold: 'Sora_600SemiBold',
  displayBold: 'Sora_700Bold',
  bodyRegular: 'PlusJakartaSans_400Regular',
  bodyMedium: 'PlusJakartaSans_500Medium',
  bodySemiBold: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  pill: 999,
};

/**
 * Resolve active theme colors from system color scheme.
 * @param {'light' | 'dark' | null | undefined} colorScheme
 * @returns {typeof lightTheme}
 */
export function getTheme(colorScheme) {
  return colorScheme === 'dark' ? darkTheme : lightTheme;
}
