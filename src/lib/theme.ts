import { useEffect, useState } from "react";
import {
  detectMokuRuntimeContext,
  readScopedStorage,
  writeScopedStorage,
  type MokuRuntimeContext,
} from "@/lib/moku-context";

export type AppTheme = "light" | "dark";

const THEME_BASE_KEY = "theme";
const THEME_EVENT = "moku-theme-change";

interface ThemeEventDetail {
  theme: AppTheme;
  context: MokuRuntimeContext;
}

export function getStoredTheme(
  context: MokuRuntimeContext = detectMokuRuntimeContext()
): AppTheme {
  if (typeof window === "undefined") return "light";
  const saved = readScopedStorage(THEME_BASE_KEY, context);
  if (saved === "dark" || saved === "light") return saved;
  return "light";
}

function applyThemeToDocument(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.toggle("dark", theme === "dark");
}

export function applyAppTheme(
  theme: AppTheme,
  context: MokuRuntimeContext = detectMokuRuntimeContext()
) {
  if (typeof document === "undefined") return;

  applyThemeToDocument(theme);
  writeScopedStorage(THEME_BASE_KEY, theme, context);

  window.dispatchEvent(
    new CustomEvent<ThemeEventDetail>(THEME_EVENT, {
      detail: { theme, context },
    })
  );
}

export function useAppTheme() {
  const [theme, setThemeState] = useState<AppTheme>(() => getStoredTheme());

  useEffect(() => {
    const activeContext = detectMokuRuntimeContext();
    applyThemeToDocument(theme);
    writeScopedStorage(THEME_BASE_KEY, theme, activeContext);
  }, [theme]);

  useEffect(() => {
    const handleSync = (ev: Event) => {
      const detail = (ev as CustomEvent<ThemeEventDetail>).detail;
      if (!detail) return;
      const currentContext = detectMokuRuntimeContext();
      if (
        detail.context === currentContext &&
        (detail.theme === "dark" || detail.theme === "light")
      ) {
        setThemeState(detail.theme);
        applyThemeToDocument(detail.theme);
      }
    };

    const handleContextSwitch = () => {
      const nextTheme = getStoredTheme(detectMokuRuntimeContext());
      setThemeState(nextTheme);
      applyThemeToDocument(nextTheme);
    };

    window.addEventListener(THEME_EVENT, handleSync);
    window.addEventListener("resize", handleContextSwitch);
    window.addEventListener("orientationchange", handleContextSwitch);

    return () => {
      window.removeEventListener(THEME_EVENT, handleSync);
      window.removeEventListener("resize", handleContextSwitch);
      window.removeEventListener("orientationchange", handleContextSwitch);
    };
  }, []);

  const toggleTheme = () => {
    const activeContext = detectMokuRuntimeContext();
    const next: AppTheme = theme === "dark" ? "light" : "dark";
    setThemeState(next);
    applyAppTheme(next, activeContext);
    return next;
  };

  return {
    theme,
    isDark: theme === "dark",
    setTheme: (next: AppTheme) => {
      const activeContext = detectMokuRuntimeContext();
      setThemeState(next);
      applyAppTheme(next, activeContext);
    },
    toggleTheme,
  };
}
