import React, { useState, useEffect, useRef } from 'react';
import { UserProfile } from '../types';
import {
  registerWithFirebase,
  loginWithFirebase,
  loginWithGoogle,
  sendPasswordReset,
  getFirebaseErrorMessage,
  ensureAuthPersistenceInitialized,
  isAuthPersistenceReady,
  HydratedProfileSource,
} from '../services/firebase';
import {
  detectGoogleAuthDeviceEnvironment,
  resolvePublicDeploymentUrl,
  shouldOfferExternalBrowserHint,
} from '../services/googleAuthStrategy';
import { useLanguage } from '../i18n/LanguageContext';
import {
  X,
  Mail,
  Lock,
  User,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  KeyRound,
  ExternalLink,
  Copy,
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile, source?: HydratedProfileSource) => void;
  onProfileLoadError?: (info: {
    uid: string;
    email: string;
    displayName: string;
    error?: unknown;
  }) => void;
  initialMode?: 'login' | 'register';
  currentUser?: UserProfile | null;
  isMandatoryGate?: boolean;
  externalError?: any;
  onDismissExternalError?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onProfileLoadError,
  initialMode = 'login',
  currentUser = null,
  isMandatoryGate = false,
  externalError = null,
  onDismissExternalError,
}) => {
  const { t, language } = useLanguage();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot_password'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<any>(externalError);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isPersistenceReady, setIsPersistenceReady] = useState<boolean>(() =>
    isAuthPersistenceReady()
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const redirectFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isPersistenceReady) return;
    let active = true;
    ensureAuthPersistenceInitialized().then(() => {
      if (active) {
        setIsPersistenceReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, [isPersistenceReady]);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setAuthError(externalError ?? null);
      setSuccessMessage(null);
      setIsLoading(false);
      setIsGoogleLoading(false);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (externalError) {
      setAuthError(externalError);
      setIsGoogleLoading(false);
      setIsLoading(false);
    }
  }, [externalError]);

  // Recover loading state if Safari/mobile restores the page from bfcache after redirect back navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setIsGoogleLoading(false);
        setIsLoading(false);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      if (redirectFallbackTimerRef.current) {
        clearTimeout(redirectFallbackTimerRef.current);
      }
    };
  }, []);

  if (!isOpen && !isMandatoryGate) return null;

  const isAnyLoading = isLoading || isGoogleLoading;

  const clearErrorState = () => {
    setAuthError(null);
    onDismissExternalError?.();
  };

  const handleGoogleSignIn = () => {
    if (!isPersistenceReady || isAnyLoading) return;
    clearErrorState();
    setSuccessMessage(null);
    setIsGoogleLoading(true);

    // Invoke synchronously on user click call stack (zero await before signInWithPopup)
    loginWithGoogle(currentUser)
      .then((result) => {
        if (result.status === 'redirect_started') {
          // Keep loading spinner while browser navigates to Google OAuth; unlock safely if navigation stalls
          if (redirectFallbackTimerRef.current) {
            clearTimeout(redirectFallbackTimerRef.current);
          }
          redirectFallbackTimerRef.current = setTimeout(() => {
            setIsGoogleLoading(false);
          }, 12000);
          return;
        }

        if (result.status === 'profile_load_error') {
          setIsGoogleLoading(false);
          onProfileLoadError?.({
            uid: result.uid,
            email: result.email,
            displayName: result.displayName,
            error: result.error,
          });
          onClose();
          return;
        }

        onSuccess(result.user, result.source);
        onClose();
        setIsGoogleLoading(false);
      })
      .catch((err: any) => {
        setAuthError(err);
        setIsGoogleLoading(false);
      });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnyLoading) return;
    clearErrorState();
    setSuccessMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAuthError(t('auth.errorInvalidEmail', 'Masukkan alamat email yang valid.'));
      return;
    }

    if (mode === 'forgot_password') {
      setIsLoading(true);
      try {
        await sendPasswordReset(cleanEmail);
        setSuccessMessage(
          t(
            'auth.resetLinkSent',
            'Tautan reset kata sandi telah dikirim! Silakan periksa kotak masuk atau spam email Anda.'
          )
        );
      } catch (err: any) {
        setAuthError(err);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setAuthError(t('auth.errorShortPassword', 'Kata sandi minimal 6 karakter untuk keamanan Firebase.'));
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setAuthError(t('auth.errorNameRequired', 'Silakan masukkan nama lengkap Anda.'));
        return;
      }

      setIsLoading(true);
      try {
        const newUser = await registerWithFirebase(name, cleanEmail, password, currentUser);
        onSuccess(newUser);
        onClose();
      } catch (err: any) {
        setAuthError(err);
      } finally {
        setIsLoading(false);
      }
    } else {
      // mode === 'login'
      setIsLoading(true);
      try {
        const user = await loginWithFirebase(cleanEmail, password, currentUser);
        onSuccess(user);
        onClose();
      } catch (err: any) {
        if (err?.code === 'firestore/profile-unavailable' && onProfileLoadError) {
          onProfileLoadError({
            uid: '',
            email: cleanEmail,
            displayName: '',
            error: err,
          });
          onClose();
          return;
        }
        setAuthError(err);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const deviceEnv = detectGoogleAuthDeviceEnvironment();
  const externalPublicUrl = resolvePublicDeploymentUrl(
    typeof authError !== 'string' ? authError?.publicDeploymentUrl ?? deviceEnv.publicDeploymentUrl : deviceEnv.publicDeploymentUrl,
    typeof window !== 'undefined' ? window.location.href : undefined
  );
  const errorMessage =
    typeof authError === 'string'
      ? authError
      : authError
      ? getFirebaseErrorMessage(authError, language)
      : null;
  const showExternalBrowserAction = Boolean(
    externalPublicUrl &&
      authError &&
      typeof authError !== 'string' &&
      shouldOfferExternalBrowserHint(authError, deviceEnv)
  );

  const cardContent = (
    <div
      className={`relative w-full max-w-md bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] p-6 sm:p-7 text-[#202938] dark:text-[#F8FAFC] transition-colors ${
        isMandatoryGate ? '' : 'max-h-[92vh] overflow-y-auto'
      }`}
    >
      {!isMandatoryGate && (
        <button
          onClick={onClose}
          disabled={isAnyLoading}
          className="absolute top-4 right-4 p-1.5 text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer disabled:opacity-40"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      {/* Brand header */}
      <div className="text-center mb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold mb-2">
          <span className="font-sport italic uppercase">StartSehat</span>
        </div>
        <h2 className="text-xl font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
          {mode === 'forgot_password'
            ? t('auth.forgotPasswordTitle', 'Reset Password')
            : mode === 'login'
            ? t('auth.welcomeBack', 'Welcome Back')
            : t('auth.startWithStartset', 'Start with StartSehat')}
        </h2>
        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-1 leading-relaxed">
          {mode === 'forgot_password'
            ? t('auth.forgotPasswordSubtitle', "Enter your registered email and we'll send you a password reset link.")
            : isMandatoryGate
            ? language === 'en'
              ? 'Sign in or create a StartSehat account to access your workout schedule, streak, hydration, nutrition, and Win Rate.'
              : 'Masuk atau daftar akun StartSehat untuk mengakses jadwal latihan, streak, hidrasi, nutrisi, dan Win Rate Anda.'
            : mode === 'login'
            ? t('auth.loginSubtitle', 'Sign in to access and sync your personalized workout routine.')
            : t('auth.registerSubtitle', 'Sign up in 10 seconds to secure and save your workout program.')}
        </p>
      </div>

        {/* Tab switch (only when in login or register mode) */}
        {mode !== 'forgot_password' && (
          <div className="flex p-1 bg-[#F5F7FA] dark:bg-[#081020] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] mb-4">
            <button
              type="button"
              disabled={isAnyLoading}
              onClick={() => {
                setMode('login');
                clearErrorState();
                setSuccessMessage(null);
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {t('auth.tabSignIn', 'Sign In')}
            </button>
            <button
              type="button"
              disabled={isAnyLoading}
              onClick={() => {
                setMode('register');
                clearErrorState();
                setSuccessMessage(null);
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {t('auth.tabSignUp', 'Create Account')}
            </button>
          </div>
        )}

        {/* Google Sign In 1-Click Button */}
        {mode !== 'forgot_password' && (
          <div className="mb-4">
            <button
              type="button"
              disabled={!isPersistenceReady || isAnyLoading}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 rounded-xl border border-[#D5DCE6] dark:border-[#24385E] bg-white dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold shadow-xs transition flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isGoogleLoading || !isPersistenceReady ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
              )}
              <span>
                {!isPersistenceReady
                  ? language === 'en'
                    ? 'Preparing session...'
                    : 'Menyiapkan sesi...'
                  : isGoogleLoading
                  ? t('auth.submitting', 'Processing...')
                  : mode === 'register'
                  ? t('auth.signUpWithGoogle', 'Sign up with Google')
                  : t('auth.signInWithGoogle', 'Sign in with Google')}
              </span>
            </button>

            <div className="relative flex items-center justify-center my-3.5">
              <div className="border-t border-[#E4E8EF] dark:border-[#1E2F50] w-full"></div>
              <span className="bg-white dark:bg-[#111D35] px-2.5 text-xs text-[#687386] dark:text-[#B0C0D8] font-medium">
                {t('auth.orEmail', 'or continue with email')}
              </span>
            </div>
          </div>
        )}

        {/* Error Alert Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-3.5 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-rose-700 dark:text-rose-400 text-xs font-medium space-y-2"
          >
            <p>{errorMessage}</p>
            {showExternalBrowserAction && externalPublicUrl && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-rose-200/70 dark:border-rose-800/60">
                <a
                  href={externalPublicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>
                    {language === 'en' ? 'Open Public App' : 'Buka Versi Publik'}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard?.writeText(externalPublicUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    } catch {
                      // Ignore clipboard permission failure
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-300 dark:border-rose-700 bg-white/80 dark:bg-[#111D35] hover:bg-white dark:hover:bg-[#152340] text-rose-700 dark:text-rose-300 text-xs font-semibold transition cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>
                    {copiedLink
                      ? language === 'en'
                        ? 'Link Copied'
                        : 'Tautan Disalin'
                      : language === 'en'
                      ? 'Copy Link'
                      : 'Salin Tautan'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Success Alert Banner (for password reset) */}
        {successMessage && (
          <div className="mb-3.5 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
                {t('auth.fullName', 'Full Name')}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#687386] dark:text-[#8FA2BE] absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  disabled={isAnyLoading}
                  placeholder={t('auth.fullNamePlaceholder', 'e.g. Alex Pratama')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] placeholder-[#9CA3AF] dark:placeholder-[#64748B] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6] disabled:opacity-60"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1">
              {t('auth.email', 'Email Address')}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#687386] dark:text-[#8FA2BE] absolute left-3 top-2.5" />
              <input
                type="email"
                required
                disabled={isAnyLoading}
                placeholder={language === 'en' ? 'name@example.com' : 'nama@email.com'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] placeholder-[#9CA3AF] dark:placeholder-[#64748B] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6] disabled:opacity-60"
              />
            </div>
          </div>

          {mode !== 'forgot_password' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                  {t('auth.password', 'Password')}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    disabled={isAnyLoading}
                    onClick={() => {
                      setMode('forgot_password');
                      clearErrorState();
                      setSuccessMessage(null);
                    }}
                    className="text-xs text-[#2563EB] dark:text-[#60A5FA] hover:underline font-medium cursor-pointer"
                  >
                    {t('auth.forgotPassword', 'Forgot Password?')}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#687386] dark:text-[#8FA2BE] absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  disabled={isAnyLoading}
                  placeholder={t('auth.passwordPlaceholder', 'At least 6 characters')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] placeholder-[#9CA3AF] dark:placeholder-[#64748B] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6] disabled:opacity-60"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-xs text-[#687386] dark:text-[#B0C0D8] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
            <span>Firebase Authentication</span>
          </div>

          {mode === 'forgot_password' ? (
            <div className="space-y-2 pt-1">
              <button
                type="submit"
                disabled={isAnyLoading}
                className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-sm dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" />
                )}
                <span>
                  {isLoading
                    ? t('auth.submitting', 'Processing...')
                    : t('auth.sendResetLink', 'Send Reset Link')}
                </span>
              </button>

              <button
                type="button"
                disabled={isAnyLoading}
                onClick={() => {
                  setMode('login');
                  clearErrorState();
                  setSuccessMessage(null);
                }}
                className="w-full py-2 rounded-lg text-xs text-[#315B96] dark:text-[#60A5FA] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] border border-transparent hover:border-[#E4E8EF] dark:hover:border-[#24385E] transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('auth.backToSignIn', 'Back to Sign In')}</span>
              </button>
            </div>
          ) : (
            <button
              type="submit"
              disabled={isAnyLoading}
              className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-sm dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === 'login'
                      ? t('auth.submitSignIn', 'Sign In to StartSehat')
                      : t('auth.submitSignUp', 'Sign Up & Continue')}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}

          {!isMandatoryGate && (
            <div className="text-center pt-1">
              <button
                type="button"
                disabled={isAnyLoading}
                onClick={onClose}
                className="text-xs text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] underline underline-offset-2 transition cursor-pointer"
              >
                {language === 'en' ? 'Cancel' : 'Batal'}
              </button>
            </div>
          )}
        </form>
      </div>
  );

  if (isMandatoryGate) {
    return (
      <section
        aria-label={language === 'en' ? 'Authentication Required' : 'Autentikasi Diperlukan'}
        className="w-full min-h-[calc(100dvh-10rem)] flex items-center justify-center p-4 sm:p-6"
      >
        {cardContent}
      </section>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-xs">
      {cardContent}
    </div>
  );
};
