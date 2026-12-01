import { Link, useLocation } from "react-router-dom";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ElementType,
} from "react";

import { useAppLayout } from "@/components/layout/app-shell";
import { useAppLanguage, type AppLanguage } from "@/lib/language";

import {
  ArrowLeft,
  Bell,
  CaretDown,
  Check,
  ClipboardText,
  Gear,
  MagnifyingGlass,
  Monitor,
  User,
  Wrench,
  X,
  Users,
  MapPin,
} from "@phosphor-icons/react";

import {
  loadNotifications,
  saveNotifications,
  subscribeNotifications,
  type NotificationItem,
} from "@/lib/notification-store";

/* =========================================================
   TYPES
========================================================= */

interface AppHeaderProps {
  title: string;
  description?: string;
  onSearch?: (value: string) => void;
  notificationCount?: number;
  notifications?: NotificationItem[];
  onMarkAllNotificationsRead?: () => void;
  userName?: string;
  userEmail?: string;
}

/* =========================================================
   COPY (ID & EN)
========================================================= */

const HEADER_COPY: Record<
  AppLanguage,
  {
    defaultUserName: string;
    defaultUserEmail: string;
    backToDashboardAria: string;
    searchPlaceholder: string;
    searchAria: string;
    openSearchAria: string;
    mobileSearchAria: string;
    searchResultsTitle: string;
    searchResultsSubtitle: string;
    noResultsTitle: string;
    noResultsSubtitle: string;
    notificationsTitle: string;
    unreadLabel: (count: number) => string;
    unreadAria: (count: number) => string;
    markAllRead: string;
    noNotificationsTitle: string;
    noNotificationsSubtitle: string;
    viewAllNotifications: string;
    userMenuAria: string;
    myProfile: string;
    accountSettings: string;
  }
> = {
  id: {
    defaultUserName: "Pengguna",
    defaultUserEmail: "Akun MOKU",
    backToDashboardAria: "Kembali ke dashboard",
    searchPlaceholder: "Cari mesin, pelanggan...",
    searchAria: "Pencarian",
    openSearchAria: "Buka pencarian",
    mobileSearchAria: "Pencarian mobile",
    searchResultsTitle: "Hasil pencarian",
    searchResultsSubtitle: "Contoh data sementara MOKU",
    noResultsTitle: "Tidak ada hasil ditemukan",
    noResultsSubtitle: "Coba kata kunci lainnya.",
    notificationsTitle: "Notifikasi",
    unreadLabel: (count) => `${count} belum dibaca`,
    unreadAria: (count) => `${count} notifikasi belum dibaca`,
    markAllRead: "Tandai dibaca",
    noNotificationsTitle: "Belum ada notifikasi",
    noNotificationsSubtitle: "Aktivitas terbaru MOKU akan muncul di sini.",
    viewAllNotifications: "Lihat Semua Notifikasi →",
    userMenuAria: "Menu akun pengguna",
    myProfile: "Profil Saya",
    accountSettings: "Pengaturan Akun",
  },
  en: {
    defaultUserName: "User",
    defaultUserEmail: "MOKU Account",
    backToDashboardAria: "Back to dashboard",
    searchPlaceholder: "Search equipment, customer...",
    searchAria: "Search",
    openSearchAria: "Open search",
    mobileSearchAria: "Mobile search",
    searchResultsTitle: "Search results",
    searchResultsSubtitle: "MOKU sample data",
    noResultsTitle: "No results found",
    noResultsSubtitle: "Try another keyword.",
    notificationsTitle: "Notifications",
    unreadLabel: (count) => `${count} unread`,
    unreadAria: (count) => `${count} unread notifications`,
    markAllRead: "Mark as read",
    noNotificationsTitle: "No notifications yet",
    noNotificationsSubtitle: "Latest MOKU activities will appear here.",
    viewAllNotifications: "View All Notifications →",
    userMenuAria: "User account menu",
    myProfile: "My Profile",
    accountSettings: "Account Settings",
  },
};

/* =========================================================
   SEARCH SUGGESTIONS
========================================================= */

