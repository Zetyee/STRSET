import React, { useState } from 'react';
import { UserProfile, ThemeMode, TextSize } from '../types';
import { StorageService } from '../services/storageService';
import { useLanguage } from '../i18n/LanguageContext';
import {
  LogOut,
  HelpCircle,
  Menu,
  X,
  Sun,
  Moon,
  Globe,
  MoreVertical,
  Type,
  Check,
} from 'lucide-react';

interface NavbarProps {
  user: UserProfile | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onStartOnboarding: () => void;
  onOpenTestingGuide: () => void;
  onGoToDashboard: () => void;
  onGoToHome: () => void;
  onLogout: () => void;
  activeView: 'home' | 'dashboard' | 'onboarding' | 'plan_selection';
  textSize?: TextSize;
  onSelectTextSize?: (size: TextSize) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  theme,
  onToggleTheme,
  onOpenAuth,
  onStartOnboarding,
  onOpenTestingGuide,
  onGoToDashboard,
  onGoToHome,
  onLogout,
  activeView,
  textSize,
  onSelectTextSize,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDotsMenuOpen, setIsDotsMenuOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();

  const activeTextSize = textSize || StorageService.getTextSizePreference();

  const handleSelectSize = (size: TextSize) => {
    if (onSelectTextSize) {
      onSelectTextSize(size);
    } else {
      StorageService.setTextSizePreference(size);
    }
  };

  const handleToggleLanguage = () => {
    setLanguage(language === 'en' ? 'id' : 'en');
  };

