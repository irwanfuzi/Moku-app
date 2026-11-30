import { Link, useLocation } from "react-router-dom";
import {
  House,
  Monitor,
  Stack,
  CalendarDots,
  User,
} from "@phosphor-icons/react";

import { useAppLayout } from "@/components/layout/app-shell";
import { useAppTheme } from "@/lib/theme";

const navigationItems = [
  { label: "Dashboard", href: "/", icon: House },
  { label: "Monitoring", href: "/monitoring", icon: Monitor },
  { label: "Data Mesin", href: "/equipment", icon: Stack },
  { label: "Riwayat", href: "/visit-history", icon: CalendarDots },
  { label: "Profil", href: "/profile", icon: User },
];

export default function BottomNavigation() {
  const { pathname } = useLocation();
  const { isMobile, isReady } = useAppLayout();
  const { isDark } = useAppTheme();

  if (!isReady || !isMobile) return null;

  const activeColor = isDark ? "#F04452" : "#BF0B2C";
  const inactiveColor = isDark ? "#A1A1AA" : "#85858D";

  return (
    <nav
      aria-label="Navigasi utama"
      className={`fixed inset-x-0 bottom-0 z-50 w-full border-t transition-colors duration-300 ${
        isDark
          ? "border-[#2A2A2F] bg-[#1C1C1F]"
          : "border-[#EEEEEE] bg-white"
      }`}
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="grid h-[64px] w-full grid-cols-5">
        {navigationItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/" || pathname === "/dashboard"
              : pathname === item.href ||
                pathname.startsWith(`${item.href}/`);

          const Icon = item.icon;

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
                  className="transition-[color,font-variation-settings] duration-200 ease-in-out"
                />
              </span>

              <span
                style={{ color: isActive ? activeColor : inactiveColor }}
                className={`w-full truncate text-center text-[11px] leading-[14px] transition-colors duration-200 ease-in-out ${
                  isActive ? "font-semibold" : "font-normal"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
