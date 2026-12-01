export type MokuRuntimeContext =
  | "pwa"
  | "mobile-web"
  | "mobile-desktop-mode"
  | "desktop-web";

export type MokuViewportBucket = "mobile" | "desktop";

const MOBILE_BREAKPOINT_PX = 900;
const TABLET_MIN_SCREEN_PX = 600;
const PWA_SESSION_LOCK_KEY = "moku:session:pwa-lock";
const ID_WAS_DESKTOP_KEY = "moku:id:was-desktop";
const PWA_VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover";
const DESKTOP_HOST_VIEWPORT_CONTENT = "width=1280";

const MOKU_MOBILE_ORIGIN = "https://moku-mobile.vercel.app";
const MOKU_DESKTOP_ORIGIN = "https://moku-id.vercel.app";

const memoryFallback = new Map<string, string>();
let isRedirectingDomain = false;
let isViewportListenerAttached = false;

function isPwaDisplayMode(): boolean {
  if (typeof window === "undefined") return false;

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

function getDeviceClassification(): {
  isPhoneScreen: boolean;
  hasMobileUa: boolean;
  isTouchDevice: boolean;
  isTabletOrDesktopDevice: boolean;
  isPhoneDesktopSiteChecked: boolean;
} {
  if (typeof window === "undefined") {
    return {
      isPhoneScreen: true,
      hasMobileUa: true,
      isTouchDevice: true,
      isTabletOrDesktopDevice: false,
      isPhoneDesktopSiteChecked: false,
    };
  }

  const ua = window.navigator?.userAgent || "";
  const minScreen = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight
  );

  const isPhoneScreen = minScreen > 0 && minScreen < TABLET_MIN_SCREEN_PX;
  const hasMobileUa =
    /iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|Opera Mini|IEMobile/i.test(
      ua
    );
  const isTouchDevice =
    hasMobileUa ||
    /Android|iPad|Macintosh/i.test(ua) && (window.navigator?.maxTouchPoints ?? 0) > 1;

  // Tablet (layar fisik >= 600px, iPad, atau Android non-Mobile) maupun PC otomatis Desktop
  const isTabletOrDesktopDevice = !isPhoneScreen && !hasMobileUa;

  // Pada HP: Situs Desktop aktif jika UA berubah ke Desktop UA (tanpa "Mobile") atau viewport >= 900px
  const isPhoneDesktopSiteChecked =
    isPhoneScreen && (!hasMobileUa || window.innerWidth >= MOBILE_BREAKPOINT_PX);

  return {
    isPhoneScreen,
    hasMobileUa,
    isTouchDevice,
    isTabletOrDesktopDevice,
    isPhoneDesktopSiteChecked,
  };
}

export function detectMokuRuntimeContext(): MokuRuntimeContext {
  if (typeof window === "undefined") return "mobile-web";

  // 1. Kunci mutlak konteks PWA agar kebal terhadap mode Situs Desktop Chrome Android
  if (isPwaDisplayMode() || readSessionFlag(PWA_SESSION_LOCK_KEY)) {
    writeSessionFlag(PWA_SESSION_LOCK_KEY, true);
    return "pwa";
  }

  const {
    isTouchDevice,
    isTabletOrDesktopDevice,
    isPhoneDesktopSiteChecked,
  } = getDeviceClassification();

  const isDesktopHost = window.location.hostname === "moku-id.vercel.app";

  // 2. Di moku-id.vercel.app:
  if (isDesktopHost) {
    if (isTabletOrDesktopDevice || isPhoneDesktopSiteChecked) {
      writeSessionFlag(ID_WAS_DESKTOP_KEY, true);
      return isTouchDevice ? "mobile-desktop-mode" : "desktop-web";
    }

    // Jika sebelumnya sedang memakai Situs Desktop di HP lalu pengguna MELEPAS centangnya -> pindah ke mobile-web
    if (readSessionFlag(ID_WAS_DESKTOP_KEY)) {
      return "mobile-web";
    }

    // Jika dibuka langsung ke moku-id.vercel.app tanpa centang -> tetap tampilkan Desktop
    return isTouchDevice ? "mobile-desktop-mode" : "desktop-web";
  }

  // 3. Di moku-mobile.vercel.app / localhost:
  if (isTabletOrDesktopDevice) {
    return isTouchDevice ? "mobile-desktop-mode" : "desktop-web";
  }

  if (isPhoneDesktopSiteChecked) {
    return "mobile-desktop-mode";
  }

  return "mobile-web";
}

export function detectMokuViewportBucket(
  context: MokuRuntimeContext = detectMokuRuntimeContext()
): MokuViewportBucket {
  if (context === "pwa" || context === "mobile-web") {
    return "mobile";
  }
  return "desktop";
}

function triggerInstantDomainSwitch(targetUrl: string): void {
  if (typeof window === "undefined" || isRedirectingDomain) return;
  isRedirectingDomain = true;

  if (typeof document !== "undefined") {
    document.documentElement.style.visibility = "hidden";
  }

  window.location.replace(targetUrl);
}

function syncMokuDomainByContext(context: MokuRuntimeContext): void {
  if (typeof window === "undefined" || isRedirectingDomain) return;

  const { hostname, pathname, search, hash } = window.location;
  const isMobileHost = hostname === "moku-mobile.vercel.app";
  const isDesktopHost = hostname === "moku-id.vercel.app";

  if (!isMobileHost && !isDesktopHost) return;

  const url = new URL(window.location.href);
  const layoutOverride = url.searchParams.get("moku-layout");
  if (layoutOverride === "mobile" || layoutOverride === "desktop") return;

  // Tablet / PC atau HP yang mencentang Situs Desktop -> pindah ke moku-id.vercel.app
  if (
    isMobileHost &&
    (context === "mobile-desktop-mode" || context === "desktop-web")
  ) {
    url.searchParams.set("moku-from", "mobile");
    triggerInstantDomainSwitch(
      `${MOKU_DESKTOP_ORIGIN}${pathname}?${url.searchParams.toString()}${hash}`
    );
    return;
  }

  // HP yang melepas centang Situs Desktop (atau PWA) di moku-id.vercel.app -> kembali ke moku-mobile.vercel.app
  if (isDesktopHost && (context === "mobile-web" || context === "pwa")) {
    writeSessionFlag(ID_WAS_DESKTOP_KEY, false);
    triggerInstantDomainSwitch(`${MOKU_MOBILE_ORIGIN}${pathname}${search}${hash}`);
  }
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
  } else if (
    typeof window !== "undefined" &&
    window.location.hostname === "moku-id.vercel.app" &&
    viewport === "desktop" &&
    window.innerWidth < MOBILE_BREAKPOINT_PX
  ) {
    setViewportMetaContent(DESKTOP_HOST_VIEWPORT_CONTENT);
  }

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.setAttribute("data-moku-context", context);
    root.setAttribute("data-moku-viewport", viewport);
  }

  syncMokuDomainByContext(context);

  return { context, viewport };
}
