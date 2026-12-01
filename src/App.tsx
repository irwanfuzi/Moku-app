import { useEffect, useRef, useState } from "react";
import { Route, useHistory } from "react-router-dom";
import {
  IonApp,
  IonContent,
  IonPage,
  IonRouterOutlet,
  createAnimation,
  setupIonicReact,
} from "@ionic/react";
import { IonReactRouter } from "@ionic/react-router";

import AppShell from "@/components/layout/app-shell";
import DashboardPage from "@/pages/dashboard/DashboardPage";
import NotificationsPage from "@/pages/notifications/NotificationsPage";
import CreateEquipmentPage from "@/pages/equipment/CreateEquipmentPage";
import CreateVisitPage from "@/pages/visits/CreateVisitPage";
import VisitDetailPage from "@/pages/visits/VisitDetailPage";
import EditVisitPage from "@/pages/visits/EditVisitPage";
import ProfilePage from "@/pages/profile/ProfilePage";
import AccountInfoPage from "@/pages/profile/AccountInfoPage";
import EditAccountInfoPage from "@/pages/profile/EditAccountInfoPage";
import ChangePasswordPage from "@/pages/profile/security/ChangePasswordPage";
import ChangePinPage from "@/pages/profile/security/ChangePinPage";
import ForgotPinPage from "@/pages/profile/security/ForgotPinPage";
import VerifyOtpPage from "@/pages/profile/security/VerifyOtpPage";
import {
  bindAutoUpdateOnResume,
  enforceLatestBuildCache,
} from "@/lib/cache-buster";
import { preloadAllMokuIllustrations } from "@/lib/preload-assets";
import {
  dismissTopBottomSheet,
  isAnyBottomSheetOpen,
  subscribeBottomSheetLock,
} from "@/lib/bottom-sheet-lock";
import { applyMokuContextAttributes } from "@/lib/moku-context";

const seamlessSlideAnimation = (_baseEl: HTMLElement, opts?: any) => {
  const duration = 400;
  const easing = "cubic-bezier(0.22, 1, 0.36, 1)";
  const enteringEl = opts?.enteringEl as HTMLElement | undefined;
  const leavingEl = opts?.leavingEl as HTMLElement | undefined;
  const isBack = opts?.direction === "back";

  const rootAnimation = createAnimation().duration(duration).easing(easing);

  if (enteringEl) {
    enteringEl.classList.remove("ion-page-invisible");
    const enterAnim = createAnimation()
      .addElement(enteringEl)
      .beforeRemoveClass("ion-page-invisible")
      .fromTo(
        "transform",
        isBack ? "translateX(-100%)" : "translateX(100%)",
        "translateX(0%)"
      );
    rootAnimation.addAnimation(enterAnim);
  }

  if (leavingEl) {
    const leaveAnim = createAnimation()
      .addElement(leavingEl)
      .fromTo(
        "transform",
        "translateX(0%)",
        isBack ? "translateX(100%)" : "translateX(-100%)"
      );
    rootAnimation.addAnimation(leaveAnim);
  }

  return rootAnimation;
};

setupIonicReact({
  mode: "ios",
  animated: true,
  swipeBackEnabled: true,
  navAnimation: seamlessSlideAnimation,
});

function BottomSheetBackBlocker() {
  const history = useHistory();

  useEffect(() => {
    const unblock = history.block((_location, action) => {
      if (action === "POP" && isAnyBottomSheetOpen()) {
        dismissTopBottomSheet();
        return false;
      }
      return undefined;
    });

    return () => {
      unblock();
    };
  }, [history]);

  return null;
}

function DashboardRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <DashboardPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function NotificationsRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <NotificationsPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function CreateEquipmentRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <CreateEquipmentPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function CreateVisitRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <CreateVisitPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function VisitDetailRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <VisitDetailPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function EditVisitRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <EditVisitPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function ProfileRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <ProfilePage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function AccountInfoRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <AccountInfoPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function EditAccountInfoRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <EditAccountInfoPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function ChangePasswordRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <ChangePasswordPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function ChangePinRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <ChangePinPage mode="change" />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function ResetPinRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <ChangePinPage mode="reset" />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function ForgotPinRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <ForgotPinPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

