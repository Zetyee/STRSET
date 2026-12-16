import React from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { X, CheckCircle2, PlayCircle, ShieldCheck, Database, Crown } from 'lucide-react';

interface TestingGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartAssessment: () => void;
}

export const TestingGuideModal: React.FC<TestingGuideModalProps> = ({
  isOpen,
  onClose,
  onStartAssessment,
}) => {
  const { t, language } = useLanguage();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] p-6 sm:p-8 my-8 text-[#202938] dark:text-[#F8FAFC] transition-colors">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#EAF1FB] dark:bg-[#163063] border border-[#E4E8EF] dark:border-[#3B82F6]/35 text-[#315B96] dark:text-[#60A5FA] text-xs font-semibold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t('testingGuide.badge', 'Stage 1 Foundation Testing Guide')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
            {t('testingGuide.title', 'How to Run & Verify StartSehat')}
          </h2>
          <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] mt-0.5">
            {t('testingGuide.subtitle', 'A structured guide to verify all core features, regression scenarios, and bilingual localization.')}
          </p>
        </div>

        {/* Step-by-step Quick Testing */}
        <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
          {/* Membership Policy Box */}
          <div className="p-4 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438] border border-[#E6C775]/60 dark:border-[#F5C451]/35 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {language === 'en' ? 'StartSehat 30-Day Premium Membership Policy' : 'Aturan Membership StartSehat Reguler & Premium 30 Hari'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-[#92600A] dark:text-[#F5C451] tabular-nums">
                Rp49.999 / 30 {language === 'en' ? 'days' : 'hari'}
              </span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
              {language === 'en'
                ? 'Regular accounts strictly lock Premium features. Upgrading unlocks Premium for 30 days tracked from server time and automatically reverts to Regular upon expiry without deleting any history (promo code: lebihmurahdarikopilo).'
                : 'Akun Reguler mengunci seluruh fitur Premium secara ketat. Upgrade mengaktifkan Premium selama 30 hari terhitung dari waktu server dan otomatis kembali ke Reguler saat masa aktif berakhir tanpa menghapus data riwayat (kode promo: lebihmurahdarikopilo).'}
            </p>
          </div>
          {/* Section 1: Cara Cepat Menguji */}
          <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50]">
            <h3 className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] uppercase tracking-wider mb-2.5 flex items-center gap-2">
              <PlayCircle className="w-4 h-4" />
              <span>1. {t('testingGuide.badge', 'Two Quick Ways to Test the Application')}</span>
            </h3>
            <div className="grid grid-cols-1 gap-2.5 text-xs text-[#687386] dark:text-[#B0C0D8]">
              <div className="p-3 bg-white dark:bg-[#152340] rounded-lg border border-[#E4E8EF] dark:border-[#24385E]">
                <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                  {t('testingGuide.optATitle', 'Option A: Self-Guided Questionnaire (Recommended)')}
                </span>
                {t('testingGuide.optADesc', 'Click "Start Program", complete the 6-step questionnaire, and observe the algorithmic match based on your body and equipment.')}
              </div>
            </div>
          </div>

          {/* Section 2: Checklist Fitur yang Bisa Diuji */}
          <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] space-y-2.5">
            <h3 className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
              <span>{t('testingGuide.checklistTitle', 'Stage 1 Verification Checklist:')}</span>
            </h3>

            <ul className="space-y-2 text-xs text-[#687386] dark:text-[#B0C0D8]">
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemTheme', 'Dark & Light Mode: Seamless theme switching that persists in localStorage.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemAssessment', 'Day 1 Assessment: Standardized 60-second tests, strict plank validation (max 60s), and dumbbell loads.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemPlayer', 'Interactive Workout Player: Set-by-set checklist, automated countdown rest timer, and form cues.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemHydration', 'Hydration Tracking: Interactive water intake logger (+250 ml) with daily target bar.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemBiometrics', 'Biometric Calculations: BMI and body fat algorithms with clinical health thresholds.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemBodyComp', 'In-Depth Body Composition (PREMIUM): U.S. Navy tape measurement, skinfold caliper, and athlete tracking.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemGate', 'Day 1 Gate & 28-Rep Pull-Up Scenario: Verifies that possessing a pull-up bar locks workouts until assessed, and 28 clean reps immediately calibrates advanced progressions.')}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{t('testingGuide.itemCatalog', 'Curriculum Catalog & Program Switching: Browse all 6 curated programs and switch anytime.')}</span>
              </li>
            </ul>
          </div>

          {/* Section 3: Struktur Penyimpanan Data (Transparan) */}
          <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50]">
            <h3 className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] uppercase tracking-wider flex items-center gap-2 mb-1.5">
              <Database className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
              <span>{t('testingGuide.storageTitle', 'Transparent Data Storage (Stage 1)')}</span>
            </h3>
            <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed mb-2.5">
              {t('testingGuide.storageDesc', 'All user profiles, workouts, theme settings, and assessment data are safely saved in local browser storage (localStorage).')}
            </p>
            <div className="bg-white dark:bg-[#152340] p-3 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] text-xs text-[#687386] dark:text-[#B0C0D8]">
              {t('testingGuide.backupTip', 'Backup Tip: Use "Export JSON Backup" and "Import JSON Backup" on the dashboard to archive your data.')}
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="mt-5 pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-end gap-2.5">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => {
                onClose();
                onStartAssessment();
              }}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-sm"
            >
              {t('testingGuide.startNewBtn', 'Start New Questionnaire')}
            </button>
            <button
              onClick={onClose}
              className="px-3 py-2 rounded-lg text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] text-xs font-medium"
            >
              {t('common.close', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
