import React, { useState, useEffect, useRef, useCallback } from 'react';
import { UserProfile, UserAssessment, ThemeMode, TextSize, MembershipTier } from './types';
import { StorageService } from './services/storageService';
import { getProgramById } from './services/programEngine';
import { LanguageProvider } from './i18n/LanguageContext';
import { Navbar } from './components/Navbar';
import { PlanSelectionScreen } from './components/PlanSelectionScreen';
import { OnboardingFlow } from './components/OnboardingFlow';
import { Dashboard } from './components/Dashboard';
import { AuthModal } from './components/AuthModal';
import { TestingGuideModal } from './components/TestingGuideModal';
import { CompleteProfileView } from './components/CompleteProfileView';
import { ProfileLoadErrorView } from './components/ProfileLoadErrorView';
import { Footer } from './components/Footer';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  ensureAuthPersistenceInitialized,
  logoutFromFirebase,
  processGoogleRedirectResultOnce,
  hydrateAuthenticatedUser,
  saveUserProfileToFirestore,
  HydratedProfileSource,
  ProfileHydrationOutcome,
} from './services/firebase';
import { EnrichedGoogleAuthError } from './services/googleAuthStrategy';
import { useAutoDateRollover } from './hooks/useAutoDateRollover';
import { needsUsernameProfileCompletion } from './services/usernameService';
import {
  AppProtectedView,
  isValidAuthenticatedUser,
  resolveAppAccessState,
} from './services/authGate';
import {
  getSynchronizedNowMs,
  parseTimestampMs,
  resolveMembershipStatus,
  syncServerTimeOffset,
} from './services/membershipService';
import {
  clearCustomIllustrationsState,
  subscribeToUserExerciseIllustrations,
} from './services/exerciseIllustrationService';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => StorageService.getThemePreference());
  const [textSize, setTextSize] = useState<TextSize>(() => StorageService.getTextSizePreference());
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [firebaseAuthUser, setFirebaseAuthUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [activeView, setActiveView] = useState<AppProtectedView>('dashboard');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isTestingGuideOpen, setIsTestingGuideOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [redirectAuthError, setRedirectAuthError] = useState<EnrichedGoogleAuthError | null>(null);
  const [profileLoadErrorInfo, setProfileLoadErrorInfo] = useState<{
    uid: string;
    email: string;
    displayName: string;
    error?: unknown;
  } | null>(null);
  const [isRetryingProfileLoad, setIsRetryingProfileLoad] = useState<boolean>(false);

  const hydrationEpochRef = useRef<number>(0);
  const hydratedSourceRef = useRef<HydratedProfileSource | null>(null);

  const { currentDateKey } = useAutoDateRollover();
  const latestDateKeyRef = useRef<string>(currentDateKey);
  latestDateKeyRef.current = currentDateKey;

  const applyHydrationOutcome = useCallback(
    (resolvedFirebaseUser: FirebaseUser, outcome: ProfileHydrationOutcome) => {
      if (outcome.status === 'unauthenticated') {
        hydratedSourceRef.current = null;
        setProfileLoadErrorInfo(null);
        setFirebaseAuthUser(null);
        setCurrentUser(null);
        setIsAuthReady(true);
        return;
      }

      if (outcome.status === 'profile_load_error') {
        hydratedSourceRef.current = null;
        setRedirectAuthError(null);
        setFirebaseAuthUser(resolvedFirebaseUser);
        setCurrentUser(null);
        setProfileLoadErrorInfo({
          uid: outcome.uid,
          email: outcome.email,
          displayName: outcome.displayName,
          error: outcome.error,
        });
        setIsAuthOpen(false);
        setIsAuthReady(true);
        return;
      }

      hydratedSourceRef.current = outcome.source;
      setProfileLoadErrorInfo(null);
      setRedirectAuthError(null);

      const isUnsubmittedNewDraft =
        outcome.source === 'new_user' &&
        needsUsernameProfileCompletion(outcome.user) &&
        !StorageService.getCurrentUser();

      const rolled = StorageService.syncUserForDateRollover(
        { ...outcome.user, isGuest: false },
        latestDateKeyRef.current,
        { save: !isUnsubmittedNewDraft, skipSyncListener: true }
      );

      setFirebaseAuthUser(resolvedFirebaseUser);
      setCurrentUser(rolled.user);
      setIsAuthOpen(false);

      if (rolled.changed && !isUnsubmittedNewDraft) {
        saveUserProfileToFirestore(rolled.user).catch(() => {});
      }

      const savedView = StorageService.getActiveView();
      if (StorageService.hasCompletedAssessment(rolled.user)) {
        const resolvedAuthView: AppProtectedView =
          savedView === 'onboarding' || savedView === 'plan_selection' ? savedView : 'dashboard';
        setActiveView(resolvedAuthView);
        StorageService.setActiveView(resolvedAuthView);
      } else {
        const resolvedAuthView: AppProtectedView =
          savedView === 'onboarding' ? 'onboarding' : 'plan_selection';
        setActiveView(resolvedAuthView);
        StorageService.setActiveView(resolvedAuthView);
      }

      setIsAuthReady(true);
    },
    []
  );

  // Sync theme with DOM and localStorage
  useEffect(() => {
    StorageService.setThemePreference(theme);
  }, [theme]);

  // Sync text size with DOM and localStorage
  useEffect(() => {
    StorageService.setTextSizePreference(textSize);
  }, [textSize]);

  // Subscribe to Firebase Auth state — await singleton persistence before redirect check & auth listener
  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      await ensureAuthPersistenceInitialized();
      if (!isMounted) return;

      const redirectPromise = processGoogleRedirectResultOnce().then((outcome) => {
        if (!isMounted) return outcome;
        if (outcome.status === 'error') {
          setRedirectAuthError(outcome.error);
        } else if (outcome.status === 'authenticated' || outcome.status === 'profile_load_error') {
          setRedirectAuthError(null);
        }
        return outcome;
      });

      unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        const myEpoch = ++hydrationEpochRef.current;
        const redirectOutcome = await redirectPromise;
        if (!isMounted || myEpoch !== hydrationEpochRef.current) return;

        const resolvedFirebaseUser =
          firebaseUser && !firebaseUser.isAnonymous
            ? firebaseUser
            : redirectOutcome.status === 'authenticated' || redirectOutcome.status === 'profile_load_error'
            ? redirectOutcome.firebaseUser
            : null;

        if (!resolvedFirebaseUser || resolvedFirebaseUser.isAnonymous) {
          if (firebaseUser?.isAnonymous) {
            await logoutFromFirebase().catch(() => {});
          } else {
            StorageService.logout();
          }
          if (!isMounted || myEpoch !== hydrationEpochRef.current) return;
          hydratedSourceRef.current = null;
          setProfileLoadErrorInfo(null);
          setIsRetryingProfileLoad(false);
          StorageService.setActiveView('home');
          setFirebaseAuthUser(null);
          setCurrentUser(null);
          setActiveView('home');
          setIsTestingGuideOpen(false);

          if (typeof window !== 'undefined' && window.location.hash) {
            try {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            } catch {
              // Ignore history replace restriction in sandboxed frames
            }
          }
          setIsAuthReady(true);
          return;
        }

        setRedirectAuthError(null);
        void syncServerTimeOffset().catch(() => 0);

        try {
          let outcome: ProfileHydrationOutcome;

          if (
            redirectOutcome.status === 'authenticated' &&
            redirectOutcome.firebaseUser.uid === resolvedFirebaseUser.uid
          ) {
            outcome = {
              status: 'ready',
              source: redirectOutcome.source,
              user: redirectOutcome.user,
              hasFirestoreDocument: redirectOutcome.source === 'firestore',
            };
          } else if (
            redirectOutcome.status === 'profile_load_error' &&
            redirectOutcome.firebaseUser.uid === resolvedFirebaseUser.uid
          ) {
            outcome = {
              status: 'profile_load_error',
              uid: resolvedFirebaseUser.uid,
              email: redirectOutcome.email,
              displayName: redirectOutcome.displayName,
              error: redirectOutcome.error,
            };
          } else {
            outcome = await hydrateAuthenticatedUser(resolvedFirebaseUser);
          }

          if (!isMounted || myEpoch !== hydrationEpochRef.current) return;
          applyHydrationOutcome(resolvedFirebaseUser, outcome);
        } catch (e) {
          console.warn('Failed to sync Firebase auth user session:', e);
          if (!isMounted || myEpoch !== hydrationEpochRef.current) return;
          hydratedSourceRef.current = null;
          setFirebaseAuthUser(resolvedFirebaseUser);
          setCurrentUser(null);
          setProfileLoadErrorInfo({
            uid: resolvedFirebaseUser.uid,
            email: (resolvedFirebaseUser.email || '').toLowerCase(),
            displayName: (resolvedFirebaseUser.displayName || '').trim(),
            error: e,
          });
          setIsAuthReady(true);
        }
      });
    })();

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
  }, [applyHydrationOutcome]);

  // Subscribe to per-user custom exercise illustrations from Firestore when authenticated
  useEffect(() => {
    if (!isAuthReady || !firebaseAuthUser || firebaseAuthUser.isAnonymous || profileLoadErrorInfo) {
      clearCustomIllustrationsState();
      return;
    }

    const unsubscribeIllustrations = subscribeToUserExerciseIllustrations(firebaseAuthUser.uid);
    return () => {
      unsubscribeIllustrations();
    };
  }, [isAuthReady, firebaseAuthUser, profileLoadErrorInfo]);

  // Reactive Automatic Daily Date Rollover whenever midnight passes or device resumes
  useEffect(() => {
    if (!isAuthReady || !firebaseAuthUser || firebaseAuthUser.isAnonymous || profileLoadErrorInfo) return;
    const latest = StorageService.getCurrentUser() || currentUser;
    if (!latest || !isValidAuthenticatedUser(firebaseAuthUser.uid, false, latest)) return;
    if (needsUsernameProfileCompletion(latest) && !StorageService.getCurrentUser()) return;

    const rolled = StorageService.syncUserForDateRollover(latest, currentDateKey, {
      save: true,
      skipSyncListener: false,
    });
    if (rolled.changed) {
      setCurrentUser({ ...rolled.user });
      saveUserProfileToFirestore(rolled.user).catch(() => {});
    }
  }, [currentDateKey, isAuthReady, firebaseAuthUser, profileLoadErrorInfo]);

  // Listen for promo/membership status events to trigger UI re-renders across views
  const [, setPromoRenderTick] = useState(0);
  useEffect(() => {
    const handlePromoChange = () => {
      setPromoRenderTick((t) => t + 1);
      const user = StorageService.getCurrentUser();
      if (user && firebaseAuthUser && isValidAuthenticatedUser(firebaseAuthUser.uid, false, user)) {
        setCurrentUser({ ...user });
      }
    };
    window.addEventListener('startset:promo-status-changed', handlePromoChange);
    window.addEventListener('startset:membership-expired', handlePromoChange);
    return () => {
      window.removeEventListener('startset:promo-status-changed', handlePromoChange);
      window.removeEventListener('startset:membership-expired', handlePromoChange);
    };
  }, [firebaseAuthUser]);

  // Real-time Server-Synchronized Premium 30-day Automatic Expiration Monitor
  useEffect(() => {
    if (!isAuthReady || !firebaseAuthUser || firebaseAuthUser.isAnonymous || !currentUser || profileLoadErrorInfo) return;
    if (!isValidAuthenticatedUser(firebaseAuthUser.uid, false, currentUser)) return;
    if (needsUsernameProfileCompletion(currentUser) && !StorageService.getCurrentUser()) return;

    let cancelled = false;
    let timerId: number | undefined;

    const evaluateAndSchedule = () => {
      if (cancelled) return;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        timerId = undefined;
      }

      const latest = StorageService.getCurrentUser() || currentUser;
      if (!latest || !isValidAuthenticatedUser(firebaseAuthUser.uid, false, latest)) return;
      if (needsUsernameProfileCompletion(latest) && !StorageService.getCurrentUser()) return;

      const nowMs = getSynchronizedNowMs();
      const expResult = StorageService.checkAndApplyPremiumExpiration({
        user: latest,
        nowMs,
        save: true,
        skipSyncListener: false,
      });

      if (expResult.changed && expResult.user) {
        setCurrentUser({ ...expResult.user });
        saveUserProfileToFirestore(expResult.user).catch(() => {});
        if (expResult.expired && typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('startset:membership-expired', {
              detail: { userId: expResult.user.id, expiredAt: expResult.user.premiumExpiredAt },
            })
          );
        }
      }

      const activeCandidate = expResult.user || latest;
      const status = resolveMembershipStatus(activeCandidate, nowMs);
      if (status.hasActivePremiumMembership && status.expiresAt) {
        const expiresMs = parseTimestampMs(status.expiresAt);
        if (expiresMs !== null) {
          const remainingMs = Math.max(50, expiresMs - nowMs);
          // Cap timeout at 1 hour to prevent 32-bit timer overflow on 30-day durations
          const delayMs = Math.min(remainingMs + 50, 3_600_000);
          timerId = window.setTimeout(evaluateAndSchedule, delayMs);
        }
      }
    };

    const handleResumeOrFocus = () => {
      syncServerTimeOffset()
        .catch(() => 0)
        .finally(() => {
          evaluateAndSchedule();
        });
    };

    handleResumeOrFocus();
    window.addEventListener('focus', handleResumeOrFocus);
    document.addEventListener('visibilitychange', handleResumeOrFocus);

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.removeEventListener('focus', handleResumeOrFocus);
      document.removeEventListener('visibilitychange', handleResumeOrFocus);
    };
  }, [
    isAuthReady,
    firebaseAuthUser,
    currentUser?.id,
    currentUser?.membershipTier,
    currentUser?.subscriptionStatus,
    currentUser?.premiumExpiresAt,
    currentUser?.premiumAccessEnabled,
  ]);

  // Reset scroll container position when changing views
  useEffect(() => {
    const mainContainer = document.getElementById('main-scroll-container');
    if (mainContainer) {
      mainContainer.scrollTop = 0;
    }
  }, [activeView]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleNavigate = (view: AppProtectedView, targetUser?: UserProfile | null) => {
    const userToCheck = targetUser !== undefined ? targetUser : (StorageService.getCurrentUser() || currentUser);
    const activeFbUser = auth.currentUser || firebaseAuthUser;
    const decision = resolveAppAccessState({
      isAuthReady: isAuthReady || Boolean(activeFbUser),
      firebaseUid: activeFbUser?.uid,
      isAnonymous: activeFbUser?.isAnonymous,
      currentUser: userToCheck,
      hasProfileLoadError: Boolean(profileLoadErrorInfo),
      requestedView: view,
    });

    if (!decision.allowInternalApp) {
      setActiveView('home');
      StorageService.setActiveView('home');
      return;
    }

    if (decision.stage === 'dashboard') {
      try {
        localStorage.setItem('eazyfit_dashboard_tab', 'workout');
      } catch (e) {}
      window.dispatchEvent(new CustomEvent('startset:dashboard-tab-workout'));
      setActiveView('dashboard');
      StorageService.setActiveView('dashboard');
      return;
    }

    if (decision.stage === 'onboarding') {
      setActiveView('onboarding');
      StorageService.setActiveView('onboarding');
      return;
    }

    setActiveView('plan_selection');
    StorageService.setActiveView('plan_selection');
  };

  const handleAuthSuccess = (user: UserProfile, source?: HydratedProfileSource) => {
    const fbUser = auth.currentUser;
    if (!fbUser || fbUser.isAnonymous || !isValidAuthenticatedUser(fbUser.uid, fbUser.isAnonymous, user)) {
      return;
    }
    hydrationEpochRef.current += 1;
    const resolvedSource = source || hydratedSourceRef.current || 'firestore';
    hydratedSourceRef.current = resolvedSource;

    const isUnsubmittedNewDraft =
      resolvedSource === 'new_user' &&
      needsUsernameProfileCompletion(user) &&
      !StorageService.getCurrentUser();

    const rolled = StorageService.syncUserForDateRollover(
      { ...user, isGuest: false },
      latestDateKeyRef.current,
      { save: !isUnsubmittedNewDraft, skipSyncListener: true }
    );
    setProfileLoadErrorInfo(null);
    setRedirectAuthError(null);
    setFirebaseAuthUser(fbUser);
    setCurrentUser(rolled.user);
    setIsAuthReady(true);
    setIsAuthOpen(false);
    if (StorageService.hasCompletedAssessment(rolled.user)) {
      handleNavigate('dashboard', rolled.user);
    } else {
      handleNavigate('plan_selection', rolled.user);
    }
  };

  const handleProfileLoadError = (info: {
    uid: string;
    email: string;
    displayName: string;
    error?: unknown;
  }) => {
    const fbUser = auth.currentUser || firebaseAuthUser;
    if (!fbUser || fbUser.isAnonymous) return;
    hydrationEpochRef.current += 1;
    hydratedSourceRef.current = null;
    setRedirectAuthError(null);
    setFirebaseAuthUser(fbUser);
    setCurrentUser(null);
    setProfileLoadErrorInfo({
      uid: fbUser.uid || info.uid,
      email: info.email || (fbUser.email || '').toLowerCase(),
      displayName: info.displayName || (fbUser.displayName || '').trim(),
      error: info.error,
    });
    setIsAuthReady(true);
    setIsAuthOpen(false);
  };

  const handleRetryProfileLoad = async () => {
    const targetFbUser = auth.currentUser || firebaseAuthUser;
    if (!targetFbUser || targetFbUser.isAnonymous || isRetryingProfileLoad) {
      if (!targetFbUser) {
        setProfileLoadErrorInfo(null);
      }
      return;
    }

    setIsRetryingProfileLoad(true);
    const myEpoch = ++hydrationEpochRef.current;
    try {
      const outcome = await hydrateAuthenticatedUser(targetFbUser);
      if (myEpoch !== hydrationEpochRef.current) return;
      applyHydrationOutcome(targetFbUser, outcome);
    } catch (err) {
      if (myEpoch !== hydrationEpochRef.current) return;
      setProfileLoadErrorInfo({
        uid: targetFbUser.uid,
        email: (targetFbUser.email || '').toLowerCase(),
        displayName: (targetFbUser.displayName || '').trim(),
        error: err,
      });
    } finally {
      setIsRetryingProfileLoad(false);
    }
  };

  const handleStartOnboarding = () => {
    handleNavigate('plan_selection');
  };

  const handleSelectPlan = (tier: MembershipTier) => {
    if (!firebaseAuthUser || firebaseAuthUser.isAnonymous || !currentUser) return;
    const latest = StorageService.getCurrentUser() || currentUser;
    const isAlreadyActivePrem =
      tier === 'premium' && resolveMembershipStatus(latest).hasActivePremiumMembership;
    const updated = isAlreadyActivePrem ? latest : StorageService.selectPlan(tier);
    if (updated) {
      setCurrentUser({ ...updated });
      saveUserProfileToFirestore(updated).catch(() => {});
      handleNavigate('onboarding', updated);
    }
  };

  const handleOnboardingComplete = (assessment: UserAssessment, selectedProgramId: string) => {
    try {
      if (!firebaseAuthUser || firebaseAuthUser.isAnonymous || !currentUser) {
        return;
      }

      // 1. Validate that the selected program exists in catalog
      const resolvedProg = getProgramById(selectedProgramId);
      if (!resolvedProg) {
        console.error('Program tidak ditemukan:', selectedProgramId);
        return;
      }

      // 2. Validate assessment data integrity (all core required fields)
      if (
        !assessment ||
        !assessment.level ||
        !assessment.equipment ||
        !assessment.daysPerWeek ||
        !assessment.preferredDuration
      ) {
        console.error('Validasi assessment gagal: data assessment tidak lengkap', assessment);
        return;
      }

      const normalizedAssessment: UserAssessment = {
        ...assessment,
        goal: assessment.goal || 'muscle_building',
      };
      assessment = normalizedAssessment;

      const userSnapshot = { ...(StorageService.getCurrentUser() || currentUser) };
      const isPrem = StorageService.isPremiumActive(userSnapshot);

      if (!isPrem) {
        assessment.bodyCompositionTrack = 'standard_free';
        assessment.premiumBodyComp = undefined;
      }
      assessment.selectedPlan = isPrem ? 'premium' : 'free';

      const updated = StorageService.updateAssessmentAndProgram(assessment, selectedProgramId);
      if (!updated) {
        console.error('Penyimpanan assessment dan pembaruan program gagal');
        return;
      }
      if (isPrem && assessment.premiumBodyComp) {
        StorageService.saveBodyCompositionEntry(assessment.premiumBodyComp);
      }

      const finalUser = StorageService.syncUserForDateRollover(
        StorageService.getCurrentUser() || updated,
        latestDateKeyRef.current,
        { save: true, skipSyncListener: true }
      ).user;

      setCurrentUser(finalUser);
      saveUserProfileToFirestore(finalUser).catch(() => {});
      handleNavigate('dashboard', finalUser);
    } catch (err) {
      console.error('Error saat menyimpan assessment:', err);
    }
  };

  const handleUpdateCurrentUser = useCallback((updated: UserProfile) => {
    setCurrentUser(updated);
  }, []);

  const handleLogout = async () => {
    hydrationEpochRef.current += 1;
    hydratedSourceRef.current = null;
    setProfileLoadErrorInfo(null);
    setIsRetryingProfileLoad(false);
    setRedirectAuthError(null);
    setIsTestingGuideOpen(false);
    setIsAuthOpen(false);
    clearCustomIllustrationsState();
    setFirebaseAuthUser(null);
    setCurrentUser(null);
    setActiveView('home');
    StorageService.setActiveView('home');
    await logoutFromFirebase();
  };

  const accessDecision = resolveAppAccessState({
    isAuthReady,
    firebaseUid: firebaseAuthUser?.uid,
    isAnonymous: firebaseAuthUser?.isAnonymous,
    currentUser,
    hasProfileLoadError: Boolean(profileLoadErrorInfo),
    requestedView: activeView,
  });

  const authenticatedNavUser =
    accessDecision.allowInternalApp && currentUser ? currentUser : null;

  const isDashboardActive = accessDecision.stage === 'dashboard' && Boolean(authenticatedNavUser);

  return (
    <LanguageProvider>
      <div className="h-screen h-[100dvh] flex flex-col overflow-hidden bg-[#F5F7FA] dark:bg-[#060C18] text-[#202938] dark:text-[#F8FAFC] font-sans selection:bg-[#EAF1FB] dark:selection:bg-[#163063] selection:text-[#315B96] dark:selection:text-[#60A5FA] transition-colors duration-200">
        {/* Navbar: Strictly hides internal routes and guest triggers until Firebase Auth passes */}
        <Navbar
          user={authenticatedNavUser}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenAuth={() => {
            setAuthMode('login');
            setIsAuthOpen(true);
          }}
          onStartOnboarding={handleStartOnboarding}
          onOpenTestingGuide={() => {
            if (authenticatedNavUser) setIsTestingGuideOpen(true);
          }}
          onGoToDashboard={() => handleNavigate('dashboard')}
          onGoToHome={() => handleNavigate('dashboard')}
          onLogout={handleLogout}
          activeView={activeView}
          textSize={textSize}
          onSelectTextSize={setTextSize}
        />

        {/* Separated Scrollable Area for Non-Dashboard / Mobile; Desktop Dashboard locks parent to prevent double scrolling */}
        <div
          id="main-scroll-container"
          className={`flex-1 overflow-x-hidden min-h-0 flex flex-col overscroll-y-contain scroll-smooth ${
            isDashboardActive ? 'overflow-y-auto lg:overflow-hidden' : 'overflow-y-auto'
          }`}
        >
          <main
            className={
              isDashboardActive
                ? 'flex-none shrink-0 lg:flex-1 lg:shrink lg:min-h-0 lg:flex lg:flex-col lg:overflow-hidden'
                : 'flex-1 shrink-0'
            }
          >
            {accessDecision.stage === 'loading' && (
              <div className="w-full min-h-[calc(100dvh-10rem)] flex flex-col items-center justify-center p-6 text-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1E40AF] to-[#2563EB] flex items-center justify-center text-white font-display font-extrabold text-xl animate-pulse shadow-sm">
                  S
                </div>
                <p className="text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                  Start<span className="text-[#2563EB] dark:text-[#60A5FA]">Sehat</span>
                </p>
                <p className="text-sm text-[#64748B] dark:text-[#B0C0D8]">
                  Memverifikasi sesi autentikasi...
                </p>
              </div>
            )}

            {accessDecision.stage === 'auth_gate' && (
              <AuthModal
                isOpen={true}
                isMandatoryGate={true}
                onClose={() => {}}
                onSuccess={handleAuthSuccess}
                onProfileLoadError={handleProfileLoadError}
                initialMode={authMode}
                currentUser={null}
                externalError={redirectAuthError}
                onDismissExternalError={() => setRedirectAuthError(null)}
              />
            )}

            {accessDecision.stage === 'profile_load_error' && (
              <ProfileLoadErrorView
                email={profileLoadErrorInfo?.email || firebaseAuthUser?.email}
                displayName={profileLoadErrorInfo?.displayName || firebaseAuthUser?.displayName}
                isRetrying={isRetryingProfileLoad}
                onRetry={handleRetryProfileLoad}
                onLogout={handleLogout}
              />
            )}

            {accessDecision.stage === 'profile_completion' && authenticatedNavUser && (
              <CompleteProfileView
                user={authenticatedNavUser}
                onCompleted={(updated) => {
                  hydratedSourceRef.current = 'firestore';
                  setCurrentUser(updated);
                  if (StorageService.hasCompletedAssessment(updated)) {
                    handleNavigate('dashboard', updated);
                  } else if (activeView === 'plan_selection' || activeView === 'onboarding') {
                    handleNavigate(activeView, updated);
                  } else {
                    handleNavigate('plan_selection', updated);
                  }
                }}
                onLogout={handleLogout}
              />
            )}

            {accessDecision.stage === 'plan_selection' && authenticatedNavUser && (
              <PlanSelectionScreen
                onSelectPlan={handleSelectPlan}
                currentUser={authenticatedNavUser}
                onCancel={() => {
                  if (StorageService.hasCompletedAssessment(authenticatedNavUser)) {
                    handleNavigate('dashboard', authenticatedNavUser);
                  }
                }}
              />
            )}

            {accessDecision.stage === 'onboarding' && authenticatedNavUser && (
              <OnboardingFlow
                onComplete={handleOnboardingComplete}
                onCancel={() => handleNavigate('plan_selection', authenticatedNavUser)}
                initialAssessment={authenticatedNavUser.assessment}
                currentUser={authenticatedNavUser}
                onUpdateUser={handleUpdateCurrentUser}
              />
            )}

            {accessDecision.stage === 'dashboard' && authenticatedNavUser && (
              <Dashboard
                user={authenticatedNavUser}
                todayDateKey={currentDateKey}
                onUpdateUser={handleUpdateCurrentUser}
                onRetakeAssessment={handleStartOnboarding}
                onOpenTestingGuide={() => setIsTestingGuideOpen(true)}
                onOpenAuth={(mode) => {
                  setAuthMode(mode || 'login');
                  setIsAuthOpen(true);
                }}
                onLogout={handleLogout}
                theme={theme}
                onToggleTheme={handleToggleTheme}
                desktopFooter={
                  <Footer
                    onOpenTestingGuide={() => setIsTestingGuideOpen(true)}
                    onGoToHome={() => handleNavigate('dashboard')}
                    showTestingGuide={true}
                    className="border-t border-[#E4E8EF] dark:border-[#1D2D4C] bg-transparent text-[#687386] dark:text-[#B0C0D8] pt-8 pb-6 transition-colors"
                  />
                }
              />
            )}
          </main>

          {/* Footer: Inside right scrollable pane on Desktop Dashboard; at bottom of scroll container on Mobile & other views */}
          {isDashboardActive ? (
            <div className="lg:hidden pb-24">
              <Footer
                onOpenTestingGuide={() => setIsTestingGuideOpen(true)}
                onGoToHome={() => handleNavigate('dashboard')}
                showTestingGuide={Boolean(authenticatedNavUser)}
              />
            </div>
          ) : (
            <Footer
              onOpenTestingGuide={() => {
                if (authenticatedNavUser) setIsTestingGuideOpen(true);
              }}
              onGoToHome={() => {
                if (authenticatedNavUser) {
                  handleNavigate('dashboard');
                }
              }}
              showTestingGuide={Boolean(authenticatedNavUser)}
            />
          )}
        </div>

        {/* Modals */}
        {accessDecision.stage !== 'auth_gate' && (
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            onSuccess={handleAuthSuccess}
            onProfileLoadError={handleProfileLoadError}
            initialMode={authMode}
            currentUser={authenticatedNavUser}
            externalError={redirectAuthError}
            onDismissExternalError={() => setRedirectAuthError(null)}
          />
        )}

        {authenticatedNavUser && (
          <TestingGuideModal
            isOpen={isTestingGuideOpen}
            onClose={() => setIsTestingGuideOpen(false)}
            onStartAssessment={() => {
              setIsTestingGuideOpen(false);
              handleStartOnboarding();
            }}
          />
        )}
      </div>
    </LanguageProvider>
  );
}
