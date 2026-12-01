import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router-dom";
import { useIonRouter } from "@ionic/react";

import AppSidebar from "@/components/layout/app-sidebar";
import AppHeader from "@/components/layout/app-header";
import BottomNavigation from "@/components/layout/bottom-navigation";
import { useAppLanguage, type AppLanguage } from "@/lib/language";
import {
  applyMokuContextAttributes,
  detectMokuRuntimeContext,
  detectMokuViewportBucket,
  type MokuRuntimeContext,
} from "@/lib/moku-context";
import { useAppTheme } from "@/lib/theme";

/* =========================================================
   TYPES
========================================================= */

interface AppShellProps {
  children: React.ReactNode;
}

interface PageInformation {
  title: string;
  description: string;
}

export type AppLayoutMode = "mobile" | "desktop";

interface AppLayoutContextValue {
  mode: AppLayoutMode;
  runtimeContext: MokuRuntimeContext;
  isMobile: boolean;
  isDesktop: boolean;
  isPWA: boolean;
  isReady: boolean;
  navigateWithTransition: (
    href: string,
    direction?: "forward" | "backward"
  ) => void;
  backWithTransition: (fallbackHref?: string) => void;
}

/* =========================================================
   APP LAYOUT CONTEXT
========================================================= */

const AppLayoutContext = createContext<AppLayoutContextValue>({
  mode: "desktop",
  runtimeContext: "desktop-web",
  isMobile: false,
  isDesktop: true,
  isPWA: false,
  isReady: false,
  navigateWithTransition: () => {},
  backWithTransition: () => {},
});

export function useAppLayout() {
  return useContext(AppLayoutContext);
}

/* =========================================================
   PAGE INFORMATION (ID & EN)
========================================================= */

const PAGE_INFORMATION: Record<AppLanguage, Record<string, PageInformation>> = {
  id: {
    "/": {
      title: "Dashboard",
      description: "Ringkasan aktivitas dan monitoring kunjungan mesin.",
    },
    "/dashboard": {
      title: "Dashboard",
      description: "Ringkasan aktivitas dan monitoring kunjungan mesin.",
    },
    "/monitoring": {
      title: "Monitoring",
      description: "Pantau status kunjungan seluruh unit mesin.",
    },
    "/visits": {
      title: "Kunjungan",
      description: "Catat dan kelola aktivitas kunjungan mesin.",
    },
    "/equipment": {
      title: "Data Mesin",
      description: "Kelola informasi dan data unit mesin.",
    },
    "/customers": {
      title: "Pelanggan",
      description: "Kelola data pelanggan dan informasi terkait.",
    },
    "/visit-history": {
      title: "Riwayat Kunjungan",
      description: "Lihat catatan dan histori kunjungan mesin.",
    },
    "/reports": {
      title: "Laporan",
      description: "Analisis dan laporan aktivitas kunjungan.",
    },
    "/users": {
      title: "Pengguna",
      description: "Informasi pengguna aplikasi MOKU.",
    },
    "/notifications": {
      title: "Notifikasi",
      description: "Informasi dan pemberitahuan aktivitas aplikasi.",
    },
    "/settings": {
      title: "Pengaturan",
      description: "Atur preferensi penggunaan aplikasi.",
    },
    "/profile": {
      title: "Profil Saya",
      description: "Kelola informasi akun pengguna.",
    },
    "/profil": {
      title: "Profil Saya",
      description: "Kelola informasi akun pengguna.",
    },
  },
  en: {
    "/": {
      title: "Dashboard",
      description: "Summary of machine visit activities and monitoring.",
    },
    "/dashboard": {
      title: "Dashboard",
      description: "Summary of machine visit activities and monitoring.",
    },
    "/monitoring": {
      title: "Monitoring",
      description: "Monitor visit status across all machine units.",
    },
    "/visits": {
      title: "Visits",
      description: "Record and manage machine visit activities.",
    },
    "/equipment": {
      title: "Equipment",
      description: "Manage machine unit data and information.",
    },
    "/customers": {
      title: "Customers",
      description: "Manage customer data and related information.",
    },
    "/visit-history": {
      title: "Visit History",
      description: "View machine visit logs and history.",
    },
    "/reports": {
      title: "Reports",
      description: "Visit activity analytics and reports.",
    },
    "/users": {
      title: "Users",
      description: "MOKU application user information.",
    },
    "/notifications": {
      title: "Notifications",
      description: "Application activity alerts and updates.",
    },
    "/settings": {
      title: "Settings",
      description: "Configure application preferences.",
    },
    "/profile": {
      title: "My Profile",
      description: "Manage user account information.",
    },
    "/profil": {
      title: "My Profile",
      description: "Manage user account information.",
    },
  },
};

