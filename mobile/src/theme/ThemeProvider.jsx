import { createContext, useContext, useMemo } from 'react';
import { getTheme } from './tokens';

const ThemeContext = createContext(null);

/**
 * Global theme provider locked to Nemo's warm light palette.
 * @param {Object} props
 * @param {import('react').ReactNode} props.children
 */
export function ThemeProvider({ children }) {
  const value = useMemo(() => {
    const theme = getTheme('light');
    return {
      ...theme,
      mode: 'light',
      setMode: () => {},
    };
  }, []);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Access active light theme tokens, colors, typography, spacing, and motion presets.
 */
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;

  return {
    ...getTheme('light'),
    mode: 'light',
    setMode: () => {},
  };
}
