import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";
import { useHistory, useLocation } from "react-router-dom";
import { useIonRouter } from "@ionic/react";
import {
  ArrowLeft,
  Backspace,
  CheckCircle,
  CircleNotch,
  DotsNine,
  Fingerprint,
  WarningCircle,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import { useAppTheme } from "@/lib/theme";
import { verifyBiometricFingerprint } from "@/lib/biometric-auth";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const PIN_LENGTH = 6;
const DEMO_CURRENT_PIN = "123456";
const EDGE_SWIPE_PX = 40;
const MAX_SWIPE_DRAG = 220;
const SWIPE_DAMPING = 180;
const DISMISS_DRAG_PX = 76;
const DISMISS_VELOCITY = 0.35;
const TOAST_VISIBLE_MS = 3000;
const TOAST_EXIT_MS = 400;
const TOAST_UNMOUNT_MS = TOAST_EXIT_MS + 40;

type PinMode = "change" | "reset";
type PinStep = "current" | "new" | "confirm";
type StepDirection = "forward" | "backward";
type SavePhase = "idle" | "saving" | "saved";

interface ChangePinPageProps {
  mode?: PinMode;
}

const STEP_COPY: Record<
  PinStep,
  { title: string; subtitle: string; buttonLabel: string }
> = {
  current: {
    title: "Masukkan PIN Saat Ini",
    subtitle: "Masukkan 6 digit PIN MOKU Anda untuk melanjutkan perubahan.",
    buttonLabel: "Lanjut",
  },
  new: {
    title: "Buat PIN Baru",
    subtitle: "Buat PIN 6 digit untuk keamanan akun MOKU Anda.",
    buttonLabel: "Lanjut",
  },
  confirm: {
    title: "Konfirmasi PIN Baru",
    subtitle: "Ulangi 6 digit PIN baru untuk memastikan kesesuaian.",
    buttonLabel: "Simpan PIN",
  },
};

const KEYPAD_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["", "0", "backspace"],
];

function blockContextMenu(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}

function triggerHaptic(duration: number | number[] = 6) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

