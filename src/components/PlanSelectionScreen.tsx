import React, { useState } from 'react';
import { MembershipTier, UserProfile } from '../types';
import { StorageService } from '../services/storageService';
import { useLanguage } from '../i18n/LanguageContext';
import { PremiumUpgradeModal } from './PremiumUpgradeModal';
import {
  Dumbbell,
  Crown,
  Check,
  Sparkles,
  TrendingUp,
  Utensils,
  Scale,
  Flame,
  Shield,
  ArrowRight,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface PlanSelectionScreenProps {
  onSelectPlan: (tier: MembershipTier) => void;
  currentUser?: UserProfile | null;
  onCancel?: () => void;
}

export const PlanSelectionScreen: React.FC<PlanSelectionScreenProps> = ({
  onSelectPlan,
  currentUser,
  onCancel,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [selectedTier, setSelectedTier] = useState<MembershipTier>(() => {
    return StorageService.isPremiumActive(currentUser) ? 'premium' : 'free';
  });

  const [isPremiumOfferOpen, setIsPremiumOfferOpen] = useState(false);
  const [showFeatureComparison, setShowFeatureComparison] = useState(false);

  // Free/Reguler selection: proceed directly without modal
  const handleSelectReguler = () => {
    setSelectedTier('free');
    StorageService.selectPlan('free');
    onSelectPlan('free');
  };

  // Premium selection: open the Premium 30-day Offer & Promo modal
  const handleOpenPremiumOffer = () => {
    setIsPremiumOfferOpen(true);
  };

  // Called when user confirms "Upgrade ke Premium" inside the modal
  const handleConfirmPremiumUpgrade = (_finalPrice: number) => {
    setSelectedTier('premium');
    setIsPremiumOfferOpen(false);
    onSelectPlan('premium');
  };

  const regulerFeatures = [
    isEn ? 'Basic personal data entry.' : 'Pengisian data diri dasar.',
    isEn ? 'Physical fitness capability assessment.' : 'Assessment kemampuan fisik.',
    isEn ? 'Basic personalized workout program.' : 'Program latihan personal dasar.',
    isEn ? 'Workout Dashboard.' : 'Workout Dashboard.',
    isEn ? 'Exercise guidance and training logging.' : 'Panduan dan pencatatan latihan.',
    isEn ? 'Basic workout progress monitoring.' : 'Pemantauan progres latihan dasar.',
  ];

  const premiumFeatures = [
    isEn ? 'In-Depth Body Composition Analysis.' : 'Analisis Tubuh Mendalam.',
    isEn ? 'Nutrition & Meal Tracking, including food and drinks.' : 'Pantauan Gizi & Makan, termasuk makanan dan minuman.',
    isEn ? 'Personalized Food Recommendations.' : 'Saran Makanan Personal.',
    isEn ? 'Daily Calorie and Macronutrient Targets (Verified).' : 'Target Kalori dan Makronutrien Harian (Terverifikasi).',
    isEn ? 'Progressive Overload Tracking.' : 'Progressive Overload Tracking.',
    isEn ? 'Weekly Workout Evaluation and Performance Survey.' : 'Evaluasi dan Survei Performa Mingguan.',
    isEn ? 'Program adjustment based on training progress.' : 'Penyesuaian program berdasarkan perkembangan latihan.',
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#060C18] text-slate-800 dark:text-[#F8FAFC] py-8 sm:py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center items-center">
      <div className="max-w-4xl w-full mx-auto space-y-8 animate-fade-in">
        {/* Header */}
        <div className="text-center space-y-3">
          <p className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] uppercase tracking-wider">
            {isEn ? 'Choose Your Package' : 'Pilihan Paket StartSehat'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight font-display leading-tight">
            {isEn ? 'StartSehat Membership Plans' : 'Pilih Paket Latihan Anda'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-[#B0C0D8] max-w-xl mx-auto leading-relaxed px-1">
            {isEn
              ? 'Select your preferred package before continuing to registration and fitness assessment. You can change plans anytime.'
              : 'Pilih paket latihan yang sesuai dengan kebutuhan Anda sebelum melanjutkan ke pendaftaran dan assessment kemampuan fisik.'}
          </p>
        </div>

        {/* 2 Main Cards: Reguler vs Premium */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Card 1: StartSehat REGULER */}
          <div
            className={`relative rounded-2xl border transition-all duration-200 flex flex-col justify-between p-6 sm:p-8 bg-white dark:bg-[#111D35] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_28px_-12px_rgba(2,6,23,0.75)] ${
              selectedTier === 'free'
                ? 'border-[#2563EB] dark:border-[#3B82F6] ring-2 ring-[#2563EB]/25 dark:ring-[#3B82F6]/30'
                : 'border-[#E4E8EF] dark:border-[#223457] hover:border-slate-300 dark:hover:border-[#3B82F6]/45'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA]">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {isEn ? 'Free Plan' : 'Gratis'}
                </span>
              </div>

              <div className="space-y-1.5 mb-5">
                <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] uppercase tracking-wider">
                  StartSehat REGULER
                </span>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-display">
                  {isEn ? 'Start Building Your Muscle' : 'Mulai Bangun Ototmu'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-[#B0C0D8] leading-relaxed pt-1">
                  {isEn
                    ? 'Personalized workout program to help users build muscle based on personal data, physical capability, experience, equipment, and training goals.'
                    : 'Program latihan personal untuk membantu pengguna membangun otot berdasarkan data diri, kemampuan fisik, pengalaman, peralatan, dan tujuan latihan.'}
                </p>
              </div>

              <div className="py-4 border-y border-[#E4E8EF] dark:border-[#223457] mb-6">
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-3xl font-bold text-slate-900 dark:text-white font-display">Rp 0</span>
                  <span className="text-xs text-slate-500 dark:text-[#B0C0D8]">{isEn ? '/forever' : '/selamanya'}</span>
                </div>
              </div>

              {/* Feature list */}
              <div className="space-y-3 mb-7">
                <div className="text-xs font-semibold text-slate-500 dark:text-[#B0C0D8]">
                  {isEn ? 'Included Features' : 'Fitur Tersedia'}
                </div>
                {regulerFeatures.map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-[#E2EAF6]">
                    <Check className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSelectReguler}
              className="w-full min-h-[44px] py-3 px-6 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(37,99,235,0.5)]"
            >
              <span>{isEn ? 'Choose Regular' : 'Pilih Reguler'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Card 2: StartSehat PREMIUM */}
          <div
            className={`relative rounded-2xl border transition-all duration-200 flex flex-col justify-between p-6 sm:p-8 bg-white dark:bg-gradient-to-b dark:from-[#16213B] dark:via-[#121D34] dark:to-[#111D35] dark:shadow-[inset_0_1px_0_0_rgba(245,196,81,0.14),0_14px_32px_-12px_rgba(2,6,23,0.8)] ${
              selectedTier === 'premium'
                ? 'border-[#D9A426] dark:border-[#F5C451] ring-2 ring-[#E5AD24]/25 dark:ring-[#F5C451]/30'
                : 'border-[#E6C775]/70 dark:border-[#F5C451]/40 hover:border-[#D9A426] dark:hover:border-[#F5C451]/65'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/35 flex items-center justify-center text-[#B8820D] dark:text-[#F5C451]">
                  <Crown className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 dark:border dark:border-[#F5C451]/30 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Recommended' : 'Direkomendasikan'}</span>
                </span>
              </div>

              <div className="space-y-1.5 mb-5">
                <span className="text-xs font-semibold text-[#B8820D] dark:text-[#F5C451] uppercase tracking-wider">
                  StartSehat PREMIUM
                </span>
                <h2 className="text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight font-display">
                  {isEn ? 'In-Depth Personal Training' : 'Personal Training Lebih Mendalam'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-[#B0C0D8] leading-relaxed pt-1">
                  {isEn
                    ? 'Get a deeper training experience through body analysis, nutrition monitoring, food recommendations, and personal workout progress evaluations.'
                    : 'Dapatkan pengalaman latihan yang lebih mendalam melalui analisis tubuh, pemantauan nutrisi, rekomendasi makanan, dan evaluasi perkembangan latihan secara personal.'}
                </p>
              </div>

              <div className="py-4 border-y border-[#E4E8EF] dark:border-[#223457] mb-6">
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold text-[#0F172A] dark:text-white font-display">
                      Rp49.999
                    </span>
                    <span className="text-xs text-slate-500 dark:text-[#B0C0D8]">
                      / 30 {isEn ? 'days' : 'hari'}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#B8820D] dark:text-[#F5C451]">
                    {isEn ? 'Promo code available' : 'Kode promo tersedia'}
                  </span>
                </div>
              </div>

              {/* Feature list */}
              <div className="space-y-3 mb-7">
                <div className="text-xs font-semibold text-[#B8820D] dark:text-[#F5C451]">
                  {isEn ? 'Premium Benefits' : 'Keuntungan Premium'}
                </div>
                {premiumFeatures.map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-[#E2EAF6]">
                    <Check className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleOpenPremiumOffer}
                className="w-full min-h-[44px] py-3 px-6 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F5C451] text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35)]"
              >
                <Crown className="w-4 h-4" />
                <span>{isEn ? 'Choose Premium (30 Days)' : 'Pilih Premium (30 Hari)'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs text-slate-500 dark:text-[#B0C0D8] text-center leading-relaxed">
                {isEn
                  ? 'Active for 30 days from confirmation. Apply a promo code on the next step if available.'
                  : 'Masa aktif 30 hari sejak konfirmasi. Masukkan kode promo pada langkah berikutnya bila tersedia.'}
              </p>
            </div>
          </div>
        </div>

        {/* Collapsible Full Feature Comparison */}
        <div className="border border-[#E4E8EF] dark:border-[#223457] rounded-2xl bg-white dark:bg-[#111D35] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowFeatureComparison((p) => !p)}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8FAFC] dark:hover:bg-[#152340] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <span className="text-sm font-semibold text-slate-800 dark:text-[#F8FAFC]">
                {isEn ? 'Compare All Features' : 'Bandingkan Fitur Reguler vs Premium'}
              </span>
            </div>
            {showFeatureComparison ? (
              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {showFeatureComparison && (
            <div className="p-4 sm:p-6 border-t border-[#E4E8EF] dark:border-[#223457] overflow-x-auto text-sm">
              <table className="w-full min-w-[360px] text-left">
                <thead>
                  <tr className="border-b border-[#E4E8EF] dark:border-[#223457] text-slate-500 dark:text-[#B0C0D8] text-xs uppercase tracking-wider">
                    <th className="pb-3 font-semibold">{isEn ? 'Feature' : 'Fitur'}</th>
                    <th className="pb-3 font-semibold text-center w-28 text-[#2563EB] dark:text-[#60A5FA]">REGULER</th>
                    <th className="pb-3 font-semibold text-center w-28 text-[#B8820D] dark:text-[#F5C451]">PREMIUM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1D2D4C]">
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Basic Personal Data & Biometrics (Height, Weight, Age)' : 'Pengisian Data Diri Dasar (Tinggi, Berat, Umur)'}</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Physical Capability Assessment' : 'Assessment Kemampuan Fisik'}</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Personalized Workout Program' : 'Program Latihan Personal Dasar'}</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Workout Dashboard & Calendar' : 'Workout Dashboard'}</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Exercise Guidance & Logging' : 'Panduan dan Pencatatan Latihan'}</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Basic Workout Progress Monitoring' : 'Pemantauan Progres Latihan Dasar'}</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'In-Depth Body Composition (US Navy, Caliper, BIA)' : 'Analisis Tubuh Mendalam (US Navy, Caliper, BIA)'}</td>
                    <td className="py-2.5 text-center text-slate-400 font-medium">—</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Nutrition & Meal Tracking (Food & Drinks)' : 'Pantauan Gizi & Makan (Makanan & Minuman)'}</td>
                    <td className="py-2.5 text-center text-slate-400 font-medium">—</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Personalized Food Recommendations' : 'Saran Makanan Personal'}</td>
                    <td className="py-2.5 text-center text-slate-400 font-medium">—</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Daily Calorie & Macronutrient Targets (Verified)' : 'Target Kalori dan Makronutrien Harian (Terverifikasi)'}</td>
                    <td className="py-2.5 text-center text-slate-400 font-medium">—</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Progressive Overload Tracking & 1RM Calculations' : 'Progressive Overload Tracking'}</td>
                    <td className="py-2.5 text-center text-slate-400 font-medium">—</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Weekly Workout Evaluation & Performance Survey' : 'Evaluasi dan Survei Performa Mingguan'}</td>
                    <td className="py-2.5 text-center text-slate-400 font-medium">—</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium">{isEn ? 'Dynamic Program Adjustment Based on Progress' : 'Penyesuaian Program Berdasarkan Perkembangan Latihan'}</td>
                    <td className="py-2.5 text-center text-slate-400 font-medium">—</td>
                    <td className="py-2.5 text-center text-emerald-500 font-bold">✓</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Back / Cancel button if provided */}
        {onCancel && (
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="text-xs text-slate-500 dark:text-[#B0C0D8] hover:text-slate-800 dark:hover:text-white transition-colors font-medium underline underline-offset-4 cursor-pointer"
            >
              {isEn ? 'Back to Home' : 'Kembali ke Halaman Utama'}
            </button>
          </div>
        )}
      </div>

      {/* Premium Offer Modal with Promo Code 'lebihmurahdarikopilo' */}
      <PremiumUpgradeModal
        isOpen={isPremiumOfferOpen}
        onClose={() => setIsPremiumOfferOpen(false)}
        user={currentUser}
        onConfirmUpgrade={handleConfirmPremiumUpgrade}
      />
    </div>
  );
};
