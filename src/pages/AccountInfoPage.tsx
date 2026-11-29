import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type TouchEvent,
} from "react";
import { useIonRouter, useIonViewWillEnter } from "@ionic/react";
import {
  ArrowLeft,
  At,
  Briefcase,
  Buildings,
  CircleNotch,
  EnvelopeSimple,
  Info,
  PencilSimple,
  Phone,
  Trash,
  User,
  Warning,
  X,
} from "@phosphor-icons/react";
import { useAppLayout } from "@/components/layout/app-shell";
import MokuBottomSheet, {
  type MokuBottomSheetRef,
} from "@/components/ui/MokuBottomSheet";
import { DEFAULT_AVATAR_URL, getAccountProfile } from "@/lib/account-profile";

const MOBILE_SCALE_VARS = {
  "--u": "clamp(0.72px, min(0.2427vw, 0.1094dvh), 1.06px)",
} as CSSProperties;

const EDGE_SWIPE_ZONE_PX = 40;
const SWIPE_TRIGGER_PX = 68;
const SWIPE_VELOCITY_PX_MS = 0.35;

function triggerHaptic(duration: number | number[] = 8) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(duration);
  }
}

export default function AccountInfoPage() {
  const { isMobile, isReady, navigateWithTransition } = useAppLayout();
  const ionRouter = useIonRouter();

  const deleteSheetRef = useRef<MokuBottomSheetRef>(null);
  const deleteTimerRef = useRef<number | null>(null);

  const [profile, setProfile] = useState(() => getAccountProfile());
  const [avatarError, setAvatarError] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [isDeleteSheetOpen, setIsDeleteSheetOpen] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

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

  const isMobileView = !isReady || isMobile;
  const isBlockingPageBack = isDeleteSheetOpen || isDeletingAccount;

  const refreshProfile = useCallback(() => {
    isNavigatingBackRef.current = false;
    setDragX(0);
    setIsDragging(false);
    setProfile(getAccountProfile());
    setAvatarError(false);
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    return () => {
      if (deleteTimerRef.current !== null) {
        window.clearTimeout(deleteTimerRef.current);
      }
    };
  }, []);

  useIonViewWillEnter(() => {
    refreshProfile();
  });

  useEffect(() => {
    if (!isMobileView) return;
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => meta.setAttribute("content", "#740319"));
  }, [isMobileView]);

  const triggerBackAction = useCallback(() => {
    if (isNavigatingBackRef.current || isBlockingPageBack) return;
    isNavigatingBackRef.current = true;
    triggerHaptic(6);
    setIsDragging(false);
    setDragX(0);

    if (ionRouter.canGoBack()) {
      ionRouter.goBack();
    } else {
      navigateWithTransition("/profile", "back");
    }
  }, [ionRouter, isBlockingPageBack, navigateWithTransition]);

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

  const handleOpenEdit = () => {
    if (isNavigatingBackRef.current || isBlockingPageBack) return;
    triggerHaptic(8);
    navigateWithTransition("/profile/account-info/edit", "forward");
  };

  const handleOpenDeleteSheet = () => {
    if (isNavigatingBackRef.current || isDeletingAccount) return;
    triggerHaptic(10);
    setIsDeleteSheetOpen(true);
  };

  const handleConfirmDeleteAccount = () => {
    if (isDeletingAccount) return;
    triggerHaptic([10, 30, 12]);
    setIsDeletingAccount(true);

    // TODO: Sambungkan ke endpoint/service hapus akun bila backend sudah siap
    deleteTimerRef.current = window.setTimeout(() => {
      deleteTimerRef.current = null;
      deleteSheetRef.current?.closeSheet(() => {
        setIsDeletingAccount(false);
        navigateWithTransition("/login", "back");
      });
    }, 850);
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (
      isNavigatingBackRef.current ||
      isBlockingPageBack ||
      e.touches.length !== 1
    ) {
      return;
    }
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
      isNavigatingBackRef.current ||
      isBlockingPageBack ||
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

    if (dragX >= SWIPE_TRIGGER_PX || velocity >= SWIPE_VELOCITY_PX_MS) {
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

  const formattedPhone = profile.phone.startsWith("+62")
    ? profile.phone
    : `+62 ${profile.phone}`;

  return (
    <main
      style={pageStyle}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="min-h-dvh w-full min-w-0 overflow-x-clip bg-[#FAFAFB] pb-[calc(36*var(--u)+env(safe-area-inset-bottom))]"
    >
      {/* Top Header Marun dengan Tombol Edit Icon-Only */}
      <header className="sticky top-0 z-40 w-full bg-[#740319] text-white">
        <div
          style={{
            paddingTop: "calc(env(safe-area-inset-top) + 12 * var(--u))",
            paddingBottom: "calc(12 * var(--u))",
          }}
          className="mx-auto flex w-full max-w-[680px] items-center justify-between gap-[calc(8*var(--u))] px-[calc(12*var(--u))]"
        >
          <div className="flex items-center gap-[calc(8*var(--u))]">
            <button
              type="button"
              onClick={triggerBackAction}
              disabled={isDeletingAccount}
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
              Informasi Akun
            </h1>
          </div>

          <button
            type="button"
            onClick={handleOpenEdit}
            disabled={isDeletingAccount}
            aria-label="Ubah Informasi Akun"
            className="flex h-[calc(40*var(--u))] w-[calc(40*var(--u))] shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition-[transform,background-color,opacity] duration-260 ease-out active:scale-90 active:bg-white/15 disabled:opacity-50"
          >
            <PencilSimple
              weight="regular"
              className="h-[calc(21*var(--u))] w-[calc(21*var(--u))]"
            />
          </button>
        </div>
      </header>

      <div className="moku-info-enter mx-auto w-full max-w-[680px] px-[calc(16*var(--u))] pt-[calc(20*var(--u))]">
        {/* Avatar Besar Bersih Tanpa Teks di Bawahnya */}
        <section className="flex flex-col items-center text-center">
          <div
            style={{
              width: "calc(120 * var(--u))",
              height: "calc(120 * var(--u))",
            }}
            className="flex items-center justify-center overflow-hidden rounded-full bg-[#FCECEF] shadow-[0_6px_20px_rgba(116,3,25,0.08)]"
          >
            {!avatarError ? (
              <img
                src={profile.avatarUrl || DEFAULT_AVATAR_URL}
                alt="Foto Profil"
                onError={() => setAvatarError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <User
                weight="fill"
                className="h-[calc(48*var(--u))] w-[calc(48*var(--u))] text-[#740319]"
              />
            )}
          </div>
        </section>

        {/* Kartu Data Pribadi */}
        <section
          style={{ marginTop: "calc(18 * var(--u))" }}
          className="rounded-[calc(16*var(--u))] border border-[#EFEFF3] bg-white px-[calc(16*var(--u))] py-[calc(14*var(--u))] shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
        >
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className="font-display text-[calc(15*var(--u))] font-bold text-[#171717]"
          >
            Data Pribadi
          </h2>

          <div className="divide-y divide-[#F2F2F6]">
            <div className="flex items-center gap-[calc(12*var(--u))] py-[calc(10*var(--u))]">
              <User
                weight="regular"
                className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 text-[#1E1E24]"
              />
              <div className="min-w-0 flex-1">
                <p
                  style={{ margin: 0 }}
                  className="text-[calc(11*var(--u))] font-medium leading-tight text-[#6B6B76]"
                >
                  Nama Lengkap
                </p>
                <p
                  style={{ margin: 0, marginTop: "calc(2 * var(--u))" }}
                  className="truncate text-[calc(13.5*var(--u))] font-semibold leading-snug text-[#171717]"
                >
                  {profile.fullName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-[calc(12*var(--u))] py-[calc(10*var(--u))]">
              <At
                weight="regular"
                className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 text-[#1E1E24]"
              />
              <div className="min-w-0 flex-1">
                <p
                  style={{ margin: 0 }}
                  className="text-[calc(11*var(--u))] font-medium leading-tight text-[#6B6B76]"
                >
                  Username
                </p>
                <p
                  style={{ margin: 0, marginTop: "calc(2 * var(--u))" }}
                  className="truncate text-[calc(13.5*var(--u))] font-semibold leading-snug text-[#171717]"
                >
                  {profile.username}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-[calc(12*var(--u))] py-[calc(10*var(--u))]">
              <EnvelopeSimple
                weight="regular"
                className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 text-[#1E1E24]"
              />
              <div className="min-w-0 flex-1">
                <p
                  style={{ margin: 0 }}
                  className="text-[calc(11*var(--u))] font-medium leading-tight text-[#6B6B76]"
                >
                  Email
                </p>
                <p
                  style={{ margin: 0, marginTop: "calc(2 * var(--u))" }}
                  className="truncate text-[calc(13.5*var(--u))] font-semibold leading-snug text-[#171717]"
                >
                  {profile.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-[calc(12*var(--u))] pb-[calc(2*var(--u))] pt-[calc(10*var(--u))]">
              <Phone
                weight="regular"
                className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 text-[#1E1E24]"
              />
              <div className="min-w-0 flex-1">
                <p
                  style={{ margin: 0 }}
                  className="text-[calc(11*var(--u))] font-medium leading-tight text-[#6B6B76]"
                >
                  Nomor Telepon
                </p>
                <p
                  style={{ margin: 0, marginTop: "calc(2 * var(--u))" }}
                  className="truncate text-[calc(13.5*var(--u))] font-semibold leading-snug text-[#171717]"
                >
                  {formattedPhone}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Kartu Data Operasional */}
        <section
          style={{ marginTop: "calc(12 * var(--u))" }}
          className="rounded-[calc(16*var(--u))] border border-[#EFEFF3] bg-white px-[calc(16*var(--u))] py-[calc(14*var(--u))] shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
        >
          <h2
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className="font-display text-[calc(15*var(--u))] font-bold text-[#171717]"
          >
            Data Operasional
          </h2>

          <div className="divide-y divide-[#F2F2F6]">
            <div className="flex items-center gap-[calc(12*var(--u))] py-[calc(10*var(--u))]">
              <Briefcase
                weight="regular"
                className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 text-[#1E1E24]"
              />
              <div className="min-w-0 flex-1">
                <p
                  style={{ margin: 0 }}
                  className="text-[calc(11*var(--u))] font-medium leading-tight text-[#6B6B76]"
                >
                  Posisi
                </p>
                <p
                  style={{ margin: 0, marginTop: "calc(2 * var(--u))" }}
                  className="truncate text-[calc(13.5*var(--u))] font-semibold leading-snug text-[#171717]"
                >
                  {profile.role}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-[calc(12*var(--u))] py-[calc(10*var(--u))]">
              <Buildings
                weight="regular"
                className="h-[calc(19*var(--u))] w-[calc(19*var(--u))] shrink-0 text-[#1E1E24]"
              />
              <div className="min-w-0 flex-1">
                <p
                  style={{ margin: 0 }}
                  className="text-[calc(11*var(--u))] font-medium leading-tight text-[#6B6B76]"
                >
                  Cabang
                </p>
                <p
                  style={{ margin: 0, marginTop: "calc(2 * var(--u))" }}
                  className="truncate text-[calc(13.5*var(--u))] font-semibold leading-snug text-[#171717]"
                >
                  {profile.branch}
                </p>
              </div>
            </div>
          </div>

          <div
            style={{ marginTop: "calc(8 * var(--u))" }}
            className="flex items-start gap-[calc(10*var(--u))] rounded-[calc(10*var(--u))] bg-[#FDF2F4] px-[calc(12*var(--u))] py-[calc(10*var(--u))]"
          >
            <Info
              weight="regular"
              className="mt-[1px] h-[calc(17*var(--u))] w-[calc(17*var(--u))] shrink-0 text-[#740319]"
            />
            <p
              style={{ margin: 0 }}
              className="text-[calc(11.5*var(--u))] font-normal leading-relaxed text-[#2D2D34]"
            >
              Posisi dan cabang tidak dapat diubah. Hubungi admin jika ada
              perubahan data operasional.
            </p>
          </div>
        </section>

        {/* Tombol Hapus Akun */}
        <section style={{ marginTop: "calc(16 * var(--u))" }}>
          <button
            type="button"
            onClick={handleOpenDeleteSheet}
            disabled={isDeletingAccount}
            className="flex min-h-[calc(48*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(8*var(--u))] rounded-[calc(14*var(--u))] border border-[#F5C2C7] bg-[#FFF5F6] px-[calc(16*var(--u))] py-[calc(12*var(--u))] font-display text-[calc(14*var(--u))] font-semibold text-[#C8102E] transition-[transform,background-color,opacity] duration-220 ease-out active:scale-[0.985] active:bg-[#FCE8EB] disabled:pointer-events-none disabled:opacity-55"
          >
            <Trash
              weight="regular"
              className="h-[calc(18*var(--u))] w-[calc(18*var(--u))] shrink-0"
            />
            <span>Hapus Akun</span>
          </button>
        </section>
      </div>

      {/* Bottom Sheet Konfirmasi Hapus Akun */}
      <MokuBottomSheet
        ref={deleteSheetRef}
        isOpen={isDeleteSheetOpen}
        onClose={() => {
          if (!isDeletingAccount) {
            setIsDeleteSheetOpen(false);
          }
        }}
        ariaLabelledBy="delete-account-sheet-title"
        backButtonPriority={9998}
        zIndexClassName="z-[9996]"
        bottomPaddingUnits={18}
      >
        <div className="relative flex flex-col items-center text-center">
          <button
            type="button"
            disabled={isDeletingAccount}
            onClick={() => deleteSheetRef.current?.closeSheet()}
            aria-label="Tutup"
            className="absolute right-0 top-0 flex h-[calc(32*var(--u))] w-[calc(32*var(--u))] cursor-pointer items-center justify-center rounded-full bg-[#F4F4F6] text-[#52525B] transition-[transform,background-color,opacity] duration-200 active:scale-90 active:bg-[#E4E4EA] disabled:pointer-events-none disabled:opacity-40"
          >
            <X
              weight="bold"
              className="h-[calc(15*var(--u))] w-[calc(15*var(--u))]"
            />
          </button>

          <div
            style={{
              width: "calc(56 * var(--u))",
              height: "calc(56 * var(--u))",
              marginTop: "calc(6 * var(--u))",
              marginBottom: "calc(14 * var(--u))",
            }}
            className="flex items-center justify-center rounded-full bg-[#FCE8EB] text-[#C8102E]"
          >
            <Warning
              weight="fill"
              className="h-[calc(28*var(--u))] w-[calc(28*var(--u))]"
            />
          </div>

          <h3
            id="delete-account-sheet-title"
            style={{ margin: 0, marginBottom: "calc(8 * var(--u))" }}
            className="font-display text-[calc(18*var(--u))] font-bold tracking-[-0.015em] text-[#171717]"
          >
            Hapus Akun?
          </h3>

          <p
            style={{ margin: 0, marginBottom: "calc(20 * var(--u))" }}
            className="max-w-[92%] text-[calc(13*var(--u))] font-normal leading-[1.5] text-[#52525B]"
          >
            Tindakan ini bersifat permanen. Seluruh data akun{" "}
            <span className="font-semibold text-[#171717]">
              {profile.email}
            </span>{" "}
            akan dihapus dan tidak dapat dikembalikan.
          </p>

          <div className="grid w-full grid-cols-2 gap-[calc(10*var(--u))]">
            <button
              type="button"
              disabled={isDeletingAccount}
              onClick={() => deleteSheetRef.current?.closeSheet()}
              className="flex min-h-[calc(46*var(--u))] w-full cursor-pointer select-none items-center justify-center rounded-[calc(12*var(--u))] border-[1.5px] border-[#DDDDE4] bg-white px-[calc(14*var(--u))] py-[calc(11*var(--u))] font-display text-[calc(14*var(--u))] font-semibold text-[#27272A] transition-[transform,background-color,opacity] duration-220 ease-out active:scale-[0.985] active:bg-[#F4F4F6] disabled:pointer-events-none disabled:opacity-50"
            >
              Batal
            </button>

            <button
              type="button"
              disabled={isDeletingAccount}
              onClick={handleConfirmDeleteAccount}
              className="flex min-h-[calc(46*var(--u))] w-full cursor-pointer select-none items-center justify-center gap-[calc(7*var(--u))] rounded-[calc(12*var(--u))] bg-[#C8102E] px-[calc(14*var(--u))] py-[calc(11*var(--u))] font-display text-[calc(14*var(--u))] font-semibold text-white transition-[transform,background-color,opacity] duration-220 ease-out active:scale-[0.985] active:bg-[#A60D26] disabled:pointer-events-none disabled:opacity-75"
            >
              {isDeletingAccount ? (
                <>
                  <CircleNotch
                    weight="bold"
                    className="moku-spin-slow h-[calc(17*var(--u))] w-[calc(17*var(--u))]"
                  />
                  <span>Menghapus...</span>
                </>
              ) : (
                <span>Ya, Hapus</span>
              )}
            </button>
          </div>
        </div>
      </MokuBottomSheet>

      <style>{`
        .moku-info-enter {
          animation: moku-info-in 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .moku-spin-slow {
          animation: moku-spin 950ms linear infinite;
        }
        @keyframes moku-info-in {
          from {
            opacity: 0;
            transform: translate3d(0, 12px, 0);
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
      `}</style>
    </main>
  );
            }
