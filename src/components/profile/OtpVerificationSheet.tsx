import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import Lottie, { type LottieRefCurrentProps } from "lottie-react";
import { CircleNotch, WarningCircle, X } from "@phosphor-icons/react";
import MokuBottomSheet, {
  type MokuBottomSheetRef,
} from "@/components/ui/MokuBottomSheet";
import otpVerifiedAnim from "@/assets/animations/otp-verified.json";

export type OtpTarget = "email" | "phone";
type VerifyPhase = "input" | "verifying" | "collapsing" | "lottie";

interface OtpVerificationSheetProps {
  isOpen: boolean;
  target: OtpTarget;
  destination: string;
  resendCooldown: number;
  error?: string;
  onClose: () => void;
  onChangeDestination?: () => void;
  /** Kembalikan true jika kode valid, false jika tidak valid */
  onVerify: (code: string) => boolean;
  /** Dipanggil setelah bottom sheet selesai meluncur turun saat verifikasi berhasil */
  onVerifySuccess: () => void;
  onResend: () => void;
  onClearError?: () => void;
}

const OTP_LENGTH = 6;
const AUTO_VERIFY_DELAY_MS = 360;
const KEYBOARD_SETTLE_MS = 780;
const COLLAPSE_STAGE_MS = 680;
const POST_LOTTIE_HOLD_MS = 950;
const LOTTIE_FALLBACK_TIMEOUT_MS = 4800;
const LOTTIE_PLAYBACK_SPEED = 0.85;
const SHAKE_DURATION_MS = 460;

const EMAIL_OTP_IMAGE = "/images/moku/illustrations/amplop-kuning.png";
const PHONE_OTP_IMAGE = "/images/moku/illustrations/ponsel-pink.png";

// Offset horizontal tiap kotak (indeks 0..5) agar menyatu tepat ke titik tengah
const COLLAPSE_OFFSETS = ["260%", "156%", "52%", "-52%", "-156%", "-260%"];
const COLLAPSE_DELAYS_MS = [0, 45, 90, 90, 45, 0];

function triggerLightHaptic(pattern: number | number[] = 4) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

