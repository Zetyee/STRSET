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
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] p-6 sm:p-8 my-8 text-[#202938] dark:text-[#F8FAFC] transition-colors">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#EAF1FB] dark:bg-[#163063] border border-[#C8D3E2] dark:border-[#3B82F6]/35 text-[#315B96] dark:text-[#60A5FA] text-xs font-semibold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t('testingGuide.badge', 'Stage 1 Foundation Testing Guide')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
            {t('testingGuide.title', 'How to Run & Verify StartSehat')}
          </h2>
          <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] mt-0.5">
            {language === 'en' ? 'Quick checklist to verify core StartSehat flows.' : 'Panduan singkat verifikasi fitur inti StartSehat.'}
          </p>
        </div>

        {/* Step-by-step Quick Testing */}
        <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
          {/* Membership Policy Box */}
          <div className="p-4 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438] border border-[#D8B454]/70 dark:border-[#F5C451]/35 space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />
                <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {language === 'en' ? 'Membership Policy (30 Days)' : 'Kebijakan Membership (30 Hari)'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-[#92600A] dark:text-[#F5C451] tabular-nums">
                Rp49.999 / 30 {language === 'en' ? 'days' : 'hari'}
              </span>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#B0C0D8]">
              {language === 'en'
                ? 'Promo code: lebihmurahdarikopilo. Reverts cleanly after 30 days with logs preserved.'
                : 'Kode promo: lebihmurahdarikopilo. Otomatis kembali ke Reguler setelah 30 hari tanpa menghapus riwayat.'}
            </p>
          </div>
          {/* Section 1: Cara Cepat Menguji */}
          <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61]">
            <h3 className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] uppercase tracking-wider mb-2 flex items-center gap-2">
              <PlayCircle className="w-4 h-4" />
              <span>{language === 'en' ? '1. Quick Start' : '1. Mulai Cepat'}</span>
            </h3>
            <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
              {language === 'en'
                ? 'Complete the 6-step questionnaire to test equipment & joint-safe matching.'
                : 'Lengkapi 6 langkah kuesioner untuk menguji pencocokan alat & proteksi sendi.'}
            </p>
          </div>

          {/* Section 2: Checklist Fitur yang Bisa Diuji */}
          <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-2">
            <h3 className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] uppercase tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
              <span>{language === 'en' ? 'Verification Checklist' : 'Daftar Verifikasi Fitur'}</span>
            </h3>

            <ul className="space-y-1.5 text-xs text-[#687386] dark:text-[#B0C0D8]">
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{language === 'en' ? 'Light & Dark mode toggle' : 'Switch Light & Dark mode'}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{language === 'en' ? 'Day 1 Assessment (60s benchmarks & gym logs)' : 'Asesmen Day 1 (tes 60d & beban gym)'}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{language === 'en' ? 'Workout Player + Lihat Panduan + Rest Timer' : 'Workout Player + Lihat Panduan + Rest Timer'}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{language === 'en' ? 'Hydration, Nutrition Camera & Progress Overview' : 'Hidrasi, Kamera Nutrisi & Progress Overview'}</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#315B96] dark:text-[#60A5FA] font-bold">•</span>
                <span>{language === 'en' ? 'Body Composition & Biometrics (Premium)' : 'Komposisi Tubuh & Biometrik (Premium)'}</span>
              </li>
            </ul>
          </div>

          {/* Section 3: Struktur Penyimpanan Data (Transparan) */}
          <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61]">
            <h3 className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] uppercase tracking-wider flex items-center gap-2 mb-1">
              <Database className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
              <span>{language === 'en' ? 'Data Storage' : 'Penyimpanan Data'}</span>
            </h3>
            <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
              {language === 'en'
                ? 'Synced with Firebase & cached locally (Export/Import JSON available in Profile).'
                : 'Tersinkron ke Firebase & lokal (Export/Import JSON tersedia di Profil).'}
            </p>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="mt-5 pt-4 border-t border-[#C8D3E2] dark:border-[#243B61] flex items-center justify-end gap-2.5">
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
