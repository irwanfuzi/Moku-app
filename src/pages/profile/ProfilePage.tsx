import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  Buildings,
  CaretRight,
  CheckCircle,
  Devices,
  DotsNine,
  FileText,
  Info,
  LinkSimple,
  Lock,
  Moon,
  Question,
  SignOut,
  Translate,
  User,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import MokuModalDialog from "@/components/ui/moku-modal-dialog";
import { DEFAULT_AVATAR_URL, useAccountProfile } from "@/lib/account-profile";
import { useAppTheme } from "@/lib/theme";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const SHEET_TRANSITION_MS = 420;
const SHEET_UNMOUNT_MS = SHEET_TRANSITION_MS + 40;
const SNACKBAR_VISIBLE_MS = 2800;
const SNACKBAR_EXIT_MS = 400;
const SNACKBAR_UNMOUNT_MS = SNACKBAR_EXIT_MS + 40;
const MOBILE_LANG_STORAGE_KEY = "moku_ui_language_mobile_pwa";

type AppLanguage = "id" | "en";

interface LanguageOption {
  code: AppLanguage;
  label: string;
  flagSrc: string;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: "id",
    label: "Bahasa Indonesia",
    flagSrc: "/images/moku/bahasa/bahasa-indonesia.png",
  },
  {
    code: "en",
    label: "English",
    flagSrc: "/images/moku/bahasa/bahasa-inggris.png",
  },
];

