import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";
import { useIonRouter } from "@ionic/react";
import {
  ArrowLeft,
  CheckCircle,
  CircleNotch,
  EnvelopeSimple,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import { useAccountProfile } from "@/lib/account-profile";
import { useAppTheme } from "@/lib/theme";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const EDGE_SWIPE_ZONE_PX = 40;
const DISMISS_DISTANCE_PX = 76;
const DISMISS_VELOCITY_PX_MS = 0.35;

const SNACKBAR_VISIBLE_MS = 3200;
const SNACKBAR_EXIT_MS = 420;

type OtpChannel = "email" | "whatsapp";
type SendPhase = "idle" | "sending" | "sent";

function triggerHaptic(duration: number | number[] = 6) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "irwanfuzi***@gmail.com";
  const visible = local.slice(0, Math.min(9, Math.max(3, local.length - 3)));
  return `${visible}***@${domain}`;
}

function maskPhone(phone?: string): string {
  if (!phone) return "+62 812-****-1234";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return "+62 812-****-1234";
  const normalized = digits.startsWith("0")
    ? `62${digits.slice(1)}` : digits.startsWith("62") ? digits : `62${digits}`;
  const prefix = normalized.slice(2, 5);
  const suffix = normalized.slice(-4);
  return `+62 ${prefix}-****-${suffix}`;
}

