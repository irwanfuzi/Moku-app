import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  Buildings,
  CaretRight,
  CheckCircle,
  CircleNotch,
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
import {
  enrollBiometricFingerprint,
  isBiometricEnabled,
  setBiometricEnabled,
} from "@/lib/biometric-auth";
import { useAppTheme } from "@/lib/theme";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const SNACKBAR_VISIBLE_MS = 2800;
const SNACKBAR_EXIT_MS = 400;
const SNACKBAR_UNMOUNT_MS = SNACKBAR_EXIT_MS + 40;

function blockContextMenu(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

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
  const [biometricEnabled, setBiometricState] = useState<boolean>(() =>
    isBiometricEnabled()
  );
  const [isEnrollingBiometric, setIsEnrollingBiometric] = useState(false);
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
    const syncBiometric = () => setBiometricState(isBiometricEnabled());
    syncBiometric();
    window.addEventListener("focus", syncBiometric);
    document.addEventListener("visibilitychange", syncBiometric);
    return () => {
      window.removeEventListener("focus", syncBiometric);
      document.removeEventListener("visibilitychange", syncBiometric);
    };
  }, []);

  useEffect(() => {
    if (!isMobileView) return;
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => meta.setAttribute("content", "#730217"));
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

  const handleToggleBiometric = async () => {
    if (isEnrollingBiometric) return;

    if (biometricEnabled) {
      triggerHaptic(8);
      setBiometricEnabled(false);
      setBiometricState(false);
      triggerToast("Biometrik fingerprint dinonaktifkan.");
      return;
    }

    triggerHaptic(8);
    setBiometricEnabled(true);
    setBiometricState(true);
    setIsEnrollingBiometric(true);
    const result = await enrollBiometricFingerprint();
    setIsEnrollingBiometric(false);

    if (!result.ok) {
      triggerHaptic(12);
      setBiometricEnabled(false);
      setBiometricState(false);
      triggerToast(
        result.message || "Gagal mengaktifkan biometrik fingerprint."
      );
      return;
    }

    triggerHaptic(10);
    setBiometricEnabled(true);
    setBiometricState(true);
    triggerToast(result.message || "Biometrik fingerprint diaktifkan.");
  };

  const handleToggleDarkMode = () => {
    triggerHaptic(8);
    toggleTheme();
  };

  const handleConfirmLogout = () => {
    triggerHaptic(12);
    setShowLogoutModal(false);
    navigateWithTransition("/login", "back");
  };

  const pageBgClass = isDark ? "bg-[#121214]" : "bg-[#F2F2F2]";
  const sectionTitleClass = isDark ? "text-[#F2F2F2]" : "text-[#171717]";
  const cardClass = isDark
    ? "divide-y divide-[#2A2A2F] border-[#2B2B30] bg-[#1C1C1F]"
    : "divide-y divide-[#F2F2F2] border-[#E8E8EC] bg-white";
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
      className={`min-h-dvh w-full min-w-0 select-none overflow-x-clip pb-[calc(104*var(--u)+env(safe-area-inset-bottom))] [-webkit-touch-callout:none] [-webkit-user-select:none] ${pageBgClass}`}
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
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardClass}`}
          >
            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/account-info", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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

            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Akun Terhubung segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardClass}`}
          >
            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/change-password", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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

            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/profile/change-pin", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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

            <button
              type="button"
              role="switch"
              aria-checked={biometricEnabled}
              aria-label="Biometrik"
              disabled={isEnrollingBiometric}
              onClick={handleToggleBiometric}
              className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
            >
              <span
                className={`flex items-center gap-[calc(12*var(--u))] text-[calc(14.5*var(--u))] font-normal ${rowTextClass}`}
              >
                {isEnrollingBiometric ? (
                  <CircleNotch
                    weight="bold"
                    className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] animate-spin ${iconClass}`}
                  />
                ) : (
                  <Fingerprint
                    weight="regular"
                    className={`h-[calc(20*var(--u))] w-[calc(20*var(--u))] ${iconClass}`}
                  />
                )}
                Biometrik
              </span>

              <span
                aria-hidden="true"
                className={`relative inline-flex h-[calc(24*var(--u))] w-[calc(44*var(--u))] shrink-0 items-center rounded-full transition-[transform,background-color] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  biometricEnabled ? switchOnBg : switchOffBg
                }`}
              >
                <span
                  className={`inline-block h-[calc(20*var(--u))] w-[calc(20*var(--u))] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    biometricEnabled
                      ? "translate-x-[calc(22*var(--u))]"
                      : "translate-x-[calc(2*var(--u))]"
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Kelola Perangkat segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardClass}`}
          >
            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                navigateWithTransition("/notifications", "forward");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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
                disabled={isEnrollingBiometric}
                onClick={handleToggleDarkMode}
                className={`relative inline-flex h-[calc(24*var(--u))] w-[calc(44*var(--u))] shrink-0 cursor-pointer items-center rounded-full transition-[transform,background-color] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 disabled:opacity-50 ${
                  isDark ? switchOnBg : switchOffBg
                }`}
              >
                <span
                  className={`inline-block h-[calc(20*var(--u))] w-[calc(20*var(--u))] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isDark
                      ? "translate-x-[calc(22*var(--u))]"
                      : "translate-x-[calc(2*var(--u))]"
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Bahasa aktif: Bahasa Indonesia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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
            className={`overflow-hidden rounded-[calc(16*var(--u))] border ${cardClass}`}
          >
            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Kebijakan Privasi segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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

            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                triggerToast("Halaman Pusat Bantuan segera tersedia.");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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

            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(6);
                triggerToast("MOKU — Monitoring Operasional Kunjungan Unit v1.4.0");
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${rowActiveClass}`}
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

            <button
              type="button"
              disabled={isEnrollingBiometric}
              onClick={() => {
                triggerHaptic(10);
                setShowLogoutModal(true);
              }}
              className={`group flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-left transition-colors duration-240 disabled:opacity-50 ${logoutActiveClass}`}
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
    </main>
  );
}