export default function ChangePinPage({ mode }: ChangePinPageProps) {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const location = useLocation();
  const history = useHistory();
  const ionRouter = useIonRouter();

  const isResetMode =
    mode === "reset" ||
    location.pathname === "/profile/reset-pin" ||
    new URLSearchParams(location.search).get("mode") === "reset";

  const expectedPath =
    mode === "reset"
      ? "/profile/reset-pin"
      : mode === "change"
        ? "/profile/change-pin"
        : location.pathname;

  const isPageActive = location.pathname === expectedPath;

  const [step, setStep] = useState<PinStep>(isResetMode ? "new" : "current");
  const [stepDir, setStepDir] = useState<StepDirection>("forward");
  const [pin, setPin] = useState("");
  const [currentPinValue, setCurrentPinValue] = useState("");
  const [newPinValue, setNewPinValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const [savePhase, setSavePhase] = useState<SavePhase>("idle");
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const [isToastClosing, setIsToastClosing] = useState(false);

  const allowRouteExitRef = useRef(false);
  const isNavigatingBackRef = useRef(false);
  const swipeRef = useRef({
    x: 0,
    y: 0,
    time: 0,
    active: false,
    locked: false,
  });
  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);
  const actionTimersRef = useRef<number[]>([]);

  const isMobileView = !isReady || isMobile;
  const isBusy = savePhase !== "idle" || isBiometricLoading;
  const hasInternalPrevStep =
    step === "confirm" || (step === "new" && !isResetMode);

  useEffect(() => {
    if (!isPageActive) return;
    isNavigatingBackRef.current = false;
    allowRouteExitRef.current = false;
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
      actionTimersRef.current.forEach((id) => window.clearTimeout(id));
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

  const triggerErrorShake = useCallback((message: string) => {
    setError(message);
    triggerHaptic([12, 24, 12]);
    setIsShaking(false);
    window.requestAnimationFrame(() => {
      setIsShaking(true);
      actionTimersRef.current.push(
        window.setTimeout(() => setIsShaking(false), 480)
      );
    });
  }, []);

  const stepBackInternal = useCallback(() => {
    triggerHaptic(6);
    setIsDragging(false);
    setDragX(0);
    setStepDir("backward");
    setError(null);

    if (step === "confirm") {
      setStep("new");
      setPin(newPinValue);
      return;
    }

    if (step === "new" && !isResetMode) {
      setStep("current");
      setPin(currentPinValue);
    }
  }, [currentPinValue, isResetMode, newPinValue, step]);

  const navigateBackOneLevel = useCallback(() => {
    allowRouteExitRef.current = true;
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition(
        isResetMode ? "/profile/verify-otp" : "/profile",
        "backward"
      );
    }
  }, [ionRouter, isResetMode, navigateWithTransition]);

  const triggerBack = useCallback(() => {
    if (isBusy || isNavigatingBackRef.current) return;

    if (hasInternalPrevStep) {
      stepBackInternal();
      return;
    }

    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    setIsDragging(false);
    setDragX(0);
    navigateBackOneLevel();
  }, [hasInternalPrevStep, isBusy, navigateBackOneLevel, stepBackInternal]);

  useEffect(() => {
    if (!isPageActive || !hasInternalPrevStep) return;

    const unblock = history.block((_nextLocation, action) => {
      if (action === "POP" && !allowRouteExitRef.current) {
        stepBackInternal();
        return false;
      }
      return undefined;
    });

    return () => {
      unblock();
    };
  }, [hasInternalPrevStep, history, isPageActive, stepBackInternal]);

  useEffect(() => {
    if (!isPageActive || !hasInternalPrevStep) return;

    const blockIonicSwipe = (ev: Event) => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    };

    document.addEventListener("ionSwipeBackStart", blockIonicSwipe, true);
    return () => {
      document.removeEventListener("ionSwipeBackStart", blockIonicSwipe, true);
    };
  }, [hasInternalPrevStep, isPageActive]);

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

  const handleKeyPress = useCallback(
    (key: string) => {
      if (isBusy) return;
      if (key === "backspace") {
        if (!pin.length) return;
        triggerHaptic(4);
        setError(null);
        setPin((prev) => prev.slice(0, -1));
        return;
      }
      if (pin.length >= PIN_LENGTH) return;
      triggerHaptic(5);
      setError(null);
      setPin((prev) => prev + key);
    },
    [isBusy, pin.length]
  );

  useEffect(() => {
    if (!isPageActive) return;

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (isBusy) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleKeyPress(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKeyPress("backspace");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKeyPress, isBusy, isPageActive]);

  const handleBiometricVerify = async () => {
    if (isBusy || step !== "current") return;
    triggerHaptic(7);
    setError(null);
    setIsBiometricLoading(true);

    const result = await verifyBiometricFingerprint();
    setIsBiometricLoading(false);

    if (!result.ok) {
      triggerErrorShake(
        result.message || "Verifikasi fingerprint gagal. Masukkan PIN MOKU."
      );
      return;
    }

    triggerHaptic([8, 24, 8]);
    setCurrentPinValue(DEMO_CURRENT_PIN);
    setPin("");
    setError(null);
    setStepDir("forward");
    setStep("new");
    triggerToast("Fingerprint terverifikasi.", "success");
  };

  const handleContinue = () => {
    if (isBusy || pin.length < PIN_LENGTH) return;

    if (step === "current") {
      if (pin !== DEMO_CURRENT_PIN) {
        triggerErrorShake(
          `PIN saat ini tidak sesuai (gunakan ${DEMO_CURRENT_PIN}).`
        );
        return;
      }
      triggerHaptic(8);
      setCurrentPinValue(pin);
      setPin("");
      setError(null);
      setStepDir("forward");
      setStep("new");
      return;
    }

    if (step === "new") {
      if (!isResetMode && pin === currentPinValue) {
        triggerErrorShake("PIN baru tidak boleh sama dengan PIN saat ini.");
        return;
      }
      triggerHaptic(8);
      setNewPinValue(pin);
      setPin("");
      setError(null);
      setStepDir("forward");
      setStep("confirm");
      return;
    }

    if (step === "confirm") {
      if (pin !== newPinValue) {
        triggerErrorShake("Konfirmasi PIN baru tidak cocok.");
        return;
      }
      triggerHaptic(10);
      setSavePhase("saving");
      actionTimersRef.current.push(
        window.setTimeout(() => {
          setSavePhase("saved");
          triggerHaptic([8, 30, 10]);
          triggerToast(
            isResetMode
              ? "PIN baru MOKU berhasil dibuat."
              : "PIN MOKU berhasil diperbarui.",
            "success"
          );
          actionTimersRef.current.push(
            window.setTimeout(() => {
              allowRouteExitRef.current = true;
              navigateWithTransition("/profile", "backward");
            }, 640)
          );
        }, 640)
      );
    }
  };

  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (!hasInternalPrevStep || isBusy || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX > EDGE_SWIPE_PX) {
      swipeRef.current.active = false;
      return;
    }
    swipeRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: performance.now(),
      active: true,
      locked: false,
    };
  };

  const onTouchMove = (e: TouchEvent<HTMLElement>) => {
    const s = swipeRef.current;
    if (!hasInternalPrevStep || !s.active || isBusy || e.touches.length !== 1) {
      return;
    }
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.locked) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
        s.active = false;
        setIsDragging(false);
        setDragX(0);
        return;
      }
      if (dx > 10) {
        s.locked = true;
        setIsDragging(true);
      } else {
        return;
      }
    }
    const clamped = Math.max(0, dx);
    const damped = MAX_SWIPE_DRAG * (1 - Math.exp(-clamped / SWIPE_DAMPING));
    setDragX(damped);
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
    if (dragX >= DISMISS_DRAG_PX || velocity >= DISMISS_VELOCITY) {
      stepBackInternal();
    } else {
      setIsDragging(false);
      setDragX(0);
    }
  };

  const activeCopy = STEP_COPY[step];
  const isComplete = pin.length === PIN_LENGTH;
  const gridDivider = isDark ? "border-[#2A2A2F]" : "border-[#EFEFF2]";

  return (
    <main
      onContextMenu={blockContextMenu}
      style={{
        ...MOBILE_SCALE_VARS,
        transform: dragX > 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
        opacity: dragX > 0 ? Math.max(0.7, 1 - dragX / 520) : 1,
        transition: isDragging
          ? "none"
          : "transform 400ms cubic-bezier(0.22, 1, 0.36, 1), opacity 400ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      className={`flex min-h-dvh w-full min-w-0 select-none flex-col justify-between overflow-x-clip [-webkit-touch-callout:none] [-webkit-user-select:none] ${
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
            disabled={isBusy}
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
            {isResetMode ? "Buat PIN Baru" : "Ubah PIN"}
          </h1>
        </div>
      </header>

      {/* Konten Utama */}
      <div
        key={step}
        className={`${
          stepDir === "backward" ? "moku-step-back" : "moku-step-enter"
        } mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-[calc(20*var(--u))] pb-[calc(16*var(--u))] pt-[calc(30*var(--u))] text-center`}
      >
        {/* Ikon PIN */}
        <div
          className={`mb-[calc(20*var(--u))] flex h-[calc(72*var(--u))] w-[calc(72*var(--u))] items-center justify-center rounded-[calc(20*var(--u))] ${
            isDark
              ? "bg-[#1C1C1F] text-[#F2385A]"
              : "bg-[#F2F2F2] text-[#730217]"
          }`}
        >
          <DotsNine
            weight="regular"
            className="h-[calc(38*var(--u))] w-[calc(38*var(--u))]"
          />
        </div>

        <h2
          style={{
            margin: "0 0 calc(10 * var(--u)) 0",
            fontSize: "calc(20 * var(--u))",
          }}
          className={`font-display font-bold leading-tight ${
            isDark ? "text-[#F2F2F2]" : "text-[#171717]"
          }`}
        >
          {activeCopy.title}
        </h2>
        <p
          style={{
            margin: "0 0 calc(32 * var(--u)) 0",
            fontSize: "calc(14 * var(--u))",
          }}
          className={`max-w-[84%] text-balance leading-[1.6] ${
            isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"
          }`}
        >
          {activeCopy.subtitle}
        </p>

        {/* Single Wide PIN Container */}
        <div
          className={`flex h-[calc(54*var(--u))] w-full items-center justify-center rounded-[calc(14*var(--u))] border-[1.2px] px-[calc(20*var(--u))] ${
            isShaking ? "moku-pin-shake" : ""
          } ${
            error
              ? isDark
                ? "border-[#BF0B2C] bg-[#2A1419]"
                : "border-[#BF0B2C] bg-[#FFF5F6]"
              : isDark
                ? "border-[#BF0B2C]/75 bg-[#1C1C1F]"
                : "border-[#730217]/75 bg-[#F2F2F2]"
          }`}
        >
          <div className="flex items-center justify-center gap-[calc(20*var(--u))]">
            {Array.from({ length: PIN_LENGTH }).map((_, idx) => {
              const isFilled = idx < pin.length;
              const isActive = idx === pin.length && !isBusy;
              return (
                <div
                  key={idx}
                  className="flex h-[calc(24*var(--u))] w-[calc(12*var(--u))] items-center justify-center"
                >
                  {isFilled ? (
                    <span
                      className={`moku-pin-dot h-[calc(11*var(--u))] w-[calc(11*var(--u))] rounded-full ${
                        isDark ? "bg-[#F2385A]" : "bg-[#730217]"
                      }`}
                    />
                  ) : isActive ? (
                    <span
                      aria-hidden="true"
                      className={`moku-pin-caret h-[calc(24*var(--u))] w-[2.2px] rounded-full ${
                        isDark ? "bg-[#F2385A]" : "bg-[#730217]"
                      }`}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`h-[calc(7.5*var(--u))] w-[calc(7.5*var(--u))] rounded-full ${
                        isDark ? "bg-[#3F3F46]" : "bg-[#D4D4DC]"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            style={{
              margin: "calc(12 * var(--u)) 0 0 0",
              fontSize: "calc(12.5 * var(--u))",
            }}
            className={`moku-feedback-enter flex items-center justify-center gap-[calc(5*var(--u))] font-medium ${
              isDark ? "text-[#F2385A]" : "text-[#BF0B2C]"
            }`}
          >
            <WarningCircle
              weight="fill"
              className="h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0"
            />
            <span>{error}</span>
          </p>
        )}

        {/* Area Bawah menempel di atas Keypad */}
        <div className="mt-auto flex w-full flex-col items-center pt-[calc(20*var(--u))]">
          {step === "current" && !isResetMode && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleBiometricVerify}
                style={{ fontSize: "calc(13.5 * var(--u))" }}
                className={`mb-[calc(12*var(--u))] flex min-h-[calc(42*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] border-[1.2px] px-[calc(14*var(--u))] py-[calc(8*var(--u))] font-display font-semibold transition-[transform,background-color,border-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 ${
                  isDark
                    ? "border-[#BF0B2C]/60 bg-[#1C1C1F] text-[#F2F2F2] active:bg-[#26262B]"
                    : "border-[#730217]/30 bg-[#F2F2F2] text-[#730217] active:bg-[#EAEAEF]"
                }`}
              >
                {isBiometricLoading ? (
                  <>
                    <CircleNotch
                      weight="bold"
                      className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] animate-spin"
                    />
                    <span>Memindai fingerprint...</span>
                  </>
                ) : (
                  <>
                    <Fingerprint
                      weight="regular"
                      className="h-[calc(20*var(--u))] w-[calc(20*var(--u))]"
                    />
                    <span>Verifikasi dengan Fingerprint</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic(6);
                  navigateWithTransition("/profile/forgot-pin", "forward");
                }}
                style={{ fontSize: "calc(14 * var(--u))" }}
                className={`mb-[calc(14*var(--u))] cursor-pointer font-semibold transition-[transform,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 active:opacity-70 disabled:opacity-50 ${
                  isDark ? "text-[#F2385A]" : "text-[#BF0B2C]"
                }`}
              >
                Lupa PIN?
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleContinue}
            disabled={isBusy || !isComplete}
            style={{ fontSize: "calc(15.5 * var(--u))" }}
            className={`flex min-h-[calc(50*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display font-semibold text-white transition-[transform,background-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:cursor-not-allowed ${
              savePhase === "saved"
                ? "bg-[#15803D]"
                : savePhase === "saving"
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
              <span className="moku-saved-pop inline-flex items-center gap-[calc(8*var(--u))]">
                <CheckCircle
                  weight="fill"
                  className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] text-white"
                />
                <span>Tersimpan</span>
              </span>
            )}
            {savePhase === "idle" && <span>{activeCopy.buttonLabel}</span>}
          </button>
        </div>
      </div>

      {/* Flat Grid Numeric Keypad */}
      <section
        aria-label="Keypad Numerik"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        className={`w-full border-t ${gridDivider} ${
          isDark ? "bg-[#121214]" : "bg-white"
        }`}
      >
        <div className="mx-auto grid w-full max-w-[680px] grid-cols-3">
          {KEYPAD_ROWS.flat().map((key, index) => {
            const isRightCol = (index + 1) % 3 === 0;
            const isLastRow = index >= 9;
            const borders = `${!isRightCol ? `border-r ${gridDivider}` : ""} ${
              !isLastRow ? `border-b ${gridDivider}` : ""
            }`;

            if (key === "") {
              return (
                <div
                  key={`empty-${index}`}
                  aria-hidden="true"
                  className={`h-[calc(62*var(--u))] ${borders}`}
                />
              );
            }

            if (key === "backspace") {
              return (
                <button
                  key="backspace"
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleKeyPress("backspace")}
                  aria-label="Hapus digit"
                  className={`flex h-[calc(62*var(--u))] cursor-pointer select-none items-center justify-center transition-[transform,background-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 disabled:opacity-50 ${borders} ${
                    isDark
                      ? "text-[#F2F2F2] active:bg-[#26262B]"
                      : "text-[#171717] active:bg-[#F2F2F2]"
                  }`}
                >
                  <Backspace
                    weight="regular"
                    className="h-[calc(26*var(--u))] w-[calc(26*var(--u))]"
                  />
                </button>
              );
            }

            return (
              <button
                key={key}
                type="button"
                disabled={isBusy}
                onClick={() => handleKeyPress(key)}
                style={{ fontSize: "calc(26 * var(--u))" }}
                className={`flex h-[calc(62*var(--u))] cursor-pointer select-none items-center justify-center font-display font-medium transition-[transform,background-color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 disabled:opacity-50 ${borders} ${
                  isDark
                    ? "text-[#F2F2F2] active:bg-[#26262B]"
                    : "text-[#171717] active:bg-[#F2F2F2]"
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>
      </section>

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
        .moku-step-enter { animation: moku-step-in 480ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-step-back { animation: moku-step-in-back 480ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-pin-dot { animation: moku-dot-pop 260ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-pin-caret { animation: moku-pin-blink 1s step-end infinite; }
        .moku-pin-shake { animation: moku-pin-box-shake 480ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .moku-feedback-enter { animation: moku-fade-slide 480ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-saved-pop { animation: moku-saved-in 480ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-toast-enter { animation: moku-toast-up 420ms cubic-bezier(0.16, 1, 0.3, 1) both; }
        .moku-toast-exit { animation: moku-toast-down 400ms cubic-bezier(0.32, 0.72, 0, 1) forwards; }
        @keyframes moku-step-in {
          from { opacity: 0; transform: translate3d(18px, 0, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes moku-step-in-back {
          from { opacity: 0; transform: translate3d(-18px, 0, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes moku-dot-pop {
          from { opacity: 0; transform: scale(0.45); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes moku-pin-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
        @keyframes moku-pin-box-shake {
          0%, 100% { transform: translate3d(0, 0, 0); }
          20% { transform: translate3d(-6px, 0, 0); }
          40% { transform: translate3d(6px, 0, 0); }
          60% { transform: translate3d(-4px, 0, 0); }
          80% { transform: translate3d(4px, 0, 0); }
        }
        @keyframes moku-fade-slide {
          from { opacity: 0; transform: translate3d(0, -6px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes moku-saved-in {
          from { opacity: 0; transform: scale(0.92); }
          to { opacity: 1; transform: scale(1); }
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
          .moku-step-enter,
          .moku-step-back,
          .moku-pin-dot,
          .moku-pin-caret,
          .moku-pin-shake,
          .moku-feedback-enter,
          .moku-saved-pop,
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
