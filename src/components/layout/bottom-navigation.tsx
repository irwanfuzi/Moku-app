import type { MouseEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  House,
  Monitor,
  Stack,
  CalendarDots,
  User,
} from "@phosphor-icons/react";

import { useAppLayout } from "@/components/layout/app-shell";
import { useAppLanguage, type AppLanguage } from "@/lib/language";
import { useAppTheme } from "@/lib/theme";

const NAVIGATION_ITEMS = [
  {
    href: "/",
    icon: House,
    labels: { id: "Dashboard", en: "Dashboard" },
  },
  {
    href: "/monitoring",
    icon: Monitor,
    labels: { id: "Monitoring", en: "Monitoring" },
  },
  {
    href: "/equipment",
    icon: Stack,
    labels: { id: "Data Mesin", en: "Equipment" },
  },
  {
    href: "/visit-history",
    icon: CalendarDots,
    labels: { id: "Riwayat", en: "History" },
  },
  {
    href: "/profile",
    icon: User,
    labels: { id: "Profil", en: "Profile" },
  },
] as const;

const NAV_ARIA_LABEL: Record<AppLanguage, string> = {
  id: "Navigasi utama",
  en: "Main navigation",
};

function blockContextMenu(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

export default function BottomNavigation() {
  const { pathname } = useLocation();
  const { isMobile, isReady } = useAppLayout();
  const { isDark } = useAppTheme();
  const { language } = useAppLanguage();

  if (!isReady || !isMobile) return null;

  const activeColor = isDark ? "#F2385A" : "#BF0B2C";
  const inactiveColor = isDark ? "#A1A1AA" : "#85858D";

  return (
    <nav
      aria-label={NAV_ARIA_LABEL[language]}
      onContextMenu={blockContextMenu}
      className={`fixed inset-x-0 bottom-0 z-50 w-full select-none border-t [-webkit-touch-callout:none] [-webkit-user-select:none] ${
        isDark
          ? "border-[#2A2A2F] bg-[#1C1C1F]"
          : "border-[#F2F2F2] bg-white"
      }`}
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="grid h-[64px] w-full grid-cols-5">
        {NAVIGATION_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/" || pathname === "/dashboard"
              : pathname === item.href ||
                pathname.startsWith(`${item.href}/`);

          const Icon = item.icon;
          const label = item.labels[language];

          return (
            <Link
              key={item.href}
              to={item.href}
              aria-current={isActive ? "page" : undefined}
              className="flex h-full w-full min-w-0 flex-col items-center justify-center gap-[2px] px-0"
            >
              <span className="flex h-[24px] w-[24px] shrink-0 items-center justify-center">
                <Icon
                  size={24}
                  weight={isActive ? "fill" : "regular"}
                  color={isActive ? activeColor : inactiveColor}
                  aria-hidden="true"
                />
              </span>

              <span
                style={{ color: isActive ? activeColor : inactiveColor }}
                className={`w-full truncate text-center text-[11px] leading-[14px] ${
                  isActive ? "font-semibold" : "font-normal"
                }`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