export default function OtpVerificationSheet({
  isOpen,
  target,
  destination,
  resendCooldown,
  error,
  onClose,
  onVerify,
  onVerifySuccess,
  onResend,
  onClearError,
}: OtpVerificationSheetProps) {
  const sheetRef = useRef<MokuBottomSheetRef>(null);
  const lottieRef = useRef<LottieRefCurrentProps>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const autoVerifyTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const closeHoldTimerRef = useRef<number | null>(null);
  const fallbackCloseTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const isVerifyingRef = useRef(false);
  const hasTriggeredCloseRef = useRef(false);

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [activeIndex, setActiveIndex] = useState(0);
  const [poppedIndex, setPoppedIndex] = useState<number | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [phase, setPhase] = useState<VerifyPhase>("input");
  const [isLottieDone, setIsLottieDone] = useState(false);

  const focusBox = useCallback((idx: number) => {
    inputRefs.current[idx]?.focus({ preventScroll: true });
  }, []);

  const clearAllTimers = useCallback(() => {
    const timers = [
      autoVerifyTimerRef,
      settleTimerRef,
      collapseTimerRef,
      closeHoldTimerRef,
      fallbackCloseTimerRef,
      shakeTimerRef,
      popTimerRef,
    ];
    timers.forEach((ref) => {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearAllTimers();
      isVerifyingRef.current = false;
      return;
    }

    isVerifyingRef.current = false;
    hasTriggeredCloseRef.current = false;
    setDigits(Array(OTP_LENGTH).fill(""));
    setActiveIndex(0);
    setPoppedIndex(null);
    setIsShaking(false);
    setIsLottieDone(false);
    setPhase("input");

    const focusTimer = window.setTimeout(() => {
      focusBox(0);
    }, 460);

    return () => {
      window.clearTimeout(focusTimer);
      clearAllTimers();
    };
  }, [clearAllTimers, focusBox, isOpen, destination, target]);

  useEffect(() => {
    if (phase === "lottie") {
      lottieRef.current?.setSpeed(LOTTIE_PLAYBACK_SPEED);
    }
  }, [phase]);

  const finishAndCloseSheet = useCallback(() => {
    if (hasTriggeredCloseRef.current) return;
    hasTriggeredCloseRef.current = true;

    if (fallbackCloseTimerRef.current !== null) {
      window.clearTimeout(fallbackCloseTimerRef.current);
      fallbackCloseTimerRef.current = null;
    }

    setIsLottieDone(true);
    triggerLightHaptic([8, 30, 12]);

    closeHoldTimerRef.current = window.setTimeout(() => {
      closeHoldTimerRef.current = null;
      sheetRef.current?.closeSheet(() => {
        onVerifySuccess();
      });
    }, POST_LOTTIE_HOLD_MS);
  }, [onVerifySuccess]);

  const handleCancelClose = useCallback(() => {
    if (isVerifyingRef.current || phase !== "input") return;
    triggerLightHaptic(4);
    clearAllTimers();
    inputRefs.current.forEach((el) => el?.blur());
    sheetRef.current?.closeSheet();
  }, [clearAllTimers, phase]);

  const triggerBoxPop = useCallback((idx: number) => {
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
    }
    setPoppedIndex(idx);
    popTimerRef.current = window.setTimeout(() => {
      setPoppedIndex(null);
      popTimerRef.current = null;
    }, 280);
  }, []);

  const triggerErrorShake = useCallback(() => {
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

  const executeVerify = useCallback(
    (codeToVerify: string) => {
      if (isVerifyingRef.current || phase !== "input") return;
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }

      isVerifyingRef.current = true;
      const valid = onVerify(codeToVerify);
      if (!valid) {
        isVerifyingRef.current = false;
        triggerLightHaptic([12, 24, 12]);
        triggerErrorShake();
        focusBox(OTP_LENGTH - 1);
        return;
      }

      // Tahap 1: Tutup keyboard & tampilkan status "Memverifikasi..." secara tenang
      inputRefs.current.forEach((el) => el?.blur());
      setPhase("verifying");
      triggerLightHaptic(8);

      // Tahap 2: Kotak OTP melunak & menyatu perlahan ke tengah
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        setPhase("collapsing");

        // Tahap 3: Putar animasi Lottie (.json) di tengah
        collapseTimerRef.current = window.setTimeout(() => {
          collapseTimerRef.current = null;
          setPhase("lottie");
          triggerLightHaptic(6);

          fallbackCloseTimerRef.current = window.setTimeout(() => {
            fallbackCloseTimerRef.current = null;
            finishAndCloseSheet();
          }, LOTTIE_FALLBACK_TIMEOUT_MS);
        }, COLLAPSE_STAGE_MS);
      }, KEYBOARD_SETTLE_MS);
    },
    [finishAndCloseSheet, focusBox, onVerify, phase, triggerErrorShake]
  );

  const scheduleAutoVerifyIfComplete = useCallback(
    (nextDigits: string[]) => {
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }
      const joined = nextDigits.join("");
      if (joined.length === OTP_LENGTH && nextDigits.every((d) => d !== "")) {
        autoVerifyTimerRef.current = window.setTimeout(() => {
          autoVerifyTimerRef.current = null;
          executeVerify(joined);
        }, AUTO_VERIFY_DELAY_MS);
      }
    },
    [executeVerify]
  );

  const handleDigitChange = (index: number, rawValue: string) => {
    if (isVerifyingRef.current || phase !== "input") return;
    const clean = rawValue.replace(/\D/g, "");
    onClearError?.();

    if (!clean) {
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const next = [...digits];
      let lastFilled = index;
      for (let i = 0; i < OTP_LENGTH - index && i < clean.length; i++) {
        next[index + i] = clean[i];
        lastFilled = index + i;
      }
      setDigits(next);
      triggerLightHaptic(6);
      triggerBoxPop(lastFilled);

      const nextFocus = Math.min(index + clean.length, OTP_LENGTH - 1);
      setActiveIndex(nextFocus);
      focusBox(nextFocus);
      scheduleAutoVerifyIfComplete(next);
      return;
    }

    const next = [...digits];
    next[index] = clean[0];
    setDigits(next);
    triggerLightHaptic(4);
    triggerBoxPop(index);

    if (index < OTP_LENGTH - 1) {
      setActiveIndex(index + 1);
      focusBox(index + 1);
    }

    scheduleAutoVerifyIfComplete(next);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (isVerifyingRef.current || phase !== "input") return;

    if (e.key === "Backspace") {
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }
      onClearError?.();
      triggerLightHaptic(3);
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        setActiveIndex(index - 1);
        focusBox(index - 1);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      setActiveIndex(index - 1);
      focusBox(index - 1);
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      setActiveIndex(index + 1);
      focusBox(index + 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      executeVerify(digits.join(""));
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (isVerifyingRef.current || phase !== "input") return;
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;

    onClearError?.();
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    triggerLightHaptic(6);

    const nextFocus = Math.min(pasted.length - 1, OTP_LENGTH - 1);
    triggerBoxPop(nextFocus);
    setActiveIndex(nextFocus);
    focusBox(nextFocus);
    scheduleAutoVerifyIfComplete(next);
  };

  const getOtpBoxStyle = (
    idx: number,
    isFocused: boolean,
    hasValue: boolean
  ): CSSProperties => {
    const base: CSSProperties = {
      height: "calc(52 * var(--u))",
      fontSize: "clamp(22px, calc(26 * var(--u)), 28px)",
      borderStyle: "solid",
      borderRadius: "calc(12 * var(--u))",
      outline: "none",
      WebkitTapHighlightColor: "transparent",
      appearance: "none",
      willChange: "transform, opacity",
    };

    if (phase === "collapsing" || phase === "lottie") {
      const delay = COLLAPSE_DELAYS_MS[idx];
      return {
        ...base,
        borderWidth: "0px",
        borderColor: "transparent",
        borderRadius: "9999px",
        backgroundColor: "#F5CBD3",
        color: "transparent",
        boxShadow: "none",
        transform: `translate3d(${COLLAPSE_OFFSETS[idx]}, 0, 0) scale(0.32)`,
        opacity: 0,
        transition: `transform 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, border-radius 420ms ease ${delay}ms, opacity 380ms ease-in ${delay + 200}ms, background-color 280ms ease, color 180ms ease`,
      };
    }

    if (phase === "verifying") {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "rgba(116, 3, 25, 0.55)",
        backgroundColor: "#FDF2F4",
        color: "#740319",
        boxShadow: "0 0 0 3px rgba(116, 3, 25, 0.08)",
      };
    }

    if (error) {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "#C8102E",
        backgroundColor: "#FFF9FA",
        color: "#171717",
        boxShadow: "0 0 0 3px rgba(200, 16, 46, 0.10)",
      };
    }

    if (isFocused) {
      return {
        ...base,
        borderWidth: "1.8px",
        borderColor: "#740319",
        backgroundColor: "#FFFFFF",
        color: "#171717",
        boxShadow: "0 0 0 3px rgba(116, 3, 25, 0.08)",
      };
    }

    if (hasValue) {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "#D4D4DC",
        backgroundColor: "#FFFFFF",
        color: "#171717",
        boxShadow: "none",
      };
    }

    return {
      ...base,
      borderWidth: "1.5px",
      borderColor: "#E2E2E8",
      backgroundColor: "#FFFFFF",
      color: "#171717",
      boxShadow: "none",
    };
  };

  const isEmail = target === "email";
  const formattedDestination = isEmail ? destination : `+62 ${destination}`;
  const isComplete = digits.every((d) => d !== "");
  const isLocked = phase !== "input";
  const isCollapsing = phase === "collapsing";
  const showLottieStage = phase === "lottie";

  return (
    <MokuBottomSheet
      ref={sheetRef}
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="moku-otp-sheet-title"
      backButtonPriority={9999}
      zIndexClassName="z-[9998]"
      bottomPaddingUnits={20}
    >
      <div
        style={{ minHeight: "calc(368 * var(--u))" }}
        className="relative flex flex-col justify-center"
      >
        {/* LAYER 1: Form Input OTP (Centered Layout) */}
        <div
          aria-hidden={showLottieStage}
          style={{
            opacity: showLottieStage ? 0 : 1,
            transition: "opacity 420ms ease-out",
          }}
          className={showLottieStage ? "pointer-events-none" : ""}
        >
          <div className="moku-otp-content-in relative">
            {/* Tombol Silang (X) di Pojok Kanan Atas */}
            <button
              type="button"
              onClick={handleCancelClose}
              disabled={isLocked}
              aria-label="Batal verifikasi"
              style={{
                top: "calc(0 * var(--u))",
                right: "calc(0 * var(--u))",
              }}
              className={`absolute z-20 flex h-[calc(34*var(--u))] w-[calc(34*var(--u))] cursor-pointer items-center justify-center rounded-full bg-[#F2F2F5] text-[#27272A] transition-[transform,background-color,opacity] duration-250 active:scale-90 active:bg-[#E4E4EA] disabled:pointer-events-none ${
                isCollapsing ? "opacity-0" : "opacity-100"
              }`}
            >
              <X
                weight="bold"
                className="h-[calc(16*var(--u))] w-[calc(16*var(--u))]"
              />
            </button>

            {/* Ilustrasi PNG + Judul + Deskripsi (Rata Tengah) */}
            <div
              style={{
                paddingTop: "calc(6 * var(--u))",
                marginBottom: "calc(22 * var(--u))",
              }}
              className={`flex flex-col items-center text-center transition-[opacity,transform] duration-500 ease-out ${
                isCollapsing
                  ? "-translate-y-[calc(8*var(--u))] opacity-0"
                  : "translate-y-0 opacity-100"
              }`}
            >
              <div style={{ marginBottom: "calc(10 * var(--u))" }}>
                <img
                  src={isEmail ? EMAIL_OTP_IMAGE : PHONE_OTP_IMAGE}
                  alt={
                    isEmail
                      ? "Ilustrasi Verifikasi Email"
                      : "Ilustrasi Verifikasi Nomor Telepon"
                  }
                  draggable={false}
                  loading="eager"
                  decoding="async"
                  style={{
                    width: "calc(168 * var(--u))",
                    height: "calc(108 * var(--u))",
                  }}
                  className="select-none object-contain"
                />
              </div>

              <h3
                id={!showLottieStage ? "moku-otp-sheet-title" : undefined}
                style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
                className="font-display text-[calc(22*var(--u))] font-bold leading-tight tracking-[-0.02em] text-[#171717]"
              >
                {isEmail ? "Verifikasi Email" : "Verifikasi Nomor Telepon"}
              </h3>

              <p
                style={{ margin: 0 }}
                className="max-w-[90%] text-[calc(14*var(--u))] font-normal leading-[1.45] text-[#27272A]"
              >
                Masukkan kode OTP 6 digit yang telah dikirim ke{" "}
                {isEmail ? "email" : "nomor"}{" "}
                <span className="font-bold text-[#171717]">
                  {formattedDestination}.
                </span>
              </p>
            </div>

            {/* 6 Kotak Input OTP */}
            <div className="px-[calc(4*var(--u))]">
              <div
                className={`grid grid-cols-6 gap-[calc(8*var(--u))] ${
                  isShaking ? "moku-otp-shake" : ""
                }`}
              >
                {digits.map((digit, idx) => {
                  const isFocused = activeIndex === idx && phase === "input";
                  const hasValue = digit !== "";
                  const isPopping = poppedIndex === idx && phase === "input";

                  return (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={OTPIlustrasi SVG sudah diganti dengan `<img>` yang langsung mengarah ke folder `public` (`/images/moku/illustrations/amplop-kuning.png` dan `/images/moku/illustrations/ponsel-pink.png`), lengkap dengan `object-contain` dan `draggable={false}` agar proporsional serta tidak bisa di-drag.

### `src/components/profile/OtpVerificationSheet.tsx` (Kode Utuh)

```tsx
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import Lottie, { type LottieRefCurrentProps } from "lottie-react";
import { CircleNotch, WarningCircle, X } from "@phosphor-icons/react";
import MokuBottomSheet, {
  type MokuBottomSheetRef,
} from "@/components/ui/MokuBottomSheet";
import otpVerifiedAnim from "@/assets/animations/otp-verified.json";

export type OtpTarget = "email" | "phone";
type VerifyPhase = "input" | "verifying" | "collapsing" | "lottie";

interface OtpVerificationSheetProps {
  isOpen: boolean;
  target: OtpTarget;
  destination: string;
  resendCooldown: number;
  error?: string;
  onClose: () => void;
  onChangeDestination?: () => void;
  /** Kembalikan true jika kode valid, false jika tidak valid */
  onVerify: (code: string) => boolean;
  /** Dipanggil setelah bottom sheet selesai meluncur turun saat verifikasi berhasil */
  onVerifySuccess: () => void;
  onResend: () => void;
  onClearError?: () => void;
}

const OTP_LENGTH = 6;
const AUTO_VERIFY_DELAY_MS = 360;
const KEYBOARD_SETTLE_MS = 780;
const COLLAPSE_STAGE_MS = 680;
const POST_LOTTIE_HOLD_MS = 950;
const LOTTIE_FALLBACK_TIMEOUT_MS = 4800;
const LOTTIE_PLAYBACK_SPEED = 0.85;
const SHAKE_DURATION_MS = 460;

const EMAIL_OTP_ILLUSTRATION_SRC =
  "/images/moku/illustrations/amplop-kuning.png";
const PHONE_OTP_ILLUSTRATION_SRC =
  "/images/moku/illustrations/ponsel-pink.png";

// Offset horizontal tiap kotak (indeks 0..5) agar menyatu tepat ke titik tengah
const COLLAPSE_OFFSETS = ["260%", "156%", "52%", "-52%", "-156%", "-260%"];
const COLLAPSE_DELAYS_MS = [0, 45, 90, 90, 45, 0];

function triggerLightHaptic(pattern: number | number[] = 4) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

export default function OtpVerificationSheet({
  isOpen,
  target,
  destination,
  resendCooldown,
  error,
  onClose,
  onVerify,
  onVerifySuccess,
  onResend,
  onClearError,
}: OtpVerificationSheetProps) {
  const sheetRef = useRef<MokuBottomSheetRef>(null);
  const lottieRef = useRef<LottieRefCurrentProps>(null);
  const inputRefs = useRef<Array<HTMLInputElement null |>>([]);
  const autoVerifyTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const closeHoldTimerRef = useRef<number | null>(null);
  const fallbackCloseTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const isVerifyingRef = useRef(false);
  const hasTriggeredCloseRef = useRef(false);

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [activeIndex, setActiveIndex] = useState(0);
  const [poppedIndex, setPoppedIndex] = useState<number | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [phase, setPhase] = useState<VerifyPhase>("input");
  const [isLottieDone, setIsLottieDone] = useState(false);

  const focusBox = useCallback((idx: number) => {
    inputRefs.current[idx]?.focus({ preventScroll: true });
  }, []);

  const clearAllTimers = useCallback(() => {
    const timers = [
      autoVerifyTimerRef,
      settleTimerRef,
      collapseTimerRef,
      closeHoldTimerRef,
      fallbackCloseTimerRef,
      shakeTimerRef,
      popTimerRef,
    ];
    timers.forEach((ref) => {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearAllTimers();
      isVerifyingRef.current = false;
      return;
    }

    isVerifyingRef.current = false;
    hasTriggeredCloseRef.current = false;
    setDigits(Array(OTP_LENGTH).fill(""));
    setActiveIndex(0);
    setPoppedIndex(null);
    setIsShaking(false);
    setIsLottieDone(false);
    setPhase("input");

    const focusTimer = window.setTimeout(() => {
      focusBox(0);
    }, 460);

    return () => {
      window.clearTimeout(focusTimer);
      clearAllTimers();
    };
  }, [clearAllTimers, focusBox, isOpen, destination, target]);

  useEffect(() => {
    if (phase === "lottie") {
      lottieRef.current?.setSpeed(LOTTIE_PLAYBACK_SPEED);
    }
  }, [phase]);

  const finishAndCloseSheet = useCallback(() => {
    if (hasTriggeredCloseRef.current) return;
    hasTriggeredCloseRef.current = true;

    if (fallbackCloseTimerRef.current !== null) {
      window.clearTimeout(fallbackCloseTimerRef.current);
      fallbackCloseTimerRef.current = null;
    }

    setIsLottieDone(true);
    triggerLightHaptic([8, 30, 12]);

    closeHoldTimerRef.current = window.setTimeout(() => {
      closeHoldTimerRef.current = null;
      sheetRef.current?.closeSheet(() => {
        onVerifySuccess();
      });
    }, POST_LOTTIE_HOLD_MS);
  }, [onVerifySuccess]);

  const handleCancelClose = useCallback(() => {
    if (isVerifyingRef.current || phase !== "input") return;
    triggerLightHaptic(4);
    clearAllTimers();
    inputRefs.current.forEach((el) => el?.blur());
    sheetRef.current?.closeSheet();
  }, [clearAllTimers, phase]);

  const triggerBoxPop = useCallback((idx: number) => {
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
    }
    setPoppedIndex(idx);
    popTimerRef.current = window.setTimeout(() => {
      setPoppedIndex(null);
      popTimerRef.current = null;
    }, 280);
  }, []);

  const triggerErrorShake = useCallback(() => {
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

  const executeVerify = useCallback(
    (codeToVerify: string) => {
      if (isVerifyingRef.current || phase !== "input") return;
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }

      isVerifyingRef.current = true;
      const valid = onVerify(codeToVerify);
      if (!valid) {
        isVerifyingRef.current = false;
        triggerLightHaptic([12, 24, 12]);
        triggerErrorShake();
        focusBox(OTP_LENGTH - 1);
        return;
      }

      // Tahap 1: Tutup keyboard & tampilkan status "Memverifikasi..." secara tenang
      inputRefs.current.forEach((el) => el?.blur());
      setPhase("verifying");
      triggerLightHaptic(8);

      // Tahap 2: Kotak OTP melunak & menyatu perlahan ke tengah
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        setPhase("collapsing");

        // Tahap 3: Putar animasi Lottie (.json) di tengah
        collapseTimerRef.current = window.setTimeout(() => {
          collapseTimerRef.current = null;
          setPhase("lottie");
          triggerLightHaptic(6);

          fallbackCloseTimerRef.current = window.setTimeout(() => {
            fallbackCloseTimerRef.current = null;
            finishAndCloseSheet();
          }, LOTTIE_FALLBACK_TIMEOUT_MS);
        }, COLLAPSE_STAGE_MS);
      }, KEYBOARD_SETTLE_MS);
    },
    [finishAndCloseSheet, focusBox, onVerify, phase, triggerErrorShake]
  );

  const scheduleAutoVerifyIfComplete = useCallback(
    (nextDigits: string[]) => {
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }
      const joined = nextDigits.join("");
      if (joined.length === OTP_LENGTH && nextDigits.every((d) => d !== "")) {
        autoVerifyTimerRef.current = window.setTimeout(() => {
          autoVerifyTimerRef.current = null;
          executeVerify(joined);
        }, AUTO_VERIFY_DELAY_MS);
      }
    },
    [executeVerify]
  );

  const handleDigitChange = (index: number, rawValue: string) => {
    if (isVerifyingRef.current || phase !== "input") return;
    const clean = rawValue.replace(/\D/g, "");
    onClearError?.();

    if (!clean) {
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const next = [...digits];
      let lastFilled = index;
      for (let i = 0; i < OTP_LENGTH - index && i < clean.length; i++) {
        next[index + i] = clean[i];
        lastFilled = index + i;
      }
      setDigits(next);
      triggerLightHaptic(6);
      triggerBoxPop(lastFilled);

      const nextFocus = Math.min(index + clean.length, OTP_LENGTH - 1);
      setActiveIndex(nextFocus);
      focusBox(nextFocus);
      scheduleAutoVerifyIfComplete(next);
      return;
    }

    const next = [...digits];
    next[index] = clean[0];
    setDigits(next);
    triggerLightHaptic(4);
    triggerBoxPop(index);

    if (index < OTP_LENGTH - 1) {
      setActiveIndex(index + 1);
      focusBox(index + 1);
    }

    scheduleAutoVerifyIfComplete(next);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (isVerifyingRef.current || phase !== "input") return;

    if (e.key === "Backspace") {
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }
      onClearError?.();
      triggerLightHaptic(3);
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        setActiveIndex(index - 1);
        focusBox(index - 1);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      setActiveIndex(index - 1);
      focusBox(index - 1);
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      setActiveIndex(index + 1);
      focusBox(index + 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      executeVerify(digits.join(""));
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (isVerifyingRef.current || phase !== "input") return;
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;

    onClearError?.();
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    triggerLightHaptic(6);

    const nextFocus = Math.min(pasted.length - 1, OTP_LENGTH - 1);
    triggerBoxPop(nextFocus);
    setActiveIndex(nextFocus);
    focusBox(nextFocus);
    scheduleAutoVerifyIfComplete(next);
  };

  const getOtpBoxStyle = (
    idx: number,
    isFocused: boolean,
    hasValue: boolean
  ): CSSProperties => {
    const base: CSSProperties = {
      height: "calc(52 * var(--u))",
      fontSize: "clamp(22px, calc(26 * var(--u)), 28px)",
      borderStyle: "solid",
      borderRadius: "calc(12 * var(--u))",
      outline: "none",
      WebkitTapHighlightColor: "transparent",
      appearance: "none",
      willChange: "transform, opacity",
    };

    if (phase === "collapsing" || phase === "lottie") {
      const delay = COLLAPSE_DELAYS_MS[idx];
      return {
        ...base,
        borderWidth: "0px",
        borderColor: "transparent",
        borderRadius: "9999px",
        backgroundColor: "#F5CBD3",
        color: "transparent",
        boxShadow: "none",
        transform: `translate3d(${COLLAPSE_OFFSETS[idx]}, 0, 0) scale(0.32)`,
        opacity: 0,
        transition: `transform 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, border-radius 420ms ease ${delay}ms, opacity 380ms ease-in ${delay + 200}ms, background-color 280ms ease, color 180ms ease`,
      };
    }

    if (phase === "verifying") {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "rgba(116, 3, 25, 0.55)",
        backgroundColor: "#FDF2F4",
        color: "#740319",
        boxShadow: "0 0 0 3px rgba(116, 3, 25, 0.08)",
      };
    }

    if (error) {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "#C8102E",
        backgroundColor: "#FFF9FA",
        color: "#171717",
        boxShadow: "0 0 0 3px rgba(200, 16, 46, 0.10)",
      };
    }

    if (isFocused) {
      return {
        ...base,
        borderWidth: "1.8px",
        borderColor: "#740319",
        backgroundColor: "#FFFFFF",
        color: "#171717",
        boxShadow: "0 0 0 3px rgba(116, 3, 25, 0.08)",
      };
    }

    if (hasValue) {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "#D4D4DC",
        backgroundColor: "#FFFFFF",
        color: "#171717",
        boxShadow: "none",
      };
    }

    return {
      ...base,
      borderWidth: "1.5px",
      borderColor: "#E2E2E8",
      backgroundColor: "#FFFFFF",
      color: "#171717",
      boxShadow: "none",
    };
  };

  const isEmail = target === "email";
  const formattedDestination = isEmail ? destination : `+62 ${destination}`;
  const illustrationSrc = isEmail
    ? EMAIL_OTP_ILLUSTRATION_SRC
    : PHONE_OTP_ILLUSTRATION_SRC;
  const isComplete = digits.every((d) => d !== "");
  const isLocked = phase !== "input";
  const isCollapsing = phase === "collapsing";
  const showLottieStage = phase === "lottie";

  return (
    <MokuBottomSheet ariaLabelledBy="moku-otp-sheet-title" backButtonPriority="{9999}" bottomPaddingUnits="{20}" isOpen="{isOpen}" onClose="{onClose}" ref="{sheetRef}" zIndexClassName="z-[9998]">
      <div
        style={{ minHeight: "calc(368 * var(--u))" }}
        className="relative flex flex-col justify-center"
      >
        {/* LAYER 1: Form Input OTP (Centered Layout) */}
        <div
          aria-hidden={showLottieStage}
          style={{
            opacity: showLottieStage ? 0 : 1,
            transition: "opacity 420ms ease-out",
          }}
          className={showLottieStage ? "pointer-events-none" : ""}
        >
          <div className="moku-otp-content-in relative">
            {/* Tombol Silang (X) di Pojok Kanan Atas */}
            <button
              type="button"
              onClick={handleCancelClose}
              disabled={isLocked}
              aria-label="Batal verifikasi"
              style={{
                top: "calc(0 * var(--u))",
                right: "calc(0 * var(--u))",
              }}
              className={`absolute z-20 flex h-[calc(34*var(--u))] w-[calc(34*var(--u))] cursor-pointer items-center justify-center rounded-full bg-[#F2F2F5] text-[#27272A] transition-[transform,background-color,opacity] duration-250 active:scale-90 active:bg-[#E4E4EA] disabled:pointer-events-none ${
                isCollapsing ? "opacity-0" : "opacity-100"
              }`}
            >
              <X className="h-[calc(16*var(--u))] w-[calc(16*var(--u))]" weight="bold"/>
            </button>

            {/* Ilustrasi Asset PNG + Judul + Deskripsi (Rata Tengah) */}
            <div
              style={{
                paddingTop: "calc(6 * var(--u))",
                marginBottom: "calc(22 * var(--u))",
              }}
              className={`flex flex-col items-center text-center transition-[opacity,transform] duration-500 ease-out ${
                isCollapsing
                  ? "-translate-y-[calc(8*var(--u))] opacity-0"
                  : "translate-y-0 opacity-100"
              }`}
            >
              <div
                style={{
                  width: "calc(168 * var(--u))",
                  height: "calc(108 * var(--u))",
                  marginBottom: "calc(10 * var(--u))",
                }}
                className="flex items-center justify-center"
              >
                <img
                  src={illustrationSrc}
                  alt={
                    isEmail
                      ? "Ilustrasi Verifikasi Email"
                      : "Ilustrasi Verifikasi Nomor Telepon"
                  }
                  draggable={false}
                  className="h-full w-full select-none object-contain"
                />
              </div>

              <h3
                id={!showLottieStage ? "moku-otp-sheet-title" : undefined}
                style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
                className="font-display text-[calc(22*var(--u))] font-bold leading-tight tracking-[-0.02em] text-[#171717]"
              >
                {isEmail ? "Verifikasi Email" : "Verifikasi Nomor Telepon"}
              </h3>

              <p
                style={{ margin: 0 }}
                className="max-w-[90%] text-[calc(14*var(--u))] font-normal leading-[1.45] text-[#27272A]"
              >
                Masukkan kode OTP 6 digit yang telah dikirim ke{" "}
                {isEmail ? "email" : "nomor"}{" "}
                <span className="font-bold text-[#171717]">
                  {formattedDestination}.
                </span>
              </p>
            </div>

            {/* 6 Kotak Input OTP */}
            <div className="px-[calc(4*var(--u))]">
              <div
                className={`grid grid-cols-6 gap-[calc(8*var(--u))] ${
                  isShaking ? "moku-otp-shake" : ""
                }`}
              >
                {digits.map((digit, idx) => {
                  const isFocused = activeIndex === idx && phase === "input";
                  const hasValue = digit !== "";
                  const isPopping = poppedIndex === idx && phase === "input";

                  return (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={OTP_LENGTH}
                      value={digit}
                      readOnly={isLocked}
                      aria-label={`Digit OTP ke-${idx + 1}`}
                      onFocus={() => setActiveIndex(idx)}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      onPaste={handlePaste}
                      style={getOtpBoxStyle(idx, isFocused, hasValue)}
                      className={`moku-otp-input w-full text-center font-display font-bold leading-none caret-[#740319] transition-[border-color,background-color,box-shadow,color] duration-250 ease-out ${
                        isPopping && hasValue ? "moku-otp-pop" : ""
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Pesan Error Validasi OTP */}
            {error && phase === "input" && (
              <p
                role="alert"
                style={{ margin: 0, marginTop: "calc(10 * var(--u))" }}
                className="moku-otp-fade-in flex items-center justify-center gap-[calc(5*var(--u))] text-[calc(12*var(--u))] font-medium text-[#C8102E]"
              >
                <WarningCircle className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0" weight="fill"/>
                <span>{error}</span>
              </p>
            )}

            {/* Bagian Bawah Form: Kirim Ulang di ATAS tombol Verifikasi */}
            <div
              className={`transition-[opacity,transform] duration-500 ease-out ${
                isCollapsing
                  ? "translate-y-[calc(8*var(--u))] opacity-0"
                  : "translate-y-0 opacity-100"
              }`}
            >
              <div
                style={{
                  marginTop: "calc(18 * var(--u))",
                  marginBottom: "calc(18 * var(--u))",
                }}
                className="text-center text-[calc(13.5*var(--u))] text-[#27272A]"
              >
                <span>Belum menerima kode? </span>
                {resendCooldown > 0 ? (
                  <span className="font-semibold text-[#740319]">
                    Kirim Ulang ({resendCooldown} detik)
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={onResend}
                    className="cursor-pointer font-semibold text-[#740319] active:opacity-75 disabled:opacity-50"
                  >
                    Kirim Ulang
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => executeVerify(digits.join(""))}
                disabled={isLocked || !isComplete}
                className={`flex min-h-[calc(50*var(--u))] w-full cursor-pointer items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(14*var(--u))] px-[calc(18*var(--u))] py-[calc(13*var(--u))] font-display text-[calc(15.5*var(--u))] font-semibold text-white transition-[transform,background-color,opacity] duration-300 ease-out active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed ${
                  phase === "verifying"
                    ? "bg-[#5B0213]"
                    : isComplete
                    ? "bg-[#740319] active:bg-[#5B0213]"
                    : "bg-[#740319]/45"
                }`}
              >
                {phase === "verifying" ? (
                  <>
                    <CircleNotch className="moku-spin-smooth h-[calc(18*var(--u))] w-[calc(18*var(--u))] text-white" weight="bold"/>
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  <span>Verifikasi</span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* LAYER 2: Center Stage — Lottie Animasi Sukses */}
        <div
          aria-hidden={!showLottieStage}
          style={{
            opacity: showLottieStage ? 1 : 0,
            transform: showLottieStage ? "scale(1)" : "scale(0.86)",
            transition:
              "opacity 580ms cubic-bezier(0.22, 1, 0.36, 1), transform 680ms cubic-bezier(0.22, 1, 0.36, 1)",
            willChange: "transform, opacity",
          }}
          className={`absolute inset-0 flex flex-col items-center justify-center text-center ${
            showLottieStage ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          <div
            style={{
              width: "calc(200 * var(--u))",
              height: "calc(170 * var(--u))",
              marginTop: "calc(4 * var(--u))",
              marginBottom: "calc(-20 * var(--u))",
            }}
            className="flex items-center justify-center overflow-visible"
          >
            {showLottieStage && (
              <Lottie "100%", "scale(1.12)", animationData="{otpVerifiedAnim}" autoplay height: loop="{false}" lottieRef="{lottieRef}" onComplete="{finishAndCloseSheet}" style="{{" transform: width: }}/>
            )}
          </div>

          <h3
            id={showLottieStage ? "moku-otp-sheet-title" : undefined}
            style={{ margin: 0, marginBottom: "calc(5 * var(--u))" }}
            className="relative z-10 font-display text-[calc(21*var(--u))] font-bold tracking-[-0.015em] text-[#171717]"
          >
            {isLottieDone
              ? isEmail
                ? "Email Terverifikasi"
                : "Nomor Terverifikasi"
              : "Memverifikasi..."}
          </h3>

          <p
            style={{ margin: 0 }}
            className="relative z-10 max-w-[85%] text-[calc(14*var(--u))] font-normal leading-[1.5] text-[#52525B]"
          >
            <span className="font-semibold text-[#171717]">
              {formattedDestination}
            </span>{" "}
            {isLottieDone ? "berhasil divalidasi." : "sedang diperiksa..."}
          </p>
        </div>
      </div>

      <style>{`
        .moku-otp-input:focus,
        .moku-otp-input:focus-visible {
          outline: none !important;
        }
        .moku-spin-smooth {
          animation: moku-spin 900ms linear infinite;
        }
        .moku-otp-content-in {
          animation: moku-otp-rise 460ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .moku-otp-pop {
          animation: moku-otp-box-pop 260ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .moku-otp-shake {
          animation: moku-otp-box-shake 440ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
        }
        .moku-otp-fade-in {
          animation: moku-otp-fade 300ms ease-out both;
        }
        @keyframes moku-spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes moku-otp-rise {
          from {
            opacity: 0;
            transform: translate3d(0, 12px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes moku-otp-box-pop {
          0% {
            transform: scale(0.94);
          }
          55% {
            transform: scale(1.06);
          }
          100% {
            transform: scale(1);
          }
        }
        @keyframes moku-otp-box-shake {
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
        @keyframes moku-otp-fade {
          from {
            opacity: 0;
            transform: translate3d(0, -4px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
      `}</style>
    </MokuBottomSheet>
  );
}