export default function ForgotPinPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const profile = useAccountProfile();
  const ionRouter = useIonRouter();

  const [selectedChannel, setSelectedChannel] = useState<OtpChannel | null>(
    null
  );
  const [sendPhase, setSendPhase] = useState<SendPhase>("idle");

  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const [isToastClosing, setIsToastClosing] = useState(false);

  const isNavigatingBackRef = useRef(false);
  const swipeStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    active: boolean;
    direction: 1 | -1;
    lockedHorizontal: boolean;
  }>({
    x: 0,
    y: 0,
    time: 0,
    active: false,
    direction: 1,
    lockedHorizontal: false,
  });

  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);
  const sendTimerRef = useRef<number | null>(null);

  const isMobileView = !isReady || isMobile;
  const isBusy = sendPhase === "sending";

  const maskedEmail = maskEmail(profile.email);
  const maskedPhone = maskPhone(
    (profile as { phone?: string }).phone
  );

  useEffect(() => {
    if (!isMobileView) return;
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => meta.setAttribute("content", "#730217"));
  }, [isMobileView]);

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
        dismissToast();
      }, SNACKBAR_VISIBLE_MS);
    },
    [dismissToast]
  );

  const navigateBackSmooth = useCallback(() => {
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/profile/change-pin", "backward");
    }
  }, [ionRouter, navigateWithTransition]);

  const triggerBackAction = useCallback(() => {
    if (isBusy || isNavigatingBackRef.current) return;
    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    setIsDragging(false);
    setDragX(0);
    navigateBackSmooth();
  }, [isBusy, navigateBackSmooth]);

  useEffect(() => {
    const handleIonBack = (ev: Event) => {
      const customEv = ev as CustomEvent<{
        register: (priority: number, handler: () => void) => void;
      }>;
      if (customEv.detail?.register) {
        customEv.detail.register(100, () => {
          triggerBackAction();
        });
      }
    };

    document.addEventListener("ionBackButton", handleIonBack);
    return () => {
      document.removeEventListener("ionBackButton", handleIonBack);
    };
  }, [triggerBackAction]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (isBusy || isNavigatingBackRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const vw = window.innerWidth;
    const isFromLeftEdge = touch.clientX <= EDGE_SWIPE_ZONE_PX;
    const isFromRightEdge = touch.clientX >= vw - EDGE_SWIPE_ZONE_PX;

    if (!isFromLeftEdge && !isFromRightEdge) {
      swipeStartRef.current.active = false;
      return;
    }

    swipeStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: performance.now(),
      active: true,
      direction: isFromLeftEdge ? 1 : -1,
      lockedHorizontal: false,
    };
  };

  const handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    const state = swipeStartRef.current;
    if (
      !state.active ||
      isBusy ||
      isNavigatingBackRef.current ||
      e.touches.length !== 1
    ) {
      return;
    }

    const touch = e.touches[0];
    const rawDx = touch.clientX - state.x;
    const dy = touch.clientY - state.y;
    const inwardDelta = rawDx * state.direction;

    if (!state.lockedHorizontal) {
      if (Math.abs(dy) > Math.abs(rawDx) && Math.abs(dy) > 10) {
        state.active = false;
        setIsDragging(false);
        setDragX(0);
        return;
      }
      if (inwardDelta > 10) {
        state.lockedHorizontal = true;
        setIsDragging(true);
      } else {
        return;
      }
    }

    setDragX(Math.max(0, inwardDelta));
  };

  const handleTouchEnd = () => {
    const state = swipeStartRef.current;
    if (!state.active) return;
    state.active = false;

    if (!state.lockedHorizontal) {
      setIsDragging(false);
      setDragX(0);
      return;
    }

    const elapsed = Math.max(1, performance.now() - state.time);
    const velocity = dragX / elapsed;

    if (dragX >= DISMISS_DISTANCE_PX || velocity >= DISMISS_VELOCITY_PX_MS) {
      triggerBackAction();
    } else {
      setIsDragging(false);
      setDragX(0);
    }
  };

  const handleSendOtp = () => {
    if (isBusy) return;

    if (!selectedChannel) {
      triggerHaptic(12);
      triggerToast("Pilih metode verifikasi terlebih dahulu.", "error");
      return;
    }

    triggerHaptic(10);
    setSendPhase("sending");

    sendTimerRef.current = window.setTimeout(() => {
      setSendPhase("sent");
      triggerHaptic([8, 30, 10]);
      triggerToast(
        selectedChannel === "email"
          ? `Kode OTP telah dikirim ke ${maskedEmail}.`
          : `Kode OTP telah dikirim ke ${maskedPhone}.`, "success" ); setSendPhase("idle"); }, 700); };  const pageStyle: CSSProperties = { ...MOBILE_SCALE_VARS, transform: dragX > 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
    opacity: dragX > 0 ? Math.max(0.65, 1 - dragX / 480) : 1,
    transition: isDragging
      ? "none"
      : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
  };

  const options: {
    id: OtpChannel;
    title: string;
    subtitle: string;
    icon: typeof EnvelopeSimple;
  }[] = [
    {
      id: "email",
      title: "Kirim OTP ke Email",
      subtitle: maskedEmail,
      icon: EnvelopeSimple,
    },
    {
      id: "whatsapp",
      title: "Kirim OTP ke WhatsApp",
      subtitle: maskedPhone,
      icon: WhatsappLogo,
    },
  ];

  return (
    <main
      style={pageStyle}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={`flex min-h-dvh w-full min-w-0 flex-col justify-between overflow-x-clip ${
        isDark ? "bg-[#121214]" : "bg-white"
      }`}
    >
      {/* Top Header Deep Maroon (#730217) */}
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
            onClick={triggerBackAction}
            disabled={isBusy}
            aria-label="Kembali"
            className="flex h-[calc(40*var(--u))] w-[calc(40*var(--u))] shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition-[transform,background-color,opacity] duration-260 ease-out active:scale-90 active:bg-white/15 disabled:opacity-50"
          >
            <ArrowLeft
              weight="regular"
              className="h-[calc(22*var(--u))] w-[calc(22*var(--u))]"
            />
          </button>

          <h1
            style={{ margin: 0 }}
            className="font-display text-[calc(19*var(--u))] font-bold leading-tight tracking-[-0.015em] text-white"
          >
            Lupa PIN
          </h1>
        </div>
      </header>

      {/* Konten Utama */}
      <div className="moku-fp-enter mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-[calc(16*var(--u))] pt-[calc(32*var(--u))] text-center">
        {/* Ikon Gembok Reset dalam Kotak Netral */}
        <div
          style={{
            width: "calc(62 * var(--u))",
            height: "calc(62 * var(--u))",
            marginBottom: "calc(18 * var(--u))",
          }}
          className={`flex items-center justify-center rounded-[calc(16*var(--u))] ${
            isDark
              ? "bg-[#1C1C1F] text-[#F2385A]"
              : "bg-[#F2F2F2] text-[#730217]"
          }`}
        >
          <svg
            viewBox="0 0 28 28"
            fill="none"
            className="h-[calc(30*var(--u))] w-[calc(30*var(--u))]"
            aria-hidden="true"
          >
            <path
              d="M9.5 12V9a4.5 4.5 0 0 1 9 0v3"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M18 22H8.5A2.5 2.5 0 0 1 6 19.5v-5A2.5 2.5 0 0 1 8.5 12h11a2.5 2.5 0 0 1 2.5 2.5v.8"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="13.5" cy="17" r="1.2" fill="currentColor" />
            <path
              d="M22.2 19.8a3.2 3.2 0 1 1-.6-3.1m0 0V14.8m0 1.9h-1.9"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Judul & Deskripsi */}
        <h2
          style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
          className={`font-display text-[calc(20*var(--u))] font-bold leading-tight tracking-[-0.015em] ${
            isDark ? "text-[#F2F2F2]" : "text-[#171717]"
          }`}
        >
          Atur Ulang PIN
        </h2>
        <p
          style={{ margin: 0, marginBottom: "calc(28 * var(--u))" }}
          className={`max-w-[82%] text-[calc(13*var(--u))] font-normal leading-[1.45] ${
            isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"
          }`}
        >
          Pilih metode verifikasi untuk mengatur ulang PIN Moku Anda.
        </p>

        {/* Daftar Opsi Verifikasi OTP */}
        <div
          role="radiogroup"
          aria-label="Metode verifikasi OTP"
          className="w-full space-y-[calc(12*var(--u))]"
        >
          {options.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedChannel === option.id;

            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(6);
                  setSelectedChannel(option.id);
                }}
                className={`flex w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] rounded-[calc(14*var(--u))] border px-[calc(14*var(--u))] py-[calc(13*var(--u))] text-left transition-[transform,border-color,background-color] duration-200 active:scale-[0.985] disabled:opacity-60 ${
                  isSelected
                    ? isDark
                      ? "border-[#BF0B2C] bg-[#241216]"
                      : "border-[#730217] bg-[#FDF6F7]"
                    : isDark
                      ? "border-[#2B2B30] bg-[#1C1C1F] active:bg-[#26262B]"
                      : "border-[#ECECF0] bg-white active:bg-[#F2F2F2]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-[calc(12*var(--u))]">
                  <span
                    className={`flex h-[calc(42*var(--u))] w-[calc(42*var(--u))] shrink-0 items-center justify-center rounded-[calc(11*var(--u))] ${
                      isDark
                        ? "bg-[#381018] text-[#F2385A]"
                        : "bg-[#FDF0F2] text-[#730217]"
                    }`}
                  >
                    <Icon
                      weight="regular"
                      className="h-[calc(22*var(--u))] w-[calc(22*var(--u))]"
                    />
                  </span>

                  <div className="min-w-0">
                    <p
                      style={{ margin: 0 }}
                      className={`truncate font-display text-[calc(14*var(--u))] font-bold leading-snug ${
                        isDark ? "text-[#F2F2F2]" : "text-[#171717]"
                      }`}
                    >
                      {option.title}
                    </p>
                    <p
                      style={{ margin: 0, marginTop: "calc(2 * var(--u))" }}
                      className={`truncate text-[calc(12.5*var(--u))] font-normal leading-snug ${
                        isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"
                      }`}
                    >
                      {option.subtitle}
                    </p>
                  </div>
                </div>

                {/* Radio Indicator */}
                <span
                  aria-hidden="true"
                  className={`flex h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 items-center justify-center rounded-full border-[1.8px] ${ isSelected ? isDark ? "border-[#F2385A]" : "border-[#730217]" : isDark ? "border-[#52525B]" : "border-[#B8B8C2]" }`} > {isSelected && ( <span className={`h-[calc(10*var(--u))] w-[calc(10*var(--u))] rounded-full ${
                        isDark ? "bg-[#F2385A]" : "bg-[#730217]"
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tombol Kirim Kode OTP di Bagian Bawah */}
      <div
        style={{
          paddingBottom: "calc(24 * var(--u) + env(safe-area-inset-bottom))",
        }}
        className="mx-auto w-full max-w-[680px] px-[calc(16*var(--u))] pt-[calc(16*var(--u))]"
      >
        <button
          type="button"
          onClick={handleSendOtp}
          disabled={isBusy}
          className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(15*var(--u))] font-semibold text-white transition-[transform,background-color,opacity] duration-240 ease-out active:scale-[0.985] disabled:cursor-not-allowed ${
            isBusy
              ? "bg-[#5B0112]"
              : isDark
                ? "bg-[#BF0B2C] hover:bg-[#A60926] active:bg-[#8E0720]"
                : "bg-[#730217] hover:bg-[#5E0213] active:bg-[#520110]"
          }`}
        >
          {isBusy ? (
            <>
              <CircleNotch
                weight="bold"
                className="moku-spin-slow h-[calc(18*var(--u))] w-[calc(18*var(--u))] text-white"
              />
              <span>Mengirim Kode OTP...</span>
            </>
          ) : (
            <span>Kirim Kode OTP</span>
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
            className={`fixed bottom-[calc(84px+env(safe-area-inset-bottom))] left-4 right-4 z-[9998] mx-auto flex max-w-[600px] items-center gap-[calc(12*var(--u))] rounded-[calc(12*var(--u))] bg-[#22252A] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-white shadow-[0_8px_22px_rgba(0,0,0,0.26)] ${
              isToastClosing
                ? "moku-toast-exit pointer-events-none"
                : "moku-toast-enter"
            }`}
          >
            {toast.tone === "error" ? (
              <WarningCircle
                weight="fill"
                className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 text-[#F2385A]"
              />
            ) : (
              <CheckCircle
                weight="fill"
                className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 text-[#22C55E]"
              />
            )}
            <span className="truncate text-[calc(12.5*var(--u))] font-medium text-white">
              {toast.message}
            </span>
          </div>,
          document.body
        )}

      <style>{`
        .moku-fp-enter {
          animation: moku-fp-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .moku-spin-slow {
          animation: moku-spin 950ms linear infinite;
        }
        .moku-toast-enter {
          animation: moku-toast-up 460ms cubic-bezier(0.25, 1, 0.5, 1) both;
        }
        .moku-toast-exit {
          animation: moku-toast-down 380ms cubic-bezier(0.25, 1, 0.5, 1) forwards;
        }
        @keyframes moku-fp-in {
          from {
            opacity: 0;
            transform: translate3d(0, 12px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes moku-spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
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
