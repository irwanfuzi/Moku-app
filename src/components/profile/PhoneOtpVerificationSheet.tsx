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
import { WarningCircle, X } from "@phosphor-icons/react";
import MokuBottomSheet, {
  type MokuBottomSheetRef,
} from "@/components/ui/MokuBottomSheet";
import otpNomorAnim from "@/assets/animations/otp-nomor.json";

interface PhoneOtpVerificationSheetProps {
  isOpen: boolean;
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
const AUTO_VERIFY_DELAY_MS = 320;
const KEYBOARD_SETTLE_MS = 1650;
const COLLAPSE_STAGE_MS = 540;

// Fallback delay saat 5 bintang merah penuh (pada playback speed 0.75)
const PHONE_CHECK_APPEAR_DELAY_MS = 5100;
// Rasio progres animasi Lottie tepat setelah 5 bintang merah penuh
const PHONE_CHECK_PROGRESS_THRESHOLD = 0.80;
// Jeda tahan setelah teks muncul (mencakup animasi centang hijau + jeda diam sebelum sheet turun)
const PHONE_POST_HOLD_MS = 3800;
const PHONE_PLAYBACK_SPEED = 0.75;
// Skala saat ilustrasi HP tampil di tengah
const PHONE_STAGE_SCALE = 1.82;
// Skala saat berubah jadi centang hijau agar ukurannya seimbang dengan ilustrasi HP
const PHONE_CHECK_SCALE = 2.15;
// Frame diam saat ikon ponsel sudah terlihat utuh
const PHONE_IDLE_FRAME = 20;

const SHAKE_DURATION_MS = 460;

// Offset horizontal tiap kotak (indeks 0..5) agar tersedot mengarah tepat ke tengah ilustrasi nomor
const SUCTION_X_OFFSETS = ["210%", "126%", "42%", "-42%", "-126%", "-210%"];
const SUCTION_DELAYS_MS = [50, 25, 0, 0, 25, 50];

function triggerLightHaptic(pattern: number | number[] = 4) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

export default function PhoneOtpVerificationSheet({
  isOpen,
  destination,
  resendCooldown,
  error,
  onClose,
  onVerify,
  onVerifySuccess,
  onResend,
  onClearError,
}: PhoneOtpVerificationSheetProps) {
  const sheetRef = useRef<MokuBottomSheetRef>(null);
  const phoneLottieRef = useRef<LottieRefCurrentProps>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const autoVerifyTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const revealTextTimerRef = useRef<number | null>(null);
  const closeHoldTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);
  const idleFrameTimerRef = useRef<number | null>(null);

  const isVerifyingRef = useRef(false);
  const hasStartedLottieRef = useRef(false);
  const isCheckRevealedRef = useRef(false);
  const hasScheduledCloseRef = useRef(false);
  const sessionIdRef = useRef(0);

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [activeIndex, setActiveIndex] = useState(0);
  const [poppedIndex, setPoppedIndex] = useState<number | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [phase, setPhase] = useState<
    "input" | "verifying" | "collapsing" | "lottie"
  >("input");
  const [showVerifiedText, setShowVerifiedText] = useState(false);

  const focusBox = useCallback((idx: number) => {
    inputRefs.current[idx]?.focus({ preventScroll: true });
  }, []);

  const clearAllTimers = useCallback(() => {
    const timers = [
      autoVerifyTimerRef,
      settleTimerRef,
      collapseTimerRef,
      revealTextTimerRef,
      closeHoldTimerRef,
      shakeTimerRef,
      popTimerRef,
      focusTimerRef,
      idleFrameTimerRef,
    ];
    timers.forEach((ref) => {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    });
  }, []);

  const pauseAtIdleFrame = useCallback(() => {
    try {
      phoneLottieRef.current?.stop();
      phoneLottieRef.current?.goToAndStop(PHONE_IDLE_FRAME, true);
    } catch {
      // ignore if animation instance not ready yet
    }
  }, []);

