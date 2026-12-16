export type GoogleAuthMethod =
  | 'popup'
  | 'redirect'
  | 'in_app_webview_unsupported';

export interface GoogleAuthDeviceEnvironment {
  userAgent: string;
  hostname: string;
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isSafari: boolean;
  isRealSafari: boolean;
  isEmbeddedIframe: boolean;
  isInAppWebView: boolean;
  isPreviewHost: boolean;
  publicDeploymentUrl: string | null;
  recommendedMethod: GoogleAuthMethod;
}

export interface PendingGoogleRedirectMarker {
  pending: true;
  startedAt: number;
  hadGuestProgress?: boolean;
}

export interface GoogleAuthStorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface EnrichedGoogleAuthError extends Error {
  code?: string;
  isEmbeddedContext?: boolean;
  isPreviewHost?: boolean;
  isRealSafari?: boolean;
  isInAppWebView?: boolean;
  publicDeploymentUrl?: string | null;
  requiresExternalBrowser?: boolean;
  cause?: unknown;
}

export const GOOGLE_REDIRECT_MARKER_KEY = 'startset_google_redirect_pending_v1';
export const GOOGLE_REDIRECT_MARKER_TTL_MS = 10 * 60 * 1000;

export function getConfiguredPublicAppUrl(): string | null {
  try {
    const raw =
      typeof import.meta !== 'undefined' && (import.meta as any).env
        ? (import.meta as any).env.VITE_PUBLIC_APP_URL
        : undefined;
    if (typeof raw === 'string' && raw.trim()) {
      return raw.trim();
    }
  } catch {
    // Ignore non-Vite runtime env access
  }
  return null;
}

export function isAIStudioPreviewHostname(hostname: string): boolean {
  const host = (hostname || '').trim().toLowerCase();
  if (!host) return false;
  return (
    host.endsWith('.run.app') ||
    host === 'aistudio.google.com' ||
    host.endsWith('.aistudio.google.com') ||
    host.endsWith('.scf.usercontent.goog')
  );
}

/**
 * Resolves a standalone public deployment URL ONLY when explicitly configured
 * and distinct from the current preview origin. Never returns window.location.href,
 * preview (*.run.app) URLs, placeholders, or fabricated domains.
 */
export function resolvePublicDeploymentUrl(
  configuredPublicUrl?: string | null,
  currentUrl?: string | null
): string | null {
  const candidate = (configuredPublicUrl ?? getConfiguredPublicAppUrl() ?? '').trim();
  if (!candidate || candidate === 'MY_APP_URL') return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (isAIStudioPreviewHostname(parsed.hostname)) {
      return null;
    }
    if (currentUrl) {
      const current = new URL(currentUrl);
      if (current.href === parsed.href || current.origin === parsed.origin) {
        return null;
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function detectEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self !== window.top) return true;
  } catch {
    // Cross-origin restriction accessing window.top indicates embedded iframe
    return true;
  }
  try {
    return Boolean(window.frameElement);
  } catch {
    return true;
  }
}

