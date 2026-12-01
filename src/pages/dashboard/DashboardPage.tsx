import { Link } from "react-router-dom";
import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  Bell,
  CalendarBlank,
  CaretDown,
  CaretRight,
  ChartBar,
  Check,
  Clock,
  DotsThreeVertical,
  DownloadSimple,
  Funnel,
  Hourglass,
  MagnifyingGlass,
  Plus,
  Printer,
  Target,
  TrendUp,
  Users,
  Warning,
  X,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import { useAppLanguage, type AppLanguage } from "@/lib/language";
import {
  loadNotifications,
  subscribeNotifications,
} from "@/lib/notification-store";
import { useAppTheme } from "@/lib/theme";

/* =========================================================
   DESIGN SYSTEM & CONSTANTS (OFFICIAL MOKU PALETTE)
   - Deep Maroon  : #730217
   - Crimson Red  : #BF0B2C
   - Amber Orange : #F28C0F
   - Burnt Orange : #EB5513
   - Light Gray   : #F2F2F2
========================================================= */
type MonthKey = "2026-08" | "2026-09" | "2026-10" | "2026-11" | "2026-12";
type MonitoringStatusKey = "visited" | "unvisited" | "attention";
type StatusFilterKey = "all" | MonitoringStatusKey;

const MONTH_OPTIONS: { key: MonthKey; labels: Record<AppLanguage, string> }[] =
  [
    {
      key: "2026-08",
      labels: { id: "Agustus 2026", en: "August 2026" },
    },
    {
      key: "2026-09",
      labels: { id: "September 2026", en: "September 2026" },
    },
    {
      key: "2026-10",
      labels: { id: "Oktober 2026", en: "October 2026" },
    },
    {
      key: "2026-11",
      labels: { id: "November 2026", en: "November 2026" },
    },
    {
      key: "2026-12",
      labels: { id: "Desember 2026", en: "December 2026" },
    },
  ];

const Y_AXIS_TICKS = [20, 16, 12, 8, 4, 0];

const PULL_TRIGGER = 76;
const MAX_PULL = 136;
const REFRESH_HOLD = 68;
const REFRESH_DURATION_MS = 1800;

const ICON_SCROLL_START = 16;
const ICON_SCROLL_RANGE = 56;
const MAROON_HEX = "#730217";

const SHEET_TRANSITION_MS = 420;
const SHEET_UNMOUNT_MS = 460;

// Skala fluid murni berbasis lebar layar mobile (390px = 1.00px) agar pas 1:1 di semua rasio tinggi HP tanpa ruang kosong di bawah
const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.82px, 0.2564vw, 1.12px)",
} as CSSProperties;

const DASHBOARD_COPY = {
  id: {
    desktopTitle: "Dashboard",
    desktopSubtitle: "Ringkasan aktivitas dan monitoring kunjungan mesin.",
    notificationsLabel: "Notifikasi",
    notificationsUnreadAria: (count: number) =>
      `Notifikasi (${count} belum dibaca)`,
    roleTechnician: "Teknisi",
    kpiTotalMachines: "Total Mesin",
    kpiVisited: "Sudah Dikunjungi",
    kpiUnvisited: "Belum Dikunjungi",
    kpiAttention: "Perlu Perhatian",
    monitoringTitle: "Status Monitoring Mesin",
    visitsThisMonthTitle: "Kunjungan Bulan Ini",
    chartLegendVisits: "Kunjungan",
    chartLegendTarget: "Target",
    chartTooltipVisits: (day: string, value: number) =>
      `Kunjungan ${day}: ${value}`,
    chartTooltipTarget: (day: string, value: number) =>
      `Target ${day}: ${value}`,
    machineListTitle: "Daftar Mesin",
    searchPlaceholder: "Cari nama mesin, pelanggan, atau lokasi...",
    allStatus: "Semua Status",
    allCustomers: "Semua Pelanggan",
    addButton: "Tambah",
    tableColNo: "No.",
    tableColCode: "Kode Mesin",
    tableColName: "Nama Mesin",
    tableColCustomer: "Pelanggan",
    tableColStatus: "Status Monitoring",
    tableColLastVisit: "Kunjungan Terakhir",
    tableColAction: "Aksi",
    actionAria: (code: string) => `Aksi ${code}`,
    actionViewDetail: "Lihat Detail",
    actionCreateVisit: "Buat Kunjungan",
    tableEmpty: "Tidak ada data mesin yang sesuai dengan pencarian.",
    selectPeriodTitle: "Pilih Periode",
    closeLabel: "Tutup",
    refreshingAlt: "Memuat ulang MOKU",
    greetingPrefix: "Halo",
    mobileSubtitle: "Ringkasan operasional kunjungan unit.",
    robotAlt: "Ilustrasi robot MOKU membawa printer",
    activityAlt: "Ilustrasi checklist kunjungan",
    donutAria: "48 mesin",
    unitShort: "Mesin",
    unitCount: (value: number) => `${value} Mesin`,
    targetVisits: "Target: 40 Kunjungan",
    totalVisits: "Total Kunjungan",
    comparedLastMonthLine1: "Dibanding bulan lalu",
    comparedLastMonthLine2: "(28 kunjungan)",
    targetAchievement: "Pencapaian Target",
    quickActionsTitle: "Aksi Cepat",
    qaNewVisitLine1: "Kunjungan",
    qaNewVisitLine2: "Baru",
    qaAddMachineLine1: "Tambah",
    qaAddMachineLine2: "Mesin",
    qaReports: "Laporan",
    qaDownloadReportLine1: "Unduh",
    qaDownloadReportLine2: "Laporan",
    attentionTitle: "Mesin Perlu Perhatian",
    attentionDesc: (month: string) =>
      `4 mesin belum dikunjungi pada ${month} dan memerlukan tindak lanjut.`,
    recentActivitiesTitle: "Aktivitas Terbaru",
    viewAll: "Lihat Semua",
    footerBrand: "MOKU — Monitoring Operasional Kunjungan Unit",
  },
  en: {
    desktopTitle: "Dashboard",
    desktopSubtitle: "Summary of machine visit activities and monitoring.",
    notificationsLabel: "Notifications",
    notificationsUnreadAria: (count: number) =>
      `Notifications (${count} unread)`,
    roleTechnician: "Technician",
    kpiTotalMachines: "Total Equipment",
    kpiVisited: "Visited",
    kpiUnvisited: "Not Visited",
    kpiAttention: "Needs Attention",
    monitoringTitle: "Equipment Monitoring Status",
    visitsThisMonthTitle: "Visits This Month",
    chartLegendVisits: "Visits",
    chartLegendTarget: "Target",
    chartTooltipVisits: (day: string, value: number) =>
      `Visits ${day}: ${value}`,
    chartTooltipTarget: (day: string, value: number) =>
      `Target ${day}: ${value}`,
    machineListTitle: "Equipment List",
    searchPlaceholder: "Search machine name, customer, or location...",
    allStatus: "All Status",
    allCustomers: "All Customers",
    addButton: "Add",
    tableColNo: "No.",
    tableColCode: "Machine Code",
    tableColName: "Machine Name",
    tableColCustomer: "Customer",
    tableColStatus: "Monitoring Status",
    tableColLastVisit: "Last Visit",
    tableColAction: "Action",
    actionAria: (code: string) => `Action ${code}`,
    actionViewDetail: "View Details",
    actionCreateVisit: "Create Visit",
    tableEmpty: "No equipment data matches your search.",
    selectPeriodTitle: "Select Period",
    closeLabel: "Close",
    refreshingAlt: "Refreshing MOKU",
    greetingPrefix: "Hello",
    mobileSubtitle: "Unit visit operational summary.",
    robotAlt: "MOKU robot carrying printer illustration",
    activityAlt: "Visit checklist illustration",
    donutAria: "48 units",
    unitShort: "Units",
    unitCount: (value: number) => `${value} Units`,
    targetVisits: "Target: 40 Visits",
    totalVisits: "Total Visits",
    comparedLastMonthLine1: "Compared to last month",
    comparedLastMonthLine2: "(28 visits)",
    targetAchievement: "Target Achievement",
    quickActionsTitle: "Quick Actions",
    qaNewVisitLine1: "New",
    qaNewVisitLine2: "Visit",
    qaAddMachineLine1: "Add",
    qaAddMachineLine2: "Machine",
    qaReports: "Reports",
    qaDownloadReportLine1: "Download",
    qaDownloadReportLine2: "Report",
    attentionTitle: "Equipment Needs Attention",
    attentionDesc: (month: string) =>
      `4 units have not been visited in ${month} and require follow-up.`,
    recentActivitiesTitle: "Recent Activities",
    viewAll: "View All",
    footerBrand: "MOKU — Unit Visit Operational Monitoring",
  },
} as const;

