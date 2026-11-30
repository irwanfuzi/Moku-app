import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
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
  Fingerprint,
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

const SNACKBAR_EXIT_MS = 380;

function triggerHaptic(duration = 8) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

export default function ProfilePage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark, toggleTheme } = useAppTheme();
  const profile = useAccountProfile();

  const [avatarError, setAvatarError] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const [toast, setToast] = useState<{ id: number; message: string } | null>(
    null
  );
  const [isToastClosing, setIsToastClosing] = useState(false);

  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);

  const isMobileView = !isReady || isMobile;

  useEffect(() => {
    setAvatarError(false);
  }, [profile.avatarUrl]);

  useEffect(() => {
    if (!isMobileView) return;
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => meta.setAttribute("content", "#740319"));
  }, [isMobileView]);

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
    }, SNACKBAR_EXIT_MS);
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
      }, 2800);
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

  const handleToggleBiometric = () => {
    triggerHaptic(8);
    setBiometricEnabled((prev) => {
      const next = !prev;
      triggerToast(
        next ? "Login Biometrik diaktifkan." : "Login Biometrik dinonaktifkan."
      );
      return next;
    });
  };

  const handleToggleDarkMode = () => {
    triggerHaptic(8);
    const next = toggleTheme();
    triggerToast(next === "dark" ? "Mode Gelap aktif." : "Mode Terang aktif.");
  };

  const handleConfirmLogout = () => {
    triggerHaptic(12);
    setShowLogoutModal(false);
    navigateWithTransition("/login", "back");
  };

  const pageBgClass = isDark ? "bg-[#121214]" : "bg-[#FAFAFB]";
  const sectionTitleClass = isDark ? "text-[#F4F4F6]" : "text-[#171717]";
  const cardClass = isDark
    ? "divide-y divide-[#2A2A2F] border-[#2B2B30] bg-[#1C1C1F]"
    : "divide-y divide-[#F0F0F4] border-[#EFEFF3] bg-white";
  const rowActiveClass = isDark ? "active:bg-[#26262B]" : "active:bg-[#F4F4F7]";
  const rowTextClass = isDark ? "text-[#F4F4F6]" : "text-[#171717]";
  const iconClass = isDark ? "text-[#E4E4E7]" : "text-[#1E1E24]";
  const mutedTextClass = isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]";
  const caretClass = isDark ? "text-[#9A9AA6]" : "text-[#8A8A96]";
  const logoutTextClass = isDark ? "text-[#F04452]" : "text-[#C8102E]";
  const logoutActiveClass = isDark
    ? "active:bg-[#2A191C]"
    : "active:bg-[#FDF2F4]";
  const switchOffBg = isDark ? "bg-[#52525B]" : "bg-[#C8C8CE]";
  const switchOnBg = isDark ? "bg-[#E11D48]" : "bg-[#740319]";

  return (
    <main
      style={MOBILE_SCALE_VARS}
      className={`min-h-dvh w-full min-w-0 overflow-x-clip pb-[calc(104*var(--u)+env(safe-area-inset-bottom))] transition-colors duration-300 ${pageBgClass}`}
    >
      <header className="w-full bg-[#740319] text-white">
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
            className="flex items-center justify-center overflow-hidden rounded-full border-[calc(3.5*var(--u))] border-white bg-[#FCECEF]"
          >
            {!avatarError ? (
              <img
                src={profile.avatarUrl || DEFAULT_AVATAR_URL}
                alt={profile.fullName}
                onError={() => setAvatarError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <User
                weight="fill"
                className="h-[calc(44*var(--u))] w-[calc(44*var(--u))] text-[#740319]"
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
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold transition-colors duration-300 ${sectionTitleClass}`}
          >
            Akun
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border transition-colors duration-300 ${cardClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/account-info", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Akun Terhubung segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>
          </div>
        </section>

        {/* Seksi Keamanan */}
        <section>
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold transition-colors duration-300 ${sectionTitleClass}`}
          >
            Keamanan
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border transition-colors duration-300 ${cardClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/change-password", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/change-pin", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <div className="flex min-h-[calc(48*var(--u))] items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))]">
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                <Fingerprint
                  weight="regular"
                  className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                />
                Biometrik
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={biometricEnabled}
                aria-label="Biometrik"
                onClick={handleToggleBiometric}
                className={`relative inline-flex h-[calc(24*var(--u))] w-[calc(44*var(--u))] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-250 active:scale-95 ${
                  biometricEnabled ? switchOnBg : switchOffBg
                }`}
              >
                <span
                  className={`inline-block h-[calc(20*var(--u))] w-[calc(20*var(--u))] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-250 ${
                    biometricEnabled
                      ? "translate-x-[calc(22*var(--u))]"
                      : "translate-x-[calc(2*var(--u))]"
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Kelola Perangkat segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>
          </div>
        </section>

        {/* Seksi Preferensi */}
        <section>
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold transition-colors duration-300 ${sectionTitleClass}`}
          >
            Preferensi
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border transition-colors duration-300 ${cardClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/notifications", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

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
                className={`relative inline-flex h-[calc(24*var(--u))] w-[calc(44*var(--u))] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-250 active:scale-95 ${
                  isDark ? switchOnBg : switchOffBg
                }`}
              >
                <span
                  className={`inline-block h-[calc(20*var(--u))] w-[calc(20*var(--u))] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-250 ${
                    isDark
                      ? "translate-x-[calc(22*var(--u))]"
                      : "translate-x-[calc(2*var(--u))]"
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Bahasa aktif: Bahasa Indonesia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                  Bahasa Indonesia
                </span>
                <CaretRight
                  weight="regular"
                  className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
                />
              </span>
            </button>
          </div>
        </section>

        {/* Seksi Lainnya */}
        <section>
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className={`px-[calc(4*var(--u))] font-display text-[calc(15*var(--u))] font-bold transition-colors duration-300 ${sectionTitleClass}`}
          >
            Lainnya
          </h2>

          <div
            className={`overflow-hidden rounded-[calc(16*var(--u))] border transition-colors duration-300 ${cardClass}`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Kebijakan Privasi segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Pusat Bantuan segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                triggerToast("MOKU — Monitoring Operasional Kunjungan Unit v1.4.0");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${rowActiveClass}`}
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
                  className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] transition-transform duration-220 group-active:translate-x-[2px] ${caretClass}`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setShowLogoutModal(true);
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-220 ${logoutActiveClass}`}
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
                className={`h-[calc(16*var(--u))] w-[calc(16*var(--u))] opacity-80 transition-transform duration-220 group-active:translate-x-[2px] ${logoutTextClass}`}
              />
            </button>
          </div>
        </section>
      </div>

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
            className="h-[calc(24*var(--u))] w-[calc(24*var(--u))] text-[#8E001C]"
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
        .moku-profile-enter {
          animation: moku-profile-in 520ms cubic-bezier(0.25, 1, 0.5, 1) both;
        }
        .moku-toast-enter {
          animation: moku-toast-up 460ms cubic-bezier(0.25, 1, 0.5, 1) both;
        }
        .moku-toast-exit {
          animation: moku-toast-down 380ms cubic-bezier(0.25, 1, 0.5, 1) forwards;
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
      `}</style>
    </main>
  );
}
