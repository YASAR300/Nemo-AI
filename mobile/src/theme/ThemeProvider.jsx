import { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { getTheme } from './tokens';

const ThemeContext = createContext(null);

/**
 * Global theme provider supporting Light (default Soft Finance), Dark, and System modes.
 * @param {Object} props
 * @param {import('react').ReactNode} props.children
 */
export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const themePreference = usePreferencesStore((s) => s.themePreference);
  const updatePrefs = usePreferencesStore((s) => s.updatePrefs);

  const resolvedMode =
    themePreference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : themePreference === 'dark'
        ? 'dark'
        : 'light';

  const value = useMemo(() => {
    const theme = getTheme(resolvedMode);
    return {
      ...theme,
      mode: resolvedMode,
      preference: themePreference,
      setMode: (next) => updatePrefs({ themePreference: next }),
    };
  }, [resolvedMode, themePreference, updatePrefs]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Access active theme tokens, colors, typography, spacing, and motion presets.
 */
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;

  return {
    ...getTheme('light'),
    mode: 'light',
    preference: 'light',
    setMode: () => {},
  };
}
