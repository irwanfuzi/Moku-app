import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import {
  CircleNotch,
  EnvelopeSimple,
  PencilSimpleLine,
  Phone,
  WarningCircle,
} from "@phosphor-icons/react";
import MokuBottomSheet, {
  type MokuBottomSheetRef,
} from "@/components/ui/MokuBottomSheet";

export type OtpTarget = "email" | "phone";
type VerifyPhase = "input" | "verifying" | "collapsing" | "envelope" | "verified";

interface OtpVerificationSheetProps {
  isOpen: boolean;
  target: OtpTarget;
  destination: string;
  resendCooldown: number;
  error?: string;
  onClose: () => void;
  onChangeDestination: () => void;
  /** Kembalikan true jika kode valid, false jika tidak valid */
  onVerify: (code: string) => boolean;
  /** Dipanggil setelah bottom sheet selesai meluncur turun saat verifikasi berhasil */
  onVerifySuccess: () => void;
  onResend: () => void;
  onClearError?: () => void;
}

const OTP_LENGTH = 6;
const AUTO_VERIFY_DELAY_MS = 260;
const KEYBOARD_SETTLE_MS = 380;
// Sengaja overlap (340ms) agar amplop langsung mekar pas kotak bertemu di tengah (tanpa frame kosong)
const COLLAPSE_OVERLAP_MS = 340;
const ENVELOPE_STAGE_MS = 820;
const VERIFIED_HOLD_MS = 1650;
const SHAKE_DURATION_MS = 460;