function VerifyOtpRoute() {
  return (
    <IonPage>
      <IonContent fullscreen scrollEvents={true}>
        <AppShell>
          <VerifyOtpPage />
        </AppShell>
      </IonContent>
    </IonPage>
  );
}

export default function App() {
  const [isSheetLocked, setIsSheetLocked] = useState(false);
  const unlockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    applyMokuContextAttributes();
    const handleContextChange = () => {
      applyMokuContextAttributes();
    };
    window.addEventListener("resize", handleContextChange);
    window.addEventListener("orientationchange", handleContextChange);
    return () => {
      window.removeEventListener("resize", handleContextChange);
      window.removeEventListener("orientationchange", handleContextChange);
    };
  }, []);

  useEffect(() => {
    enforceLatestBuildCache().catch(() => {});
    return bindAutoUpdateOnResume();
  }, []);

  useEffect(() => {
    return subscribeBottomSheetLock((locked) => {
      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
        unlockTimerRef.current = null;
      }

      if (locked) {
        setIsSheetLocked(true);
      } else {
        unlockTimerRef.current = window.setTimeout(() => {
          setIsSheetLocked(false);
          unlockTimerRef.current = null;
        }, 320);
      }
    });
  }, []);

  useEffect(() => {
    const blockRouterSwipeWhenSheetOpen = (ev: Event) => {
      if (isAnyBottomSheetOpen()) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    };

    document.addEventListener(
      "ionSwipeBackStart",
      blockRouterSwipeWhenSheetOpen,
      true
    );

    return () => {
      document.removeEventListener(
        "ionSwipeBackStart",
        blockRouterSwipeWhenSheetOpen,
        true
      );
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(() => {
        preloadAllMokuIllustrations();
      });
      return () => window.cancelIdleCallback(idleId);
    }

    const timer = window.setTimeout(() => {
      preloadAllMokuIllustrations();
    }, 150);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <IonApp>
      <IonReactRouter>
        <BottomSheetBackBlocker />
        <IonRouterOutlet animated={true} swipeBackEnabled={!isSheetLocked}>
          <Route exact path="/" component={DashboardRoute} />
          <Route exact path="/dashboard" component={DashboardRoute} />
          <Route exact path="/notifications" component={NotificationsRoute} />
          <Route exact path="/equipment/new" component={CreateEquipmentRoute} />
          <Route exact path="/equipment/add" component={CreateEquipmentRoute} />
          <Route exact path="/visits" component={CreateVisitRoute} />
          <Route exact path="/visits/new" component={CreateVisitRoute} />
          <Route
            exact
            path="/visits/detail/:visitNumber"
            component={VisitDetailRoute}
          />
          <Route
            exact
            path="/visits/edit/:visitNumber"
            component={EditVisitRoute}
          />
          <Route exact path="/visit-detail" component={VisitDetailRoute} />
          <Route exact path="/profile" component={ProfileRoute} />
          <Route exact path="/profil" component={ProfileRoute} />
          <Route
            exact
            path="/profile/account-info"
            component={AccountInfoRoute}
          />
          <Route
            exact
            path="/profile/account-info/edit"
            component={EditAccountInfoRoute}
          />
          <Route
            exact
            path="/profile/change-password"
            component={ChangePasswordRoute}
          />
          <Route exact path="/profile/change-pin" component={ChangePinRoute} />
          <Route exact path="/profile/reset-pin" component={ResetPinRoute} />
          <Route exact path="/profile/forgot-pin" component={ForgotPinRoute} />
          <Route exact path="/profile/verify-otp" component={VerifyOtpRoute} />
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  );
}
