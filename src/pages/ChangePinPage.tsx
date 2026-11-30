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
  Backspace,
  CheckCircle,
  CircleNotch,
  LockKey,
  WarningCircle,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import { useAppTheme } from "@/lib/theme";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const EDGE_SWIPE_ZONE_PX = 40;
const DISMISS_DISTANCE_PX = 76;
const DISMISS_VELOCITY_PX_MS = 0.35;

const PIN_LENGTH = 6;
const DEMO_CURRENT_PIN = "123456";
const SHAKE_DURATION_MS = 460;
const SNACKBAR_VISIBLE_MS = 3200;
const SNACKBAR_EXIT_MS = 420;

type PinStep = "current" | "new" | "confirm";
type SavePhase = "idle" | "saving" | "saved";

const STEP_COPY: Record<
  PinStep,
  { title: string; subtitle: string; buttonLabel: string }
> = {
  current: {
    title: "Masukkan PIN Saat Ini",
    subtitle: "Masukkan 6 digit PIN untuk melanjutkan perubahan PIN.",
    buttonLabel: "Lanjutkan",
  },
  new: {
    title: "Buat PIN Baru",
    subtitle: "Masukkan 6 digit PIN baru untuk keamanan akun Anda.",
    buttonLabel: "Lanjutkan",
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

function triggerHaptic(duration: number | number[] = 6) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

export default function ChangePinPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const ionRouter = useIonRouter();

  const [step, setStep] = useState<PinStep>("current");
  const [pin, setPin] = useState("");
  const [currentPinValue, setCurrentPinValue] = useState("");
  const [newPinValue, setNewPinValue] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [savePhase, setSavePhase] = useState<SavePhase>("idle");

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

  const shakeTimerRef = useRef<number | null>(null);
  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);

  const isMobileView = !isReady || isMobile;
  const isBusy = savePhase !== "idle";

  useEffect(() => {
    if (!isMobileView) return;
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => meta.setAttribute("content", "#730217"));
  }, [isMobileView]);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      if (toastAutoRef.current !== null) {
        window.clearTimeout(toastAutoRef.current);
      }
      if (toastExitRef.current !== null) {
        window.clearTimeout(toastExitRef.current);
      }
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      if (doneTimerRef.current !== null) {
        window.clearTimeout(doneTimerRef.current);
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

  const triggerErrorShake = useCallback((message: string) => {
    setError(message);
    triggerHaptic([12, 24, 12]);
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    setIsShaking(false);
    window.requestAnimationFrame(() => {
      setIsShaking(true);
      shakeTimerRef.current = window.setTimeout(() => {
        setIsShaking(false);
        shakeTimerRef.current = null;
      }, SHAKE_DURATION_MS);
    });
  }, []);

  const navigateBackSmooth = useCallback(() => {
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/profile", "backward");
    }
  }, [ionRouter, navigateWithTransition]);

  const triggerBackAction = useCallback(() => {
    if (isBusy || isNavigatingBackRef.current) return;

    if (step === "confirm") {
      triggerHaptic(6);
      setStep("new");
      setPin(newPinValue);
      setError(null);
      return;
    }

    if (step === "new") {
      triggerHaptic(6);
      setStep("current");
      setPin(currentPinValue);
      setError(null);
      return;
    }

    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    setIsDragging(false);
    setDragX(0);
    navigateBackSmooth();
  }, [currentPinValue, isBusy, navigateBackSmooth, newPinValue, step]);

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
    const handlePhysicalKeyDown = (e: globalThis.KeyboardEvent) => {
      if (isBusy) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleKeyPress(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKeyPress("backspace");
      }
    };

    window.addEventListener("keydown", handlePhysicalKeyDown);
    return () => {
      window.removeEventListener("keydown", handlePhysicalKeyDown);
    };
  }, [handleKeyPress, isBusy]);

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
      setStep("new");
      return;
    }

    if (step === "new") {
      if (pin === currentPinValue) {
        triggerErrorShake("PIN baru tidak boleh sama dengan PIN saat ini.");
        return;
      }
      triggerHaptic(8);
      setNewPinValue(pin);
      setPin("");
      setError(null);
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

      saveTimerRef.current = window.setTimeout(() => {
        setSavePhase("saved");
        triggerHaptic([8, 30, 10]);
        triggerToast("PIN berhasil diperbarui.", "success");

        doneTimerRef.current = window.setTimeout(() => {
          navigateBackSmooth();
        }, 650);
      }, 650);
    }
  };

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

  const pageStyle: CSSProperties = {
    ...MOBILE_SCALE_VARS,
    transform: dragX > 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
    opacity: dragX > 0 ? Math.max(0.65, 1 - dragX / 480) : 1,
    transition: isDragging
      ? "none"
      : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
  };

  const activeCopy = STEP_COPY[step];
  const isComplete = pin.length === PIN_LENGTH;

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
            Ubah PIN
          </h1>
        </div>
      </header>

      {/* Konten Utama */}
      <div
        key={step}
        className="moku-pin-enter mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-[calc(20*var(--u))] pt-[calc(28*var(--u))] text-center"
      >
        {/* Ikon Gembok */}
        <div
          style={{
            width: "calc(58 * var(--u))",
            height: "calc(58 * var(--u))",
            marginBottom: "calc(18 * var(--u))",
          }}
          className={`flex items-center justify-center rounded-[calc(14*var(--u))] ${
            isDark
              ? "bg-[#381018] text-[#F2385A]"
              : "bg-[#FDF0F2] text-[#730217]"
          }`}
        >
          <LockKey
            weight="regular"
            className="h-[calc(28*var(--u))] w-[calc(28*var(--u))]"
          />
        </div>

        {/* Judul & Deskripsi */}
        <h2
          style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
          className={`font-display text-[calc(19*var(--u))] font-bold leading-tight tracking-[-0.015em] ${
            isDark ? "text-[#F2F2F2]" : "text-[#171717]"
          }`}
        >
          {activeCopy.title}
        </h2>
        <p
          style={{ margin: 0, marginBottom: "calc(26 * var(--u))" }}
          className={`max-w-[85%] text-[calc(13*var(--u))] font-normal leading-[1.45] ${
            isDark ? "text-[#A1A1AA]" : "text-[#6B6B76]"
          }`}
        >
          {activeCopy.subtitle}
        </p>

        {/* 6 Kotak PIN */}
        <div
          className={`grid w-full max-w-[360px] grid-cols-6 gap-[calc(8*var(--u))] ${
            isShaking ? "moku-pin-shake" : ""
          }`}
        >
          {Array.from({ length: PIN_LENGTH }).map((_, idx) => {
            const isFilled = idx < pin.length;
            const isActive = idx === pin.length && !isBusy;

            return (
              <div
                key={idx}
                style={{ height: "calc(48 * var(--u))" }}
                className={`flex items-center justify-center rounded-[calc(10*var(--u))] border-[1.5px] ${
                  error
                    ? isDark
                      ? "border-[#F2385A] bg-[#2A1419]"
                      : "border-[#BF0B2C] bg-[#FFF9FA]"
                    : isActive
                      ? isDark
                        ? "border-[#BF0B2C] bg-[#1C1C1F] shadow-[0_0_0_3px_rgba(191,11,44,0.18)]"
                        : "border-[#730217] bg-white shadow-[0_0_0_3px_rgba(115,2,23,0.1)]"
                      : isFilled
                        ? isDark
                          ? "border-[#3F3F46] bg-[#1C1C1F]"
                          : "border-[#D4D4DC] bg-white"
                        : isDark
                          ? "border-[#2B2B30] bg-[#1C1C1F]"
                          : "border-[#E4E4EA] bg-white"
                }`}
              >
                {isFilled ? (
                  <span
                    className={`moku-pin-dot h-[calc(10*var(--u))] w-[calc(10*var(--u))] rounded-full ${
                      isDark ? "bg-[#F2385A]" : "bg-[#730217]"
                    }`}
                  />
                ) : isActive ? (
                  <span
                    aria-hidden="true"
                    className={`moku-pin-caret h-[calc(20*var(--u))] w-[1.8px] rounded-full ${
                      isDark ? "bg-[#F2F2F2]" : "bg-[#171717]"
                    }`}
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Pesan Error */}
        {error && (
          <p
            role="alert"
            style={{ margin: 0, marginTop: "calc(12 * var(--u))" }}
            className={`moku-pin-fade flex items-center justify-center gap-[calc(5*var(--u))] text-[calc(12*var(--u))] font-medium ${
              isDark ? "text-[#F2385A]" : "text-[#BF0B2C]"
            }`}
          >
            <WarningCircle
              weight="fill"
              className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0"
            />
            <span>{error}</span>
          </p>
        )}

        {/* Lupa PIN? */}
        {step === "current" && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              triggerHaptic(6);
              triggerToast("Fitur reset PIN melalui OTP segera tersedia.");
            }}
            style={{ marginTop: "calc(20 * var(--u))" }}
            className={`cursor-pointer text-[calc(13*var(--u))] font-semibold transition-opacity duration-200 active:opacity-70 disabled:opacity-50 ${
              isDark ? "text-[#F2385A]" : "text-[#BF0B2C]"
            }`}
          >
            Lupa PIN?
          </button>
        )}

        {/* Tombol Lanjutkan / Simpan PIN */}
        <div
          style={{ marginTop: "calc(24 * var(--u))" }}
          className="w-full"
        >
          <button
            type="button"
            onClick={handleContinue}
            disabled={isBusy || !isComplete}
            className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(11*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(15*var(--u))] font-semibold text-white transition-[transform,background-color,opacity] duration-240 ease-out active:scale-[0.985] disabled:cursor-not-allowed ${
              savePhase === "saved"
                ? "bg-[#15803D]"
                : savePhase === "saving"
                  ? "bg-[#5B0112]"
                  : isComplete
                    ? isDark
                      ? "bg-[#BF0B2C] hover:bg-[#A60926] active:bg-[#8E0720]"
                      : "bg-[#730217] hover:bg-[#5E0213] active:bg-[#520110]"
                    : isDark
                      ? "bg-[#BF0B2C]/35"
                      : "bg-[#730217]/40"
            }`}
          >
            {savePhase === "saving" && (
              <>
                <CircleNotch
                  weight="bold"
                  className="moku-spin-slow h-[calc(18*var(--u))] w-[calc(18*var(--u))] text-white"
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

      {/* Custom Numeric Keypad */}
      <section
        aria-label="Keypad Numerik"
        style={{
          paddingBottom: "calc(16 * var(--u) + env(safe-area-inset-bottom))",
        }}
        className={`mt-[calc(20*var(--u))] w-full rounded-t-[calc(20*var(--u))] px-[calc(14*var(--u))] pt-[calc(10*var(--u))] ${
          isDark
            ? "border-t border-[#2A2A2F] bg-[#18181B]"
            : "bg-[#F2F2F2]"
        }`}
      >
        {/* Handle bar tipis di tengah atas keypad */}
        <div
          className={`mx-auto mb-[calc(12*var(--u))] h-[calc(4*var(--u))] w-[calc(36*var(--u))] rounded-full ${
            isDark ? "bg-[#3F3F46]" : "bg-[#C8C8D0]"
          }`}
        />

        <div className="mx-auto grid w-full max-w-[460px] grid-cols-3 gap-[calc(10*var(--u))]">
          {KEYPAD_ROWS.flat().map((key, index) => {
            if (key === "") {
              return <div key={`empty-${index}`} aria-hidden="true" />;
            }

            if (key === "backspace") {
              return (
                <button
                  key="backspace"
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleKeyPress("backspace")}
                  aria-label="Hapus digit"
                  className={`flex h-[calc(50*var(--u))] cursor-pointer select-none items-center justify-center rounded-[calc(10*var(--u))] transition-[transform,background-color] duration-150 active:scale-[0.96] disabled:opacity-50 ${
                    isDark
                      ? "bg-[#26262B] text-[#F2F2F2] active:bg-[#34343B]"
                      : "bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)] active:bg-[#E4E4E8]"
                  }`}
                >
                  <Backspace
                    weight="regular"
                    className="h-[calc(22*var(--u))] w-[calc(22*var(--u))]"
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
                className={`flex h-[calc(50*var(--u))] cursor-pointer select-none items-center justify-center rounded-[calc(10*var(--u))] font-display text-[calc(21*var(--u))] font-medium transition-[transform,background-color] duration-150 active:scale-[0.96] disabled:opacity-50 ${
                  isDark
                    ? "bg-[#26262B] text-[#F2F2F2] active:bg-[#34343B]"
                    : "bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)] active:bg-[#E4E4E8]"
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
        .moku-pin-enter {
          animation: moku-pin-in 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .moku-pin-dot {
          animation: moku-pin-dot-pop 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .moku-pin-caret {
          animation: moku-pin-blink 1s step-end infinite;
        }
        .moku-pin-shake {
          animation: moku-pin-box-shake 440ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
        }
        .moku-pin-fade {
          animation: moku-pin-fade-in 260ms ease-out both;
        }
        .moku-spin-slow {
          animation: moku-spin 950ms linear infinite;
        }
        .moku-saved-pop {
          animation: moku-saved-scale 400ms cubic-bezier(0.25, 1, 0.5, 1) both;
        }
        .moku-toast-enter {
          animation: moku-toast-up 460ms cubic-bezier(0.25, 1, 0.5, 1) both;
        }
        .moku-toast-exit {
          animation: moku-toast-down 380ms cubic-bezier(0.25, 1, 0.5, 1) forwards;
        }
        @keyframes moku-pin-in {
          from {
            opacity: 0;
            transform: translate3d(0, 10px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes moku-pin-dot-pop {
          0% {
            opacity: 0;
            transform: scale(0.4);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes moku-pin-blink {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0;
          }
        }
        @keyframes moku-pin-box-shake {
          0%, 100% {
            transform: translate3d(0, 0, 0);
          }
          20% {
            transform: translate3d(-6px, 0, 0);
          }
          40% {
            transform: translate3d(6px, 0, 0);
          }
          60% {
            transform: translate3d(-4px, 0, 0);
          }
          80% {
            transform: translate3d(4px, 0, 0);
          }
        }
        @keyframes moku-pin-fade-in {
          from {
            opacity: 0;
            transform: translate3d(0, -4px, 0);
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
        @keyframes moku-saved-scale {
          0% {
            opacity: 0;
            transform: scale(0.95);
          }
          65% {
            opacity: 1;
            transform: scale(1.02);
          }
          100% {
            opacity: 1;
            transform: scale(1);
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
