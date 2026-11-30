import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useIonRouter } from "@ionic/react";
import {
  ArrowLeft,
  CheckCircle,
  CircleNotch,
  EnvelopeSimple,
  Key,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import { useAppTheme } from "@/lib/theme";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const TOAST_VISIBLE_MS = 3000;
const TOAST_EXIT_MS = 400;
const TOAST_UNMOUNT_MS = TOAST_EXIT_MS + 40;

type OtpChannel = "email" | "whatsapp";

interface ChannelOption {
  id: OtpChannel;
  title: string;
  subtitle: string;
  target: string;
}

const CHANNEL_OPTIONS: ChannelOption[] = [
  {
    id: "email",
    title: "Kirim OTP ke Email",
    subtitle: "Kode verifikasi dikirim ke alamat email terdaftar",
    target: "irwanfuzi***@gmail.com",
  },
  {
    id: "whatsapp",
    title: "Kirim OTP ke WhatsApp",
    subtitle: "Kode verifikasi dikirim ke nomor WhatsApp aktif",
    target: "+62 812-****-1234",
  },
];

function blockContextMenu(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

function triggerHaptic(duration: number | number[] = 6) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

export default function ForgotPinPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const location = useLocation();
  const ionRouter = useIonRouter();

  const isPageActive = location.pathname === "/profile/forgot-pin";

  const [selectedChannel, setSelectedChannel] = useState<OtpChannel>("email");
  const [isSending, setIsSending] = useState(false);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const [isToastClosing, setIsToastClosing] = useState(false);

  const isNavigatingBackRef = useRef(false);
  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);
  const sendTimerRef = useRef<number | null>(null);

  const isMobileView = !isReady || isMobile;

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
      if (sendTimerRef.current !== null) {
        window.clearTimeout(sendTimerRef.current);
      }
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
    if (isSending || isNavigatingBackRef.current) return;
    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/profile/change-pin", "backward");
    }
  }, [ionRouter, isSending, navigateWithTransition]);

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

  const handleSendOtp = () => {
    if (isSending) return;
    const chosen =
      CHANNEL_OPTIONS.find((item) => item.id === selectedChannel) ??
      CHANNEL_OPTIONS[0];
    triggerHaptic(8);
    setIsSending(true);
    triggerToast(`Kode OTP dikirim ke ${chosen.target}.`, "success");
    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      sendTimerRef.current = null;
      navigateWithTransition(
        `/profile/verify-otp?channel=${chosen.id}&target=${encodeURIComponent(
          chosen.target
        )}`,
        "forward"
      );
    }, 520);
  };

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
            disabled={isSending}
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
            Lupa PIN
          </h1>
        </div>
      </header>

      {/* Konten Utama */}
      <div
        style={{
          paddingBottom: "calc(36 * var(--u) + env(safe-area-inset-bottom))",
        }}
        className="moku-forgot-enter mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-[calc(20*var(--u))] pt-[calc(34*var(--u))] text-center"
      >
        <div
          className={`mb-[calc(24*var(--u))] flex h-[calc(76*var(--u))] w-[calc(76*var(--u))] items-center justify-center rounded-[calc(20*var(--u))] ${
            isDark
              ? "bg-[#1C1C1F] text-[#F2385A]"
              : "bg-[#F2F2F2] text-[#730217]"
          }`}
        >
          <Key
            weight="regular"
            className="h-[calc(38*var(--u))] w-[calc(38*var(--u))]"
          />
        </div>

        <h2
          style={{
            margin: "0 0 calc(12 * var(--u)) 0",
            fontSize: "calc(20 * var(--u))",
          }}
          className={`font-display font-bold leading-tight ${
            isDark ? "text-[#F2F2F2]" : "text-[#171717]"
          }`}
        >
          Atur Ulang PIN MOKU
        </h2>

        <p
          style={{
            margin: "0 0 calc(34 * var(--u)) 0",
            fontSize: "calc(14 * var(--u))",
          }}
          className={`max-w-[88%] text-balance leading-[1.6] ${
            isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"
          }`}
        >
          Pilih metode verifikasi OTP untuk mengatur ulang PIN akun MOKU Anda.
        </p>

        {/* Kartu Pilihan Metode OTP */}
        <div
          role="radiogroup"
          aria-label="Metode Verifikasi OTP"
          className="flex w-full flex-col gap-[calc(14*var(--u))] text-left"
        >
          {CHANNEL_OPTIONS.map((option) => {
            const isSelected = selectedChannel === option.id;
            const isWhatsapp = option.id === "whatsapp";

            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isSending}
                onClick={() => {
                  if (selectedChannel !== option.id) {
                    triggerHaptic(5);
                    setSelectedChannel(option.id);
                  }
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-[calc(14*var(--u))] rounded-[calc(16*var(--u))] border-[1.2px] px-[calc(16*var(--u))] py-[calc(16*var(--u))] transition-[transform,background-color,border-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 ${
                  isSelected
                    ? isDark
                      ? "border-[#BF0B2C] bg-[#261217]"
                      : "border-[#730217] bg-[#FDF5F6]"
                    : isDark
                      ? "border-[#2A2A2F] bg-[#1C1C1F] active:bg-[#242429]"
                      : "border-[#E5E5EA] bg-[#F2F2F2] active:bg-[#EAEAEF]"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-[calc(14*var(--u))]">
                  {/* Wadah Ikon Resmi OTP MOKU */}
                  <div
                    className={`relative flex h-[calc(46*var(--u))] w-[calc(46*var(--u))] shrink-0 items-center justify-center rounded-[calc(12*var(--u))] ${
                      isSelected
                        ? isDark
                          ? "bg-[#381018] text-[#F2385A]"
                          : "bg-[#FDF0F2] text-[#730217]"
                        : isDark
                          ? "bg-[#26262B] text-[#A1A1AA]"
                          : "bg-white text-[#6B6B76]"
                    }`}
                  >
                    {isWhatsapp ? (
                      <WhatsappLogo
                        weight="regular"
                        className="h-[calc(23*var(--u))] w-[calc(23*var(--u))]"
                      />
                    ) : (
                      <EnvelopeSimple
                        weight="regular"
                        className="h-[calc(23*var(--u))] w-[calc(23*var(--u))]"
                      />
                    )}
                    {isSelected && (
                      <CheckCircle
                        weight="fill"
                        className={`absolute bottom-[calc(5*var(--u))] right-[calc(5*var(--u))] h-[calc(13*var(--u))] w-[calc(13*var(--u))] rounded-full ${
                          isDark
                            ? "bg-[#381018] text-[#F2385A]"
                            : "bg-[#FDF0F2] text-[#730217]"
                        }`}
                      />
                    )}
                  </div>

                  {/* Teks Kartu Tersusun Rapi 3 Baris */}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span
                      style={{ fontSize: "calc(14.5 * var(--u))" }}
                      className={`truncate font-display font-semibold leading-[1.35] ${
                        isDark ? "text-[#F2F2F2]" : "text-[#171717]"
                      }`}
                    >
                      {option.title}
                    </span>
                    <span
                      style={{ fontSize: "calc(13 * var(--u))" }}
                      className={`mt-[calc(3*var(--u))] truncate font-medium leading-[1.4] ${
                        isSelected
                          ? isDark
                            ? "text-[#F2385A]"
                            : "text-[#730217]"
                          : isDark
                            ? "text-[#D4D4DC]"
                            : "text-[#3F3F46]"
                      }`}
                    >
                      {option.target}
                    </span>
                    <span
                      style={{ fontSize: "calc(11.5 * var(--u))" }}
                      className={`mt-[calc(2*var(--u))] truncate leading-[1.4] ${
                        isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"
                      }`}
                    >
                      {option.subtitle}
                    </span>
                  </div>
                </div>

                {/* Indikator Radio */}
                <span
                  aria-hidden="true"
                  className={`flex h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 items-center justify-center rounded-full border-[1.6px] transition-[border-color,background-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isSelected
                      ? isDark
                        ? "border-[#BF0B2C]"
                        : "border-[#730217]"
                      : isDark
                        ? "border-[#52525B]"
                        : "border-[#C7C7D1]"
                  }`}
                >
                  {isSelected && (
                    <span
                      className={`h-[calc(10*var(--u))] w-[calc(10*var(--u))] rounded-full ${
                        isDark ? "bg-[#BF0B2C]" : "bg-[#730217]"
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tombol Kirim OTP */}
        <button
          type="button"
          onClick={handleSendOtp}
          disabled={isSending}
          style={{ fontSize: "calc(15.5 * var(--u))" }}
          className={`mt-[calc(28*var(--u))] flex min-h-[calc(50*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display font-semibold text-white transition-[transform,background-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:cursor-not-allowed ${
            isSending
              ? "bg-[#5B0112]"
              : isDark
                ? "bg-[#BF0B2C] active:bg-[#8E0720]"
                : "bg-[#730217] active:bg-[#520110]"
          }`}
        >
          {isSending ? (
            <>
              <CircleNotch
                weight="bold"
                className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] animate-spin text-white"
              />
              <span>Mengirim OTP...</span>
            </>
          ) : (
            <span>Kirim OTP</span>
          )}
        </button>
      </div>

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
        .moku-forgot-enter { animation: moku-forgot-in 480ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-toast-enter { animation: moku-toast-up 420ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-toast-exit { animation: moku-toast-down 400ms cubic-bezier(0.32, 0.72, 0, 1) forwards; }
        @keyframes moku-forgot-in {
          from { opacity: 0; transform: translate3d(0, 12px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes moku-toast-up {
          from { opacity: 0; transform: translate3d(0, 16px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes moku-toast-down {
          from { opacity: 1; transform: translate3d(0, 0, 0); }
          to { opacity: 0; transform: translate3d(0, 16px, 0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .moku-forgot-enter,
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
