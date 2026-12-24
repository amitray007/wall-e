import { useEffect } from 'react';
import { useStoredState } from './useStoredState';
import { setBarColor } from '../lib/bar-color';

export type Theme = 'light' | 'dark';

/** `--background` of each theme, for the browser bars. */
const BAR_COLORS: Record<Theme, string> = { light: '#fafafa', dark: '#0a0a0b' };

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

export function useTheme() {
  const [theme, setTheme] = useStoredState<Theme>('theme', 'dark', isTheme);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    setBarColor(BAR_COLORS[theme]);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  return { theme, setTheme, toggleTheme };
}