  return (
    <header className="shrink-0 z-40 w-full border-b border-[#C8D3E2] dark:border-[#2B436B] bg-white/95 dark:bg-[#0B1426]/95 backdrop-blur-sm transition-colors shadow-[0_1px_3px_rgba(15,23,42,0.05)] dark:shadow-[0_4px_20px_-8px_rgba(2,6,23,0.75)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16">
          {/* Brand Logo & Desktop Navigation */}
          <div className="flex items-center">
            {/* Brand Logo */}
            <button
              onClick={user ? onGoToHome : onOpenAuth}
              className="flex items-center gap-2 sm:gap-2.5 text-left group transition-opacity shrink-0"
              aria-label="StartSehat Home"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#1E40AF] to-[#2563EB] dark:from-[#1D4ED8] dark:to-[#3B82F6] flex items-center justify-center text-white font-display font-extrabold italic text-base sm:text-lg tracking-tight shrink-0 shadow-xs">
                <span className="select-none">S</span>
              </div>
              <div className="flex flex-col justify-center min-w-0">
                <div className="flex items-center gap-2 leading-none">
                  <span className="font-display font-extrabold italic uppercase text-lg sm:text-xl tracking-tight text-[#111827] dark:text-[#F8FAFC]">
                    Start<span className="text-[#2563EB] dark:text-[#60A5FA]">Sehat</span>
                  </span>
                </div>
              </div>
            </button>

            {/* Desktop Navigation - Visible ONLY after Firebase Authentication */}
            {user && (
              <nav className="hidden md:flex items-center gap-1.5 ml-8 sm:ml-10 lg:ml-12">
                {StorageService.hasCompletedAssessment(user) && (
                  <button
                    onClick={onGoToDashboard}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm transition-colors ${
                      activeView === 'dashboard'
                        ? 'text-[#315B96] dark:text-[#60A5FA] font-semibold bg-[#EAF1FB] dark:bg-[#163063]'
                        : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                    }`}
                  >
                    <span>{t('nav.dashboard', 'Workout Dashboard')}</span>
                  </button>
                )}

                <button
                  onClick={onOpenTestingGuide}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition-colors"
                >
                  <HelpCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>{t('nav.testingGuide', 'Testing Guide')}</span>
                </button>
              </nav>
            )}
          </div>

          {/* Right Action buttons */}
          <div className="hidden md:flex items-center gap-2.5">
            {/* Language Switcher Button */}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="px-2.5 py-1.5 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#152340] text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition flex items-center justify-center gap-1.5 text-xs font-semibold"
              title={language === 'en' ? 'Beralih ke Bahasa Indonesia' : 'Switch to English'}
              aria-label="Toggle language"
            >
              <Globe className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              <span className="uppercase tracking-wide">{language === 'en' ? 'EN' : 'ID'}</span>
            </button>

            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#152340] text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition flex items-center justify-center cursor-pointer"
              title={theme === 'dark' ? t('nav.lightMode', 'Light') : t('nav.darkMode', 'Dark')}
              aria-label={theme === 'dark' ? t('nav.lightMode', 'Light') : t('nav.darkMode', 'Dark')}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#315B96]" />
              )}
            </button>

            {/* Three-dots (Titik Tiga) Settings Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDotsMenuOpen((prev) => !prev)}
                className={`p-2 rounded-lg border transition flex items-center justify-center text-xs ${
                  isDotsMenuOpen
                    ? 'border-[#315B96] dark:border-[#3B82F6] bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA]'
                    : 'border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#152340] text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52]'
                }`}
                title={t('nav.settings', 'Pengaturan')}
                aria-label={t('nav.settings', 'Pengaturan')}
                aria-expanded={isDotsMenuOpen}
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {isDotsMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsDotsMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-64 p-4 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] shadow-xl dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_16px_36px_-10px_rgba(2,6,23,0.85)] z-50 animate-fade-in space-y-3">
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#C8D3E2] dark:border-[#2B436B]">
                      <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                        {t('nav.settings', 'Pengaturan')}
                      </span>
                      <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                        StartSehat
                      </span>
                    </div>

                    {/* Ukuran Teks (Text Size) Control */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                        <span className="flex items-center gap-1.5">
                          <Type className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                          <span>{t('nav.textSize', 'Ukuran Teks')}</span>
                        </span>
                        <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] capitalize">
                          {activeTextSize === 'small'
                            ? t('nav.textSizeSmall', 'Kecil')
                            : activeTextSize === 'large'
                            ? t('nav.textSizeLarge', 'Besar')
                            : t('nav.textSizeMedium', 'Sedang')}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1 p-1 bg-[#F5F7FA] dark:bg-[#081020] rounded-lg border border-[#C8D3E2] dark:border-[#243B61]">
                        {[
                          { id: 'small', label: t('nav.textSizeSmall', 'Kecil') },
                          { id: 'medium', label: t('nav.textSizeMedium', 'Sedang') },
                          { id: 'large', label: t('nav.textSizeLarge', 'Besar') },
                        ].map((opt) => {
                          const isSelected = activeTextSize === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSelectSize(opt.id as TextSize)}
                              className={`py-1.5 px-2 rounded-md text-xs font-medium transition flex items-center justify-center gap-1 ${
                                isSelected
                                  ? 'bg-white dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] font-bold shadow-xs border border-[#BFDBFE] dark:border-[#3B82F6]/50'
                                  : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 text-[#315B96] dark:text-[#60A5FA]" />}
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {user ? (
              <div className="flex items-center gap-2.5">
                {/* User Account Indicator */}
                <div className="flex items-center gap-2 pl-1.5 pr-3 py-1 bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] rounded-full max-w-[240px]">
                  <div className="w-6 h-6 rounded-full bg-[#2563EB] dark:bg-gradient-to-br dark:from-[#3B82F6] dark:to-[#1D4ED8] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {(user.name || user.email || 'M').trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 leading-tight">
                    <span className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] truncate block">
                      {user.name || 'Member'}
                    </span>
                    {(user.usernameNormalized || user.username) && (
                      <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] truncate block">
                        @{user.usernameNormalized || user.username}
                      </span>
                    )}
                  </div>
                </div>

                {/* Start Program button if user hasn't completed assessment yet */}
                {activeView !== 'dashboard' && !StorageService.hasCompletedAssessment(user) && (
                  <button
                    onClick={onStartOnboarding}
                    className="px-3.5 py-1.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-medium transition shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(37,99,235,0.55)]"
                  >
                    {t('nav.startProgram', 'Start Program')}
                  </button>
                )}

                <button
                  onClick={onLogout}
                  title={t('nav.logout', 'Log Out')}
                  className="p-2 text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] rounded-lg transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  onClick={onOpenAuth}
                  className="px-3.5 py-2 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white text-sm font-semibold transition shadow-sm"
                >
                  {t('nav.loginRegister', 'Sign In / Register')}
                </button>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Language Toggle Mobile */}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="h-9 px-2 text-xs font-bold text-[#687386] dark:text-[#B0C0D8] bg-white dark:bg-[#152340] rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] flex items-center justify-center gap-1 hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition active:scale-[0.98]"
              title="Toggle Language"
              aria-label="Toggle Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              <span className="uppercase">{language === 'en' ? 'EN' : 'ID'}</span>
            </button>

            {/* Theme Toggle Mobile */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-9 h-9 text-[#687386] dark:text-[#B0C0D8] bg-white dark:bg-[#152340] rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] flex items-center justify-center hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition active:scale-[0.98]"
              title={theme === 'dark' ? t('nav.lightMode', 'Light') : t('nav.darkMode', 'Dark')}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#315B96]" />
              )}
            </button>

            {/* Testing Guide Quick Trigger (authenticated only) */}
            {user && (
              <button
                onClick={onOpenTestingGuide}
                className="w-9 h-9 text-[#315B96] dark:text-[#60A5FA] bg-[#EAF1FB] dark:bg-[#163063] rounded-xl border border-[#BFDBFE] dark:border-[#3B82F6]/45 flex items-center justify-center hover:bg-[#D9E6F9] dark:hover:bg-[#1E40AF] transition active:scale-[0.98]"
                title={t('nav.testingGuide', 'Testing Guide')}
                aria-label={t('nav.testingGuide', 'Testing Guide')}
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            {/* Hamburger Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-9 h-9 text-[#202938] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] flex items-center justify-center transition active:scale-[0.98]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#C8D3E2] dark:border-[#243B61] bg-white dark:bg-[#0B1426] px-4 pt-3 pb-5 space-y-3 max-h-[calc(100dvh-4.5rem)] overflow-y-auto">
          <div className="flex flex-col gap-1">
            {user && StorageService.hasCompletedAssessment(user) && (
              <button
                onClick={() => {
                  try {
                    localStorage.setItem('eazyfit_dashboard_tab', 'workout');
                  } catch (e) {}
                  onGoToDashboard();
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center justify-between px-3 py-2 text-left text-sm rounded-lg transition ${
                  activeView === 'dashboard'
                    ? 'bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] font-semibold'
                    : 'text-[#202938] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                }`}
              >
                <span>{t('nav.dashboard', 'Workout Dashboard')}</span>
              </button>
            )}

            {/* Mobile Text Size Setting */}
            <div className="mt-2 p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#111D35] dark:border dark:border-[#2B436B] space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                <span className="flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{t('nav.textSize', 'Ukuran Teks')}</span>
                </span>
                <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] capitalize">
                  {activeTextSize === 'small'
                    ? t('nav.textSizeSmall', 'Kecil')
                    : activeTextSize === 'large'
                    ? t('nav.textSizeLarge', 'Besar')
                    : t('nav.textSizeMedium', 'Sedang')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-white dark:bg-[#081020] rounded-lg border border-[#C8D3E2] dark:border-[#243B61]">
                {[
                  { id: 'small', label: t('nav.textSizeSmall', 'Kecil') },
                  { id: 'medium', label: t('nav.textSizeMedium', 'Sedang') },
                  { id: 'large', label: t('nav.textSizeLarge', 'Besar') },
                ].map((opt) => {
                  const isSelected = activeTextSize === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectSize(opt.id as TextSize)}
                      className={`py-1.5 px-2 rounded-md text-xs font-medium transition flex items-center justify-center gap-1 ${
                        isSelected
                          ? 'bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] font-bold shadow-xs border border-[#BFDBFE] dark:border-[#3B82F6]/50'
                          : 'text-[#687386] dark:text-[#B0C0D8]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-[#315B96] dark:text-[#60A5FA]" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#C8D3E2] dark:border-[#243B61]">
            {user ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-3 py-2 bg-[#F5F7FA] dark:bg-[#111D35] dark:border dark:border-[#2B436B] rounded-lg">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] truncate">
                        {user.name || 'Member'}
                      </p>
                      {(user.usernameNormalized || user.username) && (
                        <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                          @{user.usernameNormalized || user.username}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#687386] dark:text-[#B0C0D8] truncate">{user.email}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {!StorageService.hasCompletedAssessment(user) && (
                    <button
                      onClick={() => {
                        onStartOnboarding();
                        setMobileMenuOpen(false);
                      }}
                      className="flex-1 py-2 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white text-xs font-semibold text-center transition"
                    >
                      {t('nav.startProgram', 'Start Program')}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      onLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] text-[#687386] dark:text-[#B0C0D8] text-xs font-medium"
                  >
                    {t('nav.logout', 'Log Out')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => {
                    onOpenAuth();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white text-sm font-semibold text-center transition shadow-sm"
                >
                  {t('nav.loginRegister', 'Sign In / Register')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