export function detectGoogleAuthDeviceEnvironment(input?: {
  userAgent?: string;
  maxTouchPoints?: number;
  platform?: string;
  hostname?: string;
  currentUrl?: string;
  configuredPublicUrl?: string | null;
  isEmbeddedIframe?: boolean;
}): GoogleAuthDeviceEnvironment {
  const userAgent =
    input?.userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
  const maxTouchPoints =
    input?.maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);
  const platform =
    input?.platform ??
    (typeof navigator !== 'undefined' ? navigator.platform || '' : '');
  const currentUrl =
    input?.currentUrl ??
    (typeof window !== 'undefined' && window.location ? window.location.href : '');
  const hostname =
    input?.hostname ??
    (typeof window !== 'undefined' && window.location ? window.location.hostname || '' : '');
  const isEmbeddedIframe =
    input?.isEmbeddedIframe ?? detectEmbeddedIframe();

  const isIPadOSDesktopMode =
    maxTouchPoints > 1 && (/macintosh/i.test(userAgent) || /mac/i.test(platform));
  const isIOS = /iphone|ipad|ipod/i.test(userAgent) || isIPadOSDesktopMode;
  const isAndroid = /android/i.test(userAgent);
  const isMobile =
    isIOS ||
    isAndroid ||
    /mobile|tablet|blackberry|iemobile|opera mini|silk|kindle|mobi/i.test(userAgent);

  const isAltIOSBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent);
  const isSocialOrMessengerWebView =
    /\b(FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|BytedanceWebview|musical_ly|TikTok|Snapchat|LinkedInApp|GSA\/)\b/i.test(
      userAgent
    );
  const isAndroidWebView = isAndroid && /;\s*wv\)/i.test(userAgent);
  const isIOSWKWebView =
    isIOS &&
    /AppleWebKit/i.test(userAgent) &&
    !/Safari/i.test(userAgent) &&
    !isAltIOSBrowser;

  const isInAppWebView =
    isSocialOrMessengerWebView || isAndroidWebView || isIOSWKWebView;

  const isSafari =
    /safari/i.test(userAgent) &&
    !/chrome|crios|fxios|edgios|edga|opr|opt|samsungbrowser|ucbrowser|firefox|GSA\//i.test(
      userAgent
    ) &&
    !isInAppWebView;

  const isRealSafari = isSafari && !isInAppWebView && !isEmbeddedIframe;

  const publicDeploymentUrl = resolvePublicDeploymentUrl(
    input?.configuredPublicUrl,
    currentUrl
  );

  let matchesConfiguredPublicHost = false;
  if (input?.configuredPublicUrl) {
    try {
      const cfg = new URL(input.configuredPublicUrl);
      matchesConfiguredPublicHost =
        Boolean(hostname) && cfg.hostname.toLowerCase() === hostname.toLowerCase();
    } catch {
      matchesConfiguredPublicHost = false;
    }
  }

  const isPreviewHost =
    !matchesConfiguredPublicHost && isAIStudioPreviewHostname(hostname);

  // Strategy selection:
  // A. Desktop -> always 'popup'
  // B. True in-app social/messenger WebView (disallowed by Google OAuth) -> 'in_app_webview_unsupported'
  // C. iOS (iPhone/iPad Safari & iOS browsers, both in preview/iframe and top-level) -> 'popup' (synchronous click preserves user activation and matches previously working flow)
  // D. Android:
  //    - Inside iframe or AI Studio preview host -> 'popup' (never auto-blocked, never redirect inside cross-origin iframe)
  //    - Standalone top-level non-preview host -> 'redirect'
  // E. Other mobile -> 'popup' in preview/iframe, 'redirect' standalone
  let recommendedMethod: GoogleAuthMethod = 'popup';
  if (isInAppWebView) {
    recommendedMethod = 'in_app_webview_unsupported';
  } else if (!isMobile) {
    recommendedMethod = 'popup';
  } else if (isIOS) {
    recommendedMethod = 'popup';
  } else if (isEmbeddedIframe || isPreviewHost) {
    recommendedMethod = 'popup';
  } else {
    recommendedMethod = 'redirect';
  }

  return {
    userAgent,
    hostname,
    isMobile,
    isIOS,
    isAndroid,
    isSafari,
    isRealSafari,
    isEmbeddedIframe,
    isInAppWebView,
    isPreviewHost,
    publicDeploymentUrl,
    recommendedMethod,
  };
}

