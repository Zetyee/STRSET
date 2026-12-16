import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { StorageService } from '../services/storageService';
import { saveUserProfileToFirestore } from '../services/firebase';
import {
  formatMembershipExpiryDate,
  getSynchronizedNowMs,
  parseTimestampMs,
  PREMIUM_DURATION_DAYS,
  PREMIUM_DURATION_MS,
  resolveMembershipStatus,
  syncServerTimeOffset,
} from '../services/membershipService';
import { useLanguage } from '../i18n/LanguageContext';
import {
  X,
  Crown,
  Sparkles,
  TrendingUp,
  Utensils,
  Scale,
  Flame,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Tag,
  Sliders,
} from 'lucide-react';

interface PremiumUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: UserProfile | null;
  onUpdateUser?: (updatedUser: UserProfile) => void;
  onConfirmUpgrade?: (finalPrice: number) => void;
  onGoToProfile?: () => void;
  defaultFeatureFocus?: string;
}

export const PremiumUpgradeModal: React.FC<PremiumUpgradeModalProps> = ({
  isOpen,
  onClose,
  user = null,
  onUpdateUser,
  onConfirmUpgrade,
  onGoToProfile,
  defaultFeatureFocus,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoMessage, setPromoMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isActivating, setIsActivating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      syncServerTimeOffset().catch(() => 0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const NORMAL_PRICE = 49999;
  const PROMO_PRICE = 23999;
  const currentPrice = promoApplied ? PROMO_PRICE : NORMAL_PRICE;

  const resolvedStatus = resolveMembershipStatus(user);
  const isAlreadyActive = resolvedStatus.hasActivePremiumMembership;
  const isPaused = resolvedStatus.isPremiumPaused;
  const currentExpiresMs = parseTimestampMs(resolvedStatus.expiresAt);
  const previewBaseMs =
    isAlreadyActive && currentExpiresMs !== null
      ? currentExpiresMs
      : getSynchronizedNowMs();
  const previewEndIso = new Date(previewBaseMs + PREMIUM_DURATION_MS).toISOString();

  const handleApplyPromo = () => {
    const cleanedCode = promoCodeInput.trim().toLowerCase();
    if (!cleanedCode) {
      setPromoApplied(false);
      setPromoMessage({
        type: 'error',
        text: isEn ? 'Please enter a promo code.' : 'Silakan masukkan kode promo.',
      });
      return;
    }

    if (cleanedCode === 'lebihmurahdarikopilo') {
      setPromoApplied(true);
      setPromoMessage({
        type: 'success',
        text: isEn
          ? 'Promo code successfully applied! Price reduced to Rp23.999.'
          : 'Kode promo berhasil diterapkan! Harga promo menjadi Rp23.999.',
      });
    } else {
      setPromoApplied(false);
      setPromoMessage({
        type: 'error',
        text: isEn
          ? 'Invalid promo code. Normal price remains Rp49.999.'
          : 'Kode promo tidak berlaku. Harga normal tetap Rp49.999.',
      });
    }
  };

  const handleProceedToConfirmation = () => {
    setIsConfirming(true);
  };

  const handleFinalConfirm = async () => {
    if (isActivating) return;
    setIsActivating(true);
    try {
      await syncServerTimeOffset().catch(() => 0);
      const syncedNowMs = getSynchronizedNowMs();
      // Activate 30-day Premium (or add +30 days if currently active) anchored to server time
      const updated = StorageService.selectPlan('premium', 'monthly', currentPrice, syncedNowMs);
      if (updated) {
        if (!StorageService.isGuestUser(updated)) {
          saveUserProfileToFirestore(updated).catch(() => {});
        }
        if (onUpdateUser) {
          onUpdateUser(updated);
        }
      }

      if (onConfirmUpgrade) {
        onConfirmUpgrade(currentPrice);
      }

      setIsConfirming(false);
      onClose();
    } finally {
      setIsActivating(false);
    }
  };

  const handleCancel = () => {
    setPromoMessage(null);
    setIsConfirming(false);
    onClose();
  };

  const premiumFeatures = [
    {
      id: 'body_comp',
      num: 1,
      title: isEn ? 'In-Depth Body Composition Analysis' : 'Analisis Tubuh Mendalam',
      desc: isEn
        ? 'US Navy circumference method, Jackson & Pollock (Caliper), Anthropometry & BIA synchronization.'
        : 'Metode US Navy, Jackson & Pollock (Caliper), serta sinkronisasi Antropometri & BIA.',
      icon: Scale,
    },
    {
      id: 'nutrition',
      num: 2,
      title: isEn ? 'Nutrition & Meal Tracking (Food & Drinks)' : 'Pantauan Gizi & Makan (Makanan & Minuman)',
      desc: isEn
        ? 'Track daily food intake, beverages, hydration, and exact nutritional balance.'
        : 'Pencatatan makanan, minuman, hidrasi, serta analisis gizi harian secara terperinci.',
      icon: Utensils,
    },
    {
      id: 'recommendations',
      num: 3,
      title: isEn ? 'Personalized Food Recommendations' : 'Saran Makanan Personal',
      desc: isEn
        ? 'Curated hypertrophy food sources, snacks, and portions tailored to your metabolic goal.'
        : 'Pilihan bahan pangan terarah untuk hipertrofi dan porsi sesuai target metabolisme.',
      icon: Sparkles,
    },
    {
      id: 'macro_targets',
      num: 4,
      title: isEn ? 'Daily Calorie & Macronutrient Targets (Verified)' : 'Target Kalori dan Makronutrien Harian (Terverifikasi)',
      desc: isEn
        ? 'Precise calorie, protein, carbohydrate, and healthy fat targets aligned with your growth strategy.'
        : 'Target harian presisi untuk kalori, protein, karbohidrat, dan lemak sehat.',
      icon: ShieldCheck,
    },
    {
      id: 'progressive_overload',
      num: 5,
      title: isEn ? 'Progressive Overload Tracking' : 'Progressive Overload Tracking',
      desc: isEn
        ? 'Set-by-set load & rep comparison, volume progression, and recommended target increments.'
        : 'Pencatatan dan perbandingan beban, set, serta repetisi dengan rekomendasi peningkatan.',
      icon: TrendingUp,
    },
    {
      id: 'weekly_evaluation',
      num: 6,
      title: isEn ? 'Weekly Workout Evaluation & Performance Survey' : 'Evaluasi dan Survei Performa Mingguan',
      desc: isEn
        ? '5-flame difficulty survey auditing muscle fatigue and recovery capacity.'
        : 'Survei performa 5 tingkat kesulitan api mingguan untuk evaluasi kelelahan otot.',
      icon: Flame,
    },
    {
      id: 'dynamic_adaptation',
      num: 7,
      title: isEn ? 'Program Adjustment Based on Progress' : 'Penyesuaian Program Berdasarkan Perkembangan Latihan',
      desc: isEn
        ? 'Automatic training curriculum recalibration adapting to your ongoing progress.'
        : 'Penyesuaian kurikulum latihan otomatis mengikuti perkembangan dan konsistensi Anda.',
      icon: Sliders,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-slate-200 dark:border-[#223457] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="relative px-6 py-5 bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438] border-b border-[#E6C775]/55 dark:border-[#F5C451]/35 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/35 flex items-center justify-center text-[#B8820D] dark:text-[#F5C451] shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold tracking-wider text-[#B8820D] dark:text-[#F5C451] uppercase font-sport">
                  StartSehat PREMIUM · {PREMIUM_DURATION_DAYS} {isEn ? 'DAYS' : 'HARI'}
                </span>
                {isAlreadyActive && (
                  <span className="px-2 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 dark:border dark:border-[#F5C451]/30 text-xs font-semibold text-[#92600A] dark:text-[#F5C451]">
                    {isPaused
                      ? isEn
                        ? 'PAUSED'
                        : 'DINONAKTIFKAN SEMENTARA'
                      : isEn
                      ? 'ACTIVE'
                      : 'AKTIF'}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-black text-[#0F172A] dark:text-white tracking-tight">
                {isConfirming
                  ? isAlreadyActive
                    ? (isEn ? 'Confirm +30-Day Extension' : 'Konfirmasi Perpanjangan +30 Hari')
                    : (isEn ? 'Confirm Premium Upgrade' : 'Konfirmasi Upgrade StartSehat Premium')
                  : isAlreadyActive
                  ? (isEn ? 'Extend Premium (+30 Days)' : 'Perpanjang Masa Aktif Premium (+30 Hari)')
                  : (isEn ? 'In-Depth Personal Training' : 'Personal Training Lebih Mendalam')}
              </h2>
            </div>
          </div>
          <button
            onClick={handleCancel}
            aria-label="Tutup"
            className="p-2 text-slate-400 dark:text-[#B0C0D8] hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#152340] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isConfirming ? (
          <>
            {/* Confirmation Content (Step 9 & 10) */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700 dark:text-[#B0C0D8] text-sm">
              <div className="text-center space-y-2 py-1">
                <div className="w-12 h-12 rounded-2xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/35 flex items-center justify-center text-[#B8820D] dark:text-[#F5C451] mx-auto">
                  <Crown className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-black text-[#0F172A] dark:text-white tracking-tight">
                  {isAlreadyActive
                    ? (isEn ? 'Ready to Add 30 More Days?' : 'Konfirmasi Perpanjangan Masa Aktif +30 Hari')
                    : (isEn ? 'Ready to Upgrade to StartSehat Premium?' : 'Konfirmasi Terakhir Aktivasi Premium 30 Hari')}
                </h3>
                <p className="text-xs text-slate-600 dark:text-[#B0C0D8] max-w-md mx-auto leading-relaxed">
                  {isAlreadyActive
                    ? (isEn
                        ? 'Your remaining days stay intact and +30 full days will be added onto your current expiration date.'
                        : 'Sisa masa aktif Anda tidak akan hangus dan akan ditambah penuh +30 hari dari tanggal berakhir saat ini.')
                    : (isEn
                        ? 'Review your 30-day plan details below before completing your upgrade.'
                        : 'Periksa rincian paket, durasi masa aktif 30 hari, dan biaya akhir di bawah ini sebelum mengonfirmasi.')}
                </p>
              </div>

              {/* Order Summary Card */}
              <div className="p-4 rounded-xl border border-[#E6C775]/60 dark:border-[#F5C451]/35 bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] space-y-3">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-[#E6C775]/40 dark:border-[#F5C451]/20">
                  <span className="font-semibold text-slate-600 dark:text-[#B0C0D8]">
                    {isEn ? 'Selected Package' : 'Paket Latihan'}
                  </span>
                  <span className="font-black text-[#92600A] dark:text-[#F5C451] uppercase tracking-wider">
                    StartSehat PREMIUM
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pb-2 border-b border-[#E6C775]/40 dark:border-[#F5C451]/20">
                  <span className="font-semibold text-slate-600 dark:text-[#B0C0D8]">
                    {isEn ? 'Active Duration' : 'Masa Aktif'}
                  </span>
                  <span className="font-bold text-[#0F172A] dark:text-white tabular-nums">
                    {isAlreadyActive
                      ? (isEn ? '+30 Days Added' : '+30 Hari (Akumulatif)')
                      : (isEn ? '30 Days' : '30 Hari')}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pb-2 border-b border-[#E6C775]/40 dark:border-[#F5C451]/20">
                  <span className="font-semibold text-slate-600 dark:text-[#B0C0D8]">
                    {isEn ? 'Estimated End Date' : 'Estimasi Berakhir Pada'}
                  </span>
                  <span className="font-semibold text-[#0F172A] dark:text-white tabular-nums text-right">
                    {formatMembershipExpiryDate(previewEndIso, language)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pb-2 border-b border-[#E6C775]/40 dark:border-[#F5C451]/20">
                  <span className="font-semibold text-slate-600 dark:text-[#B0C0D8]">
                    {isEn ? 'Normal Price' : 'Harga Normal'}
                  </span>
                  <span className={`font-semibold ${promoApplied ? 'line-through text-slate-400 dark:text-[#8FA2BE]' : 'text-slate-900 dark:text-white'}`}>
                    Rp49.999 / 30 {isEn ? 'days' : 'hari'}
                  </span>
                </div>

                {promoApplied && (
                  <div className="flex items-center justify-between text-xs pb-2 border-b border-[#E6C775]/40 dark:border-[#F5C451]/20 text-[#92600A] dark:text-[#F5C451]">
                    <span className="font-semibold">
                      {isEn ? 'Promo Code Discount' : 'Potongan Diskon Kode Promo'}
                    </span>
                    <span className="font-bold">
                      -Rp26.000
                    </span>
                  </div>
                )}

                <div className="flex items-baseline justify-between pt-1 tabular-nums">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#E2EAF6]">
                    {isEn ? 'Total Upgrade Fee' : 'Total Biaya Akhir'}
                  </span>
                  <span className="text-2xl font-black text-[#B8820D] dark:text-[#F5C451] font-sport">
                    {promoApplied ? 'Rp23.999' : 'Rp49.999'}
                  </span>
                </div>
              </div>

              {/* Feature Unlocked Summary */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1426] border border-slate-200 dark:border-[#1E2F50] text-xs space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-[#F8FAFC] block">
                  {isEn ? '7 Premium Features Unlocked for 30 Days:' : '7 Akses Fitur Terbuka Penuh Selama 30 Hari:'}
                </span>
                <ul className="text-xs text-slate-600 dark:text-[#B0C0D8] space-y-1 list-disc pl-4">
                  <li>Analisis Tubuh Mendalam (US Navy, Caliper, & BIA)</li>
                  <li>Pantauan Gizi & Makan (Makanan & Minuman)</li>
                  <li>Saran Makanan Personal</li>
                  <li>Target Kalori dan Makronutrien Harian (Terverifikasi)</li>
                  <li>Progressive Overload Tracking</li>
                  <li>Evaluasi dan Survei Performa Mingguan (5-Flames)</li>
                  <li>Penyesuaian kurikulum latihan otomatis berkelanjutan</li>
                </ul>
              </div>

              {/* Simulated Activation Notice */}
              <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-[#163063]/45 border border-blue-200 dark:border-[#3B82F6]/35 text-xs text-blue-900 dark:text-blue-200 leading-relaxed flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block mb-0.5">
                    {isEn ? '30-Day Server-Tracked Membership' : 'Aktivasi Masa Aktif 30 Hari (Tanpa Auto-Renewal)'}
                  </span>
                  <p className="text-xs text-blue-800 dark:text-blue-200">
                    {isEn
                      ? 'Confirming activates 30 days of Premium access tracked against server time. After 30 days, access reverts to Regular automatically while preserving your history.'
                      : 'Konfirmasi mengaktifkan masa aktif Premium selama 30 hari terhitung dari waktu server. Setelah 30 hari berakhir, status otomatis kembali ke Reguler tanpa tagihan otomatis dan tanpa menghapus data.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Confirmation Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-[#0B1426] border-t border-slate-100 dark:border-[#1E2F50] flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIsConfirming(false)}
                disabled={isActivating}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-slate-600 dark:text-[#E2EAF6] hover:bg-slate-100 dark:hover:bg-[#1B2D52] transition-colors cursor-pointer text-center disabled:opacity-50"
              >
                {isEn ? 'Back / Cancel' : 'Kembali'}
              </button>

              <button
                type="button"
                onClick={handleFinalConfirm}
                disabled={isActivating}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isActivating
                    ? (isEn ? 'Activating...' : 'Mengaktifkan...')
                    : isAlreadyActive
                    ? (isEn ? 'Confirm & Add +30 Days' : 'Konfirmasi Tambah +30 Hari')
                    : (isEn ? 'Confirm & Activate Premium (30d)' : 'Setujui & Aktifkan 30 Hari')}
                </span>
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Offer Screen */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700 dark:text-[#B0C0D8] text-sm">
              {/* Paused Premium Notice when access toggle is OFF */}
              {isPaused && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700/60 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <span className="font-bold text-amber-900 dark:text-amber-200 block">
                        {isEn
                          ? 'Premium access is temporarily paused.'
                          : 'Akses Premium dinonaktifkan sementara.'}
                      </span>
                      <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                        {isEn
                          ? `Your Premium membership is still active until ${formatMembershipExpiryDate(resolvedStatus.expiresAt, language)}. Turn the toggle back ON in Profile → Data & Capabilities to unlock features without buying again.`
                          : `Membership Premium Anda tetap aktif hingga ${formatMembershipExpiryDate(resolvedStatus.expiresAt, language)}. Nyalakan kembali tombol akses di halaman Profil → Data & Kemampuan tanpa perlu membeli ulang.`}
                      </p>
                    </div>
                  </div>
                  {onGoToProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToProfile();
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{isEn ? 'Open Profile → Premium Membership' : 'Buka Profil → Premium Membership'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Feature Focus Callout if triggered from a specific locked card */}
              {defaultFeatureFocus && !isPaused && (
                <div className="p-3.5 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/60 dark:border-[#F5C451]/35 flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-[#B8820D] dark:text-[#F5C451] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#92600A] dark:text-[#F5C451] text-xs uppercase tracking-wider block">
                      {isEn ? 'Premium Exclusive Feature' : 'Fitur Eksklusif StartSehat Premium'}
                    </span>
                    <p className="text-xs text-[#475569] dark:text-[#B0C0D8] mt-0.5">
                      {isEn
                        ? `Unlock full access to "${defaultFeatureFocus}" and all other Premium tools.`
                        : `Fitur "${defaultFeatureFocus}" merupakan bagian dari StartSehat Premium. Konfirmasi upgrade untuk langsung membuka seluruh akses.`}
                    </p>
                  </div>
                </div>
              )}

              {/* Short Description */}
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#B0C0D8] leading-relaxed">
                {isEn
                  ? 'Get a deeper training experience with in-depth body analysis, nutrition monitoring, food recommendations, and personalized progress evaluations.'
                  : 'Dapatkan pengalaman latihan yang lebih mendalam melalui analisis tubuh, pemantauan nutrisi, rekomendasi makanan, dan evaluasi perkembangan latihan secara personal.'}
              </p>

              {/* Pricing Box */}
              <div className="p-4 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438] border border-[#E6C775]/60 dark:border-[#F5C451]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#B8820D] dark:text-[#F5C451] block font-sport">
                      PREMIUM · {PREMIUM_DURATION_DAYS} {isEn ? 'DAYS' : 'HARI'}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2 flex-wrap tabular-nums">
                    {promoApplied ? (
                      <>
                        <span className="text-xs sm:text-sm text-slate-400 dark:text-[#8FA2BE] line-through font-semibold">
                          Rp49.999 / 30 {isEn ? 'days' : 'hari'}
                        </span>
                        <span className="text-2xl sm:text-3xl font-black text-[#B8820D] dark:text-[#F5C451]">
                          Rp23.999
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-2xl sm:text-3xl font-black text-[#0F172A] dark:text-white">
                          Rp49.999
                        </span>
                        <span className="text-xs text-slate-500 dark:text-[#B0C0D8]">
                          / 30 {isEn ? 'days' : 'hari'}
                        </span>
                      </>
                    )}
                  </div>
                  {promoApplied ? (
                    <span className="text-xs text-[#92600A] dark:text-[#F5C451] font-semibold block mt-0.5">
                      Harga setelah promo: <strong>Rp23.999</strong> · Masa aktif 30 hari.
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-[#B0C0D8] block mt-0.5">
                      {isAlreadyActive
                        ? (isEn
                            ? '+30 days will be added onto your remaining active window.'
                            : 'Menambahkan +30 hari penuh ke sisa masa aktif Anda.')
                        : (isEn
                            ? '30 days active from activation (no auto-renewal).'
                            : 'Masa aktif 30 hari sejak aktivasi (tanpa perpanjangan otomatis).')}
                    </span>
                  )}
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/35 text-[#92600A] dark:text-[#F5C451] text-xs font-bold shrink-0 flex items-center gap-1.5 self-start sm:self-auto">
                  <CheckCircle2 className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />
                  <span>{isEn ? '30-Day Full Access' : 'Akses Penuh 30 Hari'}</span>
                </div>
              </div>

              {/* Promo Code Section - Confidential and clean */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1426] border border-slate-200 dark:border-[#1E2F50] space-y-2.5">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />
                  <label htmlFor="promo-code-input" className="text-xs font-bold text-slate-800 dark:text-[#F8FAFC] uppercase tracking-wider">
                    {isEn ? 'Promo Code (Optional)' : 'Kode Promo (Opsional)'}
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    id="promo-code-input"
                    type="text"
                    value={promoCodeInput}
                    onChange={(e) => {
                      setPromoCodeInput(e.target.value);
                      if (promoMessage) setPromoMessage(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyPromo();
                      }
                    }}
                    placeholder={isEn ? 'Enter promo code' : 'Masukkan kode promo'}
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#24385E] bg-white dark:bg-[#081020] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#E5AD24]/40"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-[#152340] dark:hover:bg-[#1B2D52] dark:border dark:border-[#24385E] text-white font-bold text-xs uppercase tracking-wider transition cursor-pointer"
                  >
                    {isEn ? 'Apply Code' : 'Terapkan Kode'}
                  </button>
                </div>

                {promoMessage && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                      promoMessage.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    {promoMessage.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    )}
                    <span>{promoMessage.text}</span>
                  </div>
                )}
              </div>

              {/* 7 Keuntungan Premium */}
              <div>
                <h3 className="text-xs font-bold text-slate-400 dark:text-[#8FA2BE] uppercase tracking-wider mb-3">
                  {isEn ? '7 Premium Benefits Included:' : '7 Keuntungan StartSehat Premium:'}
                </h3>
                <div className="divide-y divide-slate-200 dark:divide-[#1E2F50] border border-slate-200 dark:border-[#1E2F50] rounded-xl bg-slate-50/50 dark:bg-[#0B1426]">
                  {premiumFeatures.map((feat) => {
                    const Icon = feat.icon;
                    return (
                      <div
                        key={feat.id}
                        className="p-3.5 flex items-start gap-3"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-[#B8820D] dark:text-[#F5C451] flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-900 dark:text-white text-xs leading-snug">
                            {feat.num}. {feat.title}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                            {feat.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Duration & Expiry Notice */}
              <div className="p-3.5 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/35 text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
                <span className="font-bold text-[#92600A] dark:text-[#F5C451] block mb-0.5">
                  {isEn ? '30-Day Duration Policy:' : 'Ketentuan Masa Aktif 30 Hari:'}
                </span>
                {isEn
                  ? 'Premium access remains active for 30 days from activation and automatically returns to Regular once expired without deleting your historical progress.'
                  : 'Akses Premium berlaku selama tepat 30 hari sejak aktivasi dan otomatis kembali ke paket Reguler setelah kedaluwarsa tanpa menghapus data riwayat Anda.'}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-[#0B1426] border-t border-slate-100 dark:border-[#1E2F50] flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCancel}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-slate-600 dark:text-[#E2EAF6] hover:bg-slate-100 dark:hover:bg-[#1B2D52] transition-colors cursor-pointer text-center"
              >
                {isEn ? 'No, Keep Regular' : 'Tidak'}
              </button>

              <button
                type="button"
                onClick={handleProceedToConfirmation}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                <span>
                  {isAlreadyActive
                    ? (isEn ? 'Extend +30 Days' : 'Perpanjang +30 Hari')
                    : (isEn ? 'Upgrade to Premium' : 'Upgrade ke Premium')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
