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
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
      ? digits
      : `62${digits}`;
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
  const maskedPhone = maskPhone((profile as { phone?: string }).phone);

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
          : `Kode OTP telah dikirim ke ${maskedPhone}.`,
        "success"
      );
      setSendPhase("idle");
    }, 700);
  };

  const pageStyle: CSSProperties = {
    ...MOBILE_SCALE_VARS,
    transform: dragX > 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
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
            marginBottom: "calc(18 * var