function getPageInformation(
  pathname: string,
  language: AppLanguage
): PageInformation {
  const dictionary = PAGE_INFORMATION[language];

  if (dictionary[pathname]) {
    return dictionary[pathname];
  }

  const matchingRoute = Object.keys(dictionary)
    .filter((route) => route !== "/")
    .sort((a, b) => b.length - a.length)
    .find((route) => pathname.startsWith(`${route}/`));

  if (matchingRoute) {
    return dictionary[matchingRoute];
  }

  return {
    title: "MOKU",
    description:
      language === "en"
        ? "Unit Visit Operational Monitoring."
        : "Monitoring Operasional Kunjungan Unit.",
  };
}

/* =========================================================
   SUBPAGE & CONTEXT DETECTION
========================================================= */

const MOBILE_ROOT_TAB_PATHS = new Set([
  "/",
  "/dashboard",
  "/monitoring",
  "/equipment",
  "/visit-history",
  "/reports",
  "/profile",
  "/profil",
]);

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function isMobileSubpage(pathname: string): boolean {
  return !MOBILE_ROOT_TAB_PATHS.has(normalizePathname(pathname));
}

function detectLayoutMode(): {
  mode: AppLayoutMode;
  runtimeContext: MokuRuntimeContext;
  isPWA: boolean;
  source: "pwa-lock" | "query-override" | "storage-override" | "device";
} {
  if (typeof window === "undefined") {
    return {
      mode: "desktop",
      runtimeContext: "desktop-web",
      isPWA: false,
      source: "device",
    };
  }

  const runtimeContext = detectMokuRuntimeContext();
  const isPWA = runtimeContext === "pwa";

  // Kunci mutlak: PWA terinstal SELALU mode mobile dan kebal terhadap Situs Desktop / override
  if (isPWA) {
    return {
      mode: "mobile",
      runtimeContext: "pwa",
      isPWA: true,
      source: "pwa-lock",
    };
  }

  const params = new URLSearchParams(window.location.search);
  const queryOverride = params.get("moku-layout");

  if (queryOverride === "mobile" || queryOverride === "desktop") {
    return {
      mode: queryOverride,
      runtimeContext,
      isPWA: false,
      source: "query-override",
    };
  }

  try {
    const storedOverride = window.localStorage.getItem("moku-layout-override");

    if (storedOverride === "mobile" || storedOverride === "desktop") {
      return {
        mode: storedOverride,
        runtimeContext,
        isPWA: false,
        source: "storage-override",
      };
    }
  } catch {
    // Lanjutkan deteksi otomatis dari moku-context.
  }

  const mode = detectMokuViewportBucket(runtimeContext);

  return {
    mode,
    runtimeContext,
    isPWA: false,
    source: "device",
  };
}

function getInitialLayoutMeta(): {
  mode: AppLayoutMode;
  runtimeContext: MokuRuntimeContext;
  isMobile: boolean;
  isDesktop: boolean;
  isPWA: boolean;
  isReady: boolean;
} {
  if (typeof window === "undefined") {
    return {
      mode: "desktop",
      runtimeContext: "desktop-web",
      isMobile: false,
      isDesktop: true,
      isPWA: false,
      isReady: false,
    };
  }

  const detected = detectLayoutMode();

  return {
    mode: detected.mode,
    runtimeContext: detected.runtimeContext,
    isMobile: detected.mode === "mobile",
    isDesktop: detected.mode === "desktop",
    isPWA: detected.isPWA,
    isReady: true,
  };
}

declare global {
  interface Window {
    setMokuLayoutOverride?: (mode: AppLayoutMode | null) => void;
  }
}

function installLayoutOverrideHelper() {
  window.setMokuLayoutOverride = (mode) => {
    try {
      if (mode === null) {
        window.localStorage.removeItem("moku-layout-override");
      } else {
        window.localStorage.setItem("moku-layout-override", mode);
      }
    } catch {
      // Query-string override remains available if storage is restricted.
    }

    window.location.reload();
  };
}

/* =========================================================
   APP SHELL
========================================================= */

