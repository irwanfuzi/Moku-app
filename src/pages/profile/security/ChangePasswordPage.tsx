import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";
import { useIonRouter } from "@ionic/react";
import {
  ArrowLeft,
  CheckCircle,
  CircleNotch,
  Eye,
  EyeSlash,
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

const SNACKBAR_VISIBLE_MS = 3200;
const SNACKBAR_EXIT_MS = 420;

type FieldKey = "currentPassword" | "newPassword" | "confirmPassword";
type FieldErrors = Partial<Record<FieldKey, string>>;
type SavePhase = "idle" | "saving" | "saved";

function triggerHaptic(duration: number | number[] = 8) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

export default function ChangePasswordPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const { isDark } = useAppTheme();
  const ionRouter = useIonRouter();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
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

  const toastAutoRef = useRef<number | null>(null);
  const toastExitRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);

  const isMobileView = !isReady || isMobile;
  const isBusy = savePhase !== "idle";

  const rules = [
    {
      id: "min-length",
      label: "Minimal 8 karakter",
      met: newPassword.length >= 8,
    },
    {
      id: "uppercase",
      label: "Mengandung huruf besar (A–Z)",
      met: /[A-Z]/.test(newPassword),
    },
    {
      id: "lowercase",
      label: "Mengandung huruf kecil (a–z)",
      met: /[a-z]/.test(newPassword),
    },
    {
      id: "number",
      label: "Mengandung angka (0–9)",
      met: /\d/.test(newPassword),
    },
  ];

  const isAllRulesMet = rules.every((rule) => rule.met);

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

  const navigateBackSmooth = useCallback(() => {
    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/profile", "backward");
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

  const clearFieldError = (field: FieldKey) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBusy) return;

    const nextErrors: FieldErrors = {};

    if (!currentPassword.trim()) {
      nextErrors.currentPassword = "Kata sandi saat ini wajib diisi.";
    }

    if (!newPassword) {
      nextErrors.newPassword = "Kata sandi baru wajib diisi.";
    } else if (!isAllRulesMet) {
      nextErrors.newPassword =
        "Kata sandi baru belum memenuhi semua ketentuan.";
    } else if (newPassword === currentPassword) {
      nextErrors.newPassword =
        "Kata sandi baru tidak boleh sama dengan kata sandi saat ini.";
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi kata sandi baru wajib diisi.";
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
    }

    setErrors(nextErrors);

    const firstInvalidField = (
      ["currentPassword", "newPassword", "confirmPassword"] as FieldKey[]
    ).find((key) => Boolean(nextErrors[key]));

    if (firstInvalidField) {
      triggerHaptic(14);
      triggerToast("Periksa kembali kolom yang bertanda merah.", "error");
      const idMap: Record<FieldKey, string> = {
        currentPassword: "cp-current",
        newPassword: "cp-new",
        confirmPassword: "cp-confirm",
      };
      const el = document.getElementById(idMap[firstInvalidField]);
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    triggerHaptic(10);
    setSavePhase("saving");

    saveTimerRef.current = window.setTimeout(() => {
      setSavePhase("saved");
      triggerHaptic([8, 30, 10]);
      triggerToast("Kata sandi berhasil diperbarui.", "success");

      doneTimerRef.current = window.setTimeout(() => {
        navigateBackSmooth();
      }, 650);
    }, 650);
  };

  const getInputClass = (hasError: boolean) =>
    `moku-cp-input h-[calc(46*var(--u))] w-full rounded-[calc(11*var(--u))] border pl-[calc(14*var(--u))] pr-[calc(44*var(--u))] text-[calc(14*var(--u))] font-normal !outline-none focus:outline-none focus-visible:outline-none ${
      hasError
        ? isDark
          ? "border-[#F2385A] bg-[#2A1419] text-[#F2F2F2] placeholder:text-[#A1A1AA] focus:border-[#F2385A] focus:ring-2 focus:ring-[#F2385A]/20"
          : "border-[#BF0B2C] bg-[#FFF9FA] text-[#171717] placeholder:text-[#9E9EA9] focus:border-[#BF0B2C] focus:ring-2 focus:ring-[#BF0B2C]/15"
        : isDark
          ? "border-[#2B2B30] bg-[#1C1C1F] text-[#F2F2F2] placeholder:text-[#71717A] focus:border-[#BF0B2C] focus:ring-2 focus:ring-[#BF0B2C]/20"
          : "border-[#D8D8E0] bg-white text-[#171717] placeholder:text-[#9E9EA9] focus:border-[#730217] focus:ring-2 focus:ring-[#730217]/15"
    }`;

  const labelClass = isDark ? "text-[#F2F2F2]" : "text-[#171717]";
  const eyeBtnClass = isDark
    ? "text-[#A1A1AA] active:bg-[#2A2A2F]"
    : "text-[#3F3F46] active:bg-[#F2F2F2]";
  const errorTextClass = isDark ? "text-[#F2385A]" : "text-[#BF0B2C]";

  const pageStyle: CSSProperties = {
    ...MOBILE_SCALE_VARS,
    transform: dragX > 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
    opacity: dragX > 0 ? Math.max(0.65, 1 - dragX / 480) : 1,
    transition: isDragging
      ? "none"
      : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
  };

  return (
    <main
      style={pageStyle}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={`min-h-dvh w-full min-w-0 overflow-x-clip pb-[calc(40*var(--u)+env(safe-area-inset-bottom))] ${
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
            Ubah Kata Sandi
          </h1>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="moku-cp-enter mx-auto w-full max-w-[680px] px-[calc(16*var(--u))] pt-[calc(22*var(--u))]"
      >
        <div className="space-y-[calc(18*var(--u))]">
          {/* Kata Sandi Saat Ini */}
          <div>
            <label
              htmlFor="cp-current"
              className={`mb-[calc(8*var(--u))] block font-display text-[calc(13.5*var(--u))] font-bold ${labelClass}`}
            >
              Kata Sandi Saat Ini <span className="text-[#BF0B2C]">*</span>
            </label>
            <div className="relative flex items-center">
              <input
                id="cp-current"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                disabled={isBusy}
                aria-invalid={Boolean(errors.currentPassword)}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  clearFieldError("currentPassword");
                }}
                placeholder="Masukkan kata sandi saat ini"
                className={getInputClass(Boolean(errors.currentPassword))}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={
                  showCurrent
                    ? "Sembunyikan kata sandi saat ini"
                    : "Tampilkan kata sandi saat ini"
                }
                className={`absolute right-[calc(6*var(--u))] flex h-[calc(34*var(--u))] w-[calc(34*var(--u))] cursor-pointer items-center justify-center rounded-full ${eyeBtnClass}`}
              >
                {showCurrent ? (
                  <Eye
                    weight="regular"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                  />
                ) : (
                  <EyeSlash
                    weight="regular"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                  />
                )}
              </button>
            </div>
            {errors.currentPassword && (
              <p
                role="alert"
                style={{ margin: 0, marginTop: "calc(5 * var(--u))" }}
                className={`moku-cp-fade flex items-center gap-[calc(4*var(--u))] text-[calc(11.5*var(--u))] font-medium ${errorTextClass}`}
              >
                <WarningCircle
                  weight="fill"
                  className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0"
                />
                <span>{errors.currentPassword}</span>
              </p>
            )}
          </div>

          {/* Kata Sandi Baru */}
          <div>
            <label
              htmlFor="cp-new"
              className={`mb-[calc(8*var(--u))] block font-display text-[calc(13.5*var(--u))] font-bold ${labelClass}`}
            >
              Kata Sandi Baru <span className="text-[#BF0B2C]">*</span>
            </label>
            <div className="relative flex items-center">
              <input
                id="cp-new"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                disabled={isBusy}
                aria-invalid={Boolean(errors.newPassword)}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  clearFieldError("newPassword");
                  if (confirmPassword && e.target.value === confirmPassword) {
                    clearFieldError("confirmPassword");
                  }
                }}
                placeholder="Masukkan kata sandi baru"
                className={getInputClass(Boolean(errors.newPassword))}
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={
                  showNew
                    ? "Sembunyikan kata sandi baru"
                    : "Tampilkan kata sandi baru"
                }
                className={`absolute right-[calc(6*var(--u))] flex h-[calc(34*var(--u))] w-[calc(34*var(--u))] cursor-pointer items-center justify-center rounded-full ${eyeBtnClass}`}
              >
                {showNew ? (
                  <Eye
                    weight="regular"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                  />
                ) : (
                  <EyeSlash
                    weight="regular"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                  />
                )}
              </button>
            </div>
            {errors.newPassword && (
              <p
                role="alert"
                style={{ margin: 0, marginTop: "calc(5 * var(--u))" }}
                className={`moku-cp-fade flex items-center gap-[calc(4*var(--u))] text-[calc(11.5*var(--u))] font-medium ${errorTextClass}`}
              >
                <WarningCircle
                  weight="fill"
                  className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0"
                />
                <span>{errors.newPassword}</span>
              </p>
            )}
          </div>

          {/* Kartu Ketentuan Kata Sandi (Netral #F2F2F2 / Gelap + Aksen Monokrom Marun) */}
          <section
            className={`rounded-[calc(12*var(--u))] border px-[calc(16*var(--u))] py-[calc(14*var(--u))] ${
              isDark
                ? "border-[#2B2B30] bg-[#1C1C1F]"
                : "border-[#E6E6EA] bg-[#F2F2F2]"
            }`}
          >
            <h2
              style={{ margin: 0, marginBottom: "calc(10 * var(--u))" }}
              className={`font-display text-[calc(13.5*var(--u))] font-bold ${
                isDark ? "text-[#F2385A]" : "text-[#730217]"
              }`}
            >
              Ketentuan Kata Sandi
            </h2>

            <ul
              style={{ margin: 0, padding: 0, listStyle: "none" }}
              className="space-y-[calc(8*var(--u))]"
            >
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className="flex items-center gap-[calc(10*var(--u))] text-[calc(13*var(--u))] leading-snug"
                >
                  {rule.met ? (
                    <CheckCircle
                      weight="fill"
                      className={`h-[calc(15*var(--u))] w-[calc(15*var(--u))] shrink-0 ${
                        isDark ? "text-[#F2385A]" : "text-[#730217]"
                      }`}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`mx-[calc(3*var(--u))] inline-block h-[calc(8*var(--u))] w-[calc(8*var(--u))] shrink-0 rounded-full ${
                        isDark ? "bg-[#52525B]" : "bg-[#B8B8C2]"
                      }`}
                    />
                  )}
                  <span
                    className={
                      rule.met
                        ? isDark
                          ? "font-medium text-[#F2F2F2]"
                          : "font-medium text-[#171717]"
                        : isDark
                          ? "font-normal text-[#A1A1AA]"
                          : "font-normal text-[#6B6B76]"
                    }
                  >
                    {rule.label}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Konfirmasi Kata Sandi Baru */}
          <div>
            <label
              htmlFor="cp-confirm"
              className={`mb-[calc(8*var(--u))] block font-display text-[calc(13.5*var(--u))] font-bold ${labelClass}`}
            >
              Konfirmasi Kata Sandi Baru{" "}
              <span className="text-[#BF0B2C]">*</span>
            </label>
            <div className="relative flex items-center">
              <input
                id="cp-confirm"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                disabled={isBusy}
                aria-invalid={Boolean(errors.confirmPassword)}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearFieldError("confirmPassword");
                }}
                placeholder="Ulangi kata sandi baru"
                className={getInputClass(Boolean(errors.confirmPassword))}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={
                  showConfirm
                    ? "Sembunyikan konfirmasi kata sandi baru"
                    : "Tampilkan konfirmasi kata sandi baru"
                }
                className={`absolute right-[calc(6*var(--u))] flex h-[calc(34*var(--u))] w-[calc(34*var(--u))] cursor-pointer items-center justify-center rounded-full ${eyeBtnClass}`}
              >
                {showConfirm ? (
                  <Eye
                    weight="regular"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                  />
                ) : (
                  <EyeSlash
                    weight="regular"
                    className="h-[calc(19*var(--u))] w-[calc(19*var(--u))]"
                  />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p
                role="alert"
                style={{ margin: 0, marginTop: "calc(5 * var(--u))" }}
                className={`moku-cp-fade flex items-center gap-[calc(4*var(--u))] text-[calc(11.5*var(--u))] font-medium ${errorTextClass}`}
              >
                <WarningCircle
                  weight="fill"
                  className="h-[calc(14*var(--u))] w-[calc(14*var(--u))] shrink-0"
                />
                <span>{errors.confirmPassword}</span>
              </p>
            )}
          </div>
        </div>

        {/* Tombol Simpan Perubahan */}
        <div style={{ marginTop: "calc(28 * var(--u))" }}>
          <button
            type="submit"
            disabled={isBusy}
            className={`flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(11*var(--u))] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(15*var(--u))] font-semibold text-white transition-[transform,background-color,opacity] duration-240 ease-out active:scale-[0.985] disabled:cursor-not-allowed ${
              savePhase === "saved"
                ? "bg-[#15803D]"
                : savePhase === "saving"
                  ? "bg-[#5B0112]"
                  : isDark
                    ? "bg-[#BF0B2C] hover:bg-[#A60926] active:bg-[#8E0720]"
                    : "bg-[#730217] hover:bg-[#5E0213] active:bg-[#520110]"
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
            {savePhase === "idle" && <span>Simpan Perubahan</span>}
          </button>
        </div>
      </form>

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
        .moku-cp-input:focus,
        .moku-cp-input:focus-visible {
          outline: none !important;
        }
        .moku-cp-enter {
          animation: moku-cp-in 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .moku-cp-fade {
          animation: moku-cp-fade-in 280ms ease-out both;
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
        @keyframes moku-cp-in {
          from {
            opacity: 0;
            transform: translate3d(0, 12px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes moku-cp-fade-in {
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
