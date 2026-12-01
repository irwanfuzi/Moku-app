import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useIonRouter } from "@ionic/react";
import {
  ArrowLeft,
  ArrowSquareOut,
  Buildings,
  CalendarBlank,
  CaretDown,
  CaretLeft,
  CaretRight,
  Check,
  CheckCircle,
  CircleNotch,
  Crosshair,
  FloppyDisk,
  MagnifyingGlass,
  MapPin,
  Printer,
  Stack,
  Tag,
  User,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import { useAppTheme } from "@/lib/theme";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const SHEET_TRANSITION_MS = 420;
const SHEET_UNMOUNT_MS = SHEET_TRANSITION_MS + 40;
const TOAST_VISIBLE_MS = 2800;
const TOAST_EXIT_MS = 400;
const TOAST_UNMOUNT_MS = TOAST_EXIT_MS + 40;

type MachineStatus =
  | "Aktif"
  | "Dalam Perbaikan"
  | "Tidak Aktif"
  | "Nonaktif";
type PickerType =
  | "model"
  | "customer"
  | "location"
  | "technician"
  | "date"
  | "status"
  | null;
type SavePhase = "idle" | "saving" | "saved";
type ViewState = "form" | "exiting-form" | "success";

interface PickerOption {
  value: string;
  label: string;
  dotColor?: string;
  icon?: "printer" | "building" | "user";
}

interface LocationValue {
  label: string;
  fullAddress: string;
  mapsUrl: string;
  lat?: number;
  lon?: number;
}

interface NominatimAddress {
  building?: string;
  office?: string;
  commercial?: string;
  amenity?: string;
  shop?: string;
  industrial?: string;
  tourism?: string;
  leisure?: string;
  healthcare?: string;
  road?: string;
  suburb?: string;
  city_district?: string;
  village?: string;
  town?: string;
  city?: string;
  county?: string;
  state?: string;
}

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  name?: string;
  address?: NominatimAddress;
}

const MODEL_OPTIONS: PickerOption[] = [
  {
    value: "Canon imageRUNNER 2625i",
    label: "Canon imageRUNNER 2625i",
    icon: "printer",
  },
  {
    value: "Canon imageRUNNER 2630i",
    label: "Canon imageRUNNER 2630i",
    icon: "printer",
  },
  {
    value: "Canon imageRUNNER 2645i",
    label: "Canon imageRUNNER 2645i",
    icon: "printer",
  },
  {
    value: "Canon imageRUNNER 2730i",
    label: "Canon imageRUNNER 2730i",
    icon: "printer",
  },
  {
    value: "Canon imageRUNNER ADV 4525i",
    label: "Canon imageRUNNER ADV 4525i",
    icon: "printer",
  },
];

const CUSTOMER_OPTIONS: PickerOption[] = [
  {
    value: "PT Sinar Teknologi Indonesia",
    label: "PT Sinar Teknologi Indonesia",
    icon: "building",
  },
  {
    value: "PT Global Mandiri Solusi",
    label: "PT Global Mandiri Solusi",
    icon: "building",
  },
  {
    value: "CV Maju Bersama Abadi",
    label: "CV Maju Bersama Abadi",
    icon: "building",
  },
  {
    value: "PT Cipta Optima Digital",
    label: "PT Cipta Optima Digital",
    icon: "building",
  },
  {
    value: "PT Nusantara Print Solution",
    label: "PT Nusantara Print Solution",
    icon: "building",
  },
];

const TECHNICIAN_OPTIONS: PickerOption[] = [
  {
    value: "Andi Pratama",
    label: "Andi Pratama",
    icon: "user",
  },
  {
    value: "Budi Santoso",
    label: "Budi Santoso",
    icon: "user",
  },
  {
    value: "Cahyo Nugroho",
    label: "Cahyo Nugroho",
    icon: "user",
  },
  {
    value: "Deni Setiawan",
    label: "Deni Setiawan",
    icon: "user",
  },
  {
    value: "Eko Perdana",
    label: "Eko Perdana",
    icon: "user",
  },
];

const STATUS_OPTIONS: PickerOption[] = [
  { value: "Aktif", label: "Aktif", dotColor: "#22C55E" },
  { value: "Dalam Perbaikan", label: "Dalam Perbaikan", dotColor: "#F28C0F" },
  { value: "Tidak Aktif", label: "Tidak Aktif", dotColor: "#BF0B2C" },
  { value: "Nonaktif", label: "Nonaktif", dotColor: "#8E8E98" },
];

