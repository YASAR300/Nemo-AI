import { darkColors, lightColors } from './colors';
import { fontFamilies, typography } from './typography';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};

export const radius = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
};

export const motion = {
  durations: {
    instant: 110,
    fast: 180,
    normal: 280,
    slow: 450,
  },
  springs: {
    gentle: { damping: 18, stiffness: 140, mass: 1 },
    bouncy: { damping: 11, stiffness: 220, mass: 0.85 },
    snappy: { damping: 20, stiffness: 320, mass: 0.8 },
  },
};

export const hapticMap = {
  tap: 'tap',
  select: 'select',
  success: 'success',
  warning: 'warning',
  error: 'error',
  heavy: 'heavy',
};

/**
 * Create cross-platform shadow presets tuned for light or dark scheme.
 * @param {'light' | 'dark'} scheme
 */
export function createShadows(scheme) {
  const isDark = scheme === 'dark';
  const shadowColor = isDark ? '#000000' : '#12372A';
  return {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.28 : 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    md: {
      shadowColor,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.36 : 0.08,
      shadowRadius: 16,
      elevation: 5,
    },
    lg: {
      shadowColor,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 24,
      elevation: 10,
    },
  };
}

/**
 * Resolve complete theme object for a given color scheme.
 * @param {'light' | 'dark' | null | undefined} colorScheme
 */
export function getTheme(colorScheme) {
  const scheme = colorScheme === 'dark' ? 'dark' : 'light';
  const colors = scheme === 'dark' ? darkColors : lightColors;
  return {
    scheme,
    isDark: scheme === 'dark',
    colors,
    fonts: fontFamilies,
    typography,
    spacing,
    radius,
    shadows: createShadows(scheme),
    motion,
    haptics: hapticMap,
  };
}

export { darkColors, fontFamilies, lightColors, typography };
