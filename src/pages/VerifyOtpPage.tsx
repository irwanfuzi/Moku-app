import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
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
import { useAppTheme } from "@/lib/theme";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const OTP_LENGTH = 6;
const DEMO_OTP = "123456";
const RESEND_SECONDS = 30;
const SUCCESS_ILLUSTRATION = "/images/moku/illustrations/otp-verified.png";

function triggerHaptic(duration: number | number[] = 6) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

export default function VerifyOtpPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const location = useLocation();
  const ionRouter = useIonRouter();

  const params = new URLSearchParams(location.search);
  const channel = params.get("channel") === "whatsapp" ? "whatsapp" : "email";
  const target =
    params.get("target") ||
    (channel === "whatsapp" ? "+62 812-****-1234" : "irwanfuzi***@gmail.com");

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [activeIndex, setActiveIndex] = useState(0);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const [isToastClosing, setIsToastClosing] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isNavigatingBackRef = useRef(false);
  const swipeRef = useRef({ x: 0, y: 0, time: 0, active: false, dir: 1 as 1 | -1, locked: false });
  const timersRef = useRef<number[]>([]);

  const isMobileView = !isReady || isMobile;
  const otpValue = digits.join("");
  const isComplete = otpValue.length === OTP_LENGTH;

  useEffect(() => {
    if (!isMobileView) return;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", "#730217"));
  }, [isMobileView]);

  useEffect(() => {
    if (isVerified) return;
    const t = window.setTimeout(() => inputRefs.current[0]?.focus(), 320);
    return () => window.clearTimeout(t);
  }, [isVerified]);

  useEffect(() => {
    if (countdown <= 0 || isVerified) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdown, isVerified]);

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
          }, 380)
        );
      }, 3000)
    );
  }, []);

  const triggerBack = useCallback(() => {
    if (isVerifying || isNavigatingBackRef.current) return;
    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    setIsDragging(false);
    setDragX(0);
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/profile/forgot-pin", "backward");
    }
  }, [ionRouter, isVerifying, navigateWithTransition]);

  useEffect(() => {
    const onBack = (ev: Event) => {
      const detail = (ev as CustomEvent<{ register?: (p: number, fn: () => void) => void }>).detail;
      detail?.register?.(100, triggerBack);
    };
    document.addEventListener("ionBackButton", onBack);
    return () => document.removeEventListener("ionBackButton", onBack);
  }, [triggerBack]);

  const handleDigitChange = (index: number, raw: string) => {
    if (isVerifying) return;
    const clean = raw.replace(/\D/g, "");
    setError(null);
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }
    const next = [...digits];
    let cursor = index;
    for (const ch of clean) {
      if (cursor >= OTP_LENGTH) break;
      next[cursor] = ch;
      cursor++;
    }
    setDigits(next);
    triggerHaptic(5);
    const nextFocus = Math.min(cursor, OTP_LENGTH - 1);
    setActiveIndex(nextFocus);
    inputRefs.current[nextFocus]?.focus();
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      const prev = index - 1;
      const next = [...digits];
      next[prev] = "";
      setDigits(next);
      setActiveIndex(prev);
      inputRefs.current[prev]?.focus();
      e.preventDefault();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill("");
    pasted.split("").forEach((ch, idx) => {
      next[idx] = ch;
    });
    setDigits(next);
    setError(null);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    setActiveIndex(focusIdx);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleResend = () => {
    if (countdown > 0 || isVerifying) return;
    triggerHaptic(8);
    setCountdown(RESEND_SECONDS);
    setDigits(Array(OTP_LENGTH).fill(""));
    setError(null);
    setActiveIndex(0);
    inputRefs.current[0]?.focus();
    triggerToast(`Kode OTP baru telah dikirim ke ${target}.`, "success");
  };

  const handleVerify = () => {
    if (isVerifying || !isComplete) return;
    if (otpValue !== DEMO_OTP) {
      triggerHaptic([12, 24, 12]);
      setError(`Kode OTP tidak valid (gunakan ${DEMO_OTP}).`);
      return;
    }
    triggerHaptic(10);
    setIsVerifying(true);
    timersRef.current.push(
      window.setTimeout(() => {
        setIsVerifying(false);
        setIsVerified(true);
        triggerHaptic([8, 30, 10]);
      }, 650)
    );
  };

  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (isVerifying || isNavigatingBackRef.current || e.touches.length !== 1) return;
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
    if (!s.active || isVerifying || e.touches.length !== 1) return;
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
      {/* Top Header Deep Maroon (#730217) */}
      <header className="sticky top-0 z-40 w-full bg-[#730217] text-white">
        <div
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 12 * var(--u))", paddingBottom: "calc(12 * var(--u))" }}
          className="mx-auto flex w-full max-w-[680px] items-center gap-[calc(8*var(--u))] px-[calc(12*var(--u))]"
        >
          <button
            type="button"
            onClick={triggerBack}
            disabled={isVerifying}
            aria-label="Kembali"
            className="flex h-[calc(40*var(--u))] w-[calc(40*var(--u))] shrink-0 cursor-pointer items-center justify-center rounded-full text-white active:scale-90 active:bg-white/15 disabled:opacity-50"
          >
            <ArrowLeft weight="regular" className="h-[calc(22*var(--u))] w-[calc(22*var(--u))]" />
          </button>
          <h1 style={{ margin: 0 }} className="font-display text-[calc(19*var(--u))] font-bold leading-tight tracking-[-0.015em] text-white">
            Verifikasi OTP
          </h1>
        </div>
      </header>

      {isVerified ? (
        <>
          {/* Tampilan Verifikasi Berhasil */}
          <div className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-[calc(24*var(--u))] pt-[calc(36*var(--u))] text-center">
            <div className="mb-[calc(20*var(--u))] flex h-[calc(152*var(--u))] w-[calc(210*var(--u))] items-center justify-center">
              {!imgError ? (
                <img
                  src={SUCCESS_ILLUSTRATION}
                  alt="Verifikasi Berhasil"
                  onError={() => setImgError(true)}
                  draggable={false}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className={`flex h-[calc(88*var(--u))] w-[calc(88*var(--u))] items-center justify-center rounded-full ${isDark ? "bg-[#143322]" : "bg-[#E2F7E9]"}`}>
                  <CheckCircle weight="fill" className="h-[calc(52*var(--u))] w-[calc(52*var(--u))] text-[#22C55E]" />
                </div>
              )}
            </div>

            <h2 style={{ margin: 0 }} className={`mb-[calc(10*var(--u))] font-display text-[calc(22*var(--u))] font-bold leading-tight tracking-[-0.015em] ${isDark ? "text-[#F2F2F2]" : "text-[#171717]"}`}>
              Verifikasi Berhasil
            </h2>
            <p style={{ margin: 0 }} className={`max-w-[86%] text-[calc(13.5*var(--u))] leading-[1.5] ${isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"}`}>
              Kode OTP telah berhasil diverifikasi. Silakan buat PIN baru untuk melanjutkan.
            </p>
          </div>

          <div
            style={{ paddingBottom: "calc(24 * var(--u) + env(safe-area-inset-bottom))" }}
            className="mx-auto w-full max-w-[680px] px-[calc(16*var(--u))] pt-[calc(16*var(--u))]"
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                navigateWithTransition("/profile/change-pin?mode=reset", "forward");
              }}
              className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-center rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(15*var(--u))] font-semibold text-white active:scale-[0.985] ${
                isDark ? "bg-[#BF0B2C] active:bg-[#8E0720]" : "bg-[#730217] active:bg-[#520110]"
              }`}
            >
              Buat PIN Baru
            </button>
          </div>
        </>
      ) : (
        <>
          {/* Tampilan Input OTP */}
          <div className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-[calc(20*var(--u))] pt-[calc(32*var(--u))] text-center">
            <div
              className={`relative mb-[calc(18*var(--u))] flex h-[calc(62*var(--u))] w-[calc(62*var(--u))] items-center justify-center rounded-[calc(16*var(--u))] ${
                isDark ? "bg-[#381018] text-[#F2385A]" : "bg-[#FDF0F2] text-[#730217]"
              }`}
            >
              {channel === "whatsapp" ? (
                <WhatsappLogo weight="regular" className="h-[calc(30*var(--u))] w-[calc(30*var(--u))]" />
              ) : (
                <EnvelopeSimple weight="regular" className="h-[calc(30*var(--u))] w-[calc(30*var(--u))]" />
              )}
              <CheckCircle
                weight="fill"
                className={`absolute bottom-[calc(11*var(--u))] right-[calc(10*var(--u))] h-[calc(18*var(--u))] w-[calc(18*var(--u))] rounded-full ${
                  isDark ? "bg-[#381018] text-[#F2385A]" : "bg-[#FDF0F2] text-[#730217]"
                }`}
              />
            </div>

            <h2 style={{ margin: 0 }} className={`mb-[calc(8*var(--u))] font-display text-[calc(20*var(--u))] font-bold leading-tight ${isDark ? "text-[#F2F2F2]" : "text-[#171717]"}`}>
              Kode OTP Telah Dikirim
            </h2>
            <p style={{ margin: 0 }} className={`mb-[calc(28*var(--u))] max-w-[88%] text-[calc(13*var(--u))] leading-[1.5] ${isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"}`}>
              Masukkan 6 digit kode OTP yang telah dikirim ke {channel === "whatsapp" ? "WhatsApp" : "email"}{" "}
              <strong className={isDark ? "font-bold text-[#F2F2F2]" : "font-bold text-[#171717]"}>{target}</strong>.
            </p>

            <div className="grid w-full max-w-[380px] grid-cols-6 gap-[calc(8*var(--u))]">
              {digits.map((digit, idx) => {
                const isActive = activeIndex === idx;
                return (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? "one-time-code" : "off"}
                    maxLength={1}
                    value={digit}
                    disabled={isVerifying}
                    aria-label={`Digit OTP ${idx + 1}`}
                    onFocus={() => setActiveIndex(idx)}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={handlePaste}
                    className={`h-[calc(52*var(--u))] w-full rounded-[calc(12*var(--u))] border-[1.3px] text-center font-display text-[calc(20*var(--u))] font-bold !outline-none focus:outline-none ${
                      error
                        ? isDark
                          ? "border-[#F2385A] bg-[#2A1419] text-[#F2F2F2]"
                          : "border-[#BF0B2C] bg-[#FFF5F6] text-[#171717]"
                        : isActive
                          ? isDark
                            ? "border-[#F2385A] bg-[#1C1C1F] text-[#F2F2F2] caret-[#F2385A]"
                            : "border-[#730217] bg-[#F2F2F2] text-[#171717] caret-[#730217]"
                          : isDark
                            ? "border-[#BF0B2C]/55 bg-[#1C1C1F] text-[#F2F2F2]"
                            : "border-[#730217]/55 bg-[#F2F2F2] text-[#171717]"
                    }`}
                  />
                );
              })}
            </div>

            {error && (
              <p role="alert" style={{ margin: 0, marginTop: "calc(12 * var(--u))" }} className={`flex items-center justify-center gap-[calc(5*var(--u))] text-[calc(12*var(--u))] font-medium ${isDark ? "text-[#F2385A]" : "text-[#BF0B2C]"}`}>
                <WarningCircle weight="fill" className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0" />
                <span>{error}</span>
              </p>
            )}
          </div>

          <div
            style={{ paddingBottom: "calc(24 * var(--u) + env(safe-area-inset-bottom))" }}
            className="mx-auto flex w-full max-w-[680px] flex-col items-center px-[calc(16*var(--u))] pt-[calc(16*var(--u))]"
          >
            <p style={{ margin: 0, marginBottom: "calc(16 * var(--u))" }} className={`text-[calc(12.5*var(--u))] ${isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"}`}>
              Belum menerima kode?{" "}
              <button
                type="button"
                onClick={handleResend}
                disabled={countdown > 0 || isVerifying}
                className={`cursor-pointer font-bold disabled:cursor-default ${isDark ? "text-[#F2385A]" : "text-[#730217]"} ${countdown > 0 ? "opacity-85" : "active:opacity-70"}`}
              >
                {countdown > 0 ? `Kirim ulang (${countdown} Detik)` : "Kirim ulang"}
              </button>
            </p>

            <button
              type="button"
              onClick={handleVerify}
              disabled={isVerifying || !isComplete}
              className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(15*var(--u))] font-semibold text-white active:scale-[0.985] disabled:cursor-not-allowed ${
                isVerifying
                  ? "bg-[#5B0112]"
                  : isComplete
                    ? isDark
                      ? "bg-[#BF0B2C] active:bg-[#8E0720]"
                      : "bg-[#730217] active:bg-[#520110]"
                    : isDark
                      ? "bg-[#BF0B2C]/35"
                      : "bg-[#730217]/40"
              }`}
            >
              {isVerifying ? (
                <>
                  <CircleNotch weight="bold" className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] animate-spin text-white" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <span>Verifikasi</span>
              )}
            </button>
          </div>
        </>
      )}

      {toast &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            key={toast.id}
            style={MOBILE_SCALE_VARS}
            role="status"
            aria-live="polite"
            className={`fixed bottom-[calc(84px+env(safe-area-inset-bottom))] left-4 right-4 z-[9998] mx-auto flex max-w-[600px] items-center gap-[calc(12*var(--u))] rounded-[calc(12*var(--u))] bg-[#22252A] px-[calc(16*var(--u))] py-[calc(12*var(--u))] text-white shadow-[0_8px_22px_rgba(0,0,0,0.26)] transition-opacity duration-300 ${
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
