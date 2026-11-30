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

type OtpChannel = "email" | "whatsapp";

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
  return `+62 ${normalized.slice(2, 5)}-****-${normalized.slice(-4)}`;
}

export default function ForgotPinPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const profile = useAccountProfile();
  const ionRouter = useIonRouter();

  const [selectedChannel, setSelectedChannel] = useState<OtpChannel | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string; tone: "success" | "error" } | null>(null);
  const [isToastClosing, setIsToastClosing] = useState(false);

  const isNavigatingBackRef = useRef(false);
  const swipeRef = useRef({ x: 0, y: 0, time: 0, active: false, dir: 1 as 1 | -1, locked: false });
  const timersRef = useRef<number[]>([]);

  const isMobileView = !isReady || isMobile;
  const maskedEmail = maskEmail(profile.email);
  const maskedPhone = maskPhone((profile as { phone?: string }).phone);

  useEffect(() => {
    if (!isMobileView) return;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", "#730217"));
  }, [isMobileView]);

  useEffect(() => {
    return () => timersRef.current.forEach((id) => window.clearTimeout(id));
  }, []);

  const triggerToast = useCallback((message: string, tone: "success" | "error" = "success") => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIsToastClosing(false);
    setToast({ id: Date.now(), message, tone });
    timersRef.current.push(
      window.setTimeout(() => {
        setIsToastClosing(true);
        timersRef.current.push(
          window.setTimeout(() => {
            setToast(null);
            setIsToastClosing(false);
          }, 400)
        );
      }, 3000)
    );
  }, []);

  const triggerBack = useCallback(() => {
    if (isSending || isNavigatingBackRef.current) return;
    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    setIsDragging(false);
    setDragX(0);
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/profile/change-pin", "backward");
    }
  }, [ionRouter, isSending, navigateWithTransition]);

  useEffect(() => {
    const onBack = (ev: Event) => {
      const detail = (ev as CustomEvent<{ register?: (p: number, fn: () => void) => void }>).detail;
      detail?.register?.(100, triggerBack);
    };
    document.addEventListener("ionBackButton", onBack);
    return () => document.removeEventListener("ionBackButton", onBack);
  }, [triggerBack]);

  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (isSending || isNavigatingBackRef.current || e.touches.length !== 1) return;
    const t = e.touches[0];
    const fromLeft = t.clientX <= 40;
    const fromRight = t.clientX >= window.innerWidth - 40;
    if (!fromLeft && !fromRight) {
      swipeRef.current.active = false;
      return;
    }
    swipeRef.current = { x: t.clientX, y: t.clientY, time: performance.now(), active: true, dir: fromLeft ? 1 : -1, locked: false };
  };

  const onTouchMove = (e: TouchEvent<HTMLElement>) => {
    const s = swipeRef.current;
    if (!s.active || isSending || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    const inward = dx * s.dir;
    if (!s.locked) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
        s.active = false;
        setIsDragging(false);
        setDragX(0);
        return;
      }
      if (inward > 10) {
        s.locked = true;
        setIsDragging(true);
      } else return;
    }
    setDragX(Math.max(0, inward));
  };

  const onTouchEnd = () => {
    const s = swipeRef.current;
    if (!s.active) return;
    s.active = false;
    if (!s.locked) {
      setIsDragging(false);
      setDragX(0);
      return;
    }
    const velocity = dragX / Math.max(1, performance.now() - s.time);
    if (dragX >= 76 || velocity >= 0.35) {
      triggerBack();
    } else {
      setIsDragging(false);
      setDragX(0);
    }
  };

  const handleSendOtp = () => {
    if (isSending) return;
    if (!selectedChannel) {
      triggerHaptic(12);
      triggerToast("Pilih metode verifikasi terlebih dahulu.", "error");
      return;
    }
    triggerHaptic(10);
    setIsSending(true);
    const target = selectedChannel === "email" ? maskedEmail : maskedPhone;
    timersRef.current.push(
      window.setTimeout(() => {
        setIsSending(false);
        triggerHaptic([8, 30, 10]);
        navigateWithTransition(
          `/profile/verify-otp?channel=${selectedChannel}&target=${encodeURIComponent(target)}`,
          "forward"
        );
      }, 650)
    );
  };

  const options = [
    { id: "email" as OtpChannel, title: "Kirim OTP ke Email", subtitle: maskedEmail, icon: EnvelopeSimple },
    { id: "whatsapp" as OtpChannel, title: "Kirim OTP ke WhatsApp", subtitle: maskedPhone, icon: WhatsappLogo },
  ];

  return (
    <main
      style={{
        ...MOBILE_SCALE_VARS,
        transform: dragX > 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
        opacity: dragX > 0 ? Math.max(0.65, 1 - dragX / 480) : 1,
        transition: isDragging ? "none" : "transform 240ms cubic-bezier(0.22,1,0.36,1), opacity 240ms ease",
      }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      className={`flex min-h-dvh w-full min-w-0 flex-col justify-between overflow-x-clip ${isDark ? "bg-[#121214]" : "bg-white"}`}
    >
      <header className="sticky top-0 z-40 w-full bg-[#730217] text-white">
        <div
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 12 * var(--u))", paddingBottom: "calc(12 * var(--u))" }}
          className="mx-auto flex w-full max-w-[680px] items-center gap-[calc(8*var(--u))] px-[calc(12*var(--u))]"
        >
          <button
            type="button"
            onClick={triggerBack}
            disabled={isSending}
            aria-label="Kembali"
            className="flex h-[calc(40*var(--u))] w-[calc(40*var(--u))] shrink-0 cursor-pointer items-center justify-center rounded-full text-white active:scale-90 active:bg-white/15 disabled:opacity-50"
          >
            <ArrowLeft weight="regular" className="h-[calc(22*var(--u))] w-[calc(22*var(--u))]" />
          </button>
          <h1 style={{ margin: 0 }} className="font-display text-[calc(19*var(--u))] font-bold leading-tight tracking-[-0.015em] text-white">
            Lupa PIN
          </h1>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-[calc(16*var(--u))] pt-[calc(36*var(--u))] text-center">
        <div
          className={`mb-[calc(24*var(--u))] flex h-[calc(76*var(--u))] w-[calc(76*var(--u))] items-center justify-center rounded-[calc(20*var(--u))] ${
            isDark ? "bg-[#1C1C1F] text-[#F2385A]" : "bg-[#F2F2F2] text-[#730217]"
          }`}
        >
          <svg viewBox="0 0 28 28" fill="none" className="h-[calc(38*var(--u))] w-[calc(38*var(--u))]" aria-hidden="true">
            <path d="M9.5 12V9a4.5 4.5 0 0 1 9 0v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M18 22H8.5A2.5 2.5 0 0 1 6 19.5v-5A2.5 2.5 0 0 1 8.5 12h11a2.5 2.5 0 0 1 2.5 2.5v.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <circle cx="13.5" cy="17" r="1.2" fill="currentColor" />
            <path d="M22.2 19.8a3.2 3.2 0 1 1-.6-3.1m0 0V14.8m0 1.9h-1.9" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <h2 style={{ margin: 0 }} className={`mb-[calc(12*var(--u))] font-display text-[calc(20*var(--u))] font-bold leading-tight ${isDark ? "text-[#F2F2F2]" : "text-[#171717]"}`}>
          Atur Ulang PIN
        </h2>
        <p style={{ margin: 0 }} className={`mb-[calc(34*var(--u))] max-w-[84%] text-balance text-[calc(13.5*var(--u))] leading-[1.6] ${isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"}`}>
          Pilih metode verifikasi untuk mengatur ulang PIN MOKU Anda.
        </p>

        <div role="radiogroup" aria-label="Metode verifikasi OTP" className="w-full space-y-[calc(14*var(--u))]">
          {options.map(({ id, title, subtitle, icon: Icon }) => {
            const active = selectedChannel === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={isSending}
                onClick={() => {
                  triggerHaptic(6);
                  setSelectedChannel(id);
                }}
                className={`flex w-full cursor-pointer select-none items-center justify-between gap-[calc(12*var(--u))] rounded-[calc(14*var(--u))] border px-[calc(14*var(--u))] py-[calc(15*var(--u))] text-left active:scale-[0.985] disabled:opacity-60 ${
                  active
                    ? isDark
                      ? "border-[#BF0B2C] bg-[#241216]"
                      : "border-[#730217] bg-[#FDF6F7]"
                    : isDark
                      ? "border-[#2B2B30] bg-[#1C1C1F] active:bg-[#26262B]"
                      : "border-[#ECECF0] bg-white active:bg-[#F2F2F2]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-[calc(14*var(--u))]">
                  <span className={`flex h-[calc(46*var(--u))] w-[calc(46*var(--u))] shrink-0 items-center justify-center rounded-[calc(12*var(--u))] ${isDark ? "bg-[#381018] text-[#F2385A]" : "bg-[#FDF0F2] text-[#730217]"}`}>
                    <Icon weight="regular" className="h-[calc(24*var(--u))] w-[calc(24*var(--u))]" />
                  </span>
                  <div className="min-w-0">
                    <p style={{ margin: 0 }} className={`truncate font-display text-[calc(14.5*var(--u))] font-bold leading-snug ${isDark ? "text-[#F2F2F2]" : "text-[#171717]"}`}>
                      {title}
                    </p>
                    <p style={{ margin: 0 }} className={`mt-[calc(4*var(--u))] truncate text-[calc(12.5*var(--u))] leading-snug ${isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"}`}>
                      {subtitle}
                    </p>
                  </div>
                </div>
                <span className={`flex h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 items-center justify-center rounded-full border-[1.8px] ${active ? (isDark ? "border-[#F2385A]" : "border-[#730217]") : isDark ? "border-[#52525B]" : "border-[#B8B8C2]"}`}>
                  {active && <span className={`h-[calc(10*var(--u))] w-[calc(10*var(--u))] rounded-full ${isDark ? "bg-[#F2385A]" : "bg-[#730217]"}`} />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ paddingBottom: "calc(44 * var(--u) + env(safe-area-inset-bottom))" }} className="mx-auto w-full max-w-[680px] px-[calc(16*var(--u))] pt-[calc(16*var(--u))]">
        <button
          type="button"
          onClick={handleSendOtp}
          disabled={isSending}
          className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(15*var(--u))] font-semibold text-white active:scale-[0.985] disabled:cursor-not-allowed ${
            isSending ? "bg-[#5B0112]" : isDark ? "bg-[#BF0B2C] active:bg-[#8E0720]" : "bg-[#730217] active:bg-[#520110]"
          }`}
        >
          {isSending ? (
            <>
              <CircleNotch weight="bold" className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] animate-spin text-white" />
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
            className={`fixed bottom-[calc(104px+env(safe-area-inset-bottom))] left-4 right-4 z-[9998] mx-auto flex max-w-[600px] items-center gap-[calc(12*var(--u))] rounded-[calc(12*var(--u))] bg-[#22252A] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-white shadow-[0_8px_22px_rgba(0,0,0,0.26)] transition-opacity duration-300 ${
              isToastClosing ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
          >
            {toast.tone === "error" ? (
              <WarningCircle weight="fill" className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 text-[#F2385A]" />
            ) : (
              <CheckCircle weight="fill" className="h-[calc(20*var(--u))] w-[calc(20*var(--u))] shrink-0 text-[#22C55E]" />
            )}
            <span className="truncate text-[calc(12.5*var(--u))] font-medium text-white">{toast.message}</span>
          </div>,
          document.body
        )}
    </main>
  );
}