function getMonthLabel(key: MonthKey, language: AppLanguage): string {
  return (
    MONTH_OPTIONS.find((item) => item.key === key)?.labels[language] ??
    MONTH_OPTIONS[2].labels[language]
  );
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

function blockContextMenu(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

function triggerHaptic(duration = 8) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

/* =========================================================
   DASHBOARD DATA
========================================================= */
const monitoringData: {
  key: MonitoringStatusKey;
  labels: Record<AppLanguage, string>;
  value: number;
  percentage: number;
  color: string;
  darkColor: string;
  desktopColor: string;
  badge: string;
  darkBadge: string;
}[] = [
  {
    key: "visited",
    labels: { id: "Sudah Dikunjungi", en: "Visited" },
    value: 32,
    percentage: 66,
    color: "#730217",
    darkColor: "#BF0B2C",
    desktopColor: "#730217",
    badge: "bg-[#FDF0F2] text-[#BF0B2C]",
    darkBadge: "bg-[#381018] text-[#F2385A]",
  },
  {
    key: "unvisited",
    labels: { id: "Belum Dikunjungi", en: "Not Visited" },
    value: 12,
    percentage: 25,
    color: "#D8D8DE",
    darkColor: "#52525B",
    desktopColor: "#B8B8C0",
    badge: "bg-[#F2F2F2] text-[#5E5A63]",
    darkBadge: "bg-[#2A2A2F] text-[#A1A1AA]",
  },
  {
    key: "attention",
    labels: { id: "Perlu Perhatian", en: "Needs Attention" },
    value: 4,
    percentage: 9,
    color: "#F28C0F",
    darkColor: "#F28C0F",
    desktopColor: "#F28C0F",
    badge: "bg-[#FFF3E6] text-[#EB5513]",
    darkBadge: "bg-[#36220E] text-[#F28C0F]",
  },
];

const STATUS_LABELS: Record<MonitoringStatusKey, Record<AppLanguage, string>> =
  {
    visited: { id: "Sudah Dikunjungi", en: "Visited" },
    unvisited: { id: "Belum Dikunjungi", en: "Not Visited" },
    attention: { id: "Perlu Perhatian", en: "Needs Attention" },
  };

const recentActivities: {
  titles: Record<AppLanguage, string>;
  machine: string;
  customer: string;
  times: Record<AppLanguage, string>;
  status: "success" | "pending";
}[] = [
  {
    titles: { id: "Kunjungan selesai", en: "Visit completed" },
    machine: "MK-004",
    customer: "PT. Citra Jaya",
    times: { id: "Hari ini", en: "Today" },
    status: "success",
  },
  {
    titles: { id: "Kunjungan selesai", en: "Visit completed" },
    machine: "MK-001",
    customer: "PT. Sinar Mandiri",
    times: { id: "Kemarin", en: "Yesterday" },
    status: "success",
  },
  {
    titles: { id: "Kunjungan dijadwalkan", en: "Visit scheduled" },
    machine: "MK-003",
    customer: "PT. Prima Solusi",
    times: { id: "14 Okt", en: "Oct 14" },
    status: "pending",
  },
];

const desktopMachineRows: {
  no: number;
  code: string;
  model: string;
  customer: string;
  statusKey: MonitoringStatusKey;
  lastVisit: Record<AppLanguage, string>;
}[] = [
  {
    no: 1,
    code: "MK-001",
    model: "Photocopy A3",
    customer: "PT. Sinar Mandiri",
    statusKey: "visited",
    lastVisit: { id: "12 Okt 2026", en: "Oct 12, 2026" },
  },
  {
    no: 2,
    code: "MK-002",
    model: "Printer Laser",
    customer: "CV. Multi Jaya",
    statusKey: "unvisited",
    lastVisit: { id: "-", en: "-" },
  },
  {
    no: 3,
    code: "MK-003",
    model: "Photocopy A4",
    customer: "PT. Prima Solusi",
    statusKey: "attention",
    lastVisit: { id: "5 Okt 2026", en: "Oct 5, 2026" },
  },
  {
    no: 4,
    code: "MK-004",
    model: "Scanner",
    customer: "PT. Citra Jaya",
    statusKey: "visited",
    lastVisit: { id: "10 Okt 2026", en: "Oct 10, 2026" },
  },
];

const desktopVisitChart: {
  days: Record<AppLanguage, string>;
  visits: number;
  target: number;
}[] = [
  { days: { id: "Sen", en: "Mon" }, visits: 12, target: 10 },
  { days: { id: "Sel", en: "Tue" }, visits: 14, target: 12 },
  { days: { id: "Rab", en: "Wed" }, visits: 12, target: 10 },
  { days: { id: "Kam", en: "Thu" }, visits: 17, target: 15 },
  { days: { id: "Jum", en: "Fri" }, visits: 10, target: 8 },
  { days: { id: "Sab", en: "Sat" }, visits: 13, target: 10 },
  { days: { id: "Min", en: "Sun" }, visits: 17, target: 16 },
];

/* =========================================================
   HELPERS & SHARED COMPONENTS
========================================================= */
function useUnreadNotificationCount() {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const syncUnread = () => {
      const items = loadNotifications();
      setUnreadCount(items.filter((item) => !item.isRead).length);
    };

    syncUnread();
    return subscribeNotifications(syncUnread);
  }, []);

  return unreadCount;
}

function detectStandalonePwa() {
  if (typeof window === "undefined") return false;
  const isStandaloneDisplay =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches;
  const isIosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );

  return isStandaloneDisplay || isIosStandalone;
}

function formatGreetingName(fullName: string) {
  const words = fullName.trim().split(/\s+/);
  return words.slice(0, 2).join(" ");
}

function SectionTitle({
  children,
  isDark = false,
}: {
  children: ReactNode;
  isDark?: boolean;
}) {
  return (
    <h2
      className={`min-w-0 whitespace-nowrap font-display text-[calc(15.5*var(--u))] font-bold leading-[1.2] tracking-[-0.025em] ${
        isDark ? "text-[#F2F2F2]" : "text-[#171717]"
      }`}
    >
      {children}
    </h2>
  );
}

function MobileCard({
  children,
  className = "",
  isDark = false,
}: {
  children: ReactNode;
  className?: string;
  isDark?: boolean;
}) {
  return (
    <section
      className={`min-w-0 rounded-[calc(19*var(--u))] border ${
        isDark
          ? "border-[#2B2B30] bg-[#1C1C1F] shadow-none"
          : "border-[#E8E8EC] bg-white shadow-[0_1px_4px_rgba(41,35,42,0.025)]"
      } ${className}`}
    >
      {children}
    </section>
  );
}

function ShimmerOverlay({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div
      aria-hidden="true"
      className="moku-skeleton pointer-events-none absolute inset-0 z-10 opacity-40 transition-opacity duration-[260ms]"
    />
  );
}

function QuickAction({
  href,
  label,
  children,
  separated = false,
  isDark = false,
}: {
  href: string;
  label: ReactNode;
  children: ReactNode;
  separated?: boolean;
  isDark?: boolean;
}) {
  const { navigateWithTransition } = useAppLayout();

  return (
    <button
      type="button"
      onContextMenu={blockContextMenu}
      onClick={(event) => {
        event.currentTarget.blur();
        triggerHaptic(6);
        navigateWithTransition(href, "forward");
      }}
      className={`group flex min-w-0 cursor-pointer select-none flex-col items-center justify-start gap-[calc(5*var(--u))] px-[calc(4*var(--u))] text-center [-webkit-touch-callout:none] [-webkit-user-select:none] transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
        separated
          ? isDark
            ? "border-l border-[#2A2A2F]"
            : "border-l border-[#F2F2F2]"
          : ""
      }`}
    >
      <span
        className={`flex h-[calc(44*var(--u))] w-[calc(44*var(--u))] shrink-0 items-center justify-center rounded-[calc(12*var(--u))] text-white shadow-none ${
          isDark
            ? "bg-[#730217] group-active:bg-[#BF0B2C]"
            : "bg-[#730217] group-active:bg-[#5B0112]"
        }`}
      >
        {children}
      </span>
      <span
        className={`text-[calc(11.5*var(--u))] font-medium leading-[1.2] tracking-[-0.02em] ${
          isDark ? "text-[#E4E4E7]" : "text-[#1F1B20]"
        }`}
      >
        {label}
      </span>
    </button>
  );
}

