export type MokuRuntimeContext =
  | "pwa"
  | "mobile-web"
  | "mobile-desktop-mode"
  | "desktop-web";

export type MokuViewportBucket = "mobile" | "desktop";

const MOBILE_BREAKPOINT_PX = 900;
const PHONE_MAX_SCREEN_PX = 600;
const PWA_SESSION_LOCK_KEY = "moku:session:pwa-lock";
const PWA_VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover";

const memoryFallback = new Map<string, string>();
let isViewportListenerAttached = false;

function isPwaDisplayMode(): boolean {
  if (typeof window === "undefined") return false;

  const url = new URL(window.location.href);
  if (url.searchParams.get("source") === "pwa") {
    return true;
  }

  const matchesDisplayMode =
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    window.matchMedia?.("(display-mode: fullscreen)").matches === true ||
    window.matchMedia?.("(display-mode: minimal-ui)").matches === true ||
    window.matchMedia?.("(display-mode: window-controls-overlay)").matches ===
      true;

  const isIosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
    true;

  const isAndroidTwaOrWebApk =
    typeof document !== "undefined" &&
    document.referrer.startsWith("android-app://");

  return matchesDisplayMode || isIosStandalone || isAndroidTwaOrWebApk;
}

function readSessionFlag(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeSessionFlag(key: string, enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(key, "1");
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function setViewportMetaContent(content: string): void {
  if (typeof document === "undefined") return;

  let viewportMeta =
    document.getElementById("moku-viewport") ||
    document.querySelector<HTMLMetaElement>('meta[name="viewport"]');

  if (!viewportMeta) {
    viewportMeta = document.createElement("meta");
    viewportMeta.id = "moku-viewport";
    viewportMeta.setAttribute("name", "viewport");
    document.head.appendChild(viewportMeta);
  }

  if (viewportMeta.getAttribute("content") !== content) {
    viewportMeta.setAttribute("content", content);
  }
}

function getDeviceSignals(): {
  isTouchDevice: boolean;
  isPhoneDesktopSiteRequested: boolean;
} {
  if (typeof window === "undefined") {
    return {
      isTouchDevice: false,
      isPhoneDesktopSiteRequested: false,
    };
  }

  const ua = window.navigator?.userAgent || "";
  const minScreen = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight
  );

  const isPhoneScreen = minScreen > 0 && minScreen < PHONE_MAX_SCREEN_PX;
  const hasMobileUa =
    /iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|Opera Mini|IEMobile/i.test(
      ua
    );

  const isTouchDevice =
    hasMobileUa ||
    (/Android|iPad|Macintosh/i.test(ua) &&
      (window.navigator?.maxTouchPoints ?? 0) > 1);

  // Saat mode "Situs Desktop" dicentang di browser HP, Chrome/Safari mengganti UA ke Desktop UA (menghapus token "Mobile")
  const isPhoneDesktopSiteRequested = isPhoneScreen && !hasMobileUa;

  return {
    isTouchDevice,
    isPhoneDesktopSiteRequested,
  };
}

export function detectMokuRuntimeContext(): MokuRuntimeContext {
  if (typeof window === "undefined") return "mobile-web";

  // 1. Kunci mutlak konteks PWA agar selalu berjalan dalam tampilan Mobile + PWA
  if (isPwaDisplayMode() || readSessionFlag(PWA_SESSION_LOCK_KEY)) {
    writeSessionFlag(PWA_SESSION_LOCK_KEY, true);
    return "pwa";
  }

  const { isTouchDevice, isPhoneDesktopSiteRequested } = getDeviceSignals();

  // 2. Mode Situs Desktop aktif pada HP -> selalu masuk konteks mobile-desktop-mode (Desktop)
  if (isPhoneDesktopSiteRequested) {
    return "mobile-desktop-mode";
  }

  // 3. Lebar viewport < 900px pada browser non-desktop-site -> Mobile Web
  if (window.innerWidth < MOBILE_BREAKPOINT_PX) {
    return "mobile-web";
  }

  // 4. Lebar viewport >= 900px pada perangkat sentuh (Tablet / Situs Desktop) -> mobile-desktop-mode
  if (isTouchDevice) {
    return "mobile-desktop-mode";
  }

  // 5. Lebar viewport >= 900px pada PC / Laptop -> desktop-web
  return "desktop-web";
}

export function detectMokuViewportBucket(
  context: MokuRuntimeContext = detectMokuRuntimeContext()
): MokuViewportBucket {
  if (context === "pwa" || context === "mobile-web") {
    return "mobile";
  }
  return "desktop";
}

function ensureInstantViewportWatcher(): void {
  if (typeof window === "undefined" || isViewportListenerAttached) return;
  isViewportListenerAttached = true;

  const handleInstantSync = () => {
    applyMokuContextAttributes();
  };

  window.addEventListener("resize", handleInstantSync, { passive: true });
  window.addEventListener("pageshow", handleInstantSync);

  const mq = window.matchMedia?.(`(min-width: ${MOBILE_BREAKPOINT_PX}px)`);
  mq?.addEventListener?.("change", handleInstantSync);
}

export function getScopedStorageKey(
  baseKey: string,
  context: MokuRuntimeContext = detectMokuRuntimeContext()
): string {
  return `moku:ctx:${context}:${baseKey}`;
}

export function readScopedStorage(
  baseKey: string,
  context: MokuRuntimeContext = detectMokuRuntimeContext()
): string | null {
  const scopedKey = getScopedStorageKey(baseKey, context);
  if (typeof window === "undefined") {
    return memoryFallback.get(scopedKey) ?? null;
  }

  try {
    const val = window.localStorage.getItem(scopedKey);
    if (val !== null) return val;
  } catch {
    // Fallback ke memory jika localStorage diblokir
  }

  return memoryFallback.get(scopedKey) ?? null;
}

export function writeScopedStorage(
  baseKey: string,
  value: string,
  context: MokuRuntimeContext = detectMokuRuntimeContext()
): void {
  const scopedKey = getScopedStorageKey(baseKey, context);
  memoryFallback.set(scopedKey, value);

  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(scopedKey, value);
  } catch {
    // Abaikan jika localStorage gagal
  }
}

export function removeScopedStorage(
  baseKey: string,
  context: MokuRuntimeContext = detectMokuRuntimeContext()
): void {
  const scopedKey = getScopedStorageKey(baseKey, context);
  memoryFallback.delete(scopedKey);

  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(scopedKey);
  } catch {
    // Abaikan jika localStorage gagal
  }
}

export function applyMokuContextAttributes(): {
  context: MokuRuntimeContext;
  viewport: MokuViewportBucket;
} {
  ensureInstantViewportWatcher();

  const context = detectMokuRuntimeContext();
  const viewport = detectMokuViewportBucket(context);

  if (context === "pwa") {
    setViewportMetaContent(PWA_VIEWPORT_CONTENT);
  }

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.setAttribute("data-moku-context", context);
    root.setAttribute("data-moku-viewport", viewport);
    root.style.removeProperty("--u");
  }

  return { context, viewport };
}