const searchSuggestions = [
  {
    id: "eq-001",
    title: "MOKU-001",
    subtitle: "Canon imageRUNNER ADVANCE · PT Maju Jaya",
    category: { id: "Mesin", en: "Equipment" },
    href: "/equipment",
    icon: Monitor,
  },
  {
    id: "eq-002",
    title: "MOKU-002",
    subtitle: "Ricoh IM 3500 · PT Sinar Abadi",
    category: { id: "Mesin", en: "Equipment" },
    href: "/equipment",
    icon: Monitor,
  },
  {
    id: "customer-001",
    title: "PT Maju Jaya",
    subtitle: "Jakarta Selatan",
    category: { id: "Pelanggan", en: "Customer" },
    href: "/customers",
    icon: Users,
  },
  {
    id: "customer-002",
    title: "PT Sinar Abadi",
    subtitle: "Jakarta Barat",
    category: { id: "Pelanggan", en: "Customer" },
    href: "/customers",
    icon: Users,
  },
  {
    id: "visit-001",
    title: "Preventive Maintenance",
    subtitle: "MOKU-001 · 2 November 2026",
    category: { id: "Kunjungan", en: "Visit" },
    href: "/visits",
    icon: Wrench,
  },
  {
    id: "visit-002",
    title: "Unscheduled Maintenance",
    subtitle: "MOKU-002 · 1 November 2026",
    category: { id: "Kunjungan", en: "Visit" },
    href: "/visits",
    icon: ClipboardText,
  },
  {
    id: "user-001",
    title: "Andi Pratama",
    subtitle: "Teknisi",
    category: { id: "Teknisi", en: "Technician" },
    href: "/users",
    icon: User,
  },
  {
    id: "monitor-001",
    title: "Belum Dikunjungi",
    subtitle: "Monitoring periode November 2026",
    category: { id: "Monitoring", en: "Monitoring" },
    href: "/monitoring",
    icon: MapPin,
  },
];

/* =========================================================
   NOTIFICATION ICONS
========================================================= */

const notificationIcons = {
  visit: Wrench,
  equipment: Monitor,
  customer: Users,
  user: User,
  monitoring: ClipboardText,
  general: Bell,
} satisfies Record<NotificationItem["type"], ElementType>;

const notificationStyles = {
  visit: "bg-primary-light text-primary",
  equipment: "bg-orange-50 text-orange-600",
  customer: "bg-sky-50 text-sky-600",
  user: "bg-surface-secondary text-muted",
  monitoring: "bg-amber-50 text-amber-700",
  general: "bg-surface-secondary text-muted",
} satisfies Record<NotificationItem["type"], string>;

/* =========================================================
   SEARCH SUGGESTION LIST
========================================================= */

