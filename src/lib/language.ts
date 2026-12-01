import { useCallback, useEffect, useSyncExternalStore } from "react";

export type AppLanguage = "id" | "en";

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  flagSrc: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: "id",
    label: "Bahasa Indonesia",
    flagSrc: "/images/moku/bahasa/bahasa-indonesia.png",
  },
  {
    code: "en",
    label: "English",
    flagSrc: "/images/moku/bahasa/bahasa-inggris.png",
  },
];

const LANGUAGE_EVENT = "moku:language-change";

function detectDisplayContext():
  | "pwa"
  | "mobile-web"
  | "mobile-desktop-mode"
  | "desktop-web" {
  if (typeof window === "undefined") return "mobile-web";

  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    Boolean((window.navigator as { standalone?: boolean }).standalone);

  if (isStandalone) return "pwa";

  const ua = window.navigator.userAgent || "";
  const isTouchDevice =
    (window.navigator.maxTouchPoints ?? 0) > 0 || "ontouchstart" in window;
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  if (isMobileUa) return "mobile-web";
  if (isTouchDevice && window.innerWidth >= 768) return "mobile-desktop-mode";
  return "desktop-web";
}

function getStorageKey(): string {
  return `moku_ui_language_${detectDisplayContext()}`;
}

export function getAppLanguage(): AppLanguage {
  if (typeof window === "undefined") return "id";
  try {
    const saved = window.localStorage.getItem(getStorageKey());
    return saved === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

export function setAppLanguage(nextLang: AppLanguage): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getStorageKey(), nextLang);
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
  document.documentElement.lang = nextLang;
  window.dispatchEvent(
    new CustomEvent<AppLanguage>(LANGUAGE_EVENT, { detail: nextLang })
  );
}

function subscribeLanguage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key === getStorageKey()) {
      callback();
    }
  };
  const handleCustom = () => callback();

  window.addEventListener("storage", handleStorage);
  window.addEventListener(LANGUAGE_EVENT, handleCustom);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(LANGUAGE_EVENT, handleCustom);
  };
}

export function useAppLanguage() {
  const language = useSyncExternalStore(
    subscribeLanguage,
    getAppLanguage,
    () => "id" as AppLanguage
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language]);

  const changeLanguage = useCallback((nextLang: AppLanguage) => {
    setAppLanguage(nextLang);
  }, []);

  return {
    language,
    isEnglish: language === "en",
    isIndonesian: language === "id",
    setLanguage: changeLanguage,
  };
}
