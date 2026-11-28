import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";

export interface MokuBottomSheetRef {
  closeSheet: (onAfterClose?: () => void) => void;
}

interface MokuBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  ariaLabelledBy?: string;
  backButtonPriority?: number;
  zIndexClassName?: string;
  bottomPaddingUnits?: number;
}

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const OPEN_DURATION_MS = 420;
const CLOSE_DURATION_MS = 500;
const SWIPE_CLOSE_DISTANCE_PX = 90;
const SWIPE_CLOSE_VELOCITY_PX_MS = 0.4;

const MokuBottomSheet = forwardRef<MokuBottomSheetRef, MokuBottomSheetProps>(
  function MokuBottomSheet(
    {
      isOpen,
      onClose,
      children,
      ariaLabelledBy,
      backButtonPriority = 9990,
      zIndexClassName = "z-[9995]",
      bottomPaddingUnits = 18,
    },
    ref
  ) {
    const [shouldRender, setShouldRender] = useState(isOpen);
    const [isVisible, setIsVisible] = useState(false);
    const [keyboardOffset, setKeyboardOffset] = useState(0);
    const [dragY, setDragY] = useState(0);
    const [isDragging, setIsDragging] = useState(false);

    const isClosingRef = useRef(false);
    const closeTimerRef = useRef<number | null>(null);
    const openRafRef = useRef<number | null>(null);
    const swipeRef = useRef<{
      startY: number;
      startTime: number;
      active: boolean;
    }>({
      startY: 0,
      startTime: 0,
      active: false,
    });

    const clearTimers = useCallback(() => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (openRafRef.current !== null) {
        window.cancelAnimationFrame(openRafRef.current);
        openRafRef.current = null;
      }
    }, []);

    const closeSheet = useCallback(
      (onAfterClose?: () => void) => {
        if (isClosingRef.current) return;
        isClosingRef.current = true;
        clearTimers();

        setIsDragging(false);
        setDragY(0);
        setIsVisible(false);

        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null;
          setShouldRender(false);
          setKeyboardOffset(0);
          isClosingRef.current = false;
          onClose();
          onAfterClose?.();
        }, CLOSE_DURATION_MS);
      },
      [clearTimers, onClose]
    );

    useImperativeHandle(
      ref,
      () => ({
        closeSheet,
      }),
      [closeSheet]
    );

    // Sinkronkan mount/unmount dengan prop isOpen
    useEffect(() => {
      if (isOpen) {
        clearTimers();
        isClosingRef.current = false;
        setShouldRender(true);
        setDragY(0);
        setIsDragging(false);

        openRafRef.current = window.requestAnimationFrame(() => {
          openRafRef.current = window.requestAnimationFrame(() => {
            setIsVisible(true);
            openRafRef.current = null;
          });
        });
      } else if (shouldRender && !isClosingRef.current) {
        clearTimers();
        setIsVisible(false);
        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null;
          setShouldRender(false);
          setKeyboardOffset(0);
        }, CLOSE_DURATION_MS);
      }

      return () => {
        clearTimers();
      };
    }, [clearTimers, isOpen, shouldRender]);

    // Kunci scroll body saat bottom sheet aktif
    useEffect(() => {
      if (!shouldRender) return;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }, [shouldRender]);

    // Stabilkan posisi sheet di atas keyboard mobile menggunakan visualViewport
    useEffect(() => {
      if (!shouldRender || typeof window === "undefined") return;
      const vv = window.visualViewport;
      if (!vv) return;

      const updateKeyboardOffset = () => {
        const offset = Math.max(
          0,
          window.innerHeight - vv.height - vv.offsetTop
        );
        setKeyboardOffset(offset > 40 ? offset : 0);
      };

      updateKeyboardOffset();
      vv.addEventListener("resize", updateKeyboardOffset);
      vv.addEventListener("scroll", updateKeyboardOffset);

      return () => {
        vv.removeEventListener("resize", updateKeyboardOffset);
        vv.removeEventListener("scroll", updateKeyboardOffset);
      };
    }, [shouldRender]);

    // Tangani tombol back hardware Android (Ionic) & Escape di desktop
    useEffect(() => {
      if (!shouldRender) return;

      const handleIonBack = (ev: Event) => {
        const customEv = ev as CustomEvent<{
          register: (priority: number, handler: () => void) => void;
        }>;
        if (customEv.detail?.register) {
          customEv.detail.register(backButtonPriority, () => {
            closeSheet();
          });
        }
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          closeSheet();
        }
      };

      document.addEventListener("ionBackButton", handleIonBack);
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("ionBackButton", handleIonBack);
        window.removeEventListener("keydown", handleKeyDown);
      };
    }, [backButtonPriority, closeSheet, shouldRender]);

    const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
      if (isClosingRef.current || e.touches.length !== 1) return;
      swipeRef.current = {
        startY: e.touches[0].clientY,
        startTime: performance.now(),
        active: true,
      };
    };

    const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
      const state = swipeRef.current;
      if (!state.active || isClosingRef.current || e.touches.length !== 1) {
        return;
      }

      const dy = e.touches[0].clientY - state.startY;
      if (dy > 6) {
        setIsDragging(true);
        setDragY(dy);
      } else {
        setDragY(0);
      }
    };

    const handleTouchEnd = () => {
      const state = swipeRef.current;
      if (!state.active) return;
      state.active = false;

      if (!isDragging) return;

      const elapsed = Math.max(1, performance.now() - state.startTime);
      const velocity = dragY / elapsed;

      if (
        dragY >= SWIPE_CLOSE_DISTANCE_PX ||
        velocity >= SWIPE_CLOSE_VELOCITY_PX_MS
      ) {
        closeSheet();
      } else {
        setIsDragging(false);
        setDragY(0);
      }
    };

    if (!shouldRender || typeof document === "undefined") {
      return null;
    }

    const sheetTransform = !isVisible
      ? "translate3d(0, 105%, 0)"
      : dragY > 0
      ? `translate3d(0, ${dragY}px, 0)`
      : "translate3d(0, 0, 0)";

    const transitionDuration = isVisible ? OPEN_DURATION_MS : CLOSE_DURATION_MS;

    return createPortal(
      <div
        style={MOBILE_SCALE_VARS}
        className={`fixed inset-0 ${zIndexClassName} flex items-end justify-center`}
      >
        {/* Backdrop */}
        <div
          aria-hidden="true"
          onClick={() => closeSheet()}
          style={{
            opacity: isVisible ? 1 : 0,
            transition: isVisible
              ? `opacity ${OPEN_DURATION_MS}ms ease-out`
              : `opacity ${CLOSE_DURATION_MS - 40}ms ease-out`,
          }}
          className="fixed inset-0 bg-black/45 backdrop-blur-[1.5px]"
        />

        {/* Sheet Container */}
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          style={{
            transform: sheetTransform,
            marginBottom: `${keyboardOffset}px`,
            paddingBottom:
              keyboardOffset > 0
                ? `calc(${bottomPaddingUnits} * var(--u))`
                : `calc(${bottomPaddingUnits} * var(--u) + env(safe-area-inset-bottom))`,
            transition: isDragging
              ? "none"
              : `transform ${transitionDuration}ms cubic-bezier(0.32, 0.72, 0, 1), margin-bottom 240ms cubic-bezier(0.22, 1, 0.36, 1)`,
            willChange: "transform",
          }}
          className="relative w-full max-w-[680px] rounded-t-[calc(24*var(--u))] bg-white px-[calc(20*var(--u))] pt-[calc(10*var(--u))] shadow-[0_-12px_36px_-12px_rgba(0,0,0,0.2)]"
        >
          {/* Area Handle untuk Swipe-Down-to-Close */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            className="flex w-full cursor-grab justify-center pb-[calc(14*var(--u))] pt-[calc(2*var(--u))] active:cursor-grabbing"
          >
            <span
              aria-hidden="true"
              className="h-[calc(4.5*var(--u))] w-[calc(42*var(--u))] rounded-full bg-[#DCDCE4]"
            />
          </div>

          {children}
        </div>
      </div>,
      document.body
    );
  }
);

export default MokuBottomSheet;