  const resetSheetState = useCallback(() => {
    isVerifyingRef.current = false;
    hasStartedLottieRef.current = false;
    isCheckRevealedRef.current = false;
    hasScheduledCloseRef.current = false;
    setDigits(Array(OTP_LENGTH).fill(""));
    setActiveIndex(0);
    setPoppedIndex(null);
    setIsShaking(false);
    setShowVerifiedText(false);
    setPhase("input");
    pauseAtIdleFrame();
  }, [pauseAtIdleFrame]);

  useEffect(() => {
    clearAllTimers();
    sessionIdRef.current += 1;

    if (!isOpen) {
      resetSheetState();
      return;
    }

    resetSheetState();

    idleFrameTimerRef.current = window.setTimeout(() => {
      idleFrameTimerRef.current = null;
      pauseAtIdleFrame();
    }, 60);

    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      focusBox(0);
    }, 460);

    return () => {
      clearAllTimers();
    };
  }, [
    clearAllTimers,
    destination,
    focusBox,
    isOpen,
    pauseAtIdleFrame,
    resetSheetState,
  ]);

  const scheduleCloseAfterVerified = useCallback(
    (activeSession: number) => {
      if (
        sessionIdRef.current !== activeSession ||
        !isCheckRevealedRef.current ||
        hasScheduledCloseRef.current
      ) {
        return;
      }
      hasScheduledCloseRef.current = true;

      if (closeHoldTimerRef.current !== null) {
        window.clearTimeout(closeHoldTimerRef.current);
        closeHoldTimerRef.current = null;
      }

      closeHoldTimerRef.current = window.setTimeout(() => {
        closeHoldTimerRef.current = null;
        if (sessionIdRef.current !== activeSession) return;
        sheetRef.current?.closeSheet(() => {
          resetSheetState();
          onVerifySuccess();
        });
      }, PHONE_POST_HOLD_MS);
    },
    [onVerifySuccess, resetSheetState]
  );

  const revealVerifiedState = useCallback(
    (activeSession: number) => {
      if (sessionIdRef.current !== activeSession || isCheckRevealedRef.current) {
        return;
      }
      if (revealTextTimerRef.current !== null) {
        window.clearTimeout(revealTextTimerRef.current);
        revealTextTimerRef.current = null;
      }
      isCheckRevealedRef.current = true;
      setShowVerifiedText(true);
      scheduleCloseAfterVerified(activeSession);
    },
    [scheduleCloseAfterVerified]
  );

  useEffect(() => {
    if (phase !== "lottie" || hasStartedLottieRef.current) return;
    hasStartedLottieRef.current = true;
    const activeSession = sessionIdRef.current;

    setShowVerifiedText(false);
    isCheckRevealedRef.current = false;

    const animItem = phoneLottieRef.current as
      | (LottieRefCurrentProps & {
          animationItem?: {
            totalFrames?: number;
            currentFrame?: number;
            addEventListener?: (
              name: string,
              cb: (e: { currentTime?: number; totalTime?: number }) => void
            ) => void;
            removeEventListener?: (
              name: string,
              cb: (e: { currentTime?: number; totalTime?: number }) => void
            ) => void;
          };
        })
      | null;

    const handleEnterFrame = (e: {
      currentTime?: number;
      totalTime?: number;
    }) => {
      if (sessionIdRef.current !== activeSession || isCheckRevealedRef.current) {
        return;
      }
      const total = e.totalTime || animItem?.animationItem?.totalFrames || 0;
      const current =
        typeof e.currentTime === "number"
          ? e.currentTime
          : animItem?.animationItem?.currentFrame ?? 0;
      if (total > 0 && current / total >= PHONE_CHECK_PROGRESS_THRESHOLD) {
        revealVerifiedState(activeSession);
      }
    };

    try {
      animItem?.animationItem?.addEventListener?.("enterFrame", handleEnterFrame);
      phoneLottieRef.current?.setSpeed(PHONE_PLAYBACK_SPEED);
      phoneLottieRef.current?.goToAndPlay(0, true);
    } catch {
      // ignore
    }

    if (revealTextTimerRef.current !== null) {
      window.clearTimeout(revealTextTimerRef.current);
      revealTextTimerRef.current = null;
    }

    revealTextTimerRef.current = window.setTimeout(() => {
      revealTextTimerRef.current = null;
      revealVerifiedState(activeSession);
    }, PHONE_CHECK_APPEAR_DELAY_MS);

    return () => {
      try {
        animItem?.animationItem?.removeEventListener?.(
          "enterFrame",
          handleEnterFrame
        );
      } catch {
        // ignore
      }
    };
  }, [phase, revealVerifiedState]);

  const handleCancelClose = useCallback(() => {
    if (isVerifyingRef.current || phase !== "input") return;
    triggerLightHaptic(4);
    clearAllTimers();
    inputRefs.current.forEach((el) => el?.blur());
    sheetRef.current?.closeSheet(() => {
      resetSheetState();
    });
  }, [clearAllTimers, phase, resetSheetState]);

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

      const activeSession = sessionIdRef.current;
      inputRefs.current.forEach((el) => el?.blur());
      setShowVerifiedText(false);
      isCheckRevealedRef.current = false;
      setPhase("verifying");
      triggerLightHaptic(6);

      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        if (sessionIdRef.current !== activeSession) return;
        setPhase("collapsing");

        collapseTimerRef.current = window.setTimeout(() => {
          collapseTimerRef.current = null;
          if (sessionIdRef.current !== activeSession) return;
          setPhase("lottie");
        }, COLLAPSE_STAGE_MS);
      }, KEYBOARD_SETTLE_MS);
    },
    [focusBox, onVerify, phase, triggerErrorShake]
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
      height: "calc(60 * var(--u))",
      fontSize: "clamp(22px, calc(26 * var(--u)), 28px)",
      borderStyle: "solid",
      borderRadius: "calc(12 * var(--u))",
      outline: "none",
      WebkitTapHighlightColor: "transparent",
      appearance: "none",
      willChange: "transform, opacity",
    };

    if (phase === "collapsing" || phase === "lottie") {
      const delay = SUCTION_DELAYS_MS[idx];
      return {
        ...base,
        borderWidth: "1px",
        borderColor: "rgba(212, 212, 220, 0.35)",
        backgroundColor: "#FFFFFF",
        color: "#171717",
        boxShadow: "none",
        transform: `translate3d(${SUCTION_X_OFFSETS[idx]}, calc(-182 * var(--u)), 0) scale(0.2)`,
        opacity: 0,
        transition: `transform 480ms cubic-bezier(0.32, 0, 0.67, 0) ${delay}ms, opacity 240ms ease-in ${delay + 210}ms`,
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

  const formattedDestination = `+62 ${destination}`;
  const isComplete = digits.every((d) => d !== "");
  const isLocked = phase !== "input";
  const isCollapsing = phase === "collapsing";
  const showLottieStage = phase === "lottie";
  const isTransitioningOut = isCollapsing || showLottieStage;

  const activeLottieScale = showVerifiedText
    ? PHONE_CHECK_SCALE
    : PHONE_STAGE_SCALE;

  const heroLottieStyle: CSSProperties = {
    width: "calc(192 * var(--u))",
    height: "calc(132 * var(--u))",
    marginTop: "calc(-8 * var(--u))",
    marginBottom: "calc(2 * var(--u))",
    transform: showLottieStage
      ? `translate3d(0, calc(66 * var(--u)), 0) scale(${activeLottieScale})`
      : isCollapsing
      ? "translate3d(0, calc(-6 * var(--u)), 0) scale(1.06)"
      : "translate3d(0, 0, 0) scale(1)",
    transition: "transform 580ms cubic-bezier(0.22, 1, 0.36, 1)",
    willChange: "transform",
  };

  return (
    <MokuBottomSheet
      ref={sheetRef}
      isOpen={isOpen}
      onClose={() => {
        resetSheetState();
        onClose();
      }}
      ariaLabelledBy="moku-phone-otp-sheet-title"
      backButtonPriority={9999}
      zIndexClassName="z-[9998]"
      bottomPaddingUnits={20}
    >
      <div
        style={{ minHeight: "calc(368 * var(--u))" }}
        className="relative flex flex-col justify-center"
      >
        <div
          aria-hidden={showLottieStage}
          className={showLottieStage ? "pointer-events-none" : ""}
        >
          <div className="moku-otp-content-in relative">
            <button
              type="button"
              onClick={handleCancelClose}
              disabled={isLocked}
              aria-label="Batal verifikasi nomor telepon"
              style={{
                top: "calc(0 * var(--u))",
                right: "calc(0 * var(--u))",
              }}
              className={`absolute z-20 flex h-[calc(34*var(--u))] w-[calc(34*var(--u))] cursor-pointer items-center justify-center rounded-full bg-[#F2F2F5] text-[#27272A] transition-[transform,background-color,opacity] duration-300 active:scale-90 active:bg-[#E4E4EA] disabled:pointer-events-none ${
                isTransitioningOut ? "opacity-0" : "opacity-100"
              }`}
            >
              <X
                weight="bold"
                className="h-[calc(16*var(--u))] w-[calc(16*var(--u))]"
              />
            </button>

            <div
              style={{
                paddingTop: "calc(0 * var(--u))",
                marginBottom: "calc(18 * var(--u))",
              }}
              className="flex flex-col items-center text-center"
            >
              <div
                style={heroLottieStyle}
                className="relative z-20 flex items-center justify-center overflow-visible"
              >
                <Lottie
                  lottieRef={phoneLottieRef}
                  animationData={otpNomorAnim}
                  loop={false}
                  autoplay={false}
                  onDOMLoaded={() => {
                    if (phase === "input") {
                      pauseAtIdleFrame();
                    }
                  }}
                  style={{
                    width: "100%",
                    height: "100%",
                    transform: "scale(1.16)",
                  }}
                />
              </div>

              <div
                className={`flex flex-col items-center transition-[opacity,transform] duration-350 ease-out ${
                  isTransitioningOut
                    ? "-translate-y-[calc(8*var(--u))] opacity-0"
                    : "translate-y-0 opacity-100"
                }`}
              >
                <h3
                  id={!showLottieStage ? "moku-phone-otp-sheet-title" : undefined}
                  style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
                  className="font-display text-[calc(22*var(--u))] font-bold leading-tight tracking-[-0.02em] text-[#171717]"
                >
                  Verifikasi Nomor Telepon
                </h3>

                <p
                  style={{ margin: 0 }}
                  className="max-w-[90%] text-[calc(14*var(--u))] font-normal leading-[1.45] text-[#27272A]"
                >
                  Masukkan kode OTP 6 digit yang telah dikirim ke nomor{" "}
                  <span className="font-bold text-[#171717]">
                    {formattedDestination}.
                  </span>
                </p>
              </div>
            </div>

            <div className="relative z-10 px-[calc(4*var(--u))]">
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

            {error && phase === "input" && (
              <p
                role="alert"
                style={{ margin: 0, marginTop: "calc(10 * var(--u))" }}
                className="moku-otp-fade-in flex items-center justify-center gap-[calc(5*var(--u))] text-[calc(12*var(--u))] font-medium text-[#C8102E]"
              >
                <WarningCircle
                  weight="fill"
                  className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0"
                />
                <span>{error}</span>
              </p>
            )}

            <div
              className={`transition-[opacity,transform] duration-350 ease-out ${
                isTransitioningOut
                  ? "translate-y-[calc(10*var(--u))] opacity-0"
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
                className={`relative flex min-h-[calc(50*var(--u))] w-full cursor-pointer items-center justify-center overflow-hidden rounded-[calc(14*var(--u))] px-[calc(18*var(--u))] py-[calc(13*var(--u))] font-display text-[calc(15.5*var(--u))] font-semibold text-white transition-[transform,background-color,opacity] duration-300 ease-out active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed ${
                  phase === "verifying"
                    ? "bg-[#740319]"
                    : isComplete
                    ? "bg-[#740319] active:bg-[#5B0213]"
                    : "bg-[#740319]/45"
                }`}
              >
                {phase === "verifying" && (
                  <span
                    aria-hidden="true"
                    className="moku-progress-fill pointer-events-none absolute inset-0 origin-left bg-[#5B0213]"
                  />
                )}
                <span className="relative z-10">
                  {phase === "verifying" ? "Memverifikasi..." : "Verifikasi"}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div
          aria-hidden={!showLottieStage}
          style={{
            opacity: showLottieStage ? 1 : 0,
            transition: "opacity 360ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
        >
          <div
            style={{
              width: "calc(240 * var(--u))",
              height: "calc(216 * var(--u))",
              marginTop: "calc(12 * var(--u))",
              marginBottom: "calc(14 * var(--u))",
            }}
            aria-hidden="true"
          />

          <div
            style={{ minHeight: "calc(58 * var(--u))" }}
            className="relative flex w-full items-start justify-center"
          >
            {/* Status 1: Memverifikasi... */}
            <div
              aria-hidden={showVerifiedText}
              style={{
                opacity: showLottieStage && !showVerifiedText ? 1 : 0,
                transform:
                  showLottieStage && !showVerifiedText
                    ? "translate3d(0, 0, 0)"
                    : "translate3d(0, calc(-8 * var(--u)), 0)",
                transition:
                  "opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 380ms cubic-bezier(0.22, 1, 0.36, 1)",
                willChange: "transform, opacity",
              }}
              className="absolute inset-x-0 top-0 flex flex-col items-center"
            >
              <h3
                id={
                  showLottieStage && !showVerifiedText
                    ? "moku-phone-otp-sheet-title"
                    : undefined
                }
                style={{ margin: 0, marginBottom: "calc(4 * var(--u))" }}
                className="font-display text-[calc(18.5*var(--u))] font-bold tracking-[-0.015em] text-[#171717]"
              >
                Memverifikasi...
              </h3>
              <p
                style={{ margin: 0 }}
                className="max-w-[85%] text-[calc(13*var(--u))] font-normal leading-[1.45] text-[#52525B]"
              >
                <span className="font-semibold text-[#171717]">
                  {formattedDestination}
                </span>{" "}
                sedang diperiksa...
              </p>
            </div>

            {/* Status 2: Nomor Terverifikasi */}
            <div
              aria-hidden={!showVerifiedText}
              style={{
                opacity: showLottieStage && showVerifiedText ? 1 : 0,
                transform:
                  showLottieStage && showVerifiedText
                    ? "translate3d(0, 0, 0)"
                    : "translate3d(0, calc(10 * var(--u)), 0)",
                transition:
                  "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
                willChange: "transform, opacity",
              }}
              className="absolute inset-x-0 top-0 flex flex-col items-center"
            >
              <h3
                id={
                  showLottieStage && showVerifiedText
                    ? "moku-phone-otp-sheet-title"
                    : undefined
                }
                style={{ margin: 0, marginBottom: "calc(4 * var(--u))" }}
                className="font-display text-[calc(18.5*var(--u))] font-bold tracking-[-0.015em] text-[#171717]"
              >
                Nomor Terverifikasi
              </h3>
              <p
                style={{ margin: 0 }}
                className="max-w-[85%] text-[calc(13*var(--u))] font-normal leading-[1.45] text-[#52525B]"
              >
                <span className="font-semibold text-[#171717]">
                  {formattedDestination}
                </span>{" "}
                berhasil divalidasi.
              </p>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .moku-otp-input:focus,
        .moku-otp-input:focus-visible {
          outline: none !important;
        }
        .moku-progress-fill {
          transform: scaleX(0);
          transform-origin: left center;
          will-change: transform;
          animation: moku-btn-progress ${KEYBOARD_SETTLE_MS}ms linear forwards;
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
        @keyframes moku-btn-progress {
          from {
            transform: scaleX(0);
          }
          to {
            transform: scaleX(1);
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