// Offset horizontal tiap kotak (indeks 0..5) agar menyatu tepat ke titik tengah grid
const COLLAPSE_OFFSETS = ["260%", "156%", "52%", "-52%", "-156%", "-260%"];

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
  onChangeDestination,
  onVerify,
  onVerifySuccess,
  onResend,
  onClearError,
}: OtpVerificationSheetProps) {
  const sheetRef = useRef<MokuBottomSheetRef>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const autoVerifyTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const collapseTimerRef = useRef<number | null>(null);
  const envelopeTimerRef = useRef<number | null>(null);
  const closeHoldTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [activeIndex, setActiveIndex] = useState(0);
  const [poppedIndex, setPoppedIndex] = useState<number | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [phase, setPhase] = useState<VerifyPhase>("input");

  const focusBox = useCallback((idx: number) => {
    inputRefs.current[idx]?.focus({ preventScroll: true });
  }, []);

  const clearAllTimers = useCallback(() => {
    const timers = [
      autoVerifyTimerRef,
      settleTimerRef,
      collapseTimerRef,
      envelopeTimerRef,
      closeHoldTimerRef,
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
      return;
    }

    setDigits(Array(OTP_LENGTH).fill(""));
    setActiveIndex(0);
    setPoppedIndex(null);
    setIsShaking(false);
    setPhase("input");

    const focusTimer = window.setTimeout(() => {
      focusBox(0);
    }, 460);

    return () => {
      window.clearTimeout(focusTimer);
      clearAllTimers();
    };
  }, [clearAllTimers, focusBox, isOpen, destination, target]);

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
      if (phase !== "input") return;
      if (autoVerifyTimerRef.current !== null) {
        window.clearTimeout(autoVerifyTimerRef.current);
        autoVerifyTimerRef.current = null;
      }

      const valid = onVerify(codeToVerify);
      if (!valid) {
        triggerLightHaptic([12, 24, 12]);
        triggerErrorShake();
        focusBox(OTP_LENGTH - 1);
        return;
      }

      // Tahap 1: Tutup keyboard dulu dengan tenang
      inputRefs.current.forEach((el) => el?.blur());
      setPhase("verifying");
      triggerLightHaptic(8);

      // Tahap 2: Semua kotak OTP meluncur menyatu ke tengah
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        setPhase("collapsing");

        // Tahap 3 (Overlap): Tepat saat kotak bertemu di tengah, ilustrasi amplop langsung mekar
        collapseTimerRef.current = window.setTimeout(() => {
          collapseTimerRef.current = null;
          setPhase("envelope");
          triggerLightHaptic(6);

          // Tahap 4: GPU Crossfade ke lingkaran hijau + centang + burst
          envelopeTimerRef.current = window.setTimeout(() => {
            envelopeTimerRef.current = null;
            setPhase("verified");
            triggerLightHaptic([8, 30, 12]);

            // Tahap 5: Tahan nyaman sebelum sheet turun
            closeHoldTimerRef.current = window.setTimeout(() => {
              closeHoldTimerRef.current = null;
              sheetRef.current?.closeSheet(() => {
                onVerifySuccess();
              });
            }, VERIFIED_HOLD_MS);
          }, ENVELOPE_STAGE_MS);
        }, COLLAPSE_OVERLAP_MS);
      }, KEYBOARD_SETTLE_MS);
    },
    [focusBox, onVerify, onVerifySuccess, phase, triggerErrorShake]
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
    if (phase !== "input") return;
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
    if (phase !== "input") return;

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
    if (phase !== "input") return;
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

  const handleChangeDestination = () => {
    if (phase !== "input") return;
    clearAllTimers();
    inputRefs.current.forEach((el) => el?.blur());
    sheetRef.current?.closeSheet(() => {
      onChangeDestination();
    });
  };

  const getOtpBoxStyle = (
    idx: number,
    isFocused: boolean,
    hasValue: boolean
  ): CSSProperties => {
    const base: CSSProperties = {
      height: "calc(54 * var(--u))",
      fontSize: "clamp(24px, calc(28 * var(--u)), 30px)",
      borderStyle: "solid",
      outline: "none",
      WebkitTapHighlightColor: "transparent",
      appearance: "none",
      willChange: "transform, opacity",
    };

    if (phase === "collapsing" || phase === "envelope" || phase === "verified") {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "#740319",
        backgroundColor: "#FCECEF",
        color: "transparent",
        boxShadow: "none",
        transform: `translate3d(${COLLAPSE_OFFSETS[idx]}, 0, 0) scale(0.65)`,
        opacity: 0,
        transition:
          "transform 420ms cubic-bezier(0.32, 0.72, 0, 1), opacity 300ms ease-in 80ms, background-color 220ms ease, border-color 220ms ease, color 160ms ease",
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
        borderWidth: "2px",
        borderColor: "#740319",
        backgroundColor: "#FFFFFF",
        color: "#171717",
        boxShadow: "0 0 0 3px rgba(116, 3, 25, 0.10)",
      };
    }

    if (hasValue) {
      return {
        ...base,
        borderWidth: "1.5px",
        borderColor: "rgba(116, 3, 25, 0.42)",
        backgroundColor: "#FDF8F9",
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
  const showCenterStage = phase === "envelope" || phase === "verified";
  const isVerified = phase === "verified";
  const showSixDigitBurst = isComplete && !error && (phase === "input" || phase === "verifying");

  return (
    <MokuBottomSheet
      ref={sheetRef}
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="moku-otp-sheet-title"
      backButtonPriority={9999}
      zIndexClassName="z-[9998]"
      bottomPaddingUnits={18}
    >
      <div
        style={{ minHeight: "calc(300 * var(--u))" }}
        className="relative flex flex-col justify-center overflow-hidden"
      >
        {/* LAYER 1: Form Input OTP */}
        <div
          aria-hidden={showCenterStage}
          style={{
            opacity: showCenterStage ? 0 : 1,
            transition: "opacity 280ms ease-out",
          }}
          className={showCenterStage ? "pointer-events-none" : ""}
        >
          <div className="moku-otp-content-in">
            {/* Header */}
            <div
              style={{ marginBottom: "calc(22 * var(--u))" }}
              className={`flex items-start gap-[calc(14*var(--u))] pt-[calc(4*var(--u))] transition-[opacity,transform] duration-350 ease-out ${
                isCollapsing
                  ? "-translate-y-[calc(8*var(--u))] opacity-0"
                  : "translate-y-0 opacity-100"
              }`}
            >
              <div
                style={{
                  width: "calc(48 * var(--u))",
                  height: "calc(48 * var(--u))",
                }}
                className="flex shrink-0 items-center justify-center rounded-[calc(12*var(--u))] bg-[#FCECEF] text-[#740319]"
              >
                {isEmail ? (
                  <EnvelopeSimple
                    weight="regular"
                    className="h-[calc(24*var(--u))] w-[calc(24*var(--u))]"
                  />
                ) : (
                  <Phone
                    weight="regular"
                    className="h-[calc(24*var(--u))] w-[calc(24*var(--u))]"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 text-left">
                <h3
                  id={!showCenterStage ? "moku-otp-sheet-title" : undefined}
                  style={{ margin: 0, marginBottom: "calc(4 * var(--u))" }}
                  className="font-display text-[calc(19*var(--u))] font-bold leading-tight tracking-[-0.015em] text-[#171717]"
                >
                  {isEmail ? "Verifikasi Email" : "Verifikasi Nomor Telepon"}
                </h3>
                <p
                  style={{ margin: 0 }}
                  className="text-[calc(13.5*var(--u))] font-normal leading-[1.45] text-[#4B4B55]"
                >
                  Masukkan 6 digit kode OTP yang telah dikirim ke{" "}
                  {isEmail ? "email" : "nomor"}{" "}
                  <span className="font-semibold text-[#171717]">
                    {formattedDestination}.
                  </span>
                </p>
              </div>
            </div>

            {/* 6 Kotak Input OTP + 3 Garis Burst Marun di kanan atas kotak ke-6 (ala Storyboard GIF) */}
            <div className="relative px-[calc(6*var(--u))]">
              {showSixDigitBurst && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 36 36"
                  style={{
                    width: "calc(28 * var(--u))",
                    height: "calc(28 * var(--u))",
                    top: "calc(-16 * var(--u))",
                    right: "calc(-4 * var(--u))",
                  }}
                  className="moku-burst-pop pointer-events-none absolute z-20"
                  fill="none"
                >
                  <line
                    x1="8"
                    y1="15"
                    x2="11"
                    y2="4"
                    stroke="#740319"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="15"
                    y1="19"
                    x2="25"
                    y2="11"
                    stroke="#740319"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="19"
                    y1="26"
                    x2="31"
                    y2="24"
                    stroke="#740319"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>
              )}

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
                      className={`moku-otp-input w-full rounded-[calc(12*var(--u))] text-center font-display font-bold leading-none caret-[#740319] transition-[border-color,background-color,box-shadow,color] duration-250 ease-out ${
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
                <WarningCircle
                  weight="fill"
                  className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0"
                />
                <span>{error}</span>
              </p>
            )}

            {/* Bagian Bawah Form */}
            <div
              className={`transition-[opacity,transform] duration-350 ease-out ${
                isCollapsing
                  ? "translate-y-[calc(8*var(--u))] opacity-0"
                  : "translate-y-0 opacity-100"
              }`}
            >
              <button
                type="button"
                onClick={() => executeVerify(digits.join(""))}
                disabled={isLocked || !isComplete}
                style={{ marginTop: "calc(22 * var(--u))" }}
                className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(12*var(--u))] px-[calc(18*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(15*var(--u))] font-semibold text-white transition-[transform,background-color,opacity] duration-300 ease-out active:scale-[0.985] disabled:cursor-not-allowed ${
                  phase === "verifying"
                    ? "bg-[#5B0213]"
                    : isComplete
                    ? "bg-[#740319] active:bg-[#5B0213]"
                    : "bg-[#740319]/45"
                }`}
              >
                {phase === "verifying" ? (
                  <>
                    <CircleNotch
                      weight="bold"
                      className="moku-spin-smooth h-[calc(18*var(--u))] w-[calc(18*var(--u))] text-white"
                    />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  <span>Verifikasi</span>
                )}
              </button>

              <div
                style={{
                  marginTop: "calc(16 * var(--u))",
                  marginBottom: "calc(18 * var(--u))",
                }}
                className="text-center text-[calc(13*var(--u))] text-[#3F3F46]"
              >
                <span>Belum menerima kode? </span>
                {resendCooldown > 0 ? (
                  <>
                    <span>Kirim ulang dalam </span>
                    <span className="font-semibold text-[#740319] underline underline-offset-2">
                      {resendCooldown} detik
                    </span>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={onResend}
                    className="cursor-pointer font-semibold text-[#740319] underline underline-offset-2 active:opacity-75 disabled:opacity-50"
                  >
                    Kirim ulang
                  </button>
                )}
              </div>

              <div
                style={{ paddingTop: "calc(14 * var(--u))" }}
                className="border-t border-[#EFEFF3] text-center"
              >
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={handleChangeDestination}
                  className="inline-flex cursor-pointer items-center justify-center gap-[calc(8*var(--u))] py-[calc(4*var(--u))] font-display text-[calc(14*var(--u))] font-semibold text-[#740319] underline underline-offset-4 transition-opacity duration-200 active:opacity-75 disabled:opacity-50"
                >
                  <PencilSimpleLine
                    weight="regular"
                    className="h-[calc(17*var(--u))] w-[calc(17*var(--u))]"
                  />
                  <span>{isEmail ? "Ubah Email" : "Ubah Nomor Telepon"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* LAYER 2: Center Stage — Ilustrasi Bergaya Storyboard GIF (100% GPU Transform + Opacity) */}
        <div
          aria-hidden={!showCenterStage}
          style={{
            opacity: showCenterStage ? 1 : 0,
            transform: showCenterStage ? "scale(1)" : "scale(0.84)",
            transition:
              "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
            willChange: "transform, opacity",
          }}
          className={`absolute inset-0 flex flex-col items-center justify-center text-center ${
            showCenterStage ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          {/* Dekorasi Gelombang Soft Pink / Hijau Halus di Latar (ala Storyboard GIF) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 280"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            fill="none"
          >
            <path
              d="M0 0 H148 C118 46 68 62 0 84 Z"
              fill={isVerified ? "#DCFCE7" : "#FCECEF"}
              style={{
                opacity: 0.72,
                transition: "fill 600ms ease-out",
              }}
            />
            <path
              d="M360 280 H195 C235 232 292 222 360 198 Z"
              fill={isVerified ? "#DCFCE7" : "#FCECEF"}
              style={{
                opacity: 0.72,
                transition: "fill 600ms ease-out",
              }}
            />
          </svg>

          {/* Container Aset Utama 136u */}
          <div
            style={{
              width: "calc(136 * var(--u))",
              height: "calc(136 * var(--u))",
              marginBottom: "calc(20 * var(--u))",
            }}
            className="relative z-10 flex items-center justify-center"
          >
            {/* Halo Luar Pink (memudar keluar saat verified) */}
            <span
              aria-hidden="true"
              style={{
                opacity: showCenterStage && !isVerified ? 1 : 0,
                transform:
                  showCenterStage && !isVerified ? "scale(1)" : "scale(0.85)",
                transition:
                  "opacity 500ms ease-out, transform 500ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="absolute inset-0 rounded-full bg-[#FCECEF]/80"
            />

            {/* Halo Luar Hijau (memudar masuk saat verified — terpisah agar tidak snap) */}
            <span
              aria-hidden="true"
              style={{
                opacity: isVerified ? 1 : 0,
                transform: isVerified ? "scale(1)" : "scale(0.75)",
                transition:
                  "opacity 550ms ease-out, transform 650ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="absolute inset-0 rounded-full bg-[#22C55E]/14"
            />

            {/* Ripple Pulse Hijau */}
            {isVerified && (
              <span
                aria-hidden="true"
                className="moku-morph-ring absolute inset-[calc(12*var(--u))] rounded-full border-2 border-[#22C55E]/40"
              />
            )}

            {/* 3 Garis Burst Hijau di kanan atas (konsisten dengan burst marun di Storyboard GIF) */}
            {isVerified && (
              <svg
                aria-hidden="true"
                viewBox="0 0 40 40"
                style={{
                  width: "calc(36 * var(--u))",
                  height: "calc(36 * var(--u))",
                  top: "calc(-2 * var(--u))",
                  right: "calc(-2 * var(--u))",
                }}
                className="moku-verified-burst pointer-events-none absolute z-30"
                fill="none"
              >
                <line
                  x1="10"
                  y1="16"
                  x2="13"
                  y2="4"
                  stroke="#16A34A"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
                <line
                  x1="18"
                  y1="21"
                  x2="29"
                  y2="12"
                  stroke="#22C55E"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
                <line
                  x1="22"
                  y1="29"
                  x2="35"
                  y2="27"
                  stroke="#16A34A"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {/* LAYER A: Ilustrasi Amplop/Telepon (GPU opacity + scale keluar saat verified) */}
            <div
              style={{
                width: "calc(108 * var(--u))",
                height: "calc(108 * var(--u))",
                opacity: isVerified ? 0 : 1,
                transform: isVerified
                  ? "scale(0.68) rotate(-8deg)"
                  : "scale(1) rotate(0deg)",
                transition:
                  "opacity 450ms cubic-bezier(0.22, 1, 0.36, 1), transform 500ms cubic-bezier(0.22, 1, 0.36, 1)",
                willChange: "transform, opacity",
              }}
              className={`absolute flex items-center justify-center rounded-[calc(28*var(--u))] border border-[#F5CBD3] bg-[#FFF5F7] shadow-[0_12px_26px_-10px_rgba(116,3,25,0.18)] ${
                showCenterStage && !isVerified ? "moku-badge-float" : ""
              }`}
            >
              {isEmail ? (
                /* Custom SVG Amplop bersih bergaya ilustrasi Storyboard */
                <svg
                  viewBox="0 0 80 80"
                  className="h-[calc(62*var(--u))] w-[calc(62*var(--u))]"
                  fill="none"
                >
                  <rect
                    x="10"
                    y="19"
                    width="60"
                    height="42"
                    rx="9"
                    fill="#FFFFFF"
                    stroke="#740319"
                    strokeWidth="3.5"
                  />
                  <path
                    d="M13 24 L40 44 L67 24"
                    stroke="#740319"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="40" cy="43" r="4.5" fill="#FCECEF" stroke="#740319" strokeWidth="2.5" />
                </svg>
              ) : (
                <Phone
                  weight="duotone"
                  className="h-[calc(52*var(--u))] w-[calc(52*var(--u))] text-[#740319]"
                />
              )}
            </div>

            {/* LAYER B: Lingkaran Hijau Gradasi + Centang (Layer terpisah -> GPU opacity + spring scale, ZERO SNAP!) */}
            <div
              style={{
                width: "calc(108 * var(--u))",
                height: "calc(108 * var(--u))",
                background:
                  "linear-gradient(145deg, #22C55E 0%, #15803D 100%)",
                boxShadow:
                  "0 16px 34px -10px rgba(22, 163, 74, 0.45), inset 0 1.5px 2px rgba(255, 255, 255, 0.35)",
                opacity: isVerified ? 1 : 0,
                transform: isVerified ? "scale(1)" : "scale(0.62)",
                transition:
                  "opacity 420ms cubic-bezier(0.22, 1, 0.36, 1) 80ms, transform 680ms cubic-bezier(0.34, 1.56, 0.64, 1) 60ms",
                willChange: "transform, opacity",
              }}
              className="absolute flex items-center justify-center rounded-full"
            >
              {isVerified && (
                <svg
                  viewBox="0 0 56 56"
                  className="h-[calc(58*var(--u))] w-[calc(58*var(--u))]"
                  fill="none"
                >
                  <path
                    d="M14.5 29.2 C18 32.8 21.4 36.2 23.8 38.4 C29.6 32 35.8 24.4 42 17.8"
                    stroke="#FFFFFF"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="moku-morph-check"
                  />
                </svg>
              )}
            </div>
          </div>

          <h3
            id={showCenterStage ? "moku-otp-sheet-title" : undefined}
            style={{ margin: 0, marginBottom: "calc(6 * var(--u))" }}
            className="relative z-10 font-display text-[calc(21*var(--u))] font-bold tracking-[-0.015em] text-[#171717]"
          >
            {isVerified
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
            {isVerified ? "berhasil divalidasi." : "sedang diperiksa..."}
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
        .moku-burst-pop {
          animation: moku-burst-enter 380ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }
        .moku-verified-burst {
          animation: moku-burst-enter 480ms cubic-bezier(0.34, 1.56, 0.64, 1) 260ms both;
        }
        .moku-badge-float {
          animation: moku-float-gentle 1400ms cubic-bezier(0.45, 0, 0.55, 1) infinite;
        }
        .moku-morph-ring {
          animation: moku-ring-pulse 1300ms cubic-bezier(0.22, 1, 0.36, 1) 140ms forwards;
        }
        .moku-morph-check {
          stroke-dasharray: 56;
          stroke-dashoffset: 56;
          animation: moku-draw-stroke 620ms cubic-bezier(0.22, 1, 0.36, 1) 220ms forwards;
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
        @keyframes moku-burst-enter {
          0% {
            opacity: 0;
            transform: scale(0.35) translate3d(-4px, 4px, 0);
          }
          100% {
            opacity: 1;
            transform: scale(1) translate3d(0, 0, 0);
          }
        }
        @keyframes moku-float-gentle {
          0%, 100% {
            transform: translate3d(0, 0, 0) scale(1);
          }
          50% {
            transform: translate3d(0, -5px, 0) scale(1.03);
          }
        }
        @keyframes moku-ring-pulse {
          0% {
            opacity: 0.85;
            transform: scale(0.9);
          }
          100% {
            opacity: 0;
            transform: scale(1.48);
          }
        }
        @keyframes moku-draw-stroke {
          to {
            stroke-dashoffset: 0;
          }
        }
      `}</style>
    </MokuBottomSheet>
  );
}
