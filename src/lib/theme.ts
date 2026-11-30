import { useEffect, useState } from "react";

export type AppTheme = "light" | "dark";

const THEME_STORAGE_KEY = "moku-theme";
const THEME_EVENT = "moku-theme-change";

export function getStoredTheme(): AppTheme {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage error
  }
  return "light";
}

export function applyAppTheme(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.toggle("dark", theme === "dark");

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }

  window.dispatchEvent(new CustomEvent<AppTheme>(THEME_EVENT, { detail: theme }));
}

export function useAppTheme() {
  const [theme, setThemeState] = useState<AppTheme>(() => getStoredTheme());

  useEffect(() => {
    applyAppTheme(theme);
  }, [theme]);

  useEffect(() => {
    const handleSync = (ev: Event) => {
      const next = (ev as CustomEvent<AppTheme>).detail;
      if (next === "dark" || next === "light") {
        setThemeState(next);
      }
    };
    window.addEventListener(THEME_EVENT, handleSync);
    return () => window.removeEventListener(THEME_EVENT, handleSync);
  }, []);

  const toggleTheme = () => {
    const next: AppTheme = theme === "dark" ? "light" : "dark";
    setThemeState(next);
    applyAppTheme(next);
    return next;
  };

  return {
    theme,
    isDark: theme === "dark",
    setTheme: (next: AppTheme) => {
      setThemeState(next);
      applyAppTheme(next);
    },
    toggleTheme,
  };
}
