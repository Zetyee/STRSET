import React, { useState, useEffect, useRef } from 'react';
import { UserProfile } from '../types';
import {
  checkUsernameAvailabilityInFirestore,
  claimOrUpdateIdentityInFirestore,
} from '../services/firebase';
import {
  UsernameAvailabilityStatus,
  UsernameConflictError,
  UsernameValidationError,
  normalizeUsername,
  validateDisplayName,
  validateUsernameFormat,
} from '../services/usernameService';
import { useLanguage } from '../i18n/LanguageContext';
import {
  User,
  AtSign,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ArrowRight,
  LogOut,
  Mail,
} from 'lucide-react';

interface CompleteProfileViewProps {
  user: UserProfile;
  onCompleted: (updatedUser: UserProfile) => void;
  onLogout: () => void;
}

export const CompleteProfileView: React.FC<CompleteProfileViewProps> = ({
  user,
  onCompleted,
  onLogout,
}) => {
  const { language } = useLanguage();
  const isId = language === 'id';

  const [name, setName] = useState<string>(() => (user.name || '').trim());
  const [usernameInput, setUsernameInput] = useState<string>('');
  const [availabilityStatus, setAvailabilityStatus] = useState<UsernameAvailabilityStatus>('idle');
  const [availabilityMessage, setAvailabilityMessage] = useState<string>('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const checkRequestIdRef = useRef(0);

  // Sync name only if user prop updates with a non-empty name while field is still empty
  useEffect(() => {
    if (!name && user.name && user.name.trim()) {
      setName(user.name.trim());
    }
  }, [user.id, user.name]);

  // Real-time format validation + debounced Firestore availability check
  useEffect(() => {
    setSubmitError(null);

    if (!usernameInput) {
      setAvailabilityStatus('idle');
      setAvailabilityMessage('');
      return;
    }

    const formatResult = validateUsernameFormat(usernameInput, language);
    if (!formatResult.valid) {
      setAvailabilityStatus('invalid');
      setAvailabilityMessage(formatResult.errorMessage || '');
      return;
    }

    const requestId = ++checkRequestIdRef.current;
    setAvailabilityStatus('checking');
    setAvailabilityMessage(
      isId ? 'Memeriksa ketersediaan...' : 'Checking availability...'
    );

    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailabilityInFirestore(usernameInput, user.id, language);
      if (checkRequestIdRef.current !== requestId) return;
      setAvailabilityStatus(res.status);
      setAvailabilityMessage(res.message);
    }, 380);

    return () => clearTimeout(timer);
  }, [usernameInput, user.id, language, isId]);

  const hasExistingFitnessData = Boolean(
    user.hasCompletedAssessment ||
      user.assessment?.isCompleted ||
      user.latestFitnessAssessment ||
      (user.completedWorkouts && Object.keys(user.completedWorkouts).length > 0)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError(null);
    setSubmitError(null);

    const nameVal = validateDisplayName(name, language);
    if (!nameVal.valid) {
      setNameError(nameVal.errorMessage || null);
      return;
    }

    const unameVal = validateUsernameFormat(usernameInput, language);
    if (!unameVal.valid) {
      setAvailabilityStatus('invalid');
      setAvailabilityMessage(unameVal.errorMessage || '');
      return;
    }

    setIsSubmitting(true);
    try {
      const updatedUser = await claimOrUpdateIdentityInFirestore({
        uid: user.id,
        name: nameVal.cleanName,
        username: unameVal.normalized,
        currentUser: user,
        lang: language,
      });
      onCompleted(updatedUser);
    } catch (err: any) {
      if (err instanceof UsernameConflictError || err?.code === 'username/already-taken') {
        setAvailabilityStatus('taken');
        const msg = isId
          ? 'Username sudah digunakan, coba username lain.'
          : 'Username is already taken, please try another one.';
        setAvailabilityMessage(msg);
        setSubmitError(msg);
      } else if (err instanceof UsernameValidationError) {
        setSubmitError(err.message);
      } else {
        const rawMsg = typeof err?.message === 'string' ? err.message : '';
        const isPermDenied =
          err?.code === 'permission-denied' ||
          rawMsg.toLowerCase().includes('missing or insufficient permissions');
        setSubmitError(
          isPermDenied
            ? isId
              ? 'Izin Firestore ditolak saat menyimpan username. Pastikan sesi login aktif dan aturan keamanan database sudah diterapkan.'
              : 'Firestore permission denied while saving username. Ensure your session is active and database security rules are deployed.'
            : rawMsg ||
              (isId
                ? 'Gagal menyimpan profil. Silakan periksa koneksi Anda dan coba lagi.'
                : 'Failed to save profile. Please check your connection and try again.')
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const normalizedPreview = normalizeUsername(usernameInput);
  const showLowercaseHint =
    Boolean(usernameInput) &&
    usernameInput !== normalizedPreview &&
    availabilityStatus !== 'invalid';

  const canSubmit =
    !isSubmitting &&
    validateDisplayName(name, language).valid &&
    validateUsernameFormat(usernameInput, language).valid &&
    availabilityStatus !== 'checking' &&
    availabilityStatus !== 'taken' &&
    availabilityStatus !== 'invalid';

  return (
    <div className="min-h-full flex items-center justify-center px-4 py-10 sm:py-14 bg-[#F5F7FA] dark:bg-[#060C18]">
      <div className="w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-sm dark:shadow-[0_20px_48px_-14px_rgba(2,6,23,0.85)] p-6 sm:p-8 text-[#202938] dark:text-[#F8FAFC]">
        {/* Header */}
        <div className="space-y-2 mb-6">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold">
            <span className="font-sport italic uppercase tracking-wide">StartSehat</span>
            <span>·</span>
            <span>{isId ? 'Identitas Pengguna' : 'User Identity'}</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            {hasExistingFitnessData
              ? isId
                ? 'Lengkapi Username Unik Anda'
                : 'Complete Your Unique Username'
              : isId
              ? 'Lengkapi Profil StartSehat Anda'
              : 'Complete Your StartSehat Profile'}
          </h1>

          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
            {hasExistingFitnessData
              ? isId
                ? 'Akun Anda belum memiliki @username unik. Tambahkan username di bawah untuk melanjutkan tanpa mengubah data asesmen maupun riwayat latihan Anda.'
                : 'Your account does not have a unique @username yet. Choose one below to continue with all your assessment and workout history preserved.'
              : isId
              ? 'Atur nama tampilan dan username unik (@username) Anda sebelum masuk ke program latihan.'
              : 'Set your display name and unique @username before entering your training workspace.'}
          </p>
        </div>

        {/* Preservation / Conflict Banner */}
        {user.usernameConflictDetected ? (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              {isId
                ? 'Username sebelumnya sudah terdaftar pada akun lain. Silakan pilih @username baru — seluruh asesmen dan progres latihan Anda tetap tersimpan aman.'
                : 'Your previous handle was already registered to another account. Please choose a new @username — all your assessments and workout history remain safely preserved.'}
            </span>
          </div>
        ) : hasExistingFitnessData ? (
          <div className="mb-5 p-3.5 rounded-xl bg-[#EAF1FB]/70 dark:bg-[#163063]/60 border border-[#BFDBFE] dark:border-[#3B82F6]/35 text-xs text-[#1E3A8A] dark:text-[#BFDBFE] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
            <span>
              {isId
                ? 'Data Asesmen Day 1, kemampuan gerakan, riwayat workout, dan catatan nutrisi Anda tetap utuh dan tidak akan direset.'
                : 'Your Day 1 Assessment, exercise capabilities, workout logs, and nutrition records stay intact and will not be reset.'}
            </span>
          </div>
        ) : null}

        {/* Authenticated Email Read-Only Info */}
        {user.email && (
          <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] flex items-center gap-2.5 text-xs text-[#64748B] dark:text-[#B0C0D8]">
            <Mail className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <span className="truncate">{user.email}</span>
          </div>
        )}

        {submitError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Field A: Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="complete-profile-name"
              className="block text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]"
            >
              {isId ? 'Nama Lengkap / Tampilan' : 'Full / Display Name'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#64748B] dark:text-[#8FA2BE] absolute left-3 top-2.5" />
              <input
                id="complete-profile-name"
                type="text"
                required
                maxLength={100}
                disabled={isSubmitting}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder={isId ? 'Contoh: Rizky Pratama' : 'e.g. Alex Pratama'}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-sm text-[#111827] dark:text-[#F8FAFC] placeholder-[#9CA3AF] dark:placeholder-[#64748B] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] disabled:opacity-60"
              />
            </div>
            {nameError ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">{nameError}</p>
            ) : (
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                {isId
                  ? 'Nama tampilan boleh sama dengan pengguna lain dan dapat diubah kapan saja.'
                  : 'Display name does not need to be unique and can be edited anytime.'}
              </p>
            )}
          </div>

          {/* Field B: Unique Username */}
          <div className="space-y-1.5">
            <label
              htmlFor="complete-profile-username"
              className="block text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]"
            >
              {isId ? 'Username Unik' : 'Unique Username'}
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-sm font-bold text-[#64748B] dark:text-[#8FA2BE] select-none flex items-center">
                <AtSign className="w-4 h-4" />
              </span>
              <input
                id="complete-profile-username"
                type="text"
                required
                maxLength={20}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={isSubmitting}
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder={isId ? 'rizky_fit' : 'alex_fit'}
                className={`w-full pl-9 pr-10 py-2.5 rounded-xl border bg-white dark:bg-[#081020] text-sm text-[#111827] dark:text-[#F8FAFC] placeholder-[#9CA3AF] dark:placeholder-[#64748B] focus:outline-none disabled:opacity-60 transition ${
                  availabilityStatus === 'taken' || availabilityStatus === 'invalid'
                    ? 'border-rose-400 dark:border-rose-600 focus:border-rose-500'
                    : availabilityStatus === 'available'
                    ? 'border-emerald-500 dark:border-emerald-500 focus:border-emerald-600'
                    : 'border-[#E4E8EF] dark:border-[#223457] focus:border-[#2563EB] dark:focus:border-[#3B82F6]'
                }`}
              />
              <div className="absolute right-3 flex items-center">
                {availabilityStatus === 'checking' && (
                  <Loader2 className="w-4 h-4 animate-spin text-[#2563EB] dark:text-[#60A5FA]" />
                )}
                {availabilityStatus === 'available' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                )}
                {(availabilityStatus === 'taken' || availabilityStatus === 'invalid') && (
                  <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                )}
              </div>
            </div>

            {/* Availability Status Line */}
            {availabilityMessage ? (
              <p
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  availabilityStatus === 'available'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : availabilityStatus === 'checking'
                    ? 'text-[#2563EB] dark:text-[#60A5FA]'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                <span>{availabilityMessage}</span>
              </p>
            ) : null}

            {showLowercaseHint && (
              <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                {isId
                  ? `Akan disimpan sebagai @${normalizedPreview}`
                  : `Will be saved as @${normalizedPreview}`}
              </p>
            )}

            <p className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
              {isId
                ? '3–20 karakter · hanya huruf (a–z), angka (0–9), dan underscore (_). Tanpa spasi atau simbol lain.'
                : '3–20 characters · letters (a–z), numbers (0–9), and underscores (_) only. No spaces or other symbols.'}
            </p>
          </div>

          {/* Actions */}
          <div className="pt-2 space-y-2.5">
            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isId ? 'Menyimpan Identitas...' : 'Saving Identity...'}</span>
                </>
              ) : (
                <>
                  <span>{isId ? 'Simpan & Lanjutkan' : 'Save & Continue'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={onLogout}
              className="w-full py-2 px-3 rounded-xl border border-[#E4E8EF] dark:border-[#223457] text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#152340] transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isId ? 'Keluar & Ganti Akun' : 'Log Out & Switch Account'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
