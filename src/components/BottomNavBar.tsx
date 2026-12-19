import React from 'react';
import { Camera, ClipboardList, Crown, Dumbbell, TrendingUp, User } from 'lucide-react';
import { AppLanguage } from '../types';

export type BottomNavTabId =
  | 'today'
  | 'quick_access'
  | 'progress_overview'
  | 'capabilities'
  | 'win_rate';

interface BottomNavBarProps {
  activeTab: BottomNavTabId;
  onSelectTab: (tab: Exclude<BottomNavTabId, 'win_rate'>) => void;
  onOpenCameraMealScan: () => void;
  language: AppLanguage;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenCameraMealScan,
  language,
}) => {
  const isEn = language === 'en';

  const todayFullLabel = isEn ? "Today's Workout" : 'Aktivitas Hari Ini';
  const todayShortLabel = isEn ? 'Today' : 'Hari Ini';
  const quickAccessFullLabel = isEn ? 'Profile & Quick Access' : 'Profil & Akses Cepat';
  const quickAccessShortLabel = isEn ? 'Profile' : 'Profil';
  const cameraScanLabel = isEn ? 'Meal Scan' : 'Scan Makan';
  const cameraScanAriaLabel = isEn
    ? 'Open AI Camera Meal Scan (Premium feature)'
    : 'Buka Scan Foto Makanan AI (Fitur Premium)';
  const progressOverviewLabel = 'Progress Overview';
  const capabilitiesFullLabel = isEn ? 'Capabilities' : 'Data Kemampuan';
  const capabilitiesShortLabel = isEn ? 'Capabilities' : 'Kemampuan';

  const navItemBaseClass =
    'min-h-[50px] px-1 sm:px-2 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition cursor-pointer select-none touch-manipulation';

  const isProgressActive = activeTab === 'progress_overview' || activeTab === 'win_rate';

  return (
    <nav
      aria-label={isEn ? 'Primary Bottom Navigation' : 'Navigasi Bawah Utama'}
      data-testid="bottom-nav-bar"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/98 dark:bg-[#0B1426]/98 backdrop-blur-md border-t border-[#C8D3E2] dark:border-[#2B436B] shadow-[0_-4px_20px_-8px_rgba(15,23,42,0.12)] dark:shadow-[0_-10px_28px_-8px_rgba(2,6,23,0.8)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-xl lg:max-w-3xl mx-auto px-1.5 sm:px-4 pt-1.5 pb-1.5 grid grid-cols-[1fr_auto_1fr] items-end gap-1 sm:gap-2">
        {/* Left Wing: Today + Profile */}
        <div className="grid grid-cols-2 items-end gap-0.5 sm:gap-1 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('today')}
            aria-label={todayFullLabel}
            aria-current={activeTab === 'today' ? 'page' : undefined}
            data-testid="bottom-nav-today"
            className={`${navItemBaseClass} ${
              activeTab === 'today'
                ? 'text-[#2563EB] dark:text-[#60A5FA] bg-[#EAF1FB]/80 dark:bg-[#163063]/70 border-[#93C5FD]/85 dark:border-[#3B82F6]/50 font-semibold'
                : 'border-transparent text-[#64748B] dark:text-[#9FB2CE] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#132240] font-medium'
            }`}
          >
            <Dumbbell className="w-5 h-5 shrink-0" />
            <span className="text-xs leading-tight whitespace-nowrap truncate max-w-full">
              {todayShortLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('quick_access')}
            aria-label={quickAccessFullLabel}
            aria-current={activeTab === 'quick_access' ? 'page' : undefined}
            data-testid="bottom-nav-quick-access"
            className={`${navItemBaseClass} ${
              activeTab === 'quick_access'
                ? 'text-[#2563EB] dark:text-[#60A5FA] bg-[#EAF1FB]/80 dark:bg-[#163063]/70 border-[#93C5FD]/85 dark:border-[#3B82F6]/50 font-semibold'
                : 'border-transparent text-[#64748B] dark:text-[#9FB2CE] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#132240] font-medium'
            }`}
          >
            <User className="w-5 h-5 shrink-0" />
            <span className="text-xs leading-tight whitespace-nowrap truncate max-w-full">
              {quickAccessShortLabel}
            </span>
          </button>
        </div>

        {/* Center Zone: Elevated Direct Camera Meal Scan CTA */}
        <div className="flex flex-col items-center justify-end px-1 sm:px-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCameraMealScan}
            aria-label={cameraScanAriaLabel}
            data-testid="bottom-nav-camera-scan"
            className="group relative -mt-6 w-14 h-14 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] hover:from-[#3B82F6] hover:to-[#2563EB] active:scale-95 text-white border-2 border-[#F5C451] ring-4 ring-white dark:ring-[#0B1426] shadow-[0_10px_24px_-6px_rgba(37,99,235,0.65)] flex flex-col items-center justify-center transition cursor-pointer select-none touch-manipulation"
          >
            <span
              data-testid="bottom-nav-camera-crown"
              className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#FEF0C7] dark:bg-[#141E34] border border-[#F5C451] flex items-center justify-center shadow-xs pointer-events-none"
            >
              <Crown className="w-3 h-3 text-[#B8820D] dark:text-[#F5C451]" />
            </span>
            <Camera className="w-6 h-6 text-white shrink-0 pointer-events-none" />
          </button>
          <span className="mt-1 text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] leading-tight whitespace-nowrap pointer-events-none">
            {cameraScanLabel}
          </span>
        </div>

        {/* Right Wing: Progress Overview (adjacent to center Camera CTA) + Capabilities */}
        <div className="grid grid-cols-2 items-end gap-0.5 sm:gap-1 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('progress_overview')}
            aria-label={progressOverviewLabel}
            aria-current={isProgressActive ? 'page' : undefined}
            data-testid="bottom-nav-progress-overview"
            className={`${navItemBaseClass} ${
              isProgressActive
                ? 'text-[#2563EB] dark:text-[#60A5FA] bg-[#EAF1FB]/80 dark:bg-[#163063]/70 border-[#93C5FD]/85 dark:border-[#3B82F6]/50 font-semibold'
                : 'border-transparent text-[#64748B] dark:text-[#9FB2CE] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#132240] font-medium'
            }`}
          >
            <TrendingUp className="w-5 h-5 shrink-0" />
            <span className="text-xs leading-[1.1] text-center sm:whitespace-nowrap max-w-full">
              {progressOverviewLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('capabilities')}
            aria-label={capabilitiesFullLabel}
            aria-current={activeTab === 'capabilities' ? 'page' : undefined}
            data-testid="bottom-nav-capabilities"
            className={`${navItemBaseClass} ${
              activeTab === 'capabilities'
                ? 'text-[#2563EB] dark:text-[#60A5FA] bg-[#EAF1FB]/80 dark:bg-[#163063]/70 border-[#93C5FD]/85 dark:border-[#3B82F6]/50 font-semibold'
                : 'border-transparent text-[#64748B] dark:text-[#9FB2CE] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#132240] font-medium'
            }`}
          >
            <ClipboardList className="w-5 h-5 shrink-0" />
            <span className="text-xs leading-tight whitespace-nowrap truncate max-w-full">
              {capabilitiesShortLabel}
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
};
