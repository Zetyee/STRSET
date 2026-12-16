import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPendingRedirectMarker,
  createGoogleAuthOrchestrator,
  detectGoogleAuthDeviceEnvironment,
  GOOGLE_REDIRECT_MARKER_KEY,
  GoogleAuthStorageAdapter,
  mapFirebaseAuthErrorMessage,
  readPendingRedirectMarker,
  resolvePublicDeploymentUrl,
  shouldOfferExternalBrowserHint,
} from './googleAuthStrategy';
import { resolveAppAccessState } from './authGate';
import { UserProfile } from '../types';

function createMemoryStorage(): GoogleAuthStorageAdapter & { dump: () => Record<string, string> } {
  const store: Record<string, string> = {};
  return {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    dump: () => ({ ...store }),
  };
}

const makeUserProfile = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: 'google_uid_123',
  name: 'Rafi Pratama',
  username: 'rafipratama',
  usernameNormalized: 'rafipratama',
  email: 'rafi@example.com',
  createdAt: '2026-11-20T08:00:00.000Z',
  isGuest: false,
  membershipTier: 'free',
  subscriptionStatus: 'free_selected',
  activeProgramId: 'beginner_foundation',
  hasCompletedAssessment: true,
  onboardingAccessState: 'program_ready',
  assessment: {
    goal: 'muscle_building',
    level: 'beginner',
    equipment: 'bodyweight_only',
    daysPerWeek: 3,
    preferredDuration: '30_45_min',
    physicalLimitation: 'none',
    isCompleted: true,
    completedAt: '2026-11-20T08:00:00.000Z',
  },
  completedWorkouts: {},
  waterIntakeTodayMl: 0,
  lastWaterDate: '2026-11-20',
  streakDays: 0,
  lastActiveDate: '2026-11-20',
  ...overrides,
});

