export type MokuRuntimeContext =
  | "pwa"
  | "mobile-web"
  | "mobile-desktop-mode"
  | "desktop-web";

export type MokuViewportBucket = "mobile" | "desktop";

const MOBILE_BREAKPOINT_PX = 900;
const PWA_SESSION_LOCK_KEY = "moku:session:pwa-lock";
const PWA_VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover";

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

function readPwaSessionLock(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(PWA_SESSION_LOCK_KEY) === "1";
  } catch {
    return false;
  }
}

function writePwaSessionLock(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PWA_SESSION_LOCK_KEY, "1");
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function enforcePwaViewportLock(): void {
  if (typeof document === "undefined") return;

  let viewportMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="viewport"]'
  );

  if (!viewportMeta) {
    viewportMeta = document.createElement("meta");
    viewportMeta.name = "viewport";
    document.head.appendChild(viewportMeta);
  }

  if (viewportMeta.getAttribute("content") !== PWA_VIEWPORT_CONTENT) {
    viewportMeta.setAttribute("content", PWA_VIEWPORT_CONTENT);
  }
}

export function detectMokuRuntimeContext(): MokuRuntimeContext {
  if (typeof window === "undefined") return "mobile-web";

  // 1. Kunci mutlak konteks PWA agar kebal terhadap mode Situs Desktop Chrome Android
  if (isPwaDisplayMode() || readPwaSessionLock()) {
    writePwaSessionLock();
    return "pwa";
  }

  // 2. Lebar layar < 900px = tidak centang Situs Desktop (mobile-web)
  if (window.innerWidth < MOBILE_BREAKPOINT_PX) {
    return "mobile-web";
  }

  // 3. Lebar layar >= 900px pada perangkat sentuh/mobile = Situs Desktop dicentang
  const ua = window.navigator?.userAgent || "";
  const isMobileDevice =
    /Android|iPhone|iPad|iPod|Mobile|BlackBerry|IEMobile|Opera Mini/i.test(
      ua
    ) ||
    (window.navigator?.maxTouchPoints ?? 0) > 1;

  if (isMobileDevice) {
    return "mobile-desktop-mode";
  }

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

  // Tangkap dan langsung bersihkan tanda handoff sekali jalan (tanpa cooldown/delay)
  const handoff = url.searchParams.get("moku-handoff");
  if (handoff === "to-desktop" || handoff === "to-mobile") {
    url.searchParams.delete("moku-handoff");
    const cleanQuery = url.searchParams.toString();
    window.history.replaceState(
      {},
      "",
      `${pathname}${cleanQuery ? `?${cleanQuery}` : ""}${hash}`
    );

    if (
      (handoff === "to-desktop" && isDesktopHost) ||
      (handoff === "to-mobile" && isMobileHost)
    ) {
      return;
    }
  }

  const buildTargetUrl = (
    origin: string,
    nextHandoff: "to-desktop" | "to-mobile"
  ) => {
    const nextParams = new URLSearchParams(search);
    nextParams.set("moku-handoff", nextHandoff);
    const qs = nextParams.toString();
    return `${origin}${pathname}${qs ? `?${qs}` : ""}${hash}`;
  };

  // Centang Situs Desktop (atau buka dari PC) -> langsung pindah ke moku-id.vercel.app
  if (
    isMobileHost &&
    (context === "mobile-desktop-mode" || context === "desktop-web")
  ) {
    triggerInstantDomainSwitch(
      buildTargetUrl(MOKU_DESKTOP_ORIGIN, "to-desktop")
    );
    return;
  }

  // Tidak centang Situs Desktop (atau PWA) -> langsung pindah ke moku-mobile.vercel.app
  if (isDesktopHost && (context === "mobile-web" || context === "pwa")) {
    triggerInstantDomainSwitch(
      buildTargetUrl(MOKU_MOBILE_ORIGIN, "to-mobile")
    );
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
    enforcePwaViewportLock();
  }

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.setAttribute("data-moku-context", context);
    root.setAttribute("data-moku-viewport", viewport);
  }

  syncMokuDomainByContext(context);

  return { context, viewport };
}