function readSavedMobileLanguage(): AppLanguage {
  if (typeof window === "undefined") return "id";
  try {
    const saved = window.localStorage.getItem(MOBILE_LANG_STORAGE_KEY);
    return saved === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

function saveMobileLanguage(lang: AppLanguage) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MOBILE_LANG_STORAGE_KEY, lang);
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

function blockContextMenu(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

function triggerHaptic(duration = 8) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

interface ProfileViewProps {
  onOpenLogout: () => void;
  onTriggerToast: (message: string) => void;
}

/* =========================================================
   LANGUAGE PICKER BOTTOM SHEET (KHUSUS MOBILE + PWA)
========================================================= */
function LanguagePickerSheet({
  isOpen,
  selectedLanguage,
  onSave,
  onClose,
  isDark,
}: {
  isOpen: boolean;
  selectedLanguage: AppLanguage;
  onSave: (lang: AppLanguage) => void;
  onClose: () => void;
  isDark: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [draftLanguage, setDraftLanguage] =
    useState<AppLanguage>(selectedLanguage);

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
      setDraftLanguage(selectedLanguage);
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
  }, [isOpen, selectedLanguage]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onBack = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ register?: (p: number, fn: () => void) => void }>
      ).detail;
      detail?.register?.(110, () => {
        triggerHaptic(5);
        onClose();
      });
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("ionBackButton", onBack);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("ionBackButton", onBack);
    };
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

  const handleSave = () => {
    triggerHaptic(8);
    onSave(draftLanguage);
    onClose();
  };

  if (!mounted || typeof document === "undefined") return null;

  const backdropOpacity = visible
    ? Math.max(0.08, (isDark ? 0.68 : 0.48) - Math.max(0, dragY) / 480)
    : 0;

  return createPortal(
    <div
      style={MOBILE_SCALE_VARS}
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Bahasa"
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
        {/* Drag Handle */}
        <div
          className={`mx-auto mb-[calc(16*var(--u))] h-[calc(4*var(--u))] w-[calc(40*var(--u))] cursor-grab rounded-full active:cursor-grabbing ${
            isDark ? "bg-[#3F3F46]" : "bg-[#D4D4DC]"
          }`}
        />

        {/* Judul & Subteks */}
        <div className="mb-[calc(18*var(--u))]">
          <h3
            style={{ margin: 0, fontSize: "calc(20 * var(--u))" }}
            className={`font-display font-bold leading-tight tracking-[-0.02em] ${
              isDark ? "text-[#F2F2F2]" : "text-[#171717]"
            }`}
          >
            Pilih Bahasa
          </h3>
          <p
            style={{
              margin: "calc(6 * var(--u)) 0 0 0",
              fontSize: "calc(13.5 * var(--u))",
            }}
            className={`leading-snug ${
              isDark ? "text-[#A1A1AA]" : "text-[#5A5660]"
            }`}
          >
            Tentukan bahasa yang digunakan di aplikasi MOKU.
          </p>
        </div>

        {/* Kartu Pilihan Bahasa */}
        <div
          role="radiogroup"
          aria-label="Pilihan Bahasa"
          className="flex flex-col gap-[calc(10*var(--u))]"
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const isSelected = draftLanguage === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  triggerHaptic(6);
                  setDraftLanguage(option.code);
                }}
                className={`flex min-h-[calc(58*var(--u))] w-full cursor-pointer items-center justify-between gap-[calc(12*var(--u))] rounded-[calc(14*var(--u))] border-[1.5px] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[transform,background-color,border-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] ${
                  isSelected
                    ? isDark
                      ? "border-[#BF0B2C] bg-[#2A1419]"
                      : "border-[#730217] bg-[#FDF0F2]"
                    : isDark
                      ? "border-[#2F2F36] bg-[#161619] active:bg-[#222227]"
                      : "border-[#E4E4EA] bg-[#FAFAFC] active:bg-[#F2F2F2]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-[calc(14*var(--u))]">
                  <span
                    className={`flex h-[calc(24*var(--u))] w-[calc(34*var(--u))] shrink-0 items-center justify-center overflow-hidden rounded-[calc(6*var(--u))] border ${
                      isDark
                        ? "border-white/10 bg-[#26262B]"
                        : "border-black/10 bg-white"
                    }`}
                  >
                    <img
                      src={option.flagSrc}
                      alt={option.label}
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <span
                    style={{ fontSize: "calc(15 * var(--u))" }}
                    className={`truncate font-display font-semibold ${
                      isDark ? "text-[#F2F2F2]" : "text-[#171717]"
                    }`}
                  >
                    {option.label}
                  </span>
                </span>

                {/* Radio Indicator */}
                <span
                  aria-hidden="true"
                  className={`flex h-[calc(22*var(--u))] w-[calc(22*var(--u))] shrink-0 items-center justify-center rounded-full border-[2px] transition-colors duration-[240ms] ${
                    isSelected
                      ? isDark
                        ? "border-[#BF0B2C]"
                        : "border-[#730217]"
                      : isDark
                        ? "border-[#52525B]"
                        : "border-[#9A9AA6]"
                  }`}
                >
                  <span
                    className={`h-[calc(11*var(--u))] w-[calc(11*var(--u))] rounded-full transition-[transform,opacity] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isDark ? "bg-[#BF0B2C]" : "bg-[#730217]"
                    } ${
                      isSelected
                        ? "scale-100 opacity-100"
                        : "scale-0 opacity-0"
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>

        {/* Tombol Simpan */}
        <button
          type="button"
          onClick={handleSave}
          style={{ fontSize: "calc(15.5 * var(--u))" }}
          className={`mt-[calc(24*var(--u))] flex min-h-[calc(50*var(--u))] w-full cursor-pointer select-none items-center justify-center rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display font-semibold text-white transition-[transform,background-color] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
            isDark
              ? "bg-[#BF0B2C] active:bg-[#8E0720]"
              : "bg-[#730217] active:bg-[#520110]"
          }`}
        >
          Simpan
        </button>
      </div>
    </div>,
    document.body
  );
}