/* =========================================================
   MONTH PICKER BOTTOM SHEET (PORTAL + SMOOTH SLIDE & DRAG)
========================================================= */
function MonthPickerSheet({
  isOpen,
  selectedMonthKey,
  onSelect,
  onClose,
  isDark = false,
  language,
}: {
  isOpen: boolean;
  selectedMonthKey: MonthKey;
  onSelect: (monthKey: MonthKey) => void;
  onClose: () => void;
  isDark?: boolean;
  language: AppLanguage;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const copy = DASHBOARD_COPY[language];

  const selectDelayRef = useRef<number | null>(null);
  const dragRef = useRef({
    pointerId: null as number | null,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocity: 0,
    hasDragged: false,
  });

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setDragY(0);
      setIsDragging(false);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    } else {
      setIsDragging(false);
      setVisible(false);
      const timer = window.setTimeout(() => {
        setMounted(false);
        setDragY(0);
      }, SHEET_UNMOUNT_MS);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (selectDelayRef.current !== null) {
        window.clearTimeout(selectDelayRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!visible) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocity: 0,
      hasDragged: false,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;

    const rawDelta = e.clientY - d.startY;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    d.velocity = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastTime = now;

    if (!d.hasDragged) {
      if (Math.abs(rawDelta) < 6) return;
      d.hasDragged = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Abaikan jika pointer capture tidak didukung
      }
    }

    if (rawDelta >= 0) {
      setDragY(rawDelta);
    } else {
      const pullUp = -rawDelta;
      setDragY(-28 * (1 - Math.exp(-pullUp / 90)));
    }
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d.pointerId !== e.pointerId) return;

    const wasDragged = d.hasDragged;
    const velocity = d.velocity;
    const finalDelta = Math.max(0, e.clientY - d.startY);

    if (wasDragged && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    d.pointerId = null;
    d.hasDragged = false;
    if (!wasDragged) return;

    setIsDragging(false);

    if (finalDelta >= 80 || (finalDelta > 24 && velocity >= 0.5)) {
      onClose();
    } else {
      setDragY(0);
    }
  };

  const handleOptionClick = (monthKey: MonthKey) => {
    onSelect(monthKey);
    if (selectDelayRef.current !== null) {
      window.clearTimeout(selectDelayRef.current);
    }
    selectDelayRef.current = window.setTimeout(() => {
      onClose();
      selectDelayRef.current = null;
    }, 140);
  };

  if (!mounted || typeof document === "undefined") return null;

  const backdropOpacity = visible
    ? Math.max(0.08, (isDark ? 0.65 : 0.45) - Math.max(0, dragY) / 480)
    : 0;

  return createPortal(
    <div
      style={MOBILE_SCALE_VARS}
      role="dialog"
      aria-modal="true"
      aria-label={copy.selectPeriodTitle}
      className="fixed inset-0 z-[9999] flex items-end justify-center select-none [-webkit-touch-callout:none] [-webkit-user-select:none]"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          opacity: backdropOpacity,
          transition: isDragging
            ? "none"
            : `opacity ${SHEET_TRANSITION_MS}ms ease-out`,
        }}
        className="fixed inset-0 bg-black backdrop-blur-[1.5px]"
      />

      {/* Sheet Panel */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        style={{
          touchAction: "none",
          transform: visible
            ? `translate3d(0, ${dragY}px, 0)`
            : "translate3d(0, 105%, 0)",
          transition: isDragging
            ? "none"
            : visible
              ? `transform ${SHEET_TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
              : `transform ${SHEET_TRANSITION_MS}ms cubic-bezier(0.32, 0.72, 0, 1)`,
          willChange: "transform",
        }}
        className={`relative z-10 -mb-[100px] w-full max-w-[600px] rounded-t-[calc(24*var(--u))] px-[calc(18*var(--u))] pb-[calc(122px+env(safe-area-inset-bottom))] pt-[calc(10*var(--u))] ${
          isDark
            ? "border-t border-[#2B2B30] bg-[#1C1C1F] shadow-[0_-8px_30px_rgba(0,0,0,0.5)]"
            : "bg-white shadow-[0_-8px_30px_rgba(23,23,23,0.18)]"
        }`}
      >
        {/* Drag Handle */}
        <div
          className={`mx-auto mb-[calc(12*var(--u))] h-[calc(4*var(--u))] w-[calc(40*var(--u))] cursor-grab rounded-full active:cursor-grabbing ${
            isDark ? "bg-[#3F3F46]" : "bg-[#DCDCE2]"
          }`}
        />

        <div className="mb-[calc(10*var(--u))] flex items-center justify-between">
          <h3
            className={`font-display text-[calc(16*var(--u))] font-bold tracking-[-0.02em] ${
              isDark ? "text-[#F2F2F2]" : "text-[#171717]"
            }`}
          >
            {copy.selectPeriodTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className={`flex h-[calc(32*var(--u))] w-[calc(32*var(--u))] items-center justify-center rounded-full ${
              isDark
                ? "text-[#A1A1AA] active:bg-[#2A2A2F]"
                : "text-[#5A555F] active:bg-[#F2F2F2]"
            }`}
          >
            <X
              weight="bold"
              className="h-[calc(18*var(--u))] w-[calc(18*var(--u))]"
            />
          </button>
        </div>

        <div className="space-y-[calc(6*var(--u))]">
          {MONTH_OPTIONS.map((month) => {
            const isActive = selectedMonthKey === month.key;
            return (
              <button
                key={month.key}
                type="button"
                onClick={() => handleOptionClick(month.key)}
                className={`flex w-full items-center justify-between rounded-[calc(14*var(--u))] px-[calc(14*var(--u))] py-[calc(12*var(--u))] text-left transition-transform duration-200 ease-out active:scale-[0.985] ${
                  isActive
                    ? isDark
                      ? "bg-[#381018] font-bold text-[#F2385A]"
                      : "bg-[#FDF0F2] font-bold text-[#730217]"
                    : isDark
                      ? "bg-[#1C1C1F] font-medium text-[#E4E4E7] active:bg-[#26262B]"
                      : "bg-white font-medium text-[#29232A] active:bg-[#F2F2F2]"
                }`}
              >
                <span className="flex items-center gap-[calc(10*var(--u))] text-[calc(14*var(--u))]">
                  <CalendarBlank
                    weight={isActive ? "fill" : "regular"}
                    className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] ${
                      isActive
                        ? isDark
                          ? "text-[#F2385A]"
                          : "text-[#730217]"
                        : isDark
                          ? "text-[#A1A1AA]"
                          : "text-[#7A7480]"
                    }`}
                  />
                  {month.labels[language]}
                </span>

                <span
                  className={`flex h-[calc(22*var(--u))] w-[calc(22*var(--u))] items-center justify-center rounded-full text-white transition-all duration-300 ease-[cubic-bezier(0.22,1.28,0.36,1)] ${
                    isDark ? "bg-[#BF0B2C]" : "bg-[#730217]"
                  } ${
                    isActive
                      ? "scale-100 opacity-100"
                      : "pointer-events-none scale-50 opacity-0"
                  }`}
                >
                  <Check
                    weight="bold"
                    className="h-[calc(13*var(--u))] w-[calc(13*var(--u))]"
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}

/* =========================================================
   DESKTOP DASHBOARD
========================================================= */
function DesktopDashboard() {
  const unreadCount = useUnreadNotificationCount();
  const { language } = useAppLanguage();
  const copy = DASHBOARD_COPY[language];

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>("all");
  const [customerFilter, setCustomerFilter] = useState("all");
  const [openAction, setOpenAction] = useState<string | null>(null);
  const [desktopMonthKey, setDesktopMonthKey] = useState<MonthKey>("2026-10");

  const filteredRows = desktopMachineRows.filter((row) => {
    const query = search.trim().toLowerCase();
    const statusLabelId = STATUS_LABELS[row.statusKey].id;
    const statusLabelEn = STATUS_LABELS[row.statusKey].en;
    const matchesSearch =
      !query ||
      [row.code, row.model, row.customer, statusLabelId, statusLabelEn].some(
        (value) => value.toLowerCase().includes(query)
      );
    const matchesStatus =
      statusFilter === "all" || row.statusKey === statusFilter;
    const matchesCustomer =
      customerFilter === "all" || row.customer === customerFilter;

    return matchesSearch && matchesStatus && matchesCustomer;
  });

  const kpis = [
    { label: copy.kpiTotalMachines, value: "48", icon: Printer },
    { label: copy.kpiVisited, value: "32", icon: Check },
    { label: copy.kpiUnvisited, value: "12", icon: Hourglass },
    { label: copy.kpiAttention, value: "4", icon: Warning },
  ];

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 text-[#171923]">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(26px,2.8vw,34px)] font-extrabold leading-tight tracking-[-0.03em] text-[#730217]">
            {copy.desktopTitle}
          </h1>
          <p className="mt-0.5 text-sm text-[#5A5660] md:text-[15px]">
            {copy.desktopSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 md:gap-4">
          <label className="flex h-[44px] min-w-[175px] items-center gap-2.5 rounded-xl border border-[#E4E4E8] bg-white px-3.5 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
            <CalendarBlank size={18} className="shrink-0 text-[#4F4B53]" />
            <select
              value={desktopMonthKey}
              onChange={(event) =>
                setDesktopMonthKey(event.target.value as MonthKey)
              }
              className="w-full cursor-pointer bg-transparent text-sm font-semibold text-[#171717] outline-none"
            >
              {MONTH_OPTIONS.map((month) => (
                <option key={month.key} value={month.key}>
                  {month.labels[language]}
                </option>
              ))}
            </select>
          </label>

          <Link
            to="/notifications"
            aria-label={
              unreadCount > 0
                ? copy.notificationsUnreadAria(unreadCount)
                : copy.notificationsLabel
            }
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#29232A] transition duration-[260ms] hover:bg-[#F2F2F2]"
          >
            <Bell size={23} weight="regular" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#BF0B2C] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#F2F2F2]">
                {badgeText}
              </span>
            )}
          </Link>

          <span className="hidden h-8 w-px bg-[#E5E5E8] sm:block" />

          <Link
            to="/profile"
            className="flex items-center gap-2.5 rounded-xl py-1 pr-1 transition duration-[260ms] hover:bg-[#F2F2F2]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDF0F2] font-display text-sm font-bold text-[#730217]">
              BS
            </span>
            <span className="hidden text-left sm:block">
              <strong className="block text-sm font-bold leading-tight text-[#171717]">
                Budi Santoso
              </strong>
              <small className="block text-xs text-[#77727A]">
                {copy.roleTechnician}
              </small>
            </span>
            <CaretDown size={15} weight="bold" className="text-[#77727A]" />
          </Link>
        </div>
      </header>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="flex min-h-[96px] items-center gap-4 rounded-[18px] border border-[#ECECEF] bg-white px-4 py-4 shadow-[0_1px_4px_rgba(41,35,42,0.025)] md:px-5"
          >
            <span className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[13px] bg-[#730217] text-white">
              <Icon size={25} weight="bold" />
            </span>
            <div className="min-w-0">
              <span className="block truncate text-[13px] font-semibold text-[#29232A]">
                {label}
              </span>
              <span className="mt-0.5 block font-display text-[30px] font-extrabold leading-none tracking-[-0.03em] text-[#111111]">
                {value}
              </span>
            </div>
          </div>
        ))}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.28fr)]">
        {/* Status Monitoring Mesin */}
        <article className="rounded-[18px] border border-[#ECECEF] bg-white p-5 shadow-[0_1px_4px_rgba(41,35,42,0.025)]">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#171717]">
            {copy.monitoringTitle}
          </h2>

          <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
            <div
              className="relative h-[168px] w-[168px] shrink-0 rounded-full"
              style={{
                background:
                  "conic-gradient(from 0deg, #730217 0deg 240deg, #D5D5DA 240deg 330deg, #F28C0F 330deg 360deg)",
              }}
              role="img"
              aria-label={`48 ${copy.kpiTotalMachines}`}
            >
              <div className="absolute inset-[26px] flex flex-col items-center justify-center rounded-full bg-white">
                <strong className="font-display text-[36px] font-extrabold leading-none tracking-[-0.04em] text-[#111111]">
                  48
                </strong>
                <span className="mt-1 text-xs font-medium text-[#66616A]">
                  {copy.kpiTotalMachines}
                </span>
              </div>
            </div>

            <div className="w-full min-w-0 flex-1 space-y-4 sm:pl-2">
              {monitoringData.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-[4px]"
                      style={{ backgroundColor: item.desktopColor }}
                    />
                    <span className="truncate font-medium text-[#29232A]">
                      {item.labels[language]}
                    </span>
                  </div>
                  <strong className="shrink-0 font-bold text-[#171717]">
                    {item.value}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Kunjungan Bulan Ini */}
        <article className="rounded-[18px] border border-[#ECECEF] bg-white p-5 shadow-[0_1px_4px_rgba(41,35,42,0.025)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#171717]">
              {copy.visitsThisMonthTitle}
            </h2>

            <div className="flex items-center gap-4 text-xs font-medium text-[#5A5660]">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-[3px] bg-[#730217]" />
                {copy.chartLegendVisits}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-[3px] bg-[#D5D5DA]" />
                {copy.chartLegendTarget}
              </span>
            </div>
          </div>

          <div className="mt-5 flex h-[176px] gap-3">
            {/* Y-Axis */}
            <div className="flex flex-col justify-between pb-6 text-right text-[11px] font-medium text-[#77727A]">
              {Y_AXIS_TICKS.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>

            {/* Bars */}
            <div className="relative flex flex-1 flex-col">
              <div className="pointer-events-none absolute inset-x-0 bottom-6 top-1 flex flex-col justify-between">
                {Y_AXIS_TICKS.map((tick) => (
                  <div
                    key={tick}
                    className="w-full border-t border-dashed border-[#F2F2F2]"
                  />
                ))}
              </div>

              <div className="relative z-10 flex flex-1 items-end justify-between gap-2 px-1 pb-6 pt-1 sm:gap-3">
                {desktopVisitChart.map((item) => {
                  const dayLabel = item.days[language];
                  return (
                    <div
                      key={item.days.id}
                      className="flex h-full flex-1 flex-col items-center justify-end"
                    >
                      <div className="flex h-full w-full items-end justify-center gap-1">
                        <div
                          className="w-[38%] max-w-[18px] rounded-t-[4px] bg-[#730217] transition-all duration-300"
                          style={{ height: `${(item.visits / 20) * 100}%` }}
                          title={copy.chartTooltipVisits(dayLabel, item.visits)}
                        />
                        <div
                          className="w-[38%] max-w-[18px] rounded-t-[4px] bg-[#D5D5DA] transition-all duration-300"
                          style={{ height: `${(item.target / 20) * 100}%` }}
                          title={copy.chartTooltipTarget(dayLabel, item.target)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* X-Axis */}
              <div className="flex justify-between px-1 text-center text-xs font-medium text-[#5A5660]">
                {desktopVisitChart.map((item) => (
                  <span key={item.days.id} className="flex-1">
                    {item.days[language]}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Daftar Mesin */}
      <section className="rounded-[18px] border border-[#ECECEF] bg-white p-5 shadow-[0_1px_4px_rgba(41,35,42,0.025)]">
        <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#171717]">
          {copy.machineListTitle}
        </h2>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <label className="flex h-10 min-w-[200px] flex-1 items-center gap-2 rounded-full border border-[#E4E4E8] bg-[#F2F2F2] px-3.5">
            <MagnifyingGlass size={16} className="shrink-0 text-[#77727A]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full bg-transparent text-xs text-[#171717] outline-none placeholder:text-[#8E8994] sm:text-sm"
            />
          </label>

          <label className="flex h-10 min-w-[148px] items-center gap-2 rounded-full border border-[#E4E4E8] bg-white px-3.5">
            <Funnel size={15} className="shrink-0 text-[#5A5660]" />
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilterKey)
              }
              className="w-full cursor-pointer bg-transparent text-xs font-medium text-[#29232A] outline-none sm:text-sm"
            >
              <option value="all">{copy.allStatus}</option>
              <option value="visited">{STATUS_LABELS.visited[language]}</option>
              <option value="unvisited">
                {STATUS_LABELS.unvisited[language]}
              </option>
              <option value="attention">
                {STATUS_LABELS.attention[language]}
              </option>
            </select>
          </label>

          <label className="flex h-10 min-w-[162px] items-center gap-2 rounded-full border border-[#E4E4E8] bg-white px-3.5">
            <Users size={15} className="shrink-0 text-[#5A5660]" />
            <select
              value={customerFilter}
              onChange={(event) => setCustomerFilter(event.target.value)}
              className="w-full cursor-pointer bg-transparent text-xs font-medium text-[#29232A] outline-none sm:text-sm"
            >
              <option value="all">{copy.allCustomers}</option>
              <option value="PT. Sinar Mandiri">PT. Sinar Mandiri</option>
              <option value="CV. Multi Jaya">CV. Multi Jaya</option>
              <option value="PT. Prima Solusi">PT. Prima Solusi</option>
              <option value="PT. Citra Jaya">PT. Citra Jaya</option>
            </select>
          </label>

          <Link
            to="/equipment"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#730217] px-4 text-xs font-semibold text-white transition duration-[260ms] hover:bg-[#BF0B2C] sm:text-sm"
          >
            <Plus size={16} weight="bold" />
            {copy.addButton}
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="border-y border-[#E8E8EC] bg-[#F2F2F2] text-xs font-bold text-[#29232A]">
                <th className="px-3.5 py-3">{copy.tableColNo}</th>
                <th className="px-3.5 py-3">{copy.tableColCode}</th>
                <th className="px-3.5 py-3">{copy.tableColName}</th>
                <th className="px-3.5 py-3">{copy.tableColCustomer}</th>
                <th className="px-3.5 py-3">{copy.tableColStatus}</th>
                <th className="px-3.5 py-3">{copy.tableColLastVisit}</th>
                <th className="px-3.5 py-3 text-center">
                  {copy.tableColAction}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => {
                const statusLabel = STATUS_LABELS[row.statusKey][language];
                return (
                  <tr
                    key={row.code}
                    className="border-b border-[#F2F2F2] text-sm transition duration-[260ms] hover:bg-[#FAFAFA]"
                  >
                    <td className="px-3.5 py-3.5 text-[#5A5660]">{row.no}</td>
                    <td className="px-3.5 py-3.5 font-semibold text-[#171717]">
                      {row.code}
                    </td>
                    <td className="px-3.5 py-3.5 text-[#29232A]">
                      {row.model}
                    </td>
                    <td className="px-3.5 py-3.5 text-[#29232A]">
                      {row.customer}
                    </td>
                    <td className="px-3.5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                          row.statusKey === "visited"
                            ? "bg-[#FDF0F2] text-[#730217]"
                            : row.statusKey === "attention"
                              ? "bg-[#FFF3E6] text-[#EB5513]"
                              : "bg-[#F2F2F2] text-[#55525A]"
                        }`}
                      >
                        {row.statusKey === "visited" ? (
                          <Check size={13} weight="bold" />
                        ) : row.statusKey === "attention" ? (
                          <Warning size={13} weight="bold" />
                        ) : (
                          <Hourglass size={13} weight="bold" />
                        )}
                        {statusLabel}
                      </span>
                    </td>
                    <td className="px-3.5 py-3.5 text-[#29232A]">
                      {row.lastVisit[language]}
                    </td>
                    <td className="relative px-3.5 py-3.5 text-center">
                      <button
                        type="button"
                        aria-label={copy.actionAria(row.code)}
                        onClick={() =>
                          setOpenAction(
                            openAction === row.code ? null : row.code
                          )
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5A5660] transition-colors duration-[260ms] hover:bg-[#F2F2F2]"
                      >
                        <DotsThreeVertical size={18} weight="bold" />
                      </button>

                      {openAction === row.code && (
                        <div className="absolute right-8 top-11 z-20 w-40 rounded-xl border border-[#E7E2E5] bg-white p-1 text-left shadow-lg">
                          <Link
                            to={`/equipment/${row.code}`}
                            className="block rounded-lg px-3 py-2 text-sm hover:bg-[#F2F2F2]"
                            onClick={() => setOpenAction(null)}
                          >
                            {copy.actionViewDetail}
                          </Link>
                          <Link
                            to={`/visits/new?equipment=${row.code}`}
                            className="block rounded-lg px-3 py-2 text-sm hover:bg-[#F2F2F2]"
                            onClick={() => setOpenAction(null)}
                          >
                            {copy.actionCreateVisit}
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-[#77727A]"
                  >
                    {copy.tableEmpty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* =========================================================
   MOBILE DASHBOARD (UNIVERSAL PROPORTIONAL SCALE --u)
========================================================= */
function MobileDashboard() {
  const { isPWA, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const { language } = useAppLanguage();
  const unreadCount = useUnreadNotificationCount();

  const copy = DASHBOARD_COPY[language];

  const [selectedMonthKey, setSelectedMonthKey] = useState<MonthKey>("2026-10");
  const [isMonthJustChanged, setIsMonthJustChanged] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  const [iconProgress, setIconProgress] = useState(0);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPullDragging, setIsPullDragging] = useState(false);

  const mainRef = useRef<HTMLElement | null>(null);
  const scrollElRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const refreshTimerRef = useRef<number | null>(null);
  const monthPulseTimerRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const isPullingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const isRefreshingRef = useRef(false);
  const showMonthPickerRef = useRef(false);

  const isPwaMode = isPWA || detectStandalonePwa();
  const selectedMonthLabel = getMonthLabel(selectedMonthKey, language);

  const openMonthPicker = useCallback(() => {
    triggerHaptic(6);
    setShowMonthPicker(true);
  }, []);

  const closeMonthPicker = useCallback(() => {
    setShowMonthPicker(false);
  }, []);

  const handleSelectMonth = useCallback(
    (monthKey: MonthKey) => {
      triggerHaptic(8);
      if (monthKey !== selectedMonthKey) {
        setSelectedMonthKey(monthKey);
        setIsMonthJustChanged(true);

        if (monthPulseTimerRef.current !== null) {
          window.clearTimeout(monthPulseTimerRef.current);
        }
        monthPulseTimerRef.current = window.setTimeout(() => {
          setIsMonthJustChanged(false);
          monthPulseTimerRef.current = null;
        }, 950);
      }
    },
    [selectedMonthKey]
  );

  useEffect(() => {
    showMonthPickerRef.current = showMonthPicker;
  }, [showMonthPicker]);

  useEffect(() => {
    return () => {
      if (monthPulseTimerRef.current !== null) {
        window.clearTimeout(monthPulseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    pullDistanceRef.current = pullDistance;
  }, [pullDistance]);

  useEffect(() => {
    isRefreshingRef.current = isRefreshing;
  }, [isRefreshing]);

  useEffect(() => {
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => meta.setAttribute("content", MAROON_HEX));

    let mounted = true;
    let activeScrollEl: HTMLElement | null = null;

    const getScrollTop = () => {
      if (scrollElRef.current) {
        return Math.max(0, scrollElRef.current.scrollTop);
      }
      return Math.max(
        0,
        window.scrollY ||
          document.documentElement.scrollTop ||
          document.body.scrollTop ||
          0
      );
    };

    const updateIconProgress = () => {
      rafRef.current = null;
      const busy =
        isPullingRef.current ||
        pullDistanceRef.current > 0 ||
        isRefreshingRef.current;

      if (busy) {
        setIconProgress((prev) => (prev !== 0 ? 0 : prev));
        return;
      }

      const top = getScrollTop();
      const raw = clamp01((top - ICON_SCROLL_START) / ICON_SCROLL_RANGE);
      const smooth = raw * raw * (3 - 2 * raw);

      setIconProgress((prev) =>
        Math.abs(prev - smooth) > 0.004 ? smooth : prev
      );
    };

    const onScroll = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(updateIconProgress);
      }
    };

    const ionContent = mainRef.current?.closest("ion-content") as
      | (HTMLElement & { getScrollElement?: () => Promise<HTMLElement> })
      | null;

    if (ionContent?.getScrollElement) {
      ionContent.getScrollElement().then((el) => {
        if (!mounted || !el) return;
        scrollElRef.current = el;
        activeScrollEl = el;
        el.addEventListener("scroll", onScroll, { passive: true });
        updateIconProgress();
      });
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
      updateIconProgress();
    }

    return () => {
      mounted = false;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
      if (activeScrollEl) {
        activeScrollEl.removeEventListener("scroll", onScroll);
      }
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (isPullingRef.current || pullDistance > 0 || isRefreshing) {
      setIconProgress(0);
    }
  }, [pullDistance, isRefreshing]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el || !isPwaMode) return;

    const getScrollTop = () => {
      if (scrollElRef.current) {
        return Math.max(0, scrollElRef.current.scrollTop);
      }
      return Math.max(
        0,
        window.scrollY ||
          document.documentElement.scrollTop ||
          document.body.scrollTop ||
          0
      );
    };

    const onTouchStart = (event: globalThis.TouchEvent) => {
      if (
        showMonthPickerRef.current ||
        isRefreshingRef.current ||
        event.touches.length !== 1
      ) {
        return;
      }
      if (getScrollTop() <= 0) {
        touchStartYRef.current = event.touches[0].clientY;
        isPullingRef.current = true;
      } else {
        touchStartYRef.current = null;
        isPullingRef.current = false;
      }
    };

    const onTouchMove = (event: globalThis.TouchEvent) => {
      if (
        showMonthPickerRef.current ||
        !isPullingRef.current ||
        touchStartYRef.current === null ||
        isRefreshingRef.current
      ) {
        return;
      }

      if (getScrollTop() > 0) {
        isPullingRef.current = false;
        touchStartYRef.current = null;
        setIsPullDragging(false);
        setPullDistance(0);
        return;
      }

      const deltaY = event.touches[0].clientY - touchStartYRef.current;

      if (deltaY > 0) {
        if (event.cancelable) {
          event.preventDefault();
        }
        setIsPullDragging(true);
        const damped = MAX_PULL * (1 - Math.exp(-deltaY / 135));
        setPullDistance(damped);
      } else {
        isPullingRef.current = false;
        touchStartYRef.current = null;
        setIsPullDragging(false);
        setPullDistance(0);
      }
    };

    const onTouchEnd = () => {
      if (!isPullingRef.current) return;
      isPullingRef.current = false;
      touchStartYRef.current = null;
      setIsPullDragging(false);

      const currentPull = pullDistanceRef.current;
      if (currentPull >= PULL_TRIGGER * 0.72) {
        setIsRefreshing(true);
        setPullDistance(REFRESH_HOLD);

        if (refreshTimerRef.current !== null) {
          window.clearTimeout(refreshTimerRef.current);
        }
        refreshTimerRef.current = window.setTimeout(() => {
          setIsRefreshing(false);
          setPullDistance(0);
        }, REFRESH_DURATION_MS);
      } else {
        setPullDistance(0);
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [isPwaMode]);

  const pullRatio = Math.min(1, pullDistance / REFRESH_HOLD);
  const ringDeg = Math.round(pullRatio * 360);
  const emblemOpacity = isRefreshing
    ? 1
    : Math.min(1, Math.max(0, (pullDistance - 2) / 34));
  const emblemTranslateY = isRefreshing ? 4 : -10 + pullRatio * 14;
  const emblemScale = isRefreshing ? 0.96 : 0.5 + pullRatio * 0.46;
  const showPwaShimmer = isPwaMode && isRefreshing;
  const isIconSwapped = iconProgress > 0.5;
  const userName = "Budi Santoso";
  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  const isChipHighlighted = showMonthPicker || isMonthJustChanged;
  const canvasBg = isDark ? "bg-[#121214]" : "bg-[#F2F2F2]";
  const primaryText = isDark ? "text-[#F2F2F2]" : "text-[#171717]";
  const strongNumberText = isDark ? "text-[#FFFFFF]" : "text-[#111111]";
  const secondaryText = isDark ? "text-[#A1A1AA]" : "text-[#51474E]";
  const mutedText = isDark ? "text-[#9A9AA6]" : "text-[#5E5863]";
  const dividerBorder = isDark ? "border-[#2A2A2F]" : "border-[#F2F2F2]";
  const accentText = isDark ? "text-[#F2385A]" : "text-[#BF0B2C]";

  return (
    <main
      ref={mainRef}
      onContextMenu={blockContextMenu}
      style={{
        ...MOBILE_SCALE_VARS,
        overscrollBehaviorY: isPwaMode ? "none" : "auto",
      }}
      className={`min-h-dvh w-full select-none pb-[calc(72*var(--u)+env(safe-area-inset-bottom))] [-webkit-touch-callout:none] [-webkit-user-select:none] ${canvasBg}`}
    >
      {/* Sticky Compact Top Bar (RGB 115, 2, 23 = #730217) */}
      <div
        style={{
          backgroundColor: `rgba(115, 2, 23, ${iconProgress})`,
          boxShadow: `0 4px 14px rgba(45, 0, 10, ${iconProgress * 0.18})`,
        }}
        className="sticky top-0 z-40 w-full"
      >
        <div className="mx-auto flex w-full max-w-[600px] items-center justify-between px-[calc(18*var(--u))] pb-[calc(6*var(--u))] pt-[calc(env(safe-area-inset-top)+calc(5*var(--u)))]">
          <Link
            to="/"
            onContextMenu={blockContextMenu}
            draggable={false}
            aria-label="MOKU Dashboard"
            className="relative flex h-[calc(28*var(--u))] items-center [-webkit-touch-callout:none]"
          >
            <img
              src="/images/moku/brand/moku-logo.png"
              alt="MOKU"
              width={180}
              height={65}
              draggable={false}
              style={{
                opacity: 1 - iconProgress,
                transform: `scale(${1 - iconProgress * 0.18})`,
              }}
              className={`h-[calc(23*var(--u))] w-auto origin-left object-contain object-left will-change-[opacity,transform] ${
                isIconSwapped ? "pointer-events-none" : ""
              }`}
            />

            <span
              style={{
                opacity: iconProgress,
                transform: `scale(${0.82 + iconProgress * 0.18})`,
              }}
              className={`absolute left-0 flex h-[calc(27*var(--u))] w-[calc(27*var(--u))] items-center justify-center will-change-[opacity,transform] ${
                isIconSwapped ? "" : "pointer-events-none"
              }`}
            >
              <img
                src="/images/moku/brand/app-icon.png"
                alt="MOKU"
                width={64}
                height={64}
                draggable={false}
                className="h-full w-full object-contain"
              />
            </span>
          </Link>

          <div className="relative mr-[calc(4*var(--u))] flex h-[calc(28*var(--u))] items-center">
            <button
              type="button"
              onClick={(event) => {
                event.currentTarget.blur();
                navigateWithTransition("/notifications", "forward");
              }}
              aria-label={
                unreadCount > 0
                  ? copy.notificationsUnreadAria(unreadCount)
                  : copy.notificationsLabel
              }
              className="relative flex h-[calc(32*var(--u))] w-[calc(32*var(--u))] items-center justify-center rounded-full transition-colors duration-[260ms] active:bg-white/15"
            >
              <Bell
                weight="regular"
                className="h-[calc(22*var(--u))] w-[calc(22*var(--u))] text-white"
              />

              {unreadCount > 0 && (
                <span className="absolute -right-[calc(1*var(--u))] top-[calc(1*var(--u))] flex h-[calc(16*var(--u))] min-w-[calc(16*var(--u))] items-center justify-center rounded-full bg-[#BF0B2C] px-[calc(4*var(--u))] text-[calc(9.5*var(--u))] font-bold leading-none tabular-nums text-white ring-[1.5px] ring-[#730217]">
                  {badgeText}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Konten ditarik ke atas menempel tepat di belakang top bar & status bar */}
      <div className="relative mx-auto -mt-[calc(39*var(--u)+env(safe-area-inset-top))] w-full max-w-[600px]">
        {/* Emblem Pull-to-Refresh MOKU */}
        {isPwaMode && (
          <div
            aria-hidden={!isRefreshing && pullDistance <= 0}
            style={{
              opacity: emblemOpacity,
              transform: `translate3d(0, ${emblemTranslateY}px, 0) scale(${emblemScale})`,
              transition: isPullDragging
                ? "none"
                : "transform 380ms cubic-bezier(0.16, 1, 0.3, 1), opacity 300ms ease",
            }}
            className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+calc(42*var(--u)))] z-50 flex justify-center will-change-[transform,opacity]"
          >
            <div
              className={`relative flex h-[calc(40*var(--u))] w-[calc(40*var(--u))] items-center justify-center rounded-full shadow-[0_6px_18px_rgba(45,0,10,0.28)] ${
                isDark ? "bg-[#1C1C1F]" : "bg-white"
              }`}
            >
              <span
                aria-hidden="true"
                style={{
                  background: isRefreshing
                    ? "conic-gradient(from 0deg, #730217 0deg, #F28C0F 180deg, rgba(115,2,23,0.12) 360deg)"
                    : `conic-gradient(from -90deg, #730217 0deg ${ringDeg}deg, ${
                        isDark ? "#2A2A2F" : "#F2F2F2"
                      } ${ringDeg}deg 360deg)`,
                }}
                className={`absolute inset-0 rounded-full p-[calc(2.5*var(--u))] ${
                  isRefreshing ? "animate-spin" : ""
                }`}
              >
                <span
                  className={`block h-full w-full rounded-full ${
                    isDark ? "bg-[#1C1C1F]" : "bg-white"
                  }`}
                />
              </span>

              <div
                className={`relative z-10 flex h-[calc(24*var(--u))] w-[calc(24*var(--u))] items-center justify-center transition-transform duration-300 ${
                  isRefreshing ? "animate-pulse scale-105" : ""
                }`}
              >
                <img
                  src="/images/moku/brand/app-icon.png"
                  alt={copy.refreshingAlt}
                  width={56}
                  height={56}
                  draggable={false}
                  style={{
                    transform: isRefreshing
                      ? undefined
                      : `rotate(${(pullRatio - 0.5) * 32}deg)`,
                  }}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          </div>
        )}

        {/* Latar belakang marun menerus ke atas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-[180px] h-[calc(400*var(--u)+env(safe-area-inset-top))] bg-[#730217]"
        />

        {/* Konten bergerak elastis saat ditarik, balik mulus tanpa overshoot */}
        <div
          style={{
            transform:
              isPwaMode && pullDistance > 0
                ? `translate3d(0, ${pullDistance}px, 0)`
                : undefined,
            transition: isPullDragging
              ? "none"
              : "transform 380ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
          className="relative"
        >
          {/* Header Banner */}
          <header className="relative isolate h-[calc(206*var(--u)+env(safe-area-inset-top))] overflow-hidden bg-[#730217] text-white">
            {/* Gradasi dasar Deep Maroon #730217 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 -top-[180px] bottom-0"
              style={{
                background:
                  "linear-gradient(180deg, #730217 0%, #730217 55%, #610214 84%, #520110 100%)",
              }}
            />

            {/* Ambient radial glow lembut dari aksen Crimson Red #BF0B2C */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[2]"
              style={{
                background:
                  "radial-gradient(circle at 82% 66%, rgba(191, 11, 44, 0.24) 0%, rgba(191, 11, 44, 0.10) 36%, rgba(115, 2, 23, 0) 68%)",
              }}
            />

            {/* Satu aksen lengkung sangat halus di pojok kanan atas */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-[84px] -top-[74px] z-[3] h-[290px] w-[290px] rounded-full border border-white/[0.055]"
            />

            <div className="absolute left-[calc(18*var(--u))] top-[calc(env(safe-area-inset-top)+calc(92*var(--u)))] z-20 w-[calc(100%-calc(36*var(--u)))] pr-[calc(126*var(--u))]">
              <h1 className="whitespace-nowrap font-display text-[calc(19.5*var(--u))] font-bold leading-[1.2] tracking-[-0.03em] text-white">
                {copy.greetingPrefix}, {formatGreetingName(userName)}
              </h1>
              <p className="mt-[calc(5*var(--u))] whitespace-nowrap text-[calc(10.5*var(--u))] font-normal leading-[1.35] tracking-[-0.015em] text-white/85">
                {copy.mobileSubtitle}
              </p>
            </div>

            <div className="pointer-events-none absolute bottom-[calc(14*var(--u))] right-[calc(16*var(--u))] z-10 flex h-[calc(126*var(--u))] w-[calc(126*var(--u))] items-end justify-center">
              <img
                src="/images/moku/illustrations/dashboard-robot-printer.png"
                alt={copy.robotAlt}
                width={420}
                height={420}
                draggable={false}
                className="h-full w-full -scale-x-100 object-contain object-bottom drop-shadow-[0_8px_16px_rgba(45,0,10,0.22)]"
              />
            </div>
          </header>

          {/* Canvas Konten */}
          <div
            className={`relative z-20 -mt-[calc(28*var(--u))] flex flex-col gap-[calc(14*var(--u))] rounded-t-[calc(24*var(--u))] px-[calc(14*var(--u))] pt-[calc(15*var(--u))] ${canvasBg}`}
          >
            {/* 1. Status Monitoring Mesin */}
            <section className="min-w-0">
              <div className="flex min-w-0 items-center justify-between gap-[calc(8*var(--u))] px-[2px]">
                <SectionTitle isDark={isDark}>
                  {copy.monitoringTitle}
                </SectionTitle>

                <button
                  type="button"
                  onClick={openMonthPicker}
                  aria-haspopup="dialog"
                  aria-expanded={showMonthPicker}
                  className={`group flex h-[calc(33*var(--u))] shrink-0 items-center gap-[calc(5*var(--u))] overflow-hidden rounded-full border px-[calc(11*var(--u))] ring-2 transition-transform duration-200 ease-out active:scale-[0.94] ${
                    showMonthPicker
                      ? isDark
                        ? "border-[#BF0B2C]/60 bg-[#381018] ring-[#BF0B2C]/20"
                        : "border-[#730217]/35 bg-[#FDF0F2] ring-[#730217]/12 shadow-[0_2px_10px_rgba(115,2,23,0.09)]"
                      : isMonthJustChanged
                        ? isDark
                          ? "moku-chip-confirm border-[#BF0B2C]/50 bg-[#381018] ring-[#BF0B2C]/15"
                          : "moku-chip-confirm border-[#730217]/30 bg-[#FDF0F2] ring-[#730217]/10 shadow-[0_2px_8px_rgba(115,2,23,0.07)]"
                        : isDark
                          ? "border-[#2B2B30] bg-[#1C1C1F] ring-transparent active:bg-[#26262B]"
                          : "border-[#E4E4E8] bg-white ring-transparent shadow-[0_1px_2px_rgba(41,35,42,0.02)] active:bg-[#F2F2F2]"
                  }`}
                >
                  <CalendarBlank
                    weight={isChipHighlighted ? "fill" : "bold"}
                    className={`h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0 ${
                      isChipHighlighted
                        ? isDark
                          ? "scale-105 text-[#F2385A]"
                          : "scale-105 text-[#730217]"
                        : isDark
                          ? "scale-100 text-[#E4E4E7] group-active:scale-90"
                          : "scale-100 text-[#171717] group-active:scale-90"
                    }`}
                  />
                  <span
                    key={`${selectedMonthKey}-${language}`}
                    className={`moku-month-swap whitespace-nowrap text-[calc(11.5*var(--u))] font-bold ${
                      isChipHighlighted
                        ? isDark
                          ? "text-[#F2385A]"
                          : "text-[#730217]"
                        : isDark
                          ? "text-[#F2F2F2]"
                          : "text-[#171717]"
                    }`}
                  >
                    {selectedMonthLabel}
                  </span>
                  <CaretDown
                    weight="bold"
                    className={`h-[calc(13*var(--u))] w-[calc(13*var(--u))] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      showMonthPicker
                        ? isDark
                          ? "rotate-180 text-[#F2385A]"
                          : "rotate-180 text-[#730217]"
                        : isMonthJustChanged
                          ? isDark
                            ? "rotate-0 text-[#F2385A]"
                            : "rotate-0 text-[#730217]"
                          : isDark
                            ? "rotate-0 text-[#E4E4E7]"
                            : "rotate-0 text-[#171717]"
                    }`}
                  />
                </button>
              </div>

              <MobileCard
                isDark={isDark}
                className="relative mt-[calc(8*var(--u))] overflow-hidden px-[calc(12*var(--u))] py-[calc(12*var(--u))]"
              >
                <ShimmerOverlay active={showPwaShimmer} />
                <div className="grid grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] items-center gap-[calc(10*var(--u))]">
                  <div
                    className={`flex items-center justify-center border-r pr-[calc(10*var(--u))] ${dividerBorder}`}
                  >
                    <div
                      className="relative aspect-square w-full max-w-[calc(114*var(--u))] rounded-full"
                      style={{
                        background: isDark
                          ? "conic-gradient(from -32deg, #F28C0F 0deg 32deg, #BF0B2C 32deg 270deg, #3F3F46 270deg 360deg)"
                          : "conic-gradient(from -32deg, #F28C0F 0deg 32deg, #730217 32deg 270deg, #D8D8DE 270deg 360deg)",
                      }}
                      role="img"
                      aria-label={copy.donutAria}
                    >
                      <div
                        className={`absolute inset-[15%] flex flex-col items-center justify-center rounded-full ${
                          isDark ? "bg-[#1C1C1F]" : "bg-white"
                        }`}
                      >
                        <span
                          className={`font-display text-[calc(30*var(--u))] font-extrabold leading-none tracking-[-0.05em] ${strongNumberText}`}
                        >
                          48
                        </span>
                        <span
                          className={`mt-[2px] text-[calc(12*var(--u))] font-medium ${secondaryText}`}
                        >
                          {copy.unitShort}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="min-w-0 space-y-[calc(10*var(--u))]">
                    {monitoringData.map((item) => (
                      <div
                        key={item.key}
                        className="grid min-w-0 grid-cols-[calc(11*var(--u))_minmax(0,1fr)_auto_auto] items-center gap-[calc(5*var(--u))]"
                      >
                        <span
                          className="h-[calc(11*var(--u))] w-[calc(11*var(--u))] rounded-[3px]"
                          style={{
                            backgroundColor: isDark
                              ? item.darkColor
                              : item.color,
                          }}
                        />
                        <span
                          className={`min-w-0 truncate text-[calc(12*var(--u))] font-bold tracking-[-0.02em] ${primaryText}`}
                        >
                          {item.labels[language]}
                        </span>
                        <span
                          className={`whitespace-nowrap text-[calc(11.5*var(--u))] ${secondaryText}`}
                        >
                          {copy.unitCount(item.value)}
                        </span>
                        <span
                          className={`min-w-[calc(36*var(--u))] rounded-full px-[calc(6*var(--u))] py-[calc(2.5*var(--u))] text-center text-[calc(10.5*var(--u))] font-bold ${
                            isDark ? item.darkBadge : item.badge
                          }`}
                        >
                          {item.percentage}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </MobileCard>
            </section>

            {/* 2. Kunjungan Bulan Ini */}
            <section className="min-w-0">
              <div className="flex min-w-0 items-center justify-between gap-[calc(8*var(--u))] px-[2px]">
                <SectionTitle isDark={isDark}>
                  {copy.visitsThisMonthTitle}
                </SectionTitle>
                <div className="flex shrink-0 items-center gap-[calc(5*var(--u))]">
                  <Target
                    weight="bold"
                    className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] ${accentText}`}
                  />
                  <span
                    className={`whitespace-nowrap text-[calc(12*var(--u))] font-medium ${
                      isDark ? "text-[#D4D4D8]" : "text-[#29232A]"
                    }`}
                  >
                    {copy.targetVisits}
                  </span>
                </div>
              </div>

              <MobileCard
                isDark={isDark}
                className="relative mt-[calc(8*var(--u))] overflow-hidden px-[calc(14*var(--u))] py-[calc(11*var(--u))]"
              >
                <ShimmerOverlay active={showPwaShimmer} />
                <div className="grid grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] items-center gap-[calc(10*var(--u))]">
                  <div
                    className={`min-w-0 border-r pr-[calc(9*var(--u))] ${dividerBorder}`}
                  >
                    <p
                      className={`font-display text-[calc(42*var(--u))] font-extrabold leading-[0.95] tracking-[-0.05em] ${strongNumberText}`}
                    >
                      32
                    </p>
                    <p
                      className={`mt-[calc(4*var(--u))] whitespace-nowrap text-[calc(12.5*var(--u))] font-medium ${
                        isDark ? "text-[#D4D4D8]" : "text-[#29232A]"
                      }`}
                    >
                      {copy.totalVisits}
                    </p>
                  </div>

                  <div className="grid min-w-0 grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] items-center gap-[4px]">
                    <div className="min-w-0">
                      <span
                        className={`inline-flex items-center gap-[4px] rounded-full px-[calc(9*var(--u))] py-[calc(3*var(--u))] text-[calc(12.5*var(--u))] font-bold ${
                          isDark
                            ? "bg-[#143322] text-[#4ADE80]"
                            : "bg-[#DCFCE7] text-[#15803D]"
                        }`}
                      >
                        <TrendUp
                          weight="bold"
                          className="h-[calc(13*var(--u))] w-[calc(13*var(--u))]"
                        />{" "}
                        +14%
                      </span>
                      <p
                        className={`mt-[calc(4*var(--u))] text-[calc(11.5*var(--u))] leading-[1.3] ${
                          isDark ? "text-[#A1A1AA]" : "text-[#3F3A42]"
                        }`}
                      >
                        {copy.comparedLastMonthLine1}
                        <br />
                        {copy.comparedLastMonthLine2}
                      </p>
                    </div>

                    <div className="-my-[calc(12*var(--u))] flex h-[calc(94*var(--u))] w-full max-w-[calc(104*var(--u))] items-center justify-center justify-self-end">
                      <img
                        src="/images/moku/illustrations/dashboard-activity.png"
                        alt={copy.activityAlt}
                        width={240}
                        height={240}
                        draggable={false}
                        className="h-full w-full scale-110 object-contain"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-[calc(5*var(--u))]">
                  <div className="mb-[calc(3*var(--u))] flex items-center justify-between">
                    <p
                      className={`text-[calc(12.5*var(--u))] font-bold ${primaryText}`}
                    >
                      {copy.targetAchievement}
                    </p>
                    <p
                      className={`font-display text-[calc(12.5*var(--u))] font-extrabold ${strongNumberText}`}
                    >
                      80%
                    </p>
                  </div>
                  <div
                    className={`h-[calc(9*var(--u))] overflow-hidden rounded-full ${
                      isDark ? "bg-[#2A2A2F]" : "bg-[#F2F2F2]"
                    }`}
                  >
                    <div
                      className={`h-full rounded-full ${
                        isDark ? "bg-[#BF0B2C]" : "bg-[#730217]"
                      }`}
                      style={{ width: "80%" }}
                    />
                  </div>
                </div>
              </MobileCard>
            </section>

            {/* 3. Aksi Cepat */}
            <section className="min-w-0">
              <div className="px-[2px]">
                <SectionTitle isDark={isDark}>
                  {copy.quickActionsTitle}
                </SectionTitle>
              </div>

              <MobileCard
                isDark={isDark}
                className="mt-[calc(8*var(--u))] px-[calc(8*var(--u))] py-[calc(12*var(--u))]"
              >
                <div className="grid grid-cols-4">
                  <QuickAction
                    href="/visits"
                    isDark={isDark}
                    label={
                      <>
                        {copy.qaNewVisitLine1}
                        <br />
                        {copy.qaNewVisitLine2}
                      </>
                    }
                  >
                    <Plus
                      weight="bold"
                      className="h-[calc(22*var(--u))] w-[calc(22*var(--u))]"
                    />
                  </QuickAction>

                  <QuickAction
                    href="/equipment/new"
                    separated
                    isDark={isDark}
                    label={
                      <>
                        {copy.qaAddMachineLine1}
                        <br />
                        {copy.qaAddMachineLine2}
                      </>
                    }
                  >
                    <Printer
                      weight="regular"
                      className="h-[calc(20*var(--u))] w-[calc(20*var(--u))]"
                    />
                  </QuickAction>

                  <QuickAction
                    href="/reports"
                    separated
                    isDark={isDark}
                    label={copy.qaReports}
                  >
                    <ChartBar
                      weight="bold"
                      className="h-[calc(21*var(--u))] w-[calc(21*var(--u))]"
                    />
                  </QuickAction>

                  <QuickAction
                    href="/reports/export"
                    separated
                    isDark={isDark}
                    label={
                      <>
                        {copy.qaDownloadReportLine1}
                        <br />
                        {copy.qaDownloadReportLine2}
                      </>
                    }
                  >
                    <DownloadSimple
                      weight="bold"
                      className="h-[calc(20*var(--u))] w-[calc(20*var(--u))]"
                    />
                  </QuickAction>
                </div>
              </MobileCard>
            </section>

            {/* 4. Mesin Perlu Perhatian */}
            <Link
              to="/monitoring"
              onContextMenu={blockContextMenu}
              draggable={false}
              className={`relative flex min-h-[calc(68*var(--u))] min-w-0 select-none items-center gap-[calc(12*var(--u))] overflow-hidden rounded-[calc(17*var(--u))] border px-[calc(16*var(--u))] py-[calc(10*var(--u))] [-webkit-touch-callout:none] [-webkit-user-select:none] transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] ${
                isDark
                  ? "border-[#2B2B30] bg-[#1C1C1F] active:bg-[#26262B]"
                  : "border-[#E8E8EC] bg-white shadow-[0_1px_4px_rgba(41,35,42,0.025)] active:bg-[#F2F2F2]"
              }`}
            >
              <ShimmerOverlay active={showPwaShimmer} />
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 w-[calc(5*var(--u))] ${
                  isDark ? "bg-[#BF0B2C]" : "bg-[#730217]"
                }`}
              />

              <Warning
                weight="bold"
                className={`h-[calc(28*var(--u))] w-[calc(28*var(--u))] shrink-0 ${
                  isDark ? "text-[#F28C0F]" : "text-[#EB5513]"
                }`}
              />

              <div className="min-w-0 flex-1">
                <p
                  className={`font-display text-[calc(14*var(--u))] font-bold leading-[1.2] tracking-[-0.02em] ${primaryText}`}
                >
                  {copy.attentionTitle}
                </p>
                <p
                  className={`mt-[calc(3*var(--u))] text-[calc(11.5*var(--u))] leading-[1.35] ${mutedText}`}
                >
                  {copy.attentionDesc(selectedMonthLabel)}
                </p>
              </div>

              <CaretRight
                weight="bold"
                className={`h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 ${accentText}`}
              />
            </Link>

            {/* 5. Aktivitas Terbaru */}
            <section className="min-w-0">
              <div className="flex min-w-0 items-center justify-between gap-[calc(8*var(--u))] px-[2px]">
                <SectionTitle isDark={isDark}>
                  {copy.recentActivitiesTitle}
                </SectionTitle>
                <Link
                  to="/visit-history"
                  onContextMenu={blockContextMenu}
                  draggable={false}
                  className={`flex shrink-0 select-none items-center gap-0.5 whitespace-nowrap text-[calc(13*var(--u))] font-bold [-webkit-touch-callout:none] transition-opacity duration-[260ms] active:opacity-70 ${accentText}`}
                >
                  {copy.viewAll}
                  <CaretRight
                    weight="bold"
                    className="h-[calc(16*var(--u))] w-[calc(16*var(--u))]"
                  />
                </Link>
              </div>

              <MobileCard
                isDark={isDark}
                className={`relative mt-[calc(8*var(--u))] divide-y overflow-hidden px-[calc(12*var(--u))] ${
                  isDark ? "divide-[#2A2A2F]" : "divide-[#F2F2F2]"
                }`}
              >
                <ShimmerOverlay active={showPwaShimmer} />
                {recentActivities.map((activity, index) => (
                  <div
                    key={`${activity.machine}-${index}`}
                    className="flex min-h-[calc(60*var(--u))] min-w-0 items-center gap-[calc(10*var(--u))] py-[calc(9*var(--u))]"
                  >
                    <div
                      className={`flex h-[calc(38*var(--u))] w-[calc(38*var(--u))] shrink-0 items-center justify-center rounded-full ${
                        activity.status === "success"
                          ? isDark
                            ? "bg-[#143322] text-[#4ADE80]"
                            : "bg-[#E2F7E9] text-[#1D9A4E]"
                          : isDark
                            ? "bg-[#381018] text-[#F2385A]"
                            : "bg-[#F2F2F2] text-[#BF0B2C]"
                      }`}
                    >
                      {activity.status === "success" ? (
                        <Check
                          weight="bold"
                          className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                        />
                      ) : (
                        <Clock
                          weight="bold"
                          className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-[calc(13.5*var(--u))] font-bold leading-tight ${primaryText}`}
                      >
                        {activity.titles[language]}
                      </p>
                      <p
                        className={`mt-[calc(3*var(--u))] truncate text-[calc(11.5*var(--u))] leading-tight ${
                          isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"
                        }`}
                      >
                        {activity.machine} • {activity.customer}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 whitespace-nowrap text-[calc(11.5*var(--u))] font-semibold ${mutedText}`}
                    >
                      {activity.times[language]}
                    </span>
                  </div>
                ))}
              </MobileCard>
            </section>

            {/* Footer */}
            <div className="pb-[calc(12*var(--u))] pt-[calc(4*var(--u))] text-center">
              <p
                className={`text-[calc(10*var(--u))] ${
                  isDark ? "text-[#71717A]" : "text-[#8A858C]"
                }`}
              >
                {copy.footerBrand}
              </p>
              <p
                className={`mt-[calc(4*var(--u))] text-[calc(10*var(--u))] ${
                  isDark ? "text-[#52525B]" : "text-[#A39EA6]"
                }`}
              >
                Track Precisely, Deliver Quality
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Sheet Pilih Periode (Portal ke document.body) */}
      <MonthPickerSheet
        isOpen={showMonthPicker}
        selectedMonthKey={selectedMonthKey}
        onSelect={handleSelectMonth}
        onClose={closeMonthPicker}
        isDark={isDark}
        language={language}
      />

      <style>{`
        .moku-chip-confirm {
          animation: moku-chip-pop 520ms cubic-bezier(0.22, 1.28, 0.36, 1) both;
        }
        .moku-month-swap {
          animation: moku-month-in 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes moku-chip-pop {
          0% { transform: scale(0.95); }
          45% { transform: scale(1.035); }
          100% { transform: scale(1); }
        }
        @keyframes moku-month-in {
          from {
            opacity: 0;
            transform: translate3d(0, 6px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .moku-chip-confirm,
          .moku-month-swap {
            animation: none;
          }
        }
      `}</style>
    </main>
  );
}

/* =========================================================
   DASHBOARD PAGE
========================================================= */
export default function DashboardPage() {
  const { isMobile } = useAppLayout();

  return isMobile ? <MobileDashboard /> : <DesktopDashboard />;
}
