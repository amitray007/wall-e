import { useEffect, useState } from 'react';
import { setBarColor } from '../lib/bar-color';

export type Theme = 'light' | 'dark';

/** `--background` of each theme, for the browser bars. */
const BAR_COLORS: Record<Theme, string> = { light: '#fafafa', dark: '#0a0a0b' };

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localStorage.getItem('theme') as Theme;
    return stored || 'dark';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    setBarColor(BAR_COLORS[theme]);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  return { theme, setTheme, toggleTheme };
}
