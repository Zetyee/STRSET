import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { AlertTriangle, Loader2, LogOut, Mail, RefreshCw, ShieldCheck } from 'lucide-react';

interface ProfileLoadErrorViewProps {
  email?: string | null;
  displayName?: string | null;
  isRetrying?: boolean;
  onRetry: () => void;
  onLogout: () => void;
}

export const ProfileLoadErrorView: React.FC<ProfileLoadErrorViewProps> = ({
  email,
  displayName,
  isRetrying = false,
  onRetry,
  onLogout,
}) => {
  const { language } = useLanguage();
  const isId = language === 'id';

  return (
    <div className="min-h-full flex items-center justify-center px-4 py-10 sm:py-14 bg-[#F5F7FA] dark:bg-[#060C18]">
      <div
        role="alert"
        aria-live="polite"
        className="w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl shadow-sm dark:shadow-[0_20px_48px_-14px_rgba(2,6,23,0.85)] p-6 sm:p-8 text-[#202938] dark:text-[#F8FAFC]"
      >
        {/* Header */}
        <div className="space-y-3 mb-6">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="font-sport italic uppercase tracking-wide">StartSehat</span>
            <span>·</span>
            <span>{isId ? 'Koneksi Profil' : 'Profile Connection'}</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold italic uppercase font-display tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            {isId ? 'Gagal Memuat Profil Anda' : 'Failed to Load Your Profile'}
          </h1>

          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
            {isId
              ? 'Kami berhasil memverifikasi akun Anda, namun pembacaan data profil dari server sedang terganggu atau melebihi batas waktu.'
              : 'Your account is authenticated, but loading your profile from the server was interrupted or timed out.'}
          </p>
        </div>

        {/* Data safety reassurance */}
        <div className="mb-5 p-3.5 rounded-xl bg-[#EAF1FB]/70 dark:bg-[#163063]/60 border border-[#BFDBFE] dark:border-[#3B82F6]/35 text-xs text-[#1E3A8A] dark:text-[#BFDBFE] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <span className="leading-relaxed">
            {isId
              ? 'Data profil, @username, asesmen fisik, riwayat workout, dan catatan nutrisi Anda TIDAK dihapus dan tetap tersimpan aman. Anda tidak perlu mendaftar username ulang.'
              : 'Your profile, @username, physical assessment, workout history, and nutrition records have NOT been deleted and remain safely stored. You do not need to register a new username.'}
          </span>
        </div>

        {/* Authenticated account details */}
        {(email || displayName) && (
          <div className="mb-6 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] flex items-center gap-2.5 text-xs text-[#64748B] dark:text-[#B0C0D8]">
            <Mail className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            <div className="min-w-0 flex-1 truncate">
              {displayName ? (
                <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] mr-1.5">
                  {displayName}
                </span>
              ) : null}
              {email ? <span className="truncate">{email}</span> : null}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="retry-profile-load-btn"
            disabled={isRetrying}
            onClick={onRetry}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
          >
            {isRetrying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isId ? 'Memuat Ulang Profil...' : 'Reloading Profile...'}</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>{isId ? 'Coba Muat Ulang' : 'Coba Muat Ulang · Try Again'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="logout-profile-error-btn"
            disabled={isRetrying}
            onClick={onLogout}
            className="w-full py-2.5 px-3 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#152340] transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isId ? 'Keluar & Ganti Akun' : 'Log Out & Switch Account'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
