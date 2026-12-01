export type MokuRuntimeContext =
  | "pwa"
  | "mobile-web"
  | "mobile-desktop-mode"
  | "desktop-web";

export type MokuViewportBucket = "mobile" | "desktop";

const MOBILE_BREAKPOINT_PX = 900;
const memoryFallback = new Map<string, string>();

export function detectMokuRuntimeContext(): MokuRuntimeContext {
  if (typeof window === "undefined") return "mobile-web";

  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    window.matchMedia?.("(display-mode: fullscreen)").matches === true ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;

  if (isStandalone) {
    return "pwa";
  }

  // Lebar layar < 900px selalu masuk mobile-web (akurat di HP asli maupun simulator PC)
  if (window.innerWidth < MOBILE_BREAKPOINT_PX) {
    return "mobile-web";
  }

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
  const context = detectMokuRuntimeContext();
  const viewport = detectMokuViewportBucket(context);

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.setAttribute("data-moku-context", context);
    root.setAttribute("data-moku-viewport", viewport);
  }

  return { context, viewport };
}