describe('STARTSET — Google Authentication Desktop & Mobile Preview Recovery', () => {
  it('Skenario 1: Desktop browser (normal & desktop preview iframe) memanggil signInWithPopup secara sinkron & single-flight lock mencegah eksekusi ganda', async () => {
    const desktopChromeUA =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
    const desktopEnv = detectGoogleAuthDeviceEnvironment({
      userAgent: desktopChromeUA,
      maxTouchPoints: 0,
      platform: 'MacIntel',
      isEmbeddedIframe: false,
    });
    assert.strictEqual(desktopEnv.isMobile, false);
    assert.strictEqual(desktopEnv.recommendedMethod, 'popup');

    const desktopIframeEnv = detectGoogleAuthDeviceEnvironment({
      userAgent: desktopChromeUA,
      maxTouchPoints: 0,
      platform: 'MacIntel',
      hostname: 'ais-dev-example.asia-southeast1.run.app',
      isEmbeddedIframe: true,
    });
    assert.strictEqual(desktopIframeEnv.isMobile, false);
    assert.strictEqual(desktopIframeEnv.recommendedMethod, 'popup');

    const storage = createMemoryStorage();
    let popupCalls = 0;
    let redirectCalls = 0;
    let resolvePopup!: (val: { user: { uid: string } }) => void;

    const orchestrator = createGoogleAuthOrchestrator<{ user: { uid: string } }, { uid: string }>({
      getEnvironment: () => desktopEnv,
      isPersistenceReady: () => true,
      signInWithPopup: () => {
        popupCalls += 1;
        return new Promise((resolve) => {
          resolvePopup = resolve;
        });
      },
      signInWithRedirect: async () => {
        redirectCalls += 1;
      },
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage,
    });

    // Simulate rapid double-tap while popup is in flight
    const firstAttempt = orchestrator.signIn();
    // Synchronous call stack assertion BEFORE any await/microtask
    assert.strictEqual(
      popupCalls,
      1,
      'signInWithPopup harus langsung dipanggil secara sinkron pada call stack klik pertama'
    );
    const secondAttempt = orchestrator.signIn();
    assert.strictEqual(orchestrator.isSignInInFlight(), true);

    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(popupCalls, 1, 'signInWithPopup hanya boleh dipanggil 1x untuk klik beruntun');
    assert.strictEqual(redirectCalls, 0, 'Desktop tidak boleh memanggil signInWithRedirect');

    resolvePopup({ user: { uid: 'desktop_uid_1' } });
    const [res1, res2] = await Promise.all([firstAttempt, secondAttempt]);
    assert.strictEqual(res1.status, 'authenticated');
    assert.strictEqual(res1.method, 'popup');
    assert.strictEqual(res2.status, 'authenticated');
    assert.strictEqual(orchestrator.isSignInInFlight(), false);
    assert.strictEqual(storage.getItem(GOOGLE_REDIRECT_MARKER_KEY), null);
  });

  it('Skenario 2: iPhone / iPad Safari (baik di AI Studio Preview *.run.app iframe maupun top-level) memanggil signInWithPopup secara sinkron tanpa diblokir', async () => {
    const iPhoneSafariUA =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
    const previewUrl =
      'https://ais-pre-nb3xevw53pc3442vsci7nr-457577132122.asia-southeast1.run.app/';

    // 2a. iPhone Safari inside AI Studio Preview iframe must NOT be blocked; must use 'popup'
    const iPhonePreviewIframeEnv = detectGoogleAuthDeviceEnvironment({
      userAgent: iPhoneSafariUA,
      maxTouchPoints: 5,
      platform: 'iPhone',
      hostname: 'ais-pre-nb3xevw53pc3442vsci7nr-457577132122.asia-southeast1.run.app',
      currentUrl: previewUrl,
      isEmbeddedIframe: true,
    });
    assert.strictEqual(iPhonePreviewIframeEnv.isMobile, true);
    assert.strictEqual(iPhonePreviewIframeEnv.isIOS, true);
    assert.strictEqual(iPhonePreviewIframeEnv.isSafari, true);
    assert.strictEqual(iPhonePreviewIframeEnv.isInAppWebView, false);
    assert.strictEqual(iPhonePreviewIframeEnv.isPreviewHost, true);
    assert.strictEqual(iPhonePreviewIframeEnv.recommendedMethod, 'popup');

    // 2b. Genuine top-level iPhone Safari on preview host also uses 'popup' & isRealSafari === true
    const iPhoneTopPreviewEnv = detectGoogleAuthDeviceEnvironment({
      userAgent: iPhoneSafariUA,
      maxTouchPoints: 5,
      platform: 'iPhone',
      hostname: 'ais-pre-nb3xevw53pc3442vsci7nr-457577132122.asia-southeast1.run.app',
      currentUrl: previewUrl,
      isEmbeddedIframe: false,
    });
    assert.strictEqual(iPhoneTopPreviewEnv.isRealSafari, true);
    assert.strictEqual(iPhoneTopPreviewEnv.isInAppWebView, false);
    assert.strictEqual(iPhoneTopPreviewEnv.recommendedMethod, 'popup');

    // 2c. iPadOS 13+ desktop-mode UA also uses 'popup'
    const iPadDesktopModeEnv = detectGoogleAuthDeviceEnvironment({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      maxTouchPoints: 5,
      platform: 'MacIntel',
      isEmbeddedIframe: false,
    });
    assert.strictEqual(iPadDesktopModeEnv.isMobile, true);
    assert.strictEqual(iPadDesktopModeEnv.isIOS, true);
    assert.strictEqual(iPadDesktopModeEnv.recommendedMethod, 'popup');

    // 2d. Synchronous popup invocation check (zero microtask hop before signInWithPopup)
    const storage = createMemoryStorage();
    let popupCalls = 0;
    let redirectCalls = 0;

    const orchestrator = createGoogleAuthOrchestrator<{ user: { uid: string } }, { uid: string }>({
      getEnvironment: () => iPhonePreviewIframeEnv,
      isPersistenceReady: () => true,
      signInWithPopup: () => {
        popupCalls += 1;
        return Promise.resolve({ user: { uid: 'iphone_uid_1' } });
      },
      signInWithRedirect: async () => {
        redirectCalls += 1;
      },
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage,
    });

    const signInPromise = orchestrator.signIn();
    // Critical assertion: popupCalls MUST already be 1 synchronously before awaiting signInPromise!
    assert.strictEqual(
      popupCalls,
      1,
      'signInWithPopup harus dipanggil sinkron sebelum await agar user activation iOS Safari tidak hilang'
    );
    assert.strictEqual(redirectCalls, 0);

    const result = await signInPromise;
    assert.strictEqual(result.status, 'authenticated');
    assert.strictEqual(result.method, 'popup');
    assert.strictEqual(storage.getItem(GOOGLE_REDIRECT_MARKER_KEY), null);
  });

  it('Skenario 3: Browser Android memakai signInWithPopup di AI Studio Preview/iframe dan signInWithRedirect di domain publik mandiri', async () => {
    const androidChromeUA =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

    // 3a. Android Chrome inside AI Studio Preview -> uses 'popup' synchronously
    const androidPreviewEnv = detectGoogleAuthDeviceEnvironment({
      userAgent: androidChromeUA,
      maxTouchPoints: 5,
      platform: 'Linux armv8l',
      hostname: 'ais-pre-nb3xevw53pc3442vsci7nr-457577132122.asia-southeast1.run.app',
      isEmbeddedIframe: true,
    });
    assert.strictEqual(androidPreviewEnv.isMobile, true);
    assert.strictEqual(androidPreviewEnv.isAndroid, true);
    assert.strictEqual(androidPreviewEnv.isInAppWebView, false);
    assert.strictEqual(androidPreviewEnv.recommendedMethod, 'popup');

    let previewPopupCalls = 0;
    let previewRedirectCalls = 0;
    const previewOrchestrator = createGoogleAuthOrchestrator<{ user: { uid: string } }, { uid: string }>({
      getEnvironment: () => androidPreviewEnv,
      isPersistenceReady: () => true,
      signInWithPopup: () => {
        previewPopupCalls += 1;
        return Promise.resolve({ user: { uid: 'android_preview_uid' } });
      },
      signInWithRedirect: async () => {
        previewRedirectCalls += 1;
      },
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage: createMemoryStorage(),
    });

    const previewResPromise = previewOrchestrator.signIn();
    assert.strictEqual(previewPopupCalls, 1);
    const previewRes = await previewResPromise;
    assert.strictEqual(previewRes.status, 'authenticated');
    assert.strictEqual(previewRes.method, 'popup');
    assert.strictEqual(previewRedirectCalls, 0);

    // 3b. Android Chrome on standalone non-preview domain -> uses 'redirect'
    const androidStandaloneEnv = detectGoogleAuthDeviceEnvironment({
      userAgent: androidChromeUA,
      maxTouchPoints: 5,
      platform: 'Linux armv8l',
      hostname: 'startset.web.app',
      isEmbeddedIframe: false,
    });
    assert.strictEqual(androidStandaloneEnv.isPreviewHost, false);
    assert.strictEqual(androidStandaloneEnv.recommendedMethod, 'redirect');

    const storage = createMemoryStorage();
    let standalonePopupCalls = 0;
    let standaloneRedirectCalls = 0;
    const standaloneOrchestrator = createGoogleAuthOrchestrator<{ user: { uid: string } }, { uid: string }>({
      getEnvironment: () => androidStandaloneEnv,
      isPersistenceReady: () => true,
      signInWithPopup: async () => {
        standalonePopupCalls += 1;
        return { user: { uid: 'never' } };
      },
      signInWithRedirect: async () => {
        standaloneRedirectCalls += 1;
      },
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage,
    });

    const standaloneRes = await standaloneOrchestrator.signIn();
    assert.strictEqual(standaloneRes.status, 'redirect_started');
    assert.strictEqual(standaloneRes.method, 'redirect');
    assert.strictEqual(standaloneRedirectCalls, 1);
    assert.strictEqual(standalonePopupCalls, 0);
  });

  it('Skenario 4: True In-App WebView ditolak bersih tanpa memblokir preview *.run.app maupun memunculkan Open in Browser ke URL preview yang sama', async () => {
    const previewUrl =
      'https://ais-pre-nb3xevw53pc3442vsci7nr-457577132122.asia-southeast1.run.app/';

    // resolvePublicDeploymentUrl harus menolak URL preview (*.run.app), placeholder, dan URL yang sama
    assert.strictEqual(resolvePublicDeploymentUrl(previewUrl, previewUrl), null);
    assert.strictEqual(resolvePublicDeploymentUrl('MY_APP_URL', previewUrl), null);
    assert.strictEqual(resolvePublicDeploymentUrl(null, previewUrl), null);
    assert.strictEqual(
      resolvePublicDeploymentUrl('https://startset.web.app', previewUrl),
      'https://startset.web.app/'
    );

    // 4a. Instagram iOS WebView -> isInAppWebView: true -> 'in_app_webview_unsupported'
    const instagramWebViewEnv = detectGoogleAuthDeviceEnvironment({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 Instagram 350.0.0.0',
      maxTouchPoints: 5,
      platform: 'iPhone',
      hostname: 'ais-pre-nb3xevw53pc3442vsci7nr-457577132122.asia-southeast1.run.app',
      currentUrl: previewUrl,
      isEmbeddedIframe: false,
    });
    assert.strictEqual(instagramWebViewEnv.isInAppWebView, true);
    assert.strictEqual(instagramWebViewEnv.isRealSafari, false);
    assert.strictEqual(instagramWebViewEnv.recommendedMethod, 'in_app_webview_unsupported');

    // 4b. Android WebView (; wv) -> isInAppWebView: true -> 'in_app_webview_unsupported'
    const androidWebViewEnv = detectGoogleAuthDeviceEnvironment({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
      platform: 'Linux armv8l',
      isEmbeddedIframe: false,
    });
    assert.strictEqual(androidWebViewEnv.isInAppWebView, true);
    assert.strictEqual(androidWebViewEnv.recommendedMethod, 'in_app_webview_unsupported');

    // 4c. iOS Chrome (CriOS) is NOT misclassified as In-App WebView
    const iOSChromeEnv = detectGoogleAuthDeviceEnvironment({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.6723.90 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      platform: 'iPhone',
      hostname: 'ais-pre-nb3xevw53pc3442vsci7nr-457577132122.asia-southeast1.run.app',
      isEmbeddedIframe: true,
    });
    assert.strictEqual(iOSChromeEnv.isInAppWebView, false);
    assert.strictEqual(iOSChromeEnv.recommendedMethod, 'popup');

    let popupCalls = 0;
    let redirectCalls = 0;
    const webviewOrchestrator = createGoogleAuthOrchestrator({
      getEnvironment: () => instagramWebViewEnv,
      isPersistenceReady: () => true,
      signInWithPopup: async () => {
        popupCalls += 1;
        return {};
      },
      signInWithRedirect: async () => {
        redirectCalls += 1;
      },
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage: createMemoryStorage(),
    });

    await assert.rejects(
      () => webviewOrchestrator.signIn(),
      (err: any) => {
        assert.strictEqual(err.code, 'auth/in-app-webview-unsupported');
        assert.strictEqual(shouldOfferExternalBrowserHint(err, instagramWebViewEnv), false);
        const msgId = mapFirebaseAuthErrorMessage(err, 'id');
        assert.ok(msgId.includes('Safari') || msgId.includes('Chrome'));
        assert.ok(!msgId.includes('window was closed before completion'));
        return true;
      }
    );
    assert.strictEqual(popupCalls, 0);
    assert.strictEqual(redirectCalls, 0);
  });

  it('Skenario 5: Gate kesiapan persistence menolak klik sebelum siap & tidak pernah mengulang setPersistence per klik', async () => {
    const iPhoneEnv = detectGoogleAuthDeviceEnvironment({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      maxTouchPoints: 5,
      platform: 'iPhone',
      isEmbeddedIframe: true,
    });

    let persistenceReady = false;
    let popupCalls = 0;

    const orchestrator = createGoogleAuthOrchestrator({
      getEnvironment: () => iPhoneEnv,
      isPersistenceReady: () => persistenceReady,
      signInWithPopup: () => {
        popupCalls += 1;
        return Promise.resolve({ user: { uid: 'uid_after_ready' } });
      },
      signInWithRedirect: async () => {},
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage: createMemoryStorage(),
    });

    // Before persistence initialization completes, signIn must reject cleanly
    await assert.rejects(
      () => orchestrator.signIn(),
      (err: any) => {
        assert.strictEqual(err.code, 'auth/persistence-not-ready');
        const msg = mapFirebaseAuthErrorMessage(err, 'id');
        assert.ok(msg.toLowerCase().includes('disiapkan'));
        return true;
      }
    );
    assert.strictEqual(popupCalls, 0);

    // Once startup persistence finishes, signInWithPopup executes synchronously on click
    persistenceReady = true;
    const p = orchestrator.signIn();
    assert.strictEqual(popupCalls, 1);
    const res = await p;
    assert.strictEqual(res.status, 'authenticated');
  });

  it('Skenario 6: Error handling membedakan popup blocked, popup closed, cancelled request, unauthorized domain, operation not allowed, & jaringan', async () => {
    const popupBlockedMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/popup-blocked' },
      'en'
    );
    const cancelledRequestMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/cancelled-popup-request' },
      'en'
    );
    const redirectCancelMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/redirect-cancelled-by-user' },
      'en'
    );
    const redirectFailedMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/redirect-failed' },
      'en'
    );
    const unauthorizedMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/unauthorized-domain' },
      'en',
      { hostname: 'example.run.app' }
    );
    const opNotAllowedMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/operation-not-allowed' },
      'en'
    );
    const networkMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/network-request-failed' },
      'en'
    );
    const popupClosedMsg = mapFirebaseAuthErrorMessage(
      { code: 'auth/popup-closed-by-user' },
      'en'
    );

    assert.ok(popupBlockedMsg.toLowerCase().includes('blocked'));
    assert.ok(popupBlockedMsg.toLowerCase().includes('safari'));
    assert.ok(!popupBlockedMsg.includes('window was closed before completion'));

    assert.ok(cancelledRequestMsg.toLowerCase().includes('cancelled'));
    assert.ok(!cancelledRequestMsg.includes('window was closed before completion'));

    assert.ok(redirectCancelMsg.toLowerCase().includes('cancelled'));
    assert.ok(!redirectCancelMsg.includes('window was closed before completion'));

    assert.ok(redirectFailedMsg.toLowerCase().includes('redirect'));
    assert.ok(!redirectFailedMsg.includes('window was closed before completion'));

    assert.ok(unauthorizedMsg.includes('example.run.app'));
    assert.ok(!unauthorizedMsg.includes('window was closed before completion'));

    assert.ok(opNotAllowedMsg.toLowerCase().includes('provider'));
    assert.ok(!opNotAllowedMsg.includes('window was closed before completion'));

    assert.ok(networkMsg.toLowerCase().includes('internet') || networkMsg.toLowerCase().includes('connect'));
    assert.ok(!networkMsg.includes('window was closed before completion'));

    assert.ok(popupClosedMsg.includes('popup window was closed'));

    // Returning from standalone Android redirect after user aborted without session clears marker & maps to auth/redirect-failed
    const storage = createMemoryStorage();
    const nowMs = 1_700_000_000_000;
    const androidStandaloneEnv = detectGoogleAuthDeviceEnvironment({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
      platform: 'Linux armv8l',
      hostname: 'startset.web.app',
      isEmbeddedIframe: false,
    });

    const orchestrator = createGoogleAuthOrchestrator({
      getEnvironment: () => androidStandaloneEnv,
      isPersistenceReady: () => true,
      signInWithPopup: async () => ({}),
      signInWithRedirect: async () => {},
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage,
      now: () => nowMs,
    });

    await orchestrator.signIn();
    assert.ok(readPendingRedirectMarker(storage, nowMs + 1000));

    const outcome = await orchestrator.processRedirectResultOnce();
    assert.strictEqual(outcome.status, 'error');
    if (outcome.status === 'error') {
      assert.strictEqual(outcome.error.code, 'auth/redirect-failed');
    }
    assert.strictEqual(storage.getItem(GOOGLE_REDIRECT_MARKER_KEY), null);
  });

  it('Skenario 7: Kembali dari redirect (Android standalone) memproses getRedirectResult 1x & Logout -> Login ulang membersihkan penanda', async () => {
    const androidStandaloneEnv = detectGoogleAuthDeviceEnvironment({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
      platform: 'Linux armv8l',
      hostname: 'startset.web.app',
      isEmbeddedIframe: false,
    });
    const storage = createMemoryStorage();
    const nowMs = 1_700_000_000_000;
    let redirectResultCalls = 0;

    // 1. Pre-redirect step sets marker
    const preRedirect = createGoogleAuthOrchestrator({
      getEnvironment: () => androidStandaloneEnv,
      isPersistenceReady: () => true,
      signInWithPopup: async () => ({}),
      signInWithRedirect: async () => {},
      getRedirectResult: async () => null,
      getCurrentAuthUser: () => null,
      storage,
      now: () => nowMs,
    });
    await preRedirect.signIn({ hadGuestProgress: false });

    // 2. Fresh page load after OAuth redirect returns to app
    const fakeCred = { user: { uid: 'google_uid_123', isAnonymous: false } };
    let activeUser: { uid: string; isAnonymous: boolean } | null = fakeCred.user;

    const postRedirect = createGoogleAuthOrchestrator({
      getEnvironment: () => androidStandaloneEnv,
      isPersistenceReady: () => true,
      signInWithPopup: async () => ({}),
      signInWithRedirect: async () => {},
      getRedirectResult: async () => {
        redirectResultCalls += 1;
        return fakeCred;
      },
      getCurrentAuthUser: () => activeUser,
      isAnonymousUser: (u) => u.isAnonymous,
      storage,
      now: () => nowMs + 5000,
    });

    // StrictMode double invocation must still invoke getRedirectResult only ONCE
    const [outcome1, outcome2] = await Promise.all([
      postRedirect.processRedirectResultOnce(),
      postRedirect.processRedirectResultOnce(),
    ]);
    assert.strictEqual(redirectResultCalls, 1, 'getRedirectResult harus dipanggil tepat 1 kali');
    assert.strictEqual(outcome1.status, 'authenticated');
    assert.strictEqual(outcome2.status, 'authenticated');
    assert.strictEqual(storage.getItem(GOOGLE_REDIRECT_MARKER_KEY), null);

    // Coordinated with App.tsx access gate: user goes directly to dashboard, NEVER bounced to auth_gate
    const profile = makeUserProfile({ id: 'google_uid_123' });
    const access = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: fakeCred.user.uid,
      isAnonymous: false,
      currentUser: profile,
      requestedView: 'home',
    });
    assert.strictEqual(access.stage, 'dashboard');
    assert.strictEqual(access.allowInternalApp, true);

    // Logout clears state and revokes access cleanly
    activeUser = null;
    postRedirect.resetForLogout();
    clearPendingRedirectMarker(storage);
    const loggedOutAccess = resolveAppAccessState({
      isAuthReady: true,
      firebaseUid: null,
      isAnonymous: false,
      currentUser: null,
      requestedView: 'dashboard',
    });
    assert.strictEqual(loggedOutAccess.stage, 'auth_gate');
    assert.strictEqual(loggedOutAccess.allowInternalApp, false);

    // Re-login works cleanly without stale errors
    const reloginResult = await postRedirect.signIn();
    assert.strictEqual(reloginResult.status, 'redirect_started');
    assert.strictEqual(reloginResult.method, 'redirect');
  });
});