/* =========================================================
   DESKTOP PROFILE (TIDAK DIUBAH)
========================================================= */
function DesktopProfile({ onOpenLogout, onTriggerToast }: ProfileViewProps) {
  const { navigateWithTransition } = useAppLayout();
  const { isDark, toggleTheme } = useAppTheme();
  const profile = useAccountProfile();

  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [profile.avatarUrl]);

  const cardClass = isDark
    ? "border-[#2B2B30] bg-[#1C1C1F]"
    : "border-[#ECECEF] bg-white shadow-[0_1px_4px_rgba(41,35,42,0.025)]";
  const dividerClass = isDark ? "divide-[#2A2A2F]" : "divide-[#F2F2F2]";
  const headingClass = isDark ? "text-[#F2F2F2]" : "text-[#171717]";
  const subtextClass = isDark ? "text-[#A1A1AA]" : "text-[#5A5660]";
  const rowHoverClass = isDark ? "hover:bg-[#26262B]" : "hover:bg-[#F7F7F9]";
  const iconWrapClass = isDark
    ? "bg-[#26262B] text-[#F2385A]"
    : "bg-[#F2F2F2] text-[#730217]";
  const caretClass = isDark ? "text-[#9A9AA6]" : "text-[#8A8A96]";
  const switchOffBg = isDark ? "bg-[#52525B]" : "bg-[#C8C8CE]";
  const switchOnBg = isDark ? "bg-[#BF0B2C]" : "bg-[#730217]";

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(26px,2.8vw,34px)] font-extrabold leading-tight tracking-[-0.03em] text-[#730217]">
            Profil Saya
          </h1>
          <p className={`mt-0.5 text-sm md:text-[15px] ${subtextClass}`}>
            Kelola informasi akun, keamanan, dan preferensi aplikasi MOKU.
          </p>
        </div>
      </header>

      {/* Grid 2 Kolom Desktop */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Kolom Kiri: Ringkasan Akun */}
        <aside
          className={`flex flex-col items-center rounded-[18px] border p-6 text-center ${cardClass}`}
        >
          <div className="mb-4 flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-[#730217]/15 bg-[#F2F2F2]">
            {!avatarError ? (
              <img
                src={profile.avatarUrl || DEFAULT_AVATAR_URL}
                alt={profile.fullName}
                draggable={false}
                onError={() => setAvatarError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <User weight="fill" className="h-12 w-12 text-[#730217]" />
            )}
          </div>

          <h2
            className={`font-display text-xl font-bold leading-snug ${headingClass}`}
          >
            {profile.fullName}
          </h2>
          <p className={`mt-1 text-sm ${subtextClass}`}>{profile.email}</p>

          <div
            className={`mt-5 w-full space-y-2.5 rounded-xl border p-3.5 text-left ${
              isDark
                ? "border-[#2A2A2F] bg-[#161619]"
                : "border-[#ECECEF] bg-[#F2F2F2]"
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={`inline-flex items-center gap-1.5 ${subtextClass}`}>
                <User size={15} weight="regular" />
                Jabatan
              </span>
              <span className={`font-semibold ${headingClass}`}>
                {profile.role}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={`inline-flex items-center gap-1.5 ${subtextClass}`}>
                <Buildings size={15} weight="regular" />
                Cabang
              </span>
              <span className={`font-semibold ${headingClass}`}>
                {profile.branch}
              </span>
            </div>
          </div>

          <div className="mt-5 flex w-full flex-col gap-2.5">
            <button
              type="button"
              onClick={() =>
                navigateWithTransition("/profile/account-info", "forward")
              }
              className="flex h-10 w-full cursor-pointer items-center justify-center rounded-xl bg-[#730217] px-4 text-sm font-semibold text-white transition-colors duration-[260ms] hover:bg-[#BF0B2C]"
            >
              Kelola Informasi Akun
            </button>

            <button
              type="button"
              onClick={onOpenLogout}
              className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors duration-[260ms] ${
                isDark
                  ? "border-[#BF0B2C]/40 text-[#F2385A] hover:bg-[#2A1419]"
                  : "border-[#BF0B2C]/30 text-[#BF0B2C] hover:bg-[#FDF2F4]"
              }`}
            >
              <SignOut size={17} weight="regular" />
              Keluar Akun
            </button>
          </div>
        </aside>

        {/* Kolom Kanan: Daftar Menu Pengaturan */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {/* Kartu Akun */}
          <section className={`overflow-hidden rounded-[18px] border ${cardClass}`}>
            <div
              className={`border-b px-5 py-3.5 ${
                isDark ? "border-[#2A2A2F]" : "border-[#F2F2F2]"
              }`}
            >
              <h3 className={`font-display text-[15px] font-bold ${headingClass}`}>
                Akun
              </h3>
            </div>
            <div className={`divide-y ${dividerClass}`}>
              <button
                type="button"
                onClick={() =>
                  navigateWithTransition("/profile/account-info", "forward")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <User size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Informasi Akun
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>

              <button
                type="button"
                onClick={() =>
                  onTriggerToast("Halaman Akun Terhubung segera tersedia.")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <LinkSimple size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Akun Terhubung
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>
            </div>
          </section>

          {/* Kartu Keamanan */}
          <section className={`overflow-hidden rounded-[18px] border ${cardClass}`}>
            <div
              className={`border-b px-5 py-3.5 ${
                isDark ? "border-[#2A2A2F]" : "border-[#F2F2F2]"
              }`}
            >
              <h3 className={`font-display text-[15px] font-bold ${headingClass}`}>
                Keamanan
              </h3>
            </div>
            <div className={`divide-y ${dividerClass}`}>
              <button
                type="button"
                onClick={() =>
                  navigateWithTransition("/profile/change-password", "forward")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <Lock size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Ubah Kata Sandi
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>

              <button
                type="button"
                onClick={() =>
                  navigateWithTransition("/profile/change-pin", "forward")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <DotsNine size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Ubah PIN
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>

              <button
                type="button"
                onClick={() =>
                  onTriggerToast("Halaman Kelola Perangkat segera tersedia.")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <Devices size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Kelola Perangkat
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>
            </div>
          </section>

          {/* Kartu Preferensi */}
          <section className={`overflow-hidden rounded-[18px] border ${cardClass}`}>
            <div
              className={`border-b px-5 py-3.5 ${
                isDark ? "border-[#2A2A2F]" : "border-[#F2F2F2]"
              }`}
            >
              <h3 className={`font-display text-[15px] font-bold ${headingClass}`}>
                Preferensi
              </h3>
            </div>
            <div className={`divide-y ${dividerClass}`}>
              <button
                type="button"
                onClick={() =>
                  navigateWithTransition("/notifications", "forward")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <Bell size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Notifikasi
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>

              <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <Moon size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Mode Gelap
                  </span>
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isDark}
                  aria-label="Mode Gelap"
                  onClick={toggleTheme}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isDark ? switchOnBg : switchOffBg
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isDark ? "translate-x-[22px]" : "translate-x-[2px]"
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  onTriggerToast("Bahasa aktif: Bahasa Indonesia.")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <Translate size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Bahasa
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`text-xs ${subtextClass}`}>
                    Bahasa Indonesia
                  </span>
                  <CaretRight size={16} className={caretClass} />
                </span>
              </button>
            </div>
          </section>

          {/* Kartu Lainnya */}
          <section className={`overflow-hidden rounded-[18px] border ${cardClass}`}>
            <div
              className={`border-b px-5 py-3.5 ${
                isDark ? "border-[#2A2A2F]" : "border-[#F2F2F2]"
              }`}
            >
              <h3 className={`font-display text-[15px] font-bold ${headingClass}`}>
                Lainnya
              </h3>
            </div>
            <div className={`divide-y ${dividerClass}`}>
              <button
                type="button"
                onClick={() =>
                  onTriggerToast("Halaman Kebijakan Privasi segera tersedia.")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <FileText size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Kebijakan Privasi
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>

              <button
                type="button"
                onClick={() =>
                  onTriggerToast("Halaman Pusat Bantuan segera tersedia.")
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <Question size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Pusat Bantuan
                  </span>
                </span>
                <CaretRight size={16} className={caretClass} />
              </button>

              <button
                type="button"
                onClick={() =>
                  onTriggerToast(
                    "MOKU — Monitoring Operasional Kunjungan Unit v1.4.0"
                  )
                }
                className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors duration-[240ms] ${rowHoverClass}`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${iconWrapClass}`}
                  >
                    <Info size={18} weight="regular" />
                  </span>
                  <span className={`text-sm font-medium ${headingClass}`}>
                    Tentang MOKU
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`text-xs ${subtextClass}`}>v1.4.0</span>
                  <CaretRight size={16} className={caretClass} />
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   MOBILE + PWA PROFILE (BEBAS FLICKER + BOTTOM SHEET BAHASA)
========================================================= */
function MobileProfile({ onOpenLogout, onTriggerToast }: ProfileViewProps) {
  const { navigateWithTransition } = useAppLayout();
  const { isDark, toggleTheme } = useAppTheme();
  const profile = useAccountProfile();

  const [avatarError, setAvatarError] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(() =>
    readSavedMobileLanguage()
  );
  const [showLanguageSheet, setShowLanguageSheet] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [profile.avatarUrl]);

  useEffect(() => {
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => meta.setAttribute("content", "#730217"));
  }, []);

  const handleToggleDarkMode = () => {
    triggerHaptic(8);
    toggleTheme();
  };

  const handleSaveLanguage = (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    saveMobileLanguage(nextLang);
    const label =
      LANGUAGE_OPTIONS.find((item) => item.code === nextLang)?.label ??
      "Bahasa Indonesia";
    onTriggerToast(`Bahasa diubah ke ${label}.`);
  };

  const activeLanguageLabel =
    LANGUAGE_OPTIONS.find((item) => item.code === language)?.label ??
    "Bahasa Indonesia";

  const pageBgClass = isDark ? "bg-[#121214]" : "bg-[#F2F2F2]";
  const sectionTitleClass = isDark ? "text-[#F2F2F2]" : "text-[#171717]";
  const cardSurfaceClass = isDark
    ? "border-[#2B2B30] bg-[#1C1C1F]"
    : "border-[#E8E8EC] bg-white";
  const dividerLineClass = isDark ? "bg-[#2A2A2F]" : "bg-[#F2F2F2]";
  const rowActiveClass = isDark ? "active:bg-[#26262B]" : "active:bg-[#F2F2F2]";
  const rowTextClass = isDark ? "text-[#F2F2F2]" : "text-[#171717]";
  const iconClass = isDark ? "text-[#E4E4E7]" : "text-[#1E1E24]";
  const mutedTextClass = isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]";
  const caretClass = isDark ? "text-[#9A9AA6]" : "text-[#8A8A96]";
  const logoutTextClass = isDark ? "text-[#F2385A]" : "text-[#BF0B2C]";
  const logoutActiveClass = isDark
    ? "active:bg-[#2A1419]"
    : "active:bg-[#FDF2F4]";
  const switchOffBg = isDark ? "bg-[#52525B]" : "bg-[#C8C8CE]";
  const switchOnBg = isDark ? "bg-[#BF0B2C]" : "bg-[#730217]";

  return (
    <main
      onContextMenu={blockContextMenu}
      style={MOBILE_SCALE_VARS}
      className={`moku-mobile-profile min-h-dvh w-full min-w-0 select-none overflow-x-clip pb-[calc(104*var(--u)+env(safe-area-inset-bottom))] [-webkit-touch-callout:none] [-webkit-user-select:none] ${pageBgClass}`}
    >
      <header className="w-full bg-[#730217] text-white">
        <div
          style={{
            paddingTop: "calc(env(safe-area-inset-top) + 24 * var(--u))",
            paddingBottom: "calc(24 * var(--u))",
          }}
          className="mx-auto flex w-full max-w-[680px] flex-col items-center px-[calc(16*var(--u))] text-center"
        >
          <div
            style={{
              width: "calc(112 * var(--u))",
              height: "calc(112 * var(--u))",
              marginBottom: "calc(12 * var(--u))",
            }}
            className="flex items-center justify-center overflow-hidden rounded-full border-[calc(3.5*var(--u))] border-white bg-[#F2F2F2]"
          >
            {!avatarError ? (
              <img
                src={profile.avatarUrl || DEFAULT_AVATAR_URL}
                alt={profile.fullName}
                draggable={false}
                onError={() => setAvatarError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <User
                weight="fill"
                className="h-[calc(44*var(--u))] w-[calc(44*var(--u))] text-[#730217]"
              />
            )}
          </div>

          <h1
            style={{ margin: 0, marginBottom: "calc(4 * var(--u))" }}
            className="font-display text-[calc(22*var(--u))] font-bold leading-tight tracking-[-0.02em] text-white"
          >
            {profile.fullName}
          </h1>
          <p
            style={{ margin: 0, marginBottom: "calc(16 * var(--u))" }}
            className="text-[calc(14*var(--u))] font-normal leading-snug text-white/90"
          >
            {profile.email}
          </p>

          <div className="flex items-center justify-center gap-[calc(12*var(--u))] text-[calc(13*var(--u))] font-normal text-white/95">
            <span className="inline-flex items-center gap-[calc(6*var(--u))]">
              <User
                weight="regular"
                className="h-[calc(16*var(--u))] w-[calc(16*var(--u))]"
              />
              {profile.role}
            </span>

            <span className="h-[calc(12*var(--u))] w-[1px] bg-white/45" />

            <span className="inline-flex items-center gap-[calc(6*var(--u))]">
              <Buildings
                weight="regular"
                className="h-[calc(16*var(--u))] w-[calc(16*var(--u))]"
              />
              {profile.branch}
            </span>
          </div>
        </div>
      </header>

      <div className="moku-profile-enter mx-auto w-full max-w-[680px] space-y-[calc(24*var(--u))] px-[calc(16*var(--u))] pt-[calc(24*var(--u))]">
        {/* Seksi Akun */}
        <section>
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold ${sectionTitleClass}`}
          >
            Akun
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardSurfaceClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/account-info", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <User
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Informasi Akun
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onTriggerToast("Halaman Akun Terhubung segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <LinkSimple
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Akun Terhubung
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>
          </div>
        </section>

        {/* Seksi Keamanan */}
        <section>
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold ${sectionTitleClass}`}
          >
            Keamanan
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardSurfaceClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/change-password", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Lock
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Ubah Kata Sandi
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/change-pin", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <DotsNine
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Ubah PIN
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onTriggerToast("Halaman Kelola Perangkat segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Devices
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Kelola Perangkat
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>
          </div>
        </section>

        {/* Seksi Preferensi */}
        <section>
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold ${sectionTitleClass}`}
          >
            Preferensi
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardSurfaceClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/notifications", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Bell
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Notifikasi
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <div className="flex min-h-[calc(48*var(--u))] items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))]">
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Moon
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Mode Gelap
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label="Mode Gelap"
                onClick={handleToggleDarkMode}
                className={`moku-theme-switch relative inline-flex h-[calc(24*var(--u))] w-[calc(44*var(--u))] shrink-0 cursor-pointer items-center rounded-full transition-[transform,background-color] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
                  isDark ? switchOnBg : switchOffBg
                }`}
              >
                <span
                  className={`moku-theme-switch-thumb inline-block h-[calc(20*var(--u))] w-[calc(20*var(--u))] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isDark
                      ? "translate-x-[calc(22*var(--u))]"
                      : "translate-x-[calc(2*var(--u))]"
                  }`}
                />
              </button>
            </div>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setShowLanguageSheet(true);
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Translate
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Bahasa
              </span>

              <span className="flex items-center gap-[calc(8*var(--u))]">
                <span
                  className={`text-[calc(13.5*var(--u))] font-normal ${mutedTextClass}`}
                >
                  {activeLanguageLabel}
                </span>
                <CaretRight
                  weight="regular"
                  className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
                />
              </span>
            </button>
          </div>
        </section>

        {/* Seksi Lainnya */}
        <section>
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold ${sectionTitleClass}`}
          >
            Lainnya
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardSurfaceClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onTriggerToast("Halaman Kebijakan Privasi segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <FileText
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Kebijakan Privasi
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onTriggerToast("Halaman Pusat Bantuan segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Question
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Pusat Bantuan
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onTriggerToast(
                  "MOKU — Monitoring Operasional Kunjungan Unit v1.4.0"
                );
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Info
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Tentang MOKU
              </span>

              <span className="flex items-center gap-[calc(8*var(--u))]">
                <span
                  className={`text-[calc(13.5*var(--u))] font-normal ${mutedTextClass}`}
                >
                  v1.4.0
                </span>
                <CaretRight
                  weight="regular"
                  className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${caretClass}`}
                />
              </span>
            </button>

            <div aria-hidden="true" className={`h-[1px] w-full ${dividerLineClass}`} />

            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onOpenLogout();
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-[background-color] duration-240 ${logoutActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-semibold ${logoutTextClass}`}
              >
                <SignOut
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${logoutTextClass}`}
                />
                Keluar Akun
              </span>
              <CaretRight
                weight="regular"
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] opacity-80 transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] group-active:translate-x-[2px] ${logoutTextClass}`}
              />
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Sheet Pilih Bahasa */}
      <LanguagePickerSheet
        isOpen={showLanguageSheet}
        selectedLanguage={language}
        onSave={handleSaveLanguage}
        onClose={() => setShowLanguageSheet(false)}
        isDark={isDark}
      />
    </main>
  );
}

/* =========================================================
   PROFILE PAGE
========================================================= */
export default function ProfilePage() {
  const { isMobile, navigateWithTransition } = useAppLayout();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null
  );
  const [isToastClosing, setIsToastClosing] = useState(false);

  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);

  const dismissToast = useCallback(() => {
    if (toastAutoRef.current !== null) {
      window.clearTimeout(toastAutoRef.current);
      toastAutoRef.current = null;
    }
    setIsToastClosing(true);
    if (toastExitRef.current !== null) {
      window.clearTimeout(toastExitRef.current);
    }
    toastExitRef.current = window.setTimeout(() => {
      setToast(null);
      setIsToastClosing(false);
      toastExitRef.current = null;
    }, SNACKBAR_UNMOUNT_MS);
  }, []);

  const triggerToast = useCallback(
    (message: string) => {
      if (toastAutoRef.current !== null) {
        window.clearTimeout(toastAutoRef.current);
      }
      if (toastExitRef.current !== null) {
        window.clearTimeout(toastExitRef.current);
      }
      setIsToastClosing(false);
      setToast({ id: Date.now(), message });
      toastAutoRef.current = window.setTimeout(() => {
        dismissToast();
      }, SNACKBAR_VISIBLE_MS);
    },
    [dismissToast]
  );

  useEffect(() => {
    return () => {
      if (toastAutoRef.current !== null) {
        window.clearTimeout(toastAutoRef.current);
      }
      if (toastExitRef.current !== null) {
        window.clearTimeout(toastExitRef.current);
      }
    };
  }, []);

  const handleConfirmLogout = () => {
    triggerHaptic(12);
    setShowLogoutModal(false);
    navigateWithTransition("/login", "backward");
  };

  return (
    <>
      {isMobile ? (
        <MobileProfile
          onOpenLogout={() => setShowLogoutModal(true)}
          onTriggerToast={triggerToast}
        />
      ) : (
        <DesktopProfile
          onOpenLogout={() => setShowLogoutModal(true)}
          onTriggerToast={triggerToast}
        />
      )}

      <MokuModalDialog
        isOpen={showLogoutModal}
        title="Keluar dari Akun?"
        description="Anda perlu masuk kembali untuk mengakses data kunjungan MOKU."
        confirmLabel="Ya, Keluar"
        cancelLabel="Batal"
        tone="danger"
        icon={
          <SignOut
            weight="bold"
            className="h-[calc(24*var(--u))] w-[calc(24*var(--u))] text-[#730217]"
          />
        }
        onConfirm={handleConfirmLogout}
        onCancel={() => setShowLogoutModal(false)}
      />

      {toast &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            key={toast.id}
            style={MOBILE_SCALE_VARS}
            role="status"
            aria-live="polite"
            className={`fixed bottom-[calc(80px+env(safe-area-inset-bottom))] left-4 right-4 z-[9998] mx-auto flex max-w-[600px] items-center gap-[calc(12*var(--u))] rounded-[calc(12*var(--u))] bg-[#22252A] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-white shadow-[0_8px_22px_rgba(0,0,0,0.26)] ${
              isToastClosing
                ? "moku-toast-exit pointer-events-none"
                : "moku-toast-enter"
            }`}
          >
            <CheckCircle
              weight="fill"
              className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 text-[#22C55E]"
            />
            <span className="truncate text-[calc(12.5*var(--u))] font-medium text-white">
              {toast.message}
            </span>
          </div>,
          document.body
        )}

      <style>{`
        .moku-mobile-profile,
        .moku-mobile-profile *:not(.moku-theme-switch):not(.moku-theme-switch-thumb) {
          transition-property: transform, opacity, background-color !important;
        }
        .moku-profile-enter {
          animation: moku-profile-in 480ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .moku-toast-enter {
          animation: moku-toast-up 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .moku-toast-exit {
          animation: moku-toast-down 400ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
        }
        @keyframes moku-profile-in {
          from {
            opacity: 0;
            transform: translate3d(0, 12px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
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
          .moku-profile-enter,
          .moku-toast-enter,
          .moku-toast-exit {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </>
  );
}