function SearchSuggestionList({
  query,
  language,
  onClose,
}: {
  query: string;
  language: AppLanguage;
  onClose: () => void;
}) {
  const copy = HEADER_COPY[language];

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (normalized.length < 2) return [];

    return searchSuggestions
      .filter((item) =>
        `${item.title} ${item.subtitle} ${item.category.id} ${item.category.en}`
          .toLowerCase()
          .includes(normalized)
      )
      .slice(0, 8);
  }, [query]);

  if (query.trim().length < 2) return null;

  return (
    <div className="absolute left-0 right-0 top-full z-[100] mt-2 overflow-hidden rounded-xl border border-border bg-white shadow-[0_5px_18px_rgba(0,0,0,0.055)]">
      <div className="border-b border-border px-4 py-3">
        <p className="text-xs font-semibold text-foreground">
          {copy.searchResultsTitle}
        </p>
        <p className="mt-0.5 text-[10px] text-muted">
          {copy.searchResultsSubtitle}
        </p>
      </div>

      {results.length > 0 ? (
        <div className="max-h-[340px] overflow-y-auto p-1.5">
          {results.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.id}
                to={item.href}
                onClick={onClose}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-[#F1F2F5]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  <Icon size={19} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {item.title}
                  </p>

                  <p className="mt-0.5 truncate text-[10px] text-muted">
                    {item.subtitle}
                  </p>
                </div>

                <span className="shrink-0 text-[9px] text-muted">
                  {item.category[language]}
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="px-4 py-7 text-center">
          <MagnifyingGlass
            size={24}
            className="mx-auto text-[#A0A0A0]"
            weight="light"
          />

          <p className="mt-2 text-xs font-medium text-foreground">
            {copy.noResultsTitle}
          </p>

          <p className="mt-1 text-[10px] text-muted">
            {copy.noResultsSubtitle}
          </p>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   APP HEADER
========================================================= */

export default function AppHeader({
  title,
  description,
  onSearch,
  notificationCount = 0,
  notifications: _initialNotifications,
  onMarkAllNotificationsRead,
  userName,
  userEmail,
}: AppHeaderProps) {
  const { pathname } = useLocation();
  const { isMobile, isDesktop, isReady, backWithTransition } = useAppLayout();
  const { language } = useAppLanguage();
  const copy = HEADER_COPY[language];

  const resolvedUserName = userName ?? copy.defaultUserName;
  const resolvedUserEmail = userEmail ?? copy.defaultUserEmail;

  const isNotificationsPage = pathname === "/notifications";
  const isNotificationDetail = pathname.startsWith("/notifications/");
  const isNotificationSection = isNotificationsPage || isNotificationDetail;

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsReady, setNotificationsReady] = useState(false);

  const [searchValue, setSearchValue] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationMenuRef = useRef<HTMLDivElement>(null);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncNotifications = () => {
      setNotifications(loadNotifications());
      setNotificationsReady(true);
    };

    syncNotifications();

    return subscribeNotifications(syncNotifications);
  }, []);

  const unreadCount = notifications.filter((item) => !item.isRead).length;

  const displayedNotificationCount = notificationsReady
    ? unreadCount
    : notificationCount;

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;

    setSearchValue(value);
    setSearchOpen(true);

    onSearch?.(value);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setMobileSearchOpen(false);
  };

  const markAllAsRead = () => {
    const updated = notifications.map((item) => ({
      ...item,
      isRead: true,
    }));

    saveNotifications(updated);
    onMarkAllNotificationsRead?.();
  };

  const toggleProfileMenu = () => {
    setProfileMenuOpen((previous) => !previous);
    setNotificationMenuOpen(false);
    setSearchOpen(false);
  };

  const toggleNotificationMenu = () => {
    setNotificationMenuOpen((previous) => !previous);
    setProfileMenuOpen(false);
    setSearchOpen(false);
  };

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;

      if (!profileMenuRef.current?.contains(target)) {
        setProfileMenuOpen(false);
      }

      if (!notificationMenuRef.current?.contains(target)) {
        setNotificationMenuOpen(false);
      }

      if (
        !desktopSearchRef.current?.contains(target) &&
        !mobileSearchRef.current?.contains(target)
      ) {
        setSearchOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        setNotificationMenuOpen(false);
        setSearchOpen(false);
        setMobileSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (isNotificationSection) {
      setMobileSearchOpen(false);
      setSearchOpen(false);
      setNotificationMenuOpen(false);
      setProfileMenuOpen(false);
    }
  }, [isNotificationSection]);

  useEffect(() => {
    setMobileSearchOpen(false);
    setSearchOpen(false);
    setNotificationMenuOpen(false);
    setProfileMenuOpen(false);
  }, [isDesktop, isMobile]);

  const headerBorderClass =
    isReady && isMobile ? "border-b-0" : "border-b border-border";

  return (
    <header
      className={`
        sticky top-0 z-50 w-full shrink-0
        ${headerBorderClass}
        bg-white/95
        backdrop-blur-md
        transition-colors duration-200
      `}
    >
      <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-2.5 sm:min-h-[68px] sm:px-6 sm:py-3 lg:px-8">
        {/* PAGE TITLE */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {isReady && isMobile && isNotificationSection && (
            <button
              type="button"
              onClick={() => backWithTransition("/")}
              aria-label={copy.backToDashboardAria}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-[#F1F2F5] active:scale-95"
            >
              <ArrowLeft size={21} weight="regular" />
            </button>
          )}

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {title}
            </h1>

            {description && (
              <p className="mt-0.5 hidden truncate text-xs text-muted sm:block">
                {description}
              </p>
            )}
          </div>
        </div>

        {/* HEADER ACTIONS */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {/* DESKTOP SEARCH */}
          {isReady && isDesktop && !isNotificationSection && (
            <div ref={desktopSearchRef} className="relative w-48 lg:w-64">
              <MagnifyingGlass
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#A0A0A0]"
              />

              <input
                type="search"
                value={searchValue}
                onChange={handleSearch}
                onFocus={() => setSearchOpen(true)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchAria}
                className="h-10 w-full rounded-control border border-transparent bg-[#F1F2F5] pl-10 pr-3 text-xs text-foreground outline-none transition-all duration-200 placeholder:text-[#777777] focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/10"
              />

              {searchOpen && (
                <SearchSuggestionList
                  query={searchValue}
                  language={language}
                  onClose={closeSearch}
                />
              )}
            </div>
          )}

          {/* MOBILE SEARCH BUTTON */}
          {isReady && isMobile && !isNotificationSection && (
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen((previous) => !previous);
                setSearchOpen(false);
              }}
              aria-label={copy.openSearchAria}
              aria-expanded={mobileSearchOpen}
              className="flex h-10 w-10 items-center justify-center rounded-control text-muted transition-all hover:bg-primary-light hover:text-primary active:scale-95"
            >
              {mobileSearchOpen ? (
                <X size={21} />
              ) : (
                <MagnifyingGlass size={21} />
              )}
            </button>
          )}

          {/* MOBILE NOTIFICATION BUTTON */}
          {isReady && isMobile && !isNotificationSection && (
            <Link
              to="/notifications"
              aria-label={copy.unreadAria(displayedNotificationCount)}
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-muted transition-all hover:bg-primary-light hover:text-primary active:scale-95"
            >
              <Bell size={21} />

              {displayedNotificationCount > 0 && (
                <span className="absolute right-1 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-danger px-1 text-[9px] font-bold text-white">
                  {displayedNotificationCount > 99
                    ? "99+"
                    : displayedNotificationCount}
                </span>
              )}
            </Link>
          )}

          {/* DESKTOP NOTIFICATION DROPDOWN */}
          {isReady && isDesktop && !isNotificationSection && (
            <div ref={notificationMenuRef} className="relative">
              <button
                type="button"
                onClick={toggleNotificationMenu}
                aria-label={copy.notificationsTitle}
                aria-expanded={notificationMenuOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-control text-muted transition-all hover:bg-primary-light hover:text-primary"
              >
                <Bell
                  size={21}
                  weight={notificationMenuOpen ? "fill" : "regular"}
                />

                {displayedNotificationCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-danger px-1 text-[9px] font-bold text-white">
                    {displayedNotificationCount > 99
                      ? "99+"
                      : displayedNotificationCount}
                  </span>
                )}
              </button>

              <div
                aria-hidden={!notificationMenuOpen}
                className={`absolute right-0 top-full z-50 mt-2 w-[360px] origin-top-right overflow-hidden rounded-xl border border-border bg-white shadow-[0_5px_18px_rgba(0,0,0,0.055)] transition-all duration-200 ${
                  notificationMenuOpen
                    ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none -translate-y-1 scale-[0.98] opacity-0"
                }`}
              >
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">
                      {copy.notificationsTitle}
                    </h2>

                    <p className="mt-0.5 text-[11px] text-muted">
                      {copy.unreadLabel(unreadCount)}
                    </p>
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAsRead}
                      className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-primary hover:bg-primary-light"
                    >
                      <Check size={15} />
                      {copy.markAllRead}
                    </button>
                  )}
                </div>

                <div className="max-h-[360px] overflow-y-auto">
                  {notifications.length > 0 ? (
                    <div className="divide-y divide-border">
                      {notifications.slice(0, 5).map((item) => {
                        const Icon = notificationIcons[item.type];

                        return (
                          <Link
                            key={item.id}
                            to={item.href || "/notifications"}
                            onClick={() => setNotificationMenuOpen(false)}
                            className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-[#F1F2F5]"
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${notificationStyles[item.type]}`}
                            >
                              <Icon size={19} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-foreground">
                                  {item.title}
                                </p>

                                {!item.isRead && (
                                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                                )}
                              </div>

                              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                                {item.description}
                              </p>

                              <p className="mt-1.5 text-[10px] text-muted">
                                {item.time}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="px-5 py-8 text-center">
                      <Bell size={28} className="mx-auto text-muted" />

                      <p className="mt-3 text-sm font-semibold text-foreground">
                        {copy.noNotificationsTitle}
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        {copy.noNotificationsSubtitle}
                      </p>
                    </div>
                  )}
                </div>

                <div className="border-t border-border p-2">
                  <Link
                    to="/notifications"
                    onClick={() => setNotificationMenuOpen(false)}
                    className="flex items-center justify-center rounded-lg px-3 py-2.5 text-xs font-semibold text-primary hover:bg-primary-light"
                  >
                    {copy.viewAllNotifications}
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* DESKTOP DIVIDER */}
          {isReady && isDesktop && <div className="h-9 w-px bg-border/70" />}

          {/* DESKTOP USER PROFILE */}
          {isReady && isDesktop && (
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={toggleProfileMenu}
                aria-label={copy.userMenuAria}
                aria-expanded={profileMenuOpen}
                className="flex items-center gap-2 rounded-control p-1.5 transition-colors hover:bg-primary-light sm:gap-3 sm:px-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/10 bg-primary/5">
                  <User size={21} weight="duotone" className="text-primary" />
                </span>

                <div className="min-w-0 text-left">
                  <p className="max-w-[120px] truncate text-xs font-semibold text-foreground">
                    {resolvedUserName}
                  </p>

                  <p className="max-w-[120px] truncate text-[10px] text-muted">
                    {resolvedUserEmail}
                  </p>
                </div>

                <CaretDown
                  size={15}
                  weight="bold"
                  className={`text-muted transition-transform ${
                    profileMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <div
                aria-hidden={!profileMenuOpen}
                className={`absolute right-0 top-full z-50 mt-2 w-[220px] overflow-hidden rounded-xl border border-border bg-white shadow-[0_5px_18px_rgba(0,0,0,0.055)] transition-all ${
                  profileMenuOpen
                    ? "pointer-events-auto translate-y-0 opacity-100"
                    : "pointer-events-none -translate-y-1 opacity-0"
                }`}
              >
                <div className="border-b border-border px-4 py-3">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {resolvedUserName}
                  </p>

                  <p className="mt-0.5 truncate text-xs text-muted">
                    {resolvedUserEmail}
                  </p>
                </div>

                <div className="p-1.5">
                  <Link
                    to="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-primary-light hover:text-primary"
                  >
                    <User size={19} />
                    {copy.myProfile}
                  </Link>

                  <Link
                    to="/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-primary-light hover:text-primary"
                  >
                    <Gear size={19} />
                    {copy.accountSettings}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MOBILE SEARCH */}
      {isReady && isMobile && !isNotificationSection && (
        <div
          ref={mobileSearchRef}
          aria-hidden={!mobileSearchOpen}
          className={`relative z-[60] grid transition-all duration-200 ease-out ${
            mobileSearchOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="min-h-0 overflow-visible">
            <div className="px-4 pb-4 pt-3">
              <div className="relative">
                <MagnifyingGlass
                  size={19}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#A0A0A0]"
                />

                <input
                  type="search"
                  value={searchValue}
                  onChange={handleSearch}
                  onFocus={() => setSearchOpen(true)}
                  placeholder={copy.searchPlaceholder}
                  aria-label={copy.mobileSearchAria}
                  tabIndex={mobileSearchOpen ? 0 : -1}
                  className="h-11 w-full rounded-control border border-transparent bg-[#F1F2F5] pl-10 pr-3 text-sm text-foreground outline-none transition-all placeholder:text-[#777777] focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/10"
                />

                {searchOpen && mobileSearchOpen && (
                  <SearchSuggestionList
                    query={searchValue}
                    language={language}
                    onClose={closeSearch}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