export function createGoogleAuthError(
  code: string,
  message: string,
  cause?: unknown,
  meta?: {
    isEmbeddedContext?: boolean;
    isPreviewHost?: boolean;
    isRealSafari?: boolean;
    isInAppWebView?: boolean;
    publicDeploymentUrl?: string | null;
    requiresExternalBrowser?: boolean;
  }
): EnrichedGoogleAuthError {
  const err = new Error(message) as EnrichedGoogleAuthError;
  err.name = 'GoogleAuthError';
  err.code = code;
  if (cause !== undefined) {
    err.cause = cause;
  }
  if (meta?.isEmbeddedContext !== undefined) {
    err.isEmbeddedContext = meta.isEmbeddedContext;
  }
  if (meta?.isPreviewHost !== undefined) {
    err.isPreviewHost = meta.isPreviewHost;
  }
  if (meta?.isRealSafari !== undefined) {
    err.isRealSafari = meta.isRealSafari;
  }
  if (meta?.isInAppWebView !== undefined) {
    err.isInAppWebView = meta.isInAppWebView;
  }
  if (meta?.publicDeploymentUrl !== undefined) {
    err.publicDeploymentUrl = meta.publicDeploymentUrl;
  }
  if (meta?.requiresExternalBrowser !== undefined) {
    err.requiresExternalBrowser = meta.requiresExternalBrowser;
  }
  return err;
}

/**
 * Returns true ONLY when a valid standalone public deployment URL actually exists
 * outside the current preview/embedded origin. Prevents opening the same preview URL.
 */
