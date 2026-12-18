import { createContext, useContext, useEffect, useState } from 'react';

export const HMS_THEMES = [
  { id: 'teal', label: 'Medical Teal', dot: '#0D9488' },
  { id: 'sky', label: 'Clinical Sky', dot: '#0284C7' },
  { id: 'sage', label: 'Calm Sage', dot: '#059669' },
];

const ThemeContext = createContext({
  theme: 'teal',
  setTheme: () => {},
});

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('hms_theme');
    return saved && HMS_THEMES.some((t) => t.id === saved) ? saved : 'teal';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('hms_theme', theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