const INDONESIAN_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WEEKDAY_LABELS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function blockContextMenu(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

function triggerHaptic(duration: number | number[] = 6) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

function extractShortPlaceName(item: {
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}): string {
  const directName = item.name?.trim();
  if (directName) return directName;

  const addr = item.address;
  if (addr) {
    const candidate =
      addr.building ||
      addr.office ||
      addr.commercial ||
      addr.amenity ||
      addr.shop ||
      addr.industrial ||
      addr.tourism ||
      addr.leisure ||
      addr.healthcare ||
      addr.road ||
      addr.suburb ||
      addr.village ||
      addr.town ||
      addr.city;
    if (candidate?.trim()) return candidate.trim();
  }

  const firstSegment = item.display_name?.split(",")[0]?.trim();
  return firstSegment || item.display_name?.trim() || "Lokasi Terpilih";
}

function buildCleanGoogleMapsAddress(
  item: {
    name?: string;
    display_name?: string;
    address?: NominatimAddress;
  },
  shortName: string
): string {
  const addr = item.address;
  if (addr) {
    const rawParts = [
      shortName,
      addr.road,
      addr.suburb || addr.city_district || addr.village,
      addr.city || addr.town || addr.county,
      addr.state,
    ];

    const uniqueParts: string[] = [];
    for (const part of rawParts) {
      const clean = part?.trim();
      if (!clean) continue;
      const exists = uniqueParts.some(
        (existing) => existing.toLowerCase() === clean.toLowerCase()
      );
      if (!exists) uniqueParts.push(clean);
    }

    if (uniqueParts.length > 0) {
      return uniqueParts.join(", ");
    }
  }

  return item.display_name?.trim() || shortName;
}

function buildGoogleMapsUrl(
  searchAddress: string,
  lat?: number,
  lon?: number
): string {
  const cleaned = searchAddress.trim();
  if (cleaned) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      cleaned
    )}`;
  }
  if (typeof lat === "number" && typeof lon === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
  }
  return "https://www.google.com/maps";
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function parseIsoDate(isoDate: string): {
  year: number;
  monthIndex: number;
  day: number;
} | null {
  if (!isoDate) return null;
  const parts = isoDate.split("-");
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (
    Number.isNaN(year) ||
    Number.isNaN(monthIndex) ||
    Number.isNaN(day) ||
    monthIndex < 0 ||
    monthIndex > 11 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  return { year, monthIndex, day };
}

function formatDisplayDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return `${parsed.day} ${INDONESIAN_MONTHS[parsed.monthIndex]} ${parsed.year}`;
}

function renderHighlightedText(
  text: string,
  query: string,
  isDark: boolean
): ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;

  const lowerText = text.toLowerCase();
  const lowerQuery = trimmed.toLowerCase();
  const matchIndex = lowerText.indexOf(lowerQuery);
  if (matchIndex === -1) return text;

  const before = text.slice(0, matchIndex);
  const match = text.slice(matchIndex, matchIndex + trimmed.length);
  const after = text.slice(matchIndex + trimmed.length);

  return (
    <>
      {before}
      <span
        className={`rounded-[calc(4*var(--u))] px-[calc(2*var(--u))] font-bold ${
          isDark
            ? "bg-[#381018] text-[#F2385A]"
            : "bg-[#FDF0F2] text-[#730217]"
        }`}
      >
        {match}
      </span>
      {after}
    </>
  );
}

interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
  isSunday: boolean;
}

function buildCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const daysInCurrentMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells: CalendarCell[] = [];

  const prevYear = monthIndex === 0 ? year - 1 : year;
  const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;
  for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
    const day = daysInPrevMonth - i;
    const colIndex = cells.length % 7;
    cells.push({
      iso: toIsoDate(prevYear, prevMonth, day),
      day,
      inCurrentMonth: false,
      isSunday: colIndex === 0,
    });
  }

  for (let day = 1; day <= daysInCurrentMonth; day += 1) {
    const colIndex = cells.length % 7;
    cells.push({
      iso: toIsoDate(year, monthIndex, day),
      day,
      inCurrentMonth: true,
      isSunday: colIndex === 0,
    });
  }

  const nextYear = monthIndex === 11 ? year + 1 : year;
  const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;
  const totalCells = cells.length <= 35 ? 35 : 42;
  let nextDay = 1;
  while (cells.length < totalCells) {
    const colIndex = cells.length % 7;
    cells.push({
      iso: toIsoDate(nextYear, nextMonth, nextDay),
      day: nextDay,
      inCurrentMonth: false,
      isSunday: colIndex === 0,
    });
    nextDay += 1;
  }

  return cells;
}

/* =========================================================
   OPTION PICKER BOTTOM SHEET (FIXED HEIGHT + SUGGESTION SEARCH)
========================================================= */
function OptionPickerSheet({
  isOpen,
  title,
  options,
  selectedValue,
  searchable = false,
  searchPlaceholder = "Cari...",
  emptyMessage = "Data tidak ditemukan.",
  onSelect,
  onClose,
  isDark,
}: {
  isOpen: boolean;
  title: string;
  options: PickerOption[];
  selectedValue: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  isDark: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const selectDelayRef = useRef<number | null>(null);
  const dragRef = useRef({
    pointerId: null as number | null,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocity: 0,
    hasDragged: false,
  });

  const filteredOptions = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const keyword = searchQuery.trim().toLowerCase();
    return options.filter((opt) => opt.label.toLowerCase().includes(keyword));
  }, [options, searchable, searchQuery]);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setDragY(0);
      setIsDragging(false);
      setSearchQuery("");
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setIsDragging(false);
    setVisible(false);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setDragY(0);
      setSearchQuery("");
    }, SHEET_UNMOUNT_MS);
    return () => window.clearTimeout(timer);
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

    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, [data-no-sheet-drag='true']")) {
      return;
    }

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

  const handleSelect = (val: string) => {
    triggerHaptic(6);
    onSelect(val);
    if (selectDelayRef.current !== null) {
      window.clearTimeout(selectDelayRef.current);
    }
    selectDelayRef.current = window.setTimeout(() => {
      onClose();
      selectDelayRef.current = null;
    }, 120);
  };

  const renderLeadingVisual = (
    option: PickerOption,
    isActive: boolean
  ): ReactNode => {
    if (option.dotColor) {
      return (
        <span
          aria-hidden="true"
          style={{ backgroundColor: option.dotColor }}
          className="h-[calc(10*var(--u))] w-[calc(10*var(--u))] shrink-0 rounded-full"
        />
      );
    }

    const iconColorClass = isActive
      ? isDark
        ? "text-[#F2385A]"
        : "text-[#730217]"
      : isDark
        ? "text-[#A1A1AA]"
        : "text-[#4B4B55]";

    if (option.icon === "printer") {
      return (
        <Printer
          weight="regular"
          className={`h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 ${iconColorClass}`}
        />
      );
    }

    if (option.icon === "building") {
      return (
        <Buildings
          weight="regular"
          className={`h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 ${iconColorClass}`}
        />
      );
    }

    if (option.icon === "user") {
      return (
        <User
          weight="regular"
          className={`h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 ${iconColorClass}`}
        />
      );
    }

    return null;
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
      aria-label={title}
      onContextMenu={blockContextMenu}
      className="fixed inset-0 z-[9999] flex select-none items-end justify-center [-webkit-touch-callout:none] [-webkit-user-select:none]"
    >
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
        className={`relative z-10 -mb-[100px] flex w-full max-w-[680px] flex-col rounded-t-[calc(24*var(--u))] px-[calc(18*var(--u))] pb-[calc(124px+env(safe-area-inset-bottom))] pt-[calc(10*var(--u))] ${
          searchable
            ? "h-[calc(440*var(--u)+100px)] max-h-[calc(76dvh+100px)]"
            : ""
        } ${
          isDark
            ? "border-t border-[#2B2B30] bg-[#1C1C1F] shadow-[0_-8px_30px_rgba(0,0,0,0.5)]"
            : "bg-white shadow-[0_-8px_30px_rgba(23,23,23,0.18)]"
        }`}
      >
        <div
          className={`mx-auto mb-[calc(12*var(--u))] h-[calc(4*var(--u))] w-[calc(40*var(--u))] shrink-0 cursor-grab rounded-full active:cursor-grabbing ${
            isDark ? "bg-[#3F3F46]" : "bg-[#DCDCE2]"
          }`}
        />

        <div className="mb-[calc(12*var(--u))] flex shrink-0 items-center justify-between">
          <h3
            style={{ margin: 0 }}
            className={`font-display text-[calc(16*var(--u))] font-bold tracking-[-0.02em] ${
              isDark ? "text-[#F2F2F2]" : "text-[#171717]"
            }`}
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className={`flex h-[calc(32*var(--u))] w-[calc(32*var(--u))] cursor-pointer items-center justify-center rounded-full transition-colors duration-[240ms] ${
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

        {searchable && (
          <div data-no-sheet-drag="true" className="shrink-0">
            <div
              className={`flex h-[calc(44*var(--u))] items-center gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(12*var(--u))] transition-colors duration-[240ms] focus-within:border-[#730217] ${
                isDark
                  ? "border-[#2F2F36] bg-[#141417]"
                  : "border-[#D8D8E0] bg-[#F2F2F2]"
              }`}
            >
              <MagnifyingGlass
                weight="regular"
                className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${
                  isDark ? "text-[#A1A1AA]" : "text-[#5A555F]"
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`moku-bare-input w-full select-text border-0 bg-transparent outline-none ring-0 shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none placeholder:text-[#8E8E98] ${
                  isDark ? "text-[#F2F2F2]" : "text-[#171717]"
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Hapus pencarian"
                  onClick={() => setSearchQuery("")}
                  className={`flex h-[calc(24*var(--u))] w-[calc(24*var(--u))] shrink-0 cursor-pointer items-center justify-center rounded-full ${
                    isDark
                      ? "text-[#A1A1AA] active:bg-[#2A2A2F]"
                      : "text-[#6E6873] active:bg-[#E4E4EA]"
                  }`}
                >
                  <X
                    weight="bold"
                    className="h-[calc(13*var(--u))] w-[calc(13*var(--u))]"
                  />
                </button>
              )}
            </div>

            <div className="mb-[calc(6*var(--u))] mt-[calc(10*var(--u))] flex items-center justify-between px-[calc(4*var(--u))]">
              <span
                style={{ fontSize: "calc(11.5 * var(--u))" }}
                className={`font-display font-semibold ${
                  isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"
                }`}
              >
                {searchQuery.trim()
                  ? `Saran Pencarian (${filteredOptions.length})`
                  : "Daftar Pilihan"}
              </span>
            </div>
          </div>
        )}

        <div
          data-no-sheet-drag={searchable ? "true" : undefined}
          style={{ touchAction: "pan-y" }}
          className={`min-h-0 overflow-y-auto ${
            searchable
              ? `flex-1 ${
                  isDark
                    ? "divide-y divide-[#2A2A2F]"
                    : "divide-y divide-[#F2F2F2]"
                }`
              : "max-h-[50dvh] space-y-[calc(6*var(--u))]"
          }`}
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => {
              const isActive = selectedValue === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] px-[calc(12*var(--u))] py-[calc(12*var(--u))] text-left transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] ${
                    searchable
                      ? "rounded-[calc(10*var(--u))]"
                      : "rounded-[calc(14*var(--u))]"
                  } ${
                    isActive
                      ? isDark
                        ? "bg-[#381018] font-bold text-[#F2385A]"
                        : "bg-[#FDF0F2] font-bold text-[#730217]"
                      : isDark
                        ? "bg-transparent font-medium text-[#E4E4E7] active:bg-[#26262B]"
                        : "bg-transparent font-medium text-[#29232A] active:bg-[#F2F2F2]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-[calc(12*var(--u))] text-[calc(14*var(--u))]">
                    {renderLeadingVisual(option, isActive)}
                    <span className="truncate">
                      {searchable
                        ? renderHighlightedText(
                            option.label,
                            searchQuery,
                            isDark
                          )
                        : option.label}
                    </span>
                  </span>

                  <span
                    className={`flex h-[calc(22*var(--u))] w-[calc(22*var(--u))] shrink-0 items-center justify-center rounded-full text-white transition-[transform,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
            })
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-[calc(24*var(--u))] text-center">
              <MagnifyingGlass
                weight="regular"
                className={`mb-[calc(8*var(--u))] h-[calc(28*var(--u))] w-[calc(28*var(--u))] ${
                  isDark ? "text-[#52525B]" : "text-[#A8A8B2]"
                }`}
              />
              <p
                style={{ margin: 0, fontSize: "calc(13 * var(--u))" }}
                className={isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"}
              >
                {emptyMessage}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/* =========================================================
   LOCATION PICKER BOTTOM SHEET (DETAIL DI PENCARIAN, SIMPAN NAMA TEMPAT)
========================================================= */
function LocationPickerSheet({
  isOpen,
  selectedLocation,
  onSelectLocation,
  onClose,
  isDark,
}: {
  isOpen: boolean;
  selectedLocation: LocationValue | null;
  onSelectLocation: (loc: LocationValue | null) => void;
  onClose: () => void;
  isDark: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NominatimItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isLocatingGps, setIsLocatingGps] = useState(false);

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
      setQuery(selectedLocation?.label ?? "");
      setResults([]);
      setSearchError(null);

      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setIsDragging(false);
    setVisible(false);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setDragY(0);
    }, SHEET_UNMOUNT_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, selectedLocation]);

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

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=id&limit=6&q=${encodeURIComponent(
          trimmed
        )}`;
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            Accept: "application/json",
            "Accept-Language": "id",
          },
        });
        if (!response.ok) {
          throw new Error("Gagal mengambil saran lokasi.");
        }
        const data = (await response.json()) as NominatimItem[];
        setResults(Array.isArray(data) ? data : []);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults([]);
          setSearchError(
            "Tidak dapat memuat saran peta. Kamu tetap bisa pakai nama tempat yang diketik."
          );
        }
      } finally {
        setIsSearching(false);
      }
    }, 420);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  const commitLocation = (loc: LocationValue | null) => {
    triggerHaptic(6);
    onSelectLocation(loc);
    if (selectDelayRef.current !== null) {
      window.clearTimeout(selectDelayRef.current);
    }
    selectDelayRef.current = window.setTimeout(() => {
      onClose();
      selectDelayRef.current = null;
    }, 120);
  };

  const handleUseCurrentGps = () => {
    if (isLocatingGps) return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setSearchError("Perangkat tidak mendukung akses GPS.");
      return;
    }

    triggerHaptic(6);
    setIsLocatingGps(true);
    setSearchError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        try {
          const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lon}`;
          const res = await fetch(revUrl, {
            headers: {
              Accept: "application/json",
              "Accept-Language": "id",
            },
          });
          if (res.ok) {
            const data = (await res.json()) as {
              name?: string;
              display_name?: string;
              address?: NominatimAddress;
            };
            const shortLabel = extractShortPlaceName(data);
            const cleanAddress = buildCleanGoogleMapsAddress(data, shortLabel);
            const mapsUrl = buildGoogleMapsUrl(cleanAddress, lat, lon);
            setIsLocatingGps(false);
            commitLocation({
              label: shortLabel,
              fullAddress: cleanAddress,
              mapsUrl,
              lat,
              lon,
            });
            return;
          }
        } catch {
          // Fallback ke koordinat bila reverse geocoding gagal
        }

        const fallbackMapsUrl = buildGoogleMapsUrl("", lat, lon);
        const fallbackLabel = `Lokasi GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`;
        setIsLocatingGps(false);
        commitLocation({
          label: fallbackLabel,
          fullAddress: fallbackLabel,
          mapsUrl: fallbackMapsUrl,
          lat,
          lon,
        });
      },
      () => {
        setIsLocatingGps(false);
        setSearchError(
          "Izin lokasi ditolak atau GPS tidak aktif. Aktifkan GPS atau ketik nama tempat manual."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!visible) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, [data-no-sheet-drag='true']")) {
      return;
    }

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

  if (!mounted || typeof document === "undefined") return null;

  const backdropOpacity = visible
    ? Math.max(0.08, (isDark ? 0.65 : 0.45) - Math.max(0, dragY) / 480)
    : 0;
  const trimmedQuery = query.trim();

  return createPortal(
    <div
      style={MOBILE_SCALE_VARS}
      role="dialog"
      aria-modal="true"
      aria-label="Cari Lokasi Mesin"
      onContextMenu={blockContextMenu}
      className="fixed inset-0 z-[9999] flex select-none items-end justify-center [-webkit-touch-callout:none] [-webkit-user-select:none]"
    >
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
        className={`relative z-10 -mb-[100px] flex h-[calc(470*var(--u)+100px)] max-h-[calc(80dvh+100px)] w-full max-w-[680px] flex-col rounded-t-[calc(24*var(--u))] px-[calc(18*var(--u))] pb-[calc(124px+env(safe-area-inset-bottom))] pt-[calc(10*var(--u))] ${
          isDark
            ? "border-t border-[#2B2B30] bg-[#1C1C1F] shadow-[0_-8px_30px_rgba(0,0,0,0.5)]"
            : "bg-white shadow-[0_-8px_30px_rgba(23,23,23,0.18)]"
        }`}
      >
        <div
          className={`mx-auto mb-[calc(12*var(--u))] h-[calc(4*var(--u))] w-[calc(40*var(--u))] shrink-0 cursor-grab rounded-full active:cursor-grabbing ${
            isDark ? "bg-[#3F3F46]" : "bg-[#DCDCE2]"
          }`}
        />

        <div className="mb-[calc(12*var(--u))] flex shrink-0 items-center justify-between">
          <h3
            style={{ margin: 0 }}
            className={`font-display text-[calc(16*var(--u))] font-bold tracking-[-0.02em] ${
              isDark ? "text-[#F2F2F2]" : "text-[#171717]"
            }`}
          >
            Cari Lokasi Mesin
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className={`flex h-[calc(32*var(--u))] w-[calc(32*var(--u))] cursor-pointer items-center justify-center rounded-full transition-colors duration-[240ms] ${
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

        <div data-no-sheet-drag="true" className="shrink-0">
          <div
            className={`flex h-[calc(44*var(--u))] items-center gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(12*var(--u))] transition-colors duration-[240ms] focus-within:border-[#730217] ${
              isDark
                ? "border-[#2F2F36] bg-[#141417]"
                : "border-[#D8D8E0] bg-[#F2F2F2]"
            }`}
          >
            <MagnifyingGlass
              weight="regular"
              className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${
                isDark ? "text-[#A1A1AA]" : "text-[#5A555F]"
              }`}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama gedung, jalan, atau alamat..."
              style={{ fontSize: "calc(13.5 * var(--u))" }}
              className={`moku-bare-input w-full select-text border-0 bg-transparent outline-none ring-0 shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none placeholder:text-[#8E8E98] ${
                isDark ? "text-[#F2F2F2]" : "text-[#171717]"
              }`}
            />
            {isSearching && (
              <CircleNotch
                weight="bold"
                className="h-[calc(16*var(--u))] w-[calc(16*var(--u))] shrink-0 animate-spin text-[#730217]"
              />
            )}
            {query && !isSearching && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setQuery("")}
                className={`flex h-[calc(24*var(--u))] w-[calc(24*var(--u))] shrink-0 cursor-pointer items-center justify-center rounded-full ${
                  isDark
                    ? "text-[#A1A1AA] active:bg-[#2A2A2F]"
                    : "text-[#6E6873] active:bg-[#E4E4EA]"
                }`}
              >
                <X
                  weight="bold"
                  className="h-[calc(13*var(--u))] w-[calc(13*var(--u))]"
                />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={isLocatingGps}
            onClick={handleUseCurrentGps}
            className={`mt-[calc(10*var(--u))] flex w-full cursor-pointer items-center justify-between rounded-[calc(12*var(--u))] border px-[calc(12*var(--u))] py-[calc(10*var(--u))] text-left transition-[transform,background-color] duration-[240ms] active:scale-[0.985] disabled:opacity-60 ${
              isDark
                ? "border-[#381018] bg-[#281217] text-[#F2385A] active:bg-[#381018]"
                : "border-[#F1D5DA] bg-[#FDF0F2] text-[#730217] active:bg-[#F9DDE2]"
            }`}
          >
            <span className="flex items-center gap-[calc(10*var(--u))]">
              {isLocatingGps ? (
                <CircleNotch
                  weight="bold"
                  className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 animate-spin"
                />
              ) : (
                <Crosshair
                  weight="bold"
                  className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0"
                />
              )}
              <span
                style={{ fontSize: "calc(13 * var(--u))" }}
                className="font-display font-semibold"
              >
                {isLocatingGps
                  ? "Mengambil titik GPS..."
                  : "Gunakan Lokasi Saat Ini (GPS)"}
              </span>
            </span>
            <CaretRight
              weight="bold"
              className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0"
            />
          </button>

          <div className="mb-[calc(6*var(--u))] mt-[calc(10*var(--u))] flex items-center justify-between px-[calc(4*var(--u))]">
            <span
              style={{ fontSize: "calc(11.5 * var(--u))" }}
              className={`font-display font-semibold ${
                isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"
              }`}
            >
              {trimmedQuery.length >= 3
                ? `Saran Lokasi (${results.length})`
                : "Ketik minimal 3 huruf untuk saran alamat"}
            </span>
          </div>
        </div>

        <div
          data-no-sheet-drag="true"
          style={{ touchAction: "pan-y" }}
          className={`min-h-0 flex-1 overflow-y-auto ${
            isDark ? "divide-y divide-[#2A2A2F]" : "divide-y divide-[#F2F2F2]"
          }`}
        >
          {trimmedQuery.length > 0 && (
            <button
              type="button"
              onClick={() =>
                commitLocation({
                  label: trimmedQuery,
                  fullAddress: trimmedQuery,
                  mapsUrl: buildGoogleMapsUrl(trimmedQuery),
                })
              }
              className={`flex w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] rounded-[calc(10*var(--u))] px-[calc(10*var(--u))] py-[calc(11*var(--u))] text-left transition-transform duration-[240ms] active:scale-[0.985] ${
                isDark
                  ? "text-[#F2F2F2] active:bg-[#26262B]"
                  : "text-[#171717] active:bg-[#F2F2F2]"
              }`}
            >
              <span className="flex min-w-0 items-center gap-[calc(10*var(--u))]">
                <MapPin
                  weight="fill"
                  className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${
                    isDark ? "text-[#F2385A]" : "text-[#730217]"
                  }`}
                />
                <span className="min-w-0">
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className="block truncate font-semibold"
                  >
                    Gunakan “{trimmedQuery}”
                  </span>
                  <span
                    style={{ fontSize: "calc(11 * var(--u))" }}
                    className={`block truncate ${
                      isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"
                    }`}
                  >
                    Simpan nama tempat ini dengan tautan Google Maps
                  </span>
                </span>
              </span>
            </button>
          )}

          {searchError && (
            <div className="px-[calc(10*var(--u))] py-[calc(12*var(--u))]">
              <p
                style={{ margin: 0, fontSize: "calc(12 * var(--u))" }}
                className="text-[#EB5513]"
              >
                {searchError}
              </p>
            </div>
          )}

          {results.map((item) => {
            const lat = Number(item.lat);
            const lon = Number(item.lon);
            const shortName = extractShortPlaceName(item);
            const cleanAddress = buildCleanGoogleMapsAddress(item, shortName);
            const mapsUrl = buildGoogleMapsUrl(cleanAddress, lat, lon);

            return (
              <button
                key={item.place_id}
                type="button"
                onClick={() =>
                  commitLocation({
                    label: shortName,
                    fullAddress: cleanAddress,
                    mapsUrl,
                    lat,
                    lon,
                  })
                }
                className={`flex w-full cursor-pointer items-start gap-[calc(10*var(--u))] rounded-[calc(10*var(--u))] px-[calc(10*var(--u))] py-[calc(11*var(--u))] text-left transition-transform duration-[240ms] active:scale-[0.985] ${
                  isDark
                    ? "text-[#E4E4E7] active:bg-[#26262B]"
                    : "text-[#29232A] active:bg-[#F2F2F2]"
                }`}
              >
                <MapPin
                  weight="regular"
                  className={`mt-[calc(2*var(--u))] h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${
                    isDark ? "text-[#A1A1AA]" : "text-[#5A555F]"
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className={`block truncate font-semibold leading-snug ${
                      isDark ? "text-[#F2F2F2]" : "text-[#171717]"
                    }`}
                  >
                    {renderHighlightedText(shortName, query, isDark)}
                  </span>
                  <span
                    style={{ fontSize: "calc(11.5 * var(--u))" }}
                    className={`mt-[calc(2*var(--u))] line-clamp-2 block leading-snug ${
                      isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"
                    }`}
                  >
                    {renderHighlightedText(item.display_name, query, isDark)}
                  </span>
                </span>
              </button>
            );
          })}

          {!isSearching &&
            !searchError &&
            trimmedQuery.length >= 3 &&
            results.length === 0 && (
              <div className="flex flex-col items-center justify-center py-[calc(24*var(--u))] text-center">
                <MapPin
                  weight="regular"
                  className={`mb-[calc(6*var(--u))] h-[calc(26*var(--u))] w-[calc(26*var(--u))] ${
                    isDark ? "text-[#52525B]" : "text-[#A8A8B2]"
                  }`}
                />
                <p
                  style={{ margin: 0, fontSize: "calc(12.5 * var(--u))" }}
                  className={isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"}
                >
                  Tempat tidak ditemukan di peta. Pilih opsi “Gunakan” di atas.
                </p>
              </div>
            )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/* =========================================================
   DATE PICKER BOTTOM SHEET (CALENDAR + DRAG-TO-DISMISS)
========================================================= */
function DatePickerSheet({
  isOpen,
  selectedDate,
  onSelectDate,
  onClose,
  isDark,
}: {
  isOpen: boolean;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  onClose: () => void;
  isDark: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const initialParsed = parseIsoDate(selectedDate);
  const now = new Date();
  const [viewYear, setViewYear] = useState(
    initialParsed?.year ?? now.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState(
    initialParsed?.monthIndex ?? now.getMonth()
  );

  const selectDelayRef = useRef<number | null>(null);
  const dragRef = useRef({
    pointerId: null as number | null,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocity: 0,
    hasDragged: false,
  });

  const todayIso = useMemo(() => {
    const t = new Date();
    return toIsoDate(t.getFullYear(), t.getMonth(), t.getDate());
  }, []);

  const cells = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  useEffect(() => {
    if (isOpen) {
      const parsed = parseIsoDate(selectedDate);
      const current = new Date();
      setViewYear(parsed?.year ?? current.getFullYear());
      setViewMonth(parsed?.monthIndex ?? current.getMonth());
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
    }

    setIsDragging(false);
    setVisible(false);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setDragY(0);
    }, SHEET_UNMOUNT_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, selectedDate]);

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

  const handlePrevMonth = () => {
    triggerHaptic(5);
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    triggerHaptic(5);
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (iso: string) => {
    triggerHaptic(6);
    onSelectDate(iso);
    if (selectDelayRef.current !== null) {
      window.clearTimeout(selectDelayRef.current);
    }
    selectDelayRef.current = window.setTimeout(() => {
      onClose();
      selectDelayRef.current = null;
    }, 140);
  };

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

  if (!mounted || typeof document === "undefined") return null;

  const backdropOpacity = visible
    ? Math.max(0.08, (isDark ? 0.65 : 0.45) - Math.max(0, dragY) / 480)
    : 0;

  return createPortal(
    <div
      style={MOBILE_SCALE_VARS}
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Tanggal Instalasi"
      onContextMenu={blockContextMenu}
      className="fixed inset-0 z-[9999] flex select-none items-end justify-center [-webkit-touch-callout:none] [-webkit-user-select:none]"
    >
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
        className={`relative z-10 -mb-[100px] w-full max-w-[680px] rounded-t-[calc(24*var(--u))] px-[calc(18*var(--u))] pb-[calc(124px+env(safe-area-inset-bottom))] pt-[calc(10*var(--u))] ${
          isDark
            ? "border-t border-[#2B2B30] bg-[#1C1C1F] shadow-[0_-8px_30px_rgba(0,0,0,0.5)]"
            : "bg-white shadow-[0_-8px_30px_rgba(23,23,23,0.18)]"
        }`}
      >
        <div
          className={`mx-auto mb-[calc(12*var(--u))] h-[calc(4*var(--u))] w-[calc(40*var(--u))] cursor-grab rounded-full active:cursor-grabbing ${
            isDark ? "bg-[#3F3F46]" : "bg-[#DCDCE2]"
          }`}
        />

        <div className="mb-[calc(12*var(--u))] flex items-center justify-between">
          <h3
            style={{ margin: 0 }}
            className={`font-display text-[calc(16*var(--u))] font-bold tracking-[-0.02em] ${
              isDark ? "text-[#F2F2F2]" : "text-[#171717]"
            }`}
          >
            Pilih Tanggal Instalasi
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className={`flex h-[calc(32*var(--u))] w-[calc(32*var(--u))] cursor-pointer items-center justify-center rounded-full transition-colors duration-[240ms] ${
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

        <div className="mb-[calc(12*var(--u))] flex items-center justify-between px-[calc(4*var(--u))]">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Bulan sebelumnya"
            className={`flex h-[calc(36*var(--u))] w-[calc(36*var(--u))] cursor-pointer items-center justify-center rounded-full transition-[transform,background-color] duration-[240ms] active:scale-90 ${
              isDark
                ? "text-[#E4E4E7] active:bg-[#2A2A2F]"
                : "text-[#171717] active:bg-[#F2F2F2]"
            }`}
          >
            <CaretLeft
              weight="bold"
              className="h-[calc(18*var(--u))] w-[calc(18*var(--u))]"
            />
          </button>

          <span
            style={{ fontSize: "calc(15.5 * var(--u))" }}
            className={`font-display font-bold tracking-[-0.015em] ${
              isDark ? "text-[#F2F2F2]" : "text-[#171717]"
            }`}
          >
            {INDONESIAN_MONTHS[viewMonth]} {viewYear}
          </span>

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
            className={`flex h-[calc(36*var(--u))] w-[calc(36*var(--u))] cursor-pointer items-center justify-center rounded-full transition-[transform,background-color] duration-[240ms] active:scale-90 ${
              isDark
                ? "text-[#E4E4E7] active:bg-[#2A2A2F]"
                : "text-[#171717] active:bg-[#F2F2F2]"
            }`}
          >
            <CaretRight
              weight="bold"
              className="h-[calc(18*var(--u))] w-[calc(18*var(--u))]"
            />
          </button>
        </div>

        <div className="mb-[calc(6*var(--u))] grid grid-cols-7 text-center">
          {WEEKDAY_LABELS.map((dayName, idx) => (
            <span
              key={dayName}
              style={{ fontSize: "calc(12 * var(--u))" }}
              className={`py-[calc(4*var(--u))] font-display font-semibold ${
                idx === 0
                  ? "text-[#BF0B2C]"
                  : isDark
                    ? "text-[#A1A1AA]"
                    : "text-[#5A555F]"
              }`}
            >
              {dayName}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-[calc(4*var(--u))] text-center">
          {cells.map((cell) => {
            const isSelected = selectedDate === cell.iso;
            const isToday = todayIso === cell.iso;

            return (
              <div
                key={cell.iso}
                className="flex items-center justify-center py-[calc(2*var(--u))]"
              >
                <button
                  type="button"
                  onClick={() => handleSelectDay(cell.iso)}
                  style={{ fontSize: "calc(13.5 * var(--u))" }}
                  className={`flex h-[calc(36*var(--u))] w-[calc(36*var(--u))] cursor-pointer items-center justify-center rounded-[calc(10*var(--u))] font-display transition-[transform,background-color,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90 ${
                    isSelected
                      ? "bg-[#730217] font-bold text-white"
                      : !cell.inCurrentMonth
                        ? isDark
                          ? "font-normal text-[#52525B]"
                          : "font-normal text-[#A8A8B2]"
                        : cell.isSunday
                          ? "font-semibold text-[#BF0B2C]"
                          : isToday
                            ? isDark
                              ? "border border-[#BF0B2C]/60 font-bold text-[#F2385A]"
                              : "border border-[#730217]/40 font-bold text-[#730217]"
                            : isDark
                              ? "font-medium text-[#F2F2F2] active:bg-[#2A2A2F]"
                              : "font-medium text-[#171717] active:bg-[#F2F2F2]"
                  }`}
                >
                  {cell.day}
                </button>
              </div>
            );
          })}
        </div>

        <div
          className={`mt-[calc(12*var(--u))] flex items-center justify-between border-t pt-[calc(10*var(--u))] ${
            isDark ? "border-[#2A2A2F]" : "border-[#F2F2F2]"
          }`}
        >
          {selectedDate ? (
            <button
              type="button"
              onClick={() => handleSelectDay("")}
              style={{ fontSize: "calc(12.5 * var(--u))" }}
              className={`cursor-pointer rounded-[calc(8*var(--u))] px-[calc(10*var(--u))] py-[calc(6*var(--u))] font-display font-semibold transition-colors duration-[240ms] ${
                isDark
                  ? "text-[#A1A1AA] active:bg-[#2A2A2F]"
                  : "text-[#6E6873] active:bg-[#F2F2F2]"
              }`}
            >
              Hapus Tanggal
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => handleSelectDay(todayIso)}
            style={{ fontSize: "calc(12.5 * var(--u))" }}
            className={`cursor-pointer rounded-[calc(8*var(--u))] px-[calc(12*var(--u))] py-[calc(6*var(--u))] font-display font-semibold transition-colors duration-[240ms] ${
              isDark
                ? "bg-[#381018] text-[#F2385A] active:bg-[#4A1520]"
                : "bg-[#FDF0F2] text-[#730217] active:bg-[#F9DDE2]"
            }`}
          >
            Hari Ini
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* =========================================================
   CREATE EQUIPMENT PAGE (MOBILE + PWA)
========================================================= */
export default function CreateEquipmentPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const location = useLocation();
  const ionRouter = useIonRouter();

  const isPageActive =
    location.pathname === "/equipment/new" ||
    location.pathname === "/equipment/add";

  const [machineNumber, setMachineNumber] = useState("");
  const [machineModel, setMachineModel] = useState("");
  const [customer, setCustomer] = useState("");
  const [machineLocation, setMachineLocation] = useState<LocationValue | null>(
    null
  );
  const [installDate, setInstallDate] = useState("");
  const [technician, setTechnician] = useState("");
  const [status, setStatus] = useState<MachineStatus>("Aktif");

  const [touched, setTouched] = useState({
    machineNumber: false,
    machineModel: false,
    customer: false,
  });

  const [activePicker, setActivePicker] = useState<PickerType>(null);
  const [savePhase, setSavePhase] = useState<SavePhase>("idle");
  const [viewState, setViewState] = useState<ViewState>("form");
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const [isToastClosing, setIsToastClosing] = useState(false);

  const isNavigatingBackRef = useRef(false);
  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);
  const saveTimersRef = useRef<number[]>([]);

  const isMobileView = !isReady || isMobile;
  const isBusy = savePhase !== "idle";

  const numberError =
    touched.machineNumber && !machineNumber.trim()
      ? "Nomor mesin wajib diisi."
      : null;
  const modelError =
    touched.machineModel && !machineModel ? "Model mesin wajib dipilih." : null;
  const customerError =
    touched.customer && !customer ? "Pelanggan wajib dipilih." : null;

  useEffect(() => {
    if (isPageActive) {
      isNavigatingBackRef.current = false;
    }
  }, [isPageActive]);

  useEffect(() => {
    if (!isMobileView || !isPageActive) return;
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((m) => m.setAttribute("content", "#730217"));
  }, [isMobileView, isPageActive]);

  useEffect(() => {
    return () => {
      if (toastAutoRef.current !== null) {
        window.clearTimeout(toastAutoRef.current);
      }
      if (toastExitRef.current !== null) {
        window.clearTimeout(toastExitRef.current);
      }
      saveTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const triggerToast = useCallback(
    (message: string, tone: "success" | "error" = "success") => {
      if (toastAutoRef.current !== null) {
        window.clearTimeout(toastAutoRef.current);
      }
      if (toastExitRef.current !== null) {
        window.clearTimeout(toastExitRef.current);
      }
      setIsToastClosing(false);
      setToast({ id: Date.now(), message, tone });
      toastAutoRef.current = window.setTimeout(() => {
        setIsToastClosing(true);
        toastExitRef.current = window.setTimeout(() => {
          setToast(null);
          setIsToastClosing(false);
          toastExitRef.current = null;
        }, TOAST_UNMOUNT_MS);
      }, TOAST_VISIBLE_MS);
    },
    []
  );

  const triggerBack = useCallback(() => {
    if (isBusy && viewState !== "success") return;
    if (activePicker !== null) {
      triggerHaptic(5);
      setActivePicker(null);
      return;
    }
    if (isNavigatingBackRef.current) return;
    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/dashboard", "backward");
    }
  }, [activePicker, ionRouter, isBusy, navigateWithTransition, viewState]);

  useEffect(() => {
    if (!isPageActive) return;

    const onBack = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ register?: (p: number, fn: () => void) => void }>
      ).detail;
      detail?.register?.(100, triggerBack);
    };
    document.addEventListener("ionBackButton", onBack);
    return () => document.removeEventListener("ionBackButton", onBack);
  }, [isPageActive, triggerBack]);

  const handleResetForNewMachine = () => {
    triggerHaptic(6);
    setMachineNumber("");
    setMachineModel("");
    setCustomer("");
    setMachineLocation(null);
    setInstallDate("");
    setTechnician("");
    setStatus("Aktif");
    setTouched({
      machineNumber: false,
      machineModel: false,
      customer: false,
    });
    setSavePhase("idle");
    setViewState("form");
  };

  const handleSubmit = () => {
    if (isBusy) return;

    setTouched({
      machineNumber: true,
      machineModel: true,
      customer: true,
    });

    if (!machineNumber.trim() || !machineModel || !customer) {
      triggerHaptic([12, 24, 12]);
      triggerToast("Lengkapi kolom wajib terlebih dahulu.", "error");
      return;
    }

    triggerHaptic(10);
    setSavePhase("saving");

    saveTimersRef.current.push(
      window.setTimeout(() => {
        setSavePhase("saved");
        setViewState("exiting-form");
        triggerHaptic([8, 28, 10]);

        saveTimersRef.current.push(
          window.setTimeout(() => {
            setViewState("success");
            setSavePhase("idle");
          }, 280)
        );
      }, 540)
    );
  };

  const statusMeta =
    status === "Aktif"
      ? {
          dot: "#22C55E",
          box: isDark
            ? "border-[#1E4D31] bg-[#13291C] text-[#4ADE80]"
            : "border-[#BBE5C8] bg-[#EAF8EE] text-[#171717]",
        }
      : status === "Dalam Perbaikan"
        ? {
            dot: "#F28C0F",
            box: isDark
              ? "border-[#593A14] bg-[#2D1F0D] text-[#F28C0F]"
              : "border-[#F6D2A2] bg-[#FFF5E8] text-[#171717]",
          }
        : status === "Tidak Aktif"
          ? {
              dot: "#BF0B2C",
              box: isDark
                ? "border-[#5E1926] bg-[#2B1217] text-[#F2385A]"
                : "border-[#F1B8C2] bg-[#FDF0F2] text-[#171717]",
            }
          : {
              dot: "#8E8E98",
              box: isDark
                ? "border-[#32323A] bg-[#1E1E23] text-[#D4D4D8]"
                : "border-[#D4D4DC] bg-[#F2F2F2] text-[#171717]",
            };

  const pickerConfig =
    activePicker === "model"
      ? {
          title: "Pilih Model Mesin",
          options: MODEL_OPTIONS,
          value: machineModel,
          searchable: true,
          searchPlaceholder: "Cari model mesin...",
          emptyMessage: "Model mesin tidak ditemukan.",
          onSelect: (v: string) => {
            setMachineModel(v);
            setTouched((prev) => ({ ...prev, machineModel: true }));
          },
        }
      : activePicker === "customer"
        ? {
            title: "Pilih Pelanggan",
            options: CUSTOMER_OPTIONS,
            value: customer,
            searchable: true,
            searchPlaceholder: "Cari pelanggan...",
            emptyMessage: "Pelanggan tidak ditemukan.",
            onSelect: (v: string) => {
              setCustomer(v);
              setTouched((prev) => ({ ...prev, customer: true }));
            },
          }
        : activePicker === "technician"
          ? {
              title: "Pilih Teknisi",
              options: TECHNICIAN_OPTIONS,
              value: technician,
              searchable: true,
              searchPlaceholder: "Cari teknisi...",
              emptyMessage: "Teknisi tidak ditemukan.",
              onSelect: (v: string) => setTechnician(v),
            }
          : activePicker === "status"
            ? {
                title: "Pilih Status Mesin",
                options: STATUS_OPTIONS,
                value: status,
                searchable: false,
                searchPlaceholder: "",
                emptyMessage: "",
                onSelect: (v: string) => setStatus(v as MachineStatus),
              }
            : null;

  const labelClass = isDark ? "text-[#F2F2F2]" : "text-[#171717]";
  const fieldBaseClass = isDark
    ? "border-[#2F2F36] bg-[#1C1C1F] text-[#F2F2F2]"
    : "border-[#D4D4DC] bg-white text-[#171717]";
  const placeholderClass = isDark ? "text-[#71717A]" : "text-[#8E8E98]";
  const iconClass = isDark ? "text-[#A1A1AA]" : "text-[#4B4B55]";

  return (
    <main
      onContextMenu={blockContextMenu}
      style={MOBILE_SCALE_VARS}
      className={`flex min-h-dvh w-full min-w-0 select-none flex-col overflow-x-clip [-webkit-touch-callout:none] [-webkit-user-select:none] ${
        isDark ? "bg-[#121214]" : "bg-white"
      }`}
    >
      {/* Top Header Primary Maroon (#730217) */}
      <header className="sticky top-0 z-40 w-full bg-[#730217] text-white">
        <div
          style={{
            paddingTop: "calc(env(safe-area-inset-top) + 12 * var(--u))",
            paddingBottom: "calc(12 * var(--u))",
          }}
          className="mx-auto flex w-full max-w-[680px] items-center gap-[calc(8*var(--u))] px-[calc(12*var(--u))]"
        >
          <button
            type="button"
            onClick={triggerBack}
            disabled={isBusy && viewState !== "success"}
            aria-label="Kembali"
            className="flex h-[calc(40*var(--u))] w-[calc(40*var(--u))] shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition-[transform,background-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90 active:bg-white/15 disabled:opacity-50"
          >
            <ArrowLeft
              weight="regular"
              className="h-[calc(22*var(--u))] w-[calc(22*var(--u))]"
            />
          </button>
          <h1
            style={{ margin: 0, fontSize: "calc(19 * var(--u))" }}
            className="font-display font-bold leading-tight tracking-[-0.015em] text-white"
          >
            Tambah Mesin
          </h1>
        </div>
      </header>

      {viewState === "success" ? (
        /* =========================================================
           LAYAR SUKSES: MESIN BERHASIL DISIMPAN
        ========================================================= */
        <section
          aria-live="polite"
          style={{
            paddingBottom: "calc(36 * var(--u) + env(safe-area-inset-bottom))",
          }}
          className="moku-success-enter mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center justify-center px-[calc(20*var(--u))] pt-[calc(24*var(--u))] text-center"
        >
          <div className="mb-[calc(18*var(--u))] flex w-full max-w-[calc(270*var(--u))] items-center justify-center">
            <img
              src="/images/moku/illustrations/aksicepat-robot.png"
              alt="Mesin Berhasil Disimpan"
              width={540}
              height={460}
              draggable={false}
              className="h-auto w-full object-contain"
            />
          </div>

          <h2
            style={{ margin: 0, fontSize: "calc(22 * var(--u))" }}
            className={`font-display font-bold leading-tight tracking-[-0.02em] ${
              isDark ? "text-[#F2F2F2]" : "text-[#171717]"
            }`}
          >
            Mesin Berhasil Disimpan
          </h2>

          <p
            style={{
              margin: "calc(10 * var(--u)) 0 0 0",
              fontSize: "calc(14 * var(--u))",
            }}
            className={`max-w-[calc(310*var(--u))] leading-relaxed ${
              isDark ? "text-[#A1A1AA]" : "text-[#4B4B55]"
            }`}
          >
            Data mesin baru telah berhasil ditambahkan ke dalam sistem MOKU.
          </p>

          <div className="mt-[calc(44*var(--u))] flex w-full flex-col gap-[calc(12*var(--u))]">
            <button
              type="button"
              onClick={handleResetForNewMachine}
              style={{ fontSize: "calc(15 * var(--u))" }}
              className={`flex min-h-[calc(50*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display font-semibold text-white transition-[transform,background-color] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
                isDark
                  ? "bg-[#BF0B2C] active:bg-[#8E0720]"
                  : "bg-[#730217] active:bg-[#520110]"
              }`}
            >
              <Printer
                weight="regular"
                className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] text-white"
              />
              <span>Tambah Mesin Lagi</span>
            </button>

            <button
              type="button"
              onClick={triggerBack}
              style={{ fontSize: "calc(15 * var(--u))" }}
              className={`flex min-h-[calc(50*var(--u))] w-full cursor-pointer select-none items-center justify-center rounded-[calc(12*var(--u))] border-[1.3px] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display font-semibold transition-[transform,background-color] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
                isDark
                  ? "border-[#BF0B2C] bg-transparent text-[#F2385A] active:bg-[#2A1419]"
                  : "border-[#730217] bg-white text-[#730217] active:bg-[#FDF0F2]"
              }`}
            >
              Kembali ke Data Mesin
            </button>
          </div>
        </section>
      ) : (
        /* =========================================================
           KONTEN FORM TAMBAH MESIN
        ========================================================= */
        <div
          style={{
            paddingBottom: "calc(32 * var(--u) + env(safe-area-inset-bottom))",
          }}
          className={`mx-auto flex w-full max-w-[680px] flex-1 flex-col px-[calc(16*var(--u))] pt-[calc(16*var(--u))] ${
            viewState === "exiting-form"
              ? "moku-form-exit pointer-events-none"
              : "moku-form-enter"
          }`}
        >
          {/* Kartu Banner Data Mesin */}
          <section
            aria-label="Informasi Data Mesin"
            className={`mb-[calc(20*var(--u))] flex items-center gap-[calc(14*var(--u))] rounded-[calc(14*var(--u))] px-[calc(16*var(--u))] py-[calc(14*var(--u))] ${
              isDark ? "bg-[#1C1C1F]" : "bg-[#F2F2F2]"
            }`}
          >
            <span
              className={`flex h-[calc(42*var(--u))] w-[calc(42*var(--u))] shrink-0 items-center justify-center rounded-[calc(10*var(--u))] ${
                isDark ? "text-[#F2385A]" : "text-[#BF0B2C]"
              }`}
            >
              <Printer
                weight="regular"
                className="h-[calc(30*var(--u))] w-[calc(30*var(--u))]"
              />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                style={{ margin: 0, fontSize: "calc(15.5 * var(--u))" }}
                className={`font-display font-bold leading-snug ${
                  isDark ? "text-[#F2F2F2]" : "text-[#171717]"
                }`}
              >
                Data Mesin
              </h2>
              <p
                style={{
                  margin: "calc(2 * var(--u)) 0 0 0",
                  fontSize: "calc(12.5 * var(--u))",
                }}
                className={`leading-snug ${
                  isDark ? "text-[#A1A1AA]" : "text-[#5A5660]"
                }`}
              >
                Lengkapi informasi mesin yang akan ditambahkan.
              </p>
            </div>
          </section>

          {/* Daftar Input */}
          <div className="flex flex-col gap-[calc(16*var(--u))]">
            {/* 1. Nomor Mesin * */}
            <div className="flex flex-col">
              <label
                htmlFor="machine-number"
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(7*var(--u))] font-display font-semibold ${labelClass}`}
              >
                Nomor Mesin <span className="text-[#BF0B2C]">*</span>
              </label>
              <div
                className={`flex h-[calc(46*var(--u))] items-center gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(14*var(--u))] transition-colors duration-[240ms] ${
                  numberError
                    ? "border-[#BF0B2C]"
                    : `${fieldBaseClass} focus-within:border-[#730217]`
                }`}
              >
                <Tag
                  weight="regular"
                  className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${iconClass}`}
                />
                <input
                  id="machine-number"
                  type="text"
                  disabled={isBusy}
                  value={machineNumber}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, machineNumber: true }))
                  }
                  onChange={(e) => setMachineNumber(e.target.value)}
                  placeholder="Masukkan nomor mesin"
                  style={{ fontSize: "calc(13.5 * var(--u))" }}
                  className={`moku-bare-input w-full select-text border-0 bg-transparent outline-none ring-0 shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none placeholder:text-[#8E8E98] ${
                    isDark ? "text-[#F2F2F2]" : "text-[#171717]"
                  }`}
                />
              </div>
              {numberError && (
                <p
                  role="alert"
                  style={{
                    margin: "calc(5 * var(--u)) 0 0 0",
                    fontSize: "calc(11.5 * var(--u))",
                  }}
                  className="font-medium text-[#BF0B2C]"
                >
                  {numberError}
                </p>
              )}
            </div>

            {/* 2. Model Mesin * */}
            <div className="flex flex-col">
              <span
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(7*var(--u))] font-display font-semibold ${labelClass}`}
              >
                Model Mesin <span className="text-[#BF0B2C]">*</span>
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(5);
                  setActivePicker("model");
                }}
                className={`flex h-[calc(46*var(--u))] w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(14*var(--u))] text-left transition-[transform,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] disabled:opacity-50 ${
                  modelError ? "border-[#BF0B2C]" : fieldBaseClass
                }`}
              >
                <span className="flex min-w-0 items-center gap-[calc(10*var(--u))]">
                  <Stack
                    weight="regular"
                    className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${iconClass}`}
                  />
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className={`truncate ${
                      machineModel ? labelClass : placeholderClass
                    }`}
                  >
                    {machineModel || "Pilih model mesin"}
                  </span>
                </span>
                <CaretDown
                  weight="bold"
                  className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0 ${iconClass}`}
                />
              </button>
              {modelError && (
                <p
                  role="alert"
                  style={{
                    margin: "calc(5 * var(--u)) 0 0 0",
                    fontSize: "calc(11.5 * var(--u))",
                  }}
                  className="font-medium text-[#BF0B2C]"
                >
                  {modelError}
                </p>
              )}
            </div>

            {/* 3. Pelanggan * */}
            <div className="flex flex-col">
              <span
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(7*var(--u))] font-display font-semibold ${labelClass}`}
              >
                Pelanggan <span className="text-[#BF0B2C]">*</span>
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(5);
                  setActivePicker("customer");
                }}
                className={`flex h-[calc(46*var(--u))] w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(14*var(--u))] text-left transition-[transform,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] disabled:opacity-50 ${
                  customerError ? "border-[#BF0B2C]" : fieldBaseClass
                }`}
              >
                <span className="flex min-w-0 items-center gap-[calc(10*var(--u))]">
                  <Buildings
                    weight="regular"
                    className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${iconClass}`}
                  />
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className={`truncate ${
                      customer ? labelClass : placeholderClass
                    }`}
                  >
                    {customer || "Pilih pelanggan"}
                  </span>
                </span>
                <CaretDown
                  weight="bold"
                  className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0 ${iconClass}`}
                />
              </button>
              {customerError && (
                <p
                  role="alert"
                  style={{
                    margin: "calc(5 * var(--u)) 0 0 0",
                    fontSize: "calc(11.5 * var(--u))",
                  }}
                  className="font-medium text-[#BF0B2C]"
                >
                  {customerError}
                </p>
              )}
            </div>

            {/* 4. Lokasi */}
            <div className="flex flex-col">
              <span
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(7*var(--u))] font-display font-semibold ${labelClass}`}
              >
                Lokasi
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(5);
                  setActivePicker("location");
                }}
                className={`flex h-[calc(46*var(--u))] w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(14*var(--u))] text-left transition-[transform,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] disabled:opacity-50 ${fieldBaseClass}`}
              >
                <span className="flex min-w-0 items-center gap-[calc(10*var(--u))]">
                  <MapPin
                    weight="regular"
                    className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${iconClass}`}
                  />
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className={`truncate ${
                      machineLocation ? labelClass : placeholderClass
                    }`}
                  >
                    {machineLocation?.label || "Cari nama gedung atau tempat"}
                  </span>
                </span>
                <CaretDown
                  weight="bold"
                  className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0 ${iconClass}`}
                />
              </button>

              {machineLocation && (
                <div className="mt-[calc(6*var(--u))] flex items-center justify-between gap-[calc(8*var(--u))] px-[calc(2*var(--u))]">
                  <a
                    href={machineLocation.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => triggerHaptic(5)}
                    style={{ fontSize: "calc(12 * var(--u))" }}
                    className={`inline-flex items-center gap-[calc(5*var(--u))] font-display font-semibold ${
                      isDark ? "text-[#F2385A]" : "text-[#730217]"
                    }`}
                  >
                    <ArrowSquareOut
                      weight="bold"
                      className="h-[calc(14*var(--u))] w-[calc(14*var(--u))]"
                    />
                    Buka di Google Maps
                  </a>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      triggerHaptic(5);
                      setMachineLocation(null);
                    }}
                    style={{ fontSize: "calc(11.5 * var(--u))" }}
                    className={`cursor-pointer font-medium ${
                      isDark ? "text-[#A1A1AA]" : "text-[#6E6873]"
                    }`}
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>

            {/* 5. Tanggal Instalasi */}
            <div className="flex flex-col">
              <span
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(7*var(--u))] font-display font-semibold ${labelClass}`}
              >
                Tanggal Instalasi
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(5);
                  setActivePicker("date");
                }}
                className={`flex h-[calc(46*var(--u))] w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(14*var(--u))] text-left transition-[transform,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] disabled:opacity-50 ${fieldBaseClass}`}
              >
                <span className="flex min-w-0 items-center gap-[calc(10*var(--u))]">
                  <CalendarBlank
                    weight="regular"
                    className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${iconClass}`}
                  />
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className={`truncate ${
                      installDate ? labelClass : placeholderClass
                    }`}
                  >
                    {installDate
                      ? formatDisplayDate(installDate)
                      : "Pilih tanggal instalasi"}
                  </span>
                </span>
                <CaretDown
                  weight="bold"
                  className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0 ${iconClass}`}
                />
              </button>
            </div>

            {/* 6. Teknisi */}
            <div className="flex flex-col">
              <span
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(7*var(--u))] font-display font-semibold ${labelClass}`}
              >
                Teknisi
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(5);
                  setActivePicker("technician");
                }}
                className={`flex h-[calc(46*var(--u))] w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(14*var(--u))] text-left transition-[transform,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] disabled:opacity-50 ${fieldBaseClass}`}
              >
                <span className="flex min-w-0 items-center gap-[calc(10*var(--u))]">
                  <User
                    weight="regular"
                    className={`h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0 ${iconClass}`}
                  />
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className={`truncate ${
                      technician ? labelClass : placeholderClass
                    }`}
                  >
                    {technician || "Pilih teknisi"}
                  </span>
                </span>
                <CaretDown
                  weight="bold"
                  className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0 ${iconClass}`}
                />
              </button>
            </div>

            {/* 7. Status Mesin */}
            <div className="flex flex-col">
              <span
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(7*var(--u))] font-display font-semibold ${labelClass}`}
              >
                Status Mesin
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(5);
                  setActivePicker("status");
                }}
                className={`flex h-[calc(46*var(--u))] w-full cursor-pointer items-center justify-between gap-[calc(10*var(--u))] rounded-[calc(12*var(--u))] border px-[calc(14*var(--u))] text-left transition-[transform,border-color,background-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] disabled:opacity-50 ${statusMeta.box}`}
              >
                <span className="flex min-w-0 items-center gap-[calc(10*var(--u))]">
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: statusMeta.dot }}
                    className="h-[calc(11*var(--u))] w-[calc(11*var(--u))] shrink-0 rounded-full"
                  />
                  <span
                    style={{ fontSize: "calc(13.5 * var(--u))" }}
                    className="truncate font-semibold"
                  >
                    {status}
                  </span>
                </span>
                <CaretDown
                  weight="bold"
                  className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0 ${iconClass}`}
                />
              </button>
            </div>
          </div>

          {/* Tombol Aksi: Simpan Mesin & Batal */}
          <div className="mt-[calc(28*var(--u))] flex flex-col gap-[calc(12*var(--u))]">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isBusy}
              style={{ fontSize: "calc(15 * var(--u))" }}
              className={`flex min-h-[calc(50*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display font-semibold text-white transition-[transform,background-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:cursor-not-allowed ${
                savePhase === "saved"
                  ? "bg-[#15803D]"
                  : savePhase === "saving"
                    ? "bg-[#5B0112]"
                    : isDark
                      ? "bg-[#BF0B2C] active:bg-[#8E0720]"
                      : "bg-[#730217] active:bg-[#520110]"
              }`}
            >
              {savePhase === "saving" && (
                <>
                  <CircleNotch
                    weight="bold"
                    className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] animate-spin text-white"
                  />
                  <span>Menyimpan...</span>
                </>
              )}
              {savePhase === "saved" && (
                <>
                  <CheckCircle
                    weight="fill"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] text-white"
                  />
                  <span>Tersimpan</span>
                </>
              )}
              {savePhase === "idle" && (
                <>
                  <FloppyDisk
                    weight="regular"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] text-white"
                  />
                  <span>Simpan Mesin</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={triggerBack}
              disabled={isBusy}
              style={{ fontSize: "calc(15 * var(--u))" }}
              className={`flex min-h-[calc(50*var(--u))] w-full cursor-pointer select-none items-center justify-center rounded-[calc(12*var(--u))] border-[1.3px] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display font-semibold transition-[transform,background-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:opacity-50 ${
                isDark
                  ? "border-[#BF0B2C] bg-transparent text-[#F2385A] active:bg-[#2A1419]"
                  : "border-[#730217] bg-white text-[#730217] active:bg-[#FDF0F2]"
              }`}
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Bottom Sheet Pemilih Opsi (Model, Pelanggan, Teknisi, Status) */}
      <OptionPickerSheet
        isOpen={pickerConfig !== null}
        title={pickerConfig?.title ?? ""}
        options={pickerConfig?.options ?? []}
        selectedValue={pickerConfig?.value ?? ""}
        searchable={pickerConfig?.searchable ?? false}
        searchPlaceholder={pickerConfig?.searchPlaceholder ?? "Cari..."}
        emptyMessage={pickerConfig?.emptyMessage ?? "Data tidak ditemukan."}
        onSelect={(val) => pickerConfig?.onSelect(val)}
        onClose={() => setActivePicker(null)}
        isDark={isDark}
      />

      {/* Bottom Sheet Pencarian Lokasi */}
      <LocationPickerSheet
        isOpen={activePicker === "location"}
        selectedLocation={machineLocation}
        onSelectLocation={(loc) => setMachineLocation(loc)}
        onClose={() => setActivePicker(null)}
        isDark={isDark}
      />

      {/* Bottom Sheet Pemilih Tanggal Instalasi */}
      <DatePickerSheet
        isOpen={activePicker === "date"}
        selectedDate={installDate}
        onSelectDate={(iso) => setInstallDate(iso)}
        onClose={() => setActivePicker(null)}
        isDark={isDark}
      />

      {/* Toast Feedback */}
      {toast &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            key={toast.id}
            style={MOBILE_SCALE_VARS}
            role="status"
            aria-live="polite"
            className={`fixed bottom-[calc(28px+env(safe-area-inset-bottom))] left-4 right-4 z-[9998] mx-auto flex max-w-[600px] items-center gap-[calc(12*var(--u))] rounded-[calc(12*var(--u))] bg-[#22252A] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-white shadow-[0_8px_22px_rgba(0,0,0,0.26)] ${
              isToastClosing
                ? "moku-toast-exit pointer-events-none"
                : "moku-toast-enter"
            }`}
          >
            {toast.tone === "error" ? (
              <WarningCircle
                weight="fill"
                className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 text-[#BF0B2C]"
              />
            ) : (
              <CheckCircle
                weight="fill"
                className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 text-[#22C55E]"
              />
            )}
            <span
              style={{ fontSize: "calc(12.5 * var(--u))" }}
              className="truncate font-medium text-white"
            >
              {toast.message}
            </span>
          </div>,
          document.body
        )}

      <style>{`
        .moku-bare-input,
        .moku-bare-input:focus,
        .moku-bare-input:focus-visible {
          outline: none !important;
          box-shadow: none !important;
          -webkit-appearance: none;
        }
        .moku-form-enter {
          animation: moku-form-in 480ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .moku-form-exit {
          animation: moku-form-out 280ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
        }
        .moku-success-enter {
          animation: moku-success-in 520ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .moku-toast-enter {
          animation: moku-toast-up 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .moku-toast-exit {
          animation: moku-toast-down 400ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
        }
        @keyframes moku-form-in {
          from {
            opacity: 0;
            transform: translate3d(0, 12px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes moku-form-out {
          from {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
          to {
            opacity: 0;
            transform: translate3d(0, -10px, 0);
          }
        }
        @keyframes moku-success-in {
          from {
            opacity: 0;
            transform: translate3d(0, 18px, 0) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        @keyframes moku-toast-up {
          from {
            opacity: 0;
            transform: translate3d(0, 16px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes moku-toast-down {
          from {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
          to {
            opacity: 0;
            transform: translate3d(0, 16px, 0);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .moku-form-enter,
          .moku-form-exit,
          .moku-success-enter,
          .moku-toast-enter,
          .moku-toast-exit {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </main>
  );
}