export default function AppShell({ children }: Readonly<AppShellProps>) {
  const location = useLocation();
  const pathname = location.pathname;
  const ionRouter = useIonRouter();
  const { isDark } = useAppTheme();
  const { language } = useAppLanguage();

  const [layoutMeta, setLayoutMeta] = useState(getInitialLayoutMeta);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );
  const userToggledSidebarRef = useRef(false);

  const currentPage = getPageInformation(pathname, language);

  const navigateWithTransition = useCallback(
    (href: string, direction: "forward" | "backward" = "forward") => {
      if (href === pathname) return;
      ionRouter.push(
        href,
        direction === "backward" ? "back" : "forward",
        "push"
      );
    },
    [pathname, ionRouter]
  );

  const backWithTransition = useCallback(
    (fallbackHref = "/") => {
      if (ionRouter.canGoBack()) {
        ionRouter.goBack();
      } else {
        ionRouter.push(fallbackHref, "back", "replace");
      }
    },
    [ionRouter]
  );

  const handleToggleSidebar = useCallback(() => {
    userToggledSidebarRef.current = true;
    setSidebarCollapsed((previous) => !previous);
  }, []);

  const updateLayout = useCallback(() => {
    applyMokuContextAttributes();
    const detected = detectLayoutMode();

    if (typeof document !== "undefined") {
      document.documentElement.setAttribute(
        "data-moku-viewport",
        detected.mode
      );
    }

    if (detected.mode === "desktop" && !userToggledSidebarRef.current) {
      setSidebarCollapsed(window.innerWidth < 1024);
    }

    setLayoutMeta((previous) => {
      if (
        previous.mode === detected.mode &&
        previous.runtimeContext === detected.runtimeContext &&
        previous.isPWA === detected.isPWA &&
        previous.isReady
      ) {
        return previous;
      }

      return {
        mode: detected.mode,
        runtimeContext: detected.runtimeContext,
        isMobile: detected.mode === "mobile",
        isDesktop: detected.mode === "desktop",
        isPWA: detected.isPWA,
        isReady: true,
      };
    });
  }, []);

  useEffect(() => {
    installLayoutOverrideHelper();
    updateLayout();

    const handleInstantChange = () => {
      updateLayout();
    };

    window.addEventListener("resize", handleInstantChange, { passive: true });
    window.addEventListener("orientationchange", handleInstantChange);
    window.addEventListener("pageshow", handleInstantChange);

    const displayMode = window.matchMedia("(display-mode: standalone)");
    displayMode.addEventListener("change", handleInstantChange);

    const screenOrientation = window.screen.orientation;
    screenOrientation?.addEventListener("change", handleInstantChange);

    return () => {
      window.removeEventListener("resize", handleInstantChange);
      window.removeEventListener("orientationchange", handleInstantChange);
      window.removeEventListener("pageshow", handleInstantChange);
      displayMode.removeEventListener("change", handleInstantChange);
      screenOrientation?.removeEventListener("change", handleInstantChange);
    };
  }, [updateLayout]);

  const isMobileMode = layoutMeta.mode === "mobile";
  const hideMobileBottomNav = isMobileMode && isMobileSubpage(pathname);
  const mobileSurfaceBg = isDark ? "bg-[#121214]" : "bg-[#F2F2F2]";

  const contextValue: AppLayoutContextValue = {
    ...layoutMeta,
    navigateWithTransition,
    backWithTransition,
  };

  return (
    <AppLayoutContext.Provider value={contextValue}>
      <div
        data-layout-mode={layoutMeta.mode}
        data-moku-context={layoutMeta.runtimeContext}
        data-dashboard={pathname === "/" || pathname === "/dashboard"}
        data-layout-ready={layoutMeta.isReady}
        data-pwa={layoutMeta.isPWA}
        data-sidebar-collapsed={sidebarCollapsed}
        className={`moku-app-shell min-h-dvh w-full overflow-x-clip text-foreground ${
          isMobileMode ? mobileSurfaceBg : "bg-background"
        }`}
      >
        {!layoutMeta.isPWA && layoutMeta.mode === "desktop" && (
          <AppSidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={handleToggleSidebar}
          />
        )}

        <div className="moku-main-layout flex min-h-dvh min-w-0 flex-col">
          <AppHeader
            title={currentPage.title}
            description={currentPage.description}
          />

          <main
            id="main-content"
            className={`
              relative min-h-0 w-full min-w-0 flex-1 overflow-x-clip
              ${
                layoutMeta.mode === "desktop"
                  ? "bg-background px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7"
                  : `${mobileSurfaceBg} p-0`
              }
            `}
          >
            {children}
          </main>

          {!layoutMeta.isPWA && layoutMeta.mode === "desktop" && (
            <footer className="moku-desktop-footer hidden shrink-0 border-t border-border bg-surface px-6 py-4">
              <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3">
                <p className="text-[11px] text-muted">
                  © {new Date().getFullYear()} MOKU. All rights reserved.
                </p>

                <p className="text-[11px] text-muted">
                  Track Precisely, Deliver Quality.
                </p>
              </div>
            </footer>
          )}
        </div>

        {!hideMobileBottomNav && (
          <div className="moku-mobile-navigation">
            <BottomNavigation />
          </div>
        )}

        {/* Penutup area safe-area bawah agar warna marun manifest tidak tembus di Android edge-to-edge */}
        {isMobileMode && (
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[env(safe-area-inset-bottom)] ${
              isDark
                ? hideMobileBottomNav
                  ? "bg-[#121214]"
                  : "bg-[#1C1C1F]"
                : hideMobileBottomNav
                  ? "bg-[#F2F2F2]"
                  : "bg-white"
            }`}
          />
        )}
      </div>
    </AppLayoutContext.Provider>
  );
}