export function shouldOfferExternalBrowserHint(
  error: any,
  env?: GoogleAuthDeviceEnvironment
): boolean {
  const publicUrl = error?.publicDeploymentUrl ?? env?.publicDeploymentUrl ?? null;
  if (!publicUrl) return false;

  const code = error?.code || '';
  if (error?.requiresExternalBrowser) return true;

  if (
    code === 'auth/external-browser-required' ||
    code === 'auth/in-app-webview-unsupported' ||
    code === 'auth/redirect-failed' ||
    code === 'auth/web-storage-unsupported' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return true;
  }

  const isEmbedded = Boolean(error?.isEmbeddedContext ?? env?.isEmbeddedIframe);
  if (
    isEmbedded &&
    (code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/missing-or-invalid-nonce')
  ) {
    return true;
  }

  return false;
}

export function mapFirebaseAuthErrorMessage(
  error: any,
  lang: 'id' | 'en' = 'id',
  options?: {
    hostname?: string;
    isEmbeddedIframe?: boolean;
    publicDeploymentUrl?: string | null;
  }
): string {
  const code = error?.code || '';
  const isId = lang === 'id';
  const isEmbedded = Boolean(error?.isEmbeddedContext ?? options?.isEmbeddedIframe);

  switch (code) {
    case 'auth/email-already-in-use':
      return isId
        ? 'Email ini sudah terdaftar. Silakan masuk dengan kata sandi Anda.'
        : 'This email is already in use. Please sign in instead.';
    case 'auth/invalid-email':
      return isId
        ? 'Format alamat email tidak valid.'
        : 'Invalid email address format.';
    case 'auth/operation-not-allowed':
      return isId
        ? 'Metode login Google belum diaktifkan di Firebase Console. Buka Firebase Console > Authentication > Sign-in method lalu aktifkan Google provider.'
        : 'Google sign-in provider is not enabled in Firebase Console. Please enable it in Authentication > Sign-in method.';
    case 'auth/weak-password':
      return isId
        ? 'Kata sandi terlalu singkat atau lemah. Gunakan minimal 6 karakter.'
        : 'Password is too weak. Please use at least 6 characters.';
    case 'auth/user-disabled':
      return isId
        ? 'Akun pengguna ini telah dinonaktifkan.'
        : 'This user account has been disabled.';
    case 'auth/user-not-found':
      return isId
        ? 'Akun tidak ditemukan. Silakan periksa kembali email atau klik Daftar.'
        : 'No account found with this email. Please check the email or sign up.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return isId
        ? 'Email atau kata sandi tidak cocok. Silakan coba lagi atau gunakan Lupa Kata Sandi.'
        : 'Invalid email or password. Please try again or use Forgot Password.';
    case 'auth/persistence-not-ready':
      return isId
        ? 'Sesi autentikasi sedang disiapkan. Silakan tunggu sebentar lalu ketuk tombol lagi.'
        : 'Authentication session is still initializing. Please wait a moment and try again.';
    case 'auth/popup-blocked':
      return isId
        ? 'Popup masuk Google diblokir oleh browser atau sandbox preview. Pada Safari iPhone, pilih "Izinkan/Allow" saat diminta atau nonaktifkan "Block Pop-ups" di Pengaturan Safari, lalu coba lagi.'
        : 'Google sign-in popup was blocked by the browser or preview sandbox. On iPhone Safari, tap "Allow" when prompted or disable "Block Pop-ups" in Safari Settings, then try again.';
    case 'auth/popup-closed-by-user':
      if (isEmbedded) {
        return isId
          ? 'Jendela popup Google ditutup sebelum proses login selesai. Pastikan popup tidak ditutup sebelum verifikasi akun selesai atau coba lagi.'
          : 'Google popup window was closed before sign-in completed. Ensure the popup stays open until account verification finishes, or try again.';
      }
      return isId
        ? 'Login Google dibatalkan karena jendela popup ditutup sebelum proses selesai.'
        : 'Google sign-in was cancelled because the popup window was closed before completion.';
    case 'auth/cancelled-popup-request':
      return isId
        ? 'Permintaan popup masuk Google sebelumnya dibatalkan karena ada percobaan login baru.'
        : 'The previous Google sign-in popup request was cancelled due to a new sign-in attempt.';
    case 'auth/redirect-cancelled-by-user':
    case 'auth/user-cancelled':
      return isId
        ? 'Login Google dibatalkan sebelum proses selesai. Silakan coba lagi.'
        : 'Google sign-in was cancelled before completion. Please try again.';
    case 'auth/redirect-failed':
      return isId
        ? 'Proses login Google melalui redirect tidak selesai atau dibatasi penyimpanan browser (cookie/ITP). Pastikan cookie situs diizinkan lalu coba lagi.'
        : 'Google redirect sign-in did not complete or was restricted by browser storage (cookies/ITP). Ensure site cookies are allowed and try again.';
    case 'auth/missing-or-invalid-nonce':
      return isId
        ? 'Sesi redirect Google kedaluwarsa atau tidak valid. Silakan tekan tombol Masuk dengan Google sekali lagi.'
        : 'The Google sign-in redirect session expired or became invalid. Please tap Sign in with Google again.';
    case 'auth/in-app-webview-unsupported':
      return isId
        ? 'Browser dalam aplikasi (in-app WebView seperti Instagram/TikTok/Facebook/Line) diblokir oleh kebijakan OAuth Google. Buka tautan di browser utama seperti Safari atau Chrome, atau masuk dengan Email & Kata Sandi.'
        : 'In-app browsers (WebViews like Instagram/TikTok/Facebook/Line) are blocked by Google OAuth policy. Open this page in Safari or Chrome, or sign in with Email & Password.';
    case 'auth/web-storage-unsupported':
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/external-browser-required':
      return isId
        ? 'Browser atau lingkungan ini tidak mendukung mekanisme OAuth/penyimpanan sesi yang dibutuhkan Google Sign-In. Pastikan cookie/popup diizinkan atau gunakan browser Safari/Chrome utama serta Email & Kata Sandi sebagai alternatif.'
        : 'This browser or environment does not support the OAuth/session storage required by Google Sign-In. Ensure cookies/popups are enabled or use main Safari/Chrome or Email & Password.';
    case 'auth/account-exists-with-different-credential':
      return isId
        ? 'Akun dengan email ini sudah terdaftar menggunakan metode login lain.'
        : 'An account already exists with this email using a different sign-in method.';
    case 'auth/too-many-requests':
      return isId
        ? 'Terlalu banyak percobaan gagal. Silakan tunggu beberapa saat sebelum mencoba kembali.'
        : 'Too many attempts. Please try again later.';
    case 'auth/unauthorized-domain': {
      const host =
        options?.hostname ||
        (typeof window !== 'undefined' ? window.location.hostname : '');
      return isId
        ? `Domain (${host || 'preview'}) belum diizinkan di Firebase Console > Authentication > Settings > Authorized domains.`
        : `Domain (${host || 'preview'}) is not authorized in Firebase Console > Authentication > Settings > Authorized domains.`;
    }
    case 'auth/network-request-failed':
      return isId
        ? 'Gagal terhubung ke server Google/Firebase. Periksa koneksi internet Anda lalu coba lagi.'
        : 'Failed to connect to Google/Firebase servers. Please check your internet connection and try again.';
    case 'auth/timeout':
      return isId
        ? 'Waktu tunggu autentikasi Google habis. Periksa koneksi internet Anda lalu coba lagi.'
        : 'Google authentication timed out. Please check your internet connection and try again.';
    default: {
      const rawMessage = typeof error?.message === 'string' ? error.message.trim() : '';
      if (rawMessage) return rawMessage;
      return isId
        ? 'Terjadi kendala saat proses autentikasi. Silakan coba lagi.'
        : 'An authentication error occurred. Please try again.';
    }
  }
}

export type OrchestratedGoogleSignInResult<TUserCred> =
  | {
      status: 'authenticated';
      method: 'popup';
      userCredential: TUserCred;
    }
  | {
      status: 'redirect_started';
      method: 'redirect';
    };

export type OrchestratedRedirectOutcome<TUserCred> =
  | { status: 'none' }
  | {
      status: 'authenticated';
      userCredential: TUserCred;
      hadGuestProgress: boolean;
    }
  | { status: 'error'; error: EnrichedGoogleAuthError };

export interface GoogleAuthOrchestratorDeps<TUserCred, TAuthUser> {
  getEnvironment: () => GoogleAuthDeviceEnvironment;
  isPersistenceReady?: () => boolean;
  signInWithPopup: () => Promise<TUserCred>;
  signInWithRedirect: () => Promise<void>;
  getRedirectResult: () => Promise<TUserCred | null>;
  getCurrentAuthUser: () => TAuthUser | null;
  isAnonymousUser?: (user: TAuthUser) => boolean;
  storage?: GoogleAuthStorageAdapter | null;
  now?: () => number;
  redirectTimeoutMs?: number;
}

export function getBrowserSessionStorageAdapter(): GoogleAuthStorageAdapter | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readPendingRedirectMarker(
  storage: GoogleAuthStorageAdapter | null | undefined,
  nowMs: number = Date.now()
): PendingGoogleRedirectMarker | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(GOOGLE_REDIRECT_MARKER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingGoogleRedirectMarker>;
    if (!parsed || parsed.pending !== true || typeof parsed.startedAt !== 'number') {
      storage.removeItem(GOOGLE_REDIRECT_MARKER_KEY);
      return null;
    }
    if (nowMs - parsed.startedAt > GOOGLE_REDIRECT_MARKER_TTL_MS) {
      storage.removeItem(GOOGLE_REDIRECT_MARKER_KEY);
      return null;
    }
    return {
      pending: true,
      startedAt: parsed.startedAt,
      hadGuestProgress: Boolean(parsed.hadGuestProgress),
    };
  } catch {
    return null;
  }
}

export function writePendingRedirectMarker(
  storage: GoogleAuthStorageAdapter | null | undefined,
  marker: PendingGoogleRedirectMarker
): void {
  if (!storage) return;
  try {
    storage.setItem(GOOGLE_REDIRECT_MARKER_KEY, JSON.stringify(marker));
  } catch {
    // Ignore storage quota/partitioning error
  }
}

export function clearPendingRedirectMarker(
  storage: GoogleAuthStorageAdapter | null | undefined
): void {
  if (!storage) return;
  try {
    storage.removeItem(GOOGLE_REDIRECT_MARKER_KEY);
  } catch {
    // Ignore storage restriction
  }
}

export function createGoogleAuthOrchestrator<TUserCred, TAuthUser>(
  deps: GoogleAuthOrchestratorDeps<TUserCred, TAuthUser>
) {
  const now = deps.now ?? (() => Date.now());
  const redirectTimeoutMs = deps.redirectTimeoutMs ?? 15_000;

  let inFlightSignIn: Promise<OrchestratedGoogleSignInResult<TUserCred>> | null = null;
  let redirectCheckPromise: Promise<OrchestratedRedirectOutcome<TUserCred>> | null = null;

  function enrichError(err: any, env: GoogleAuthDeviceEnvironment): EnrichedGoogleAuthError {
    if (err && typeof err === 'object') {
      const code = err.code || '';
      const enriched = err as EnrichedGoogleAuthError;
      enriched.isEmbeddedContext = env.isEmbeddedIframe;
      enriched.isPreviewHost = env.isPreviewHost;
      enriched.isRealSafari = env.isRealSafari;
      enriched.isInAppWebView = env.isInAppWebView;
      enriched.publicDeploymentUrl = env.publicDeploymentUrl;

      const hasPublicUrl = Boolean(env.publicDeploymentUrl);
      if (
        hasPublicUrl &&
        (code === 'auth/external-browser-required' ||
          code === 'auth/in-app-webview-unsupported' ||
          code === 'auth/redirect-failed' ||
          code === 'auth/web-storage-unsupported' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          (env.isEmbeddedIframe &&
            (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user')))
      ) {
        enriched.requiresExternalBrowser = true;
      } else {
        enriched.requiresExternalBrowser = false;
      }
      return enriched;
    }
    return createGoogleAuthError(
      'auth/unknown-google-error',
      String(err || 'Google sign-in failed'),
      err,
      {
        isEmbeddedContext: env.isEmbeddedIframe,
        isPreviewHost: env.isPreviewHost,
        isRealSafari: env.isRealSafari,
        isInAppWebView: env.isInAppWebView,
        publicDeploymentUrl: env.publicDeploymentUrl,
        requiresExternalBrowser: false,
      }
    );
  }

  /**
   * IMPORTANT: This function intentionally avoids `async`/`await` before invoking
   * `deps.signInWithPopup()`. Calling `signInWithPopup()` synchronously inside the
   * user click call stack is mandatory to preserve Safari/mobile transient user activation.
   */
  function signIn(options?: {
    hadGuestProgress?: boolean;
  }): Promise<OrchestratedGoogleSignInResult<TUserCred>> {
    if (inFlightSignIn) {
      return inFlightSignIn;
    }

    if (deps.isPersistenceReady && !deps.isPersistenceReady()) {
      return Promise.reject(
        createGoogleAuthError(
          'auth/persistence-not-ready',
          'Authentication persistence is still initializing.'
        )
      );
    }

    const env = deps.getEnvironment();

    if (env.recommendedMethod === 'in_app_webview_unsupported') {
      return Promise.reject(
        createGoogleAuthError(
          'auth/in-app-webview-unsupported',
          'Google Sign-In is not supported inside an in-app social/messenger WebView.',
          undefined,
          {
            isEmbeddedContext: env.isEmbeddedIframe,
            isPreviewHost: env.isPreviewHost,
            isRealSafari: env.isRealSafari,
            isInAppWebView: env.isInAppWebView,
            publicDeploymentUrl: env.publicDeploymentUrl,
            requiresExternalBrowser: Boolean(env.publicDeploymentUrl),
          }
        )
      );
    }

    if (env.recommendedMethod === 'redirect') {
      writePendingRedirectMarker(deps.storage, {
        pending: true,
        startedAt: now(),
        hadGuestProgress: Boolean(options?.hadGuestProgress),
      });

      let rawRedirectPromise: Promise<void>;
      try {
        rawRedirectPromise = deps.signInWithRedirect();
      } catch (syncErr) {
        clearPendingRedirectMarker(deps.storage);
        return Promise.reject(enrichError(syncErr, env));
      }

      const redirectExecution = rawRedirectPromise
        .then((): OrchestratedGoogleSignInResult<TUserCred> => ({
          status: 'redirect_started',
          method: 'redirect',
        }))
        .catch((err) => {
          clearPendingRedirectMarker(deps.storage);
          throw enrichError(err, env);
        })
        .finally(() => {
          if (inFlightSignIn === redirectExecution) {
            inFlightSignIn = null;
          }
        });

      inFlightSignIn = redirectExecution;
      return redirectExecution;
    }

    // Desktop, iOS Safari, and Mobile Preview/Iframe:
    // Call signInWithPopup() synchronously before any Promise microtask hop
    clearPendingRedirectMarker(deps.storage);
    let rawPopupPromise: Promise<TUserCred>;
    try {
      rawPopupPromise = deps.signInWithPopup();
    } catch (syncErr) {
      return Promise.reject(enrichError(syncErr, env));
    }

    const popupExecution = rawPopupPromise
      .then((userCredential): OrchestratedGoogleSignInResult<TUserCred> => ({
        status: 'authenticated',
        method: 'popup',
        userCredential,
      }))
      .catch((err) => {
        throw enrichError(err, env);
      })
      .finally(() => {
        if (inFlightSignIn === popupExecution) {
          inFlightSignIn = null;
        }
      });

    inFlightSignIn = popupExecution;
    return popupExecution;
  }

  async function processRedirectResultOnce(): Promise<
    OrchestratedRedirectOutcome<TUserCred>
  > {
    if (redirectCheckPromise) {
      return redirectCheckPromise;
    }

    redirectCheckPromise = (async (): Promise<
      OrchestratedRedirectOutcome<TUserCred>
    > => {
      const env = deps.getEnvironment();
      const pendingMarker = readPendingRedirectMarker(deps.storage, now());

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            reject(
              createGoogleAuthError(
                'auth/timeout',
                'Timed out waiting for Google redirect authentication result.',
                undefined,
                {
                  isEmbeddedContext: env.isEmbeddedIframe,
                  isPreviewHost: env.isPreviewHost,
                  isRealSafari: env.isRealSafari,
                  publicDeploymentUrl: env.publicDeploymentUrl,
                }
              )
            );
          }, redirectTimeoutMs);
        });

        const cred = await Promise.race([
          deps.getRedirectResult(),
          timeoutPromise,
        ]);

        if (cred) {
          return {
            status: 'authenticated',
            userCredential: cred,
            hadGuestProgress: Boolean(pendingMarker?.hadGuestProgress),
          };
        }

        const currentUser = deps.getCurrentAuthUser();
        const isSignedInRealUser = Boolean(
          currentUser && !(deps.isAnonymousUser && deps.isAnonymousUser(currentUser))
        );

        if (isSignedInRealUser) {
          return { status: 'none' };
        }

        if (pendingMarker) {
          return {
            status: 'error',
            error: createGoogleAuthError(
              'auth/redirect-failed',
              'Google redirect returned without completing authentication.',
              undefined,
              {
                isEmbeddedContext: env.isEmbeddedIframe,
                isPreviewHost: env.isPreviewHost,
                isRealSafari: env.isRealSafari,
                publicDeploymentUrl: env.publicDeploymentUrl,
                requiresExternalBrowser: Boolean(env.publicDeploymentUrl),
              }
            ),
          };
        }

        return { status: 'none' };
      } catch (err: any) {
        const currentUser = deps.getCurrentAuthUser();
        const isSignedInRealUser = Boolean(
          currentUser && !(deps.isAnonymousUser && deps.isAnonymousUser(currentUser))
        );
        if (isSignedInRealUser && err?.code === 'auth/timeout') {
          return { status: 'none' };
        }
        return {
          status: 'error',
          error: enrichError(err, env),
        };
      } finally {
        if (timeoutId !== undefined) {
          clearTimeout(timeoutId);
        }
        clearPendingRedirectMarker(deps.storage);
      }
    })();

    return redirectCheckPromise;
  }

  function resetForLogout(): void {
    clearPendingRedirectMarker(deps.storage);
    inFlightSignIn = null;
    redirectCheckPromise = null;
  }

  return {
    signIn,
    processRedirectResultOnce,
    resetForLogout,
    isSignInInFlight: () => Boolean(inFlightSignIn),
  };
}
