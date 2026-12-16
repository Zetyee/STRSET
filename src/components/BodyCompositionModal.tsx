import React, { useState, useEffect, useMemo } from 'react';
import {
  BodyCompMethodId,
  SkinfoldProtocol,
  BodyCircumferences,
  SkinfoldMeasurements,
  ExternalBiaRecord,
  BodyCompositionEntry,
} from '../types/bodyComposition';
import { UserProfile, FitnessGoal } from '../types';
import {
  calculateFullBodyComposition,
  VALIDATION_LIMITS,
} from '../services/bodyCompositionEngine';
import { StorageService } from '../services/storageService';
import { getLocalDateString } from '../services/dateService';
import { useLanguage } from '../i18n/LanguageContext';
import {
  X,
  Sparkles,
  Shield,
  Activity,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  TrendingDown,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Info,
  Calendar,
  Layers,
  Award,
  Zap,
  ArrowRight,
  Trash2,
  Lock,
  Crown,
} from 'lucide-react';

interface BodyCompositionModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onSaved: (updatedUser: UserProfile) => void;
  initialMethod?: BodyCompMethodId;
  onOpenUpgradeModal?: () => void;
}

export const BodyCompositionModal: React.FC<BodyCompositionModalProps> = ({
  isOpen,
  onClose,
  user,
  onSaved,
  initialMethod = 'practical_circumference',
  onOpenUpgradeModal,
}) => {
  const { t, language } = useLanguage();
  const isEn = language === 'en';

  if (!isOpen) return null;

  const membershipStatus = StorageService.resolveMembershipStatus(user);
  const isPremiumActive = membershipStatus.isPremiumActive;
  const isPremiumPaused = membershipStatus.isPremiumPaused;

  if (!isPremiumActive) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 dark:bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#E6C775]/60 dark:border-[#F5C451]/35 rounded-2xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden my-auto p-6 space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/30 text-[#B8820D] dark:text-[#F5C451] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#B8820D] dark:text-[#F5C451] inline-flex items-center gap-1.5 font-sport">
              <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451]" />
              <span>StartSehat PREMIUM</span>
            </span>
            <h2 className="text-xl font-black text-[#0F172A] dark:text-white tracking-tight">
              {isEn ? 'Deep Body Analysis' : 'Analisis Tubuh Mendalam'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#B0C0D8] leading-relaxed max-w-md mx-auto">
              {isPremiumPaused
                ? isEn
                  ? 'Premium access is temporarily paused while your 30-day active countdown keeps running. Re-enable the toggle in Profile → Data & Capabilities to unlock this feature.'
                  : 'Akses Premium dinonaktifkan sementara (countdown masa aktif tetap berjalan). Aktifkan kembali tombol akses di Profil → Data & Kemampuan untuk membuka fitur ini.'
                : isEn
                ? 'Exclusive StartSehat Premium feature. Gain comprehensive body composition insights with science-backed methods beyond standard BMI.'
                : 'Fitur eksklusif StartSehat Premium. Dapatkan gambaran komprehensif komposisi tubuh Anda dengan metode teruji sains melampaui BMI standar.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/30 text-left space-y-2 text-xs">
            <span className="font-bold text-[#92600A] dark:text-[#F5C451] block">
              {isEn ? 'Supported Methods & Benefits:' : 'Metode & Keuntungan yang Didukung:'}
            </span>
            <ul className="space-y-1 text-xs text-[#475569] dark:text-[#CBD5E1] pl-4 list-disc">
              <li><strong>{isEn ? 'U.S. Navy Method:' : 'Metode U.S. Navy:'}</strong> {isEn ? 'Neck, waist, and hip circumference measurements.' : 'Pengukuran lingkar tubuh leher, pinggang, dan pinggul.'}</li>
              <li><strong>{isEn ? 'Jackson & Pollock (Caliper):' : 'Jackson & Pollock (Caliper):'}</strong> {isEn ? 'Subcutaneous skinfold thickness measurements (3-site & 7-site).' : 'Pengukuran ketebalan lipatan kulit subkutan (3-titik & 7-titik).'}</li>
              <li><strong>{isEn ? 'Anthropometry & BIA:' : 'Antropometri & BIA:'}</strong> {isEn ? 'Muscle proportion symmetry tracking and smart scale BIA integration.' : 'Pelacakan simetri proporsi otot serta integrasi smart scale BIA.'}</li>
              <li>{isEn ? 'Body fat percentage estimation, fat-free mass (FFM), and body composition interpretation.' : 'Estimasi persentase lemak tubuh, massa bebas lemak (FFM), dan interpretasi komposisi tubuh.'}</li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-slate-600 dark:text-[#E2EAF6] hover:bg-slate-100 dark:hover:bg-[#1B2D52] transition cursor-pointer"
            >
              {isEn ? 'Close' : 'Tutup'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenUpgradeModal) onOpenUpgradeModal();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Crown className="w-4 h-4" />
              <span>
                {isPremiumPaused
                  ? isEn
                    ? 'Manage Premium Access'
                    : 'Kelola Akses Premium'
                  : isEn
                  ? 'Upgrade to Premium'
                  : 'Upgrade ke Premium'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const [activeTab, setActiveTab] = useState<'measure' | 'history' | 'about'>('measure');
  const [method, setMethod] = useState<BodyCompMethodId>(initialMethod);

  // Form states (pre-filled from user profile where available)
  const [gender, setGender] = useState<'male' | 'female'>(
    user.assessment?.gender === 'female' ? 'female' : 'male'
  );
  const [age, setAge] = useState<string>(user.assessment?.age ? String(user.assessment.age) : '');
  const [heightCm, setHeightCm] = useState<string>(user.assessment?.heightCm ? String(user.assessment.heightCm) : '');
  const [weightKg, setWeightKg] = useState<string>(user.assessment?.weightKg ? String(user.assessment.weightKg) : '');
  const [notes, setNotes] = useState<string>('');

  // Circumferences (cm)
  const [waistCm, setWaistCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.waistCm ? String(user.latestBodyComposition.circumferences.waistCm) : ''
  );
  const [neckCm, setNeckCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.neckCm ? String(user.latestBodyComposition.circumferences.neckCm) : ''
  );
  const [hipCm, setHipCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.hipCm ? String(user.latestBodyComposition.circumferences.hipCm) : ''
  );
  const [chestCm, setChestCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.chestCm ? String(user.latestBodyComposition.circumferences.chestCm) : ''
  );
  const [upperArmCm, setUpperArmCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.upperArmCm ? String(user.latestBodyComposition.circumferences.upperArmCm) : ''
  );
  const [forearmCm, setForearmCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.forearmCm ? String(user.latestBodyComposition.circumferences.forearmCm) : ''
  );
  const [thighCm, setThighCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.thighCm ? String(user.latestBodyComposition.circumferences.thighCm) : ''
  );
  const [calfCm, setCalfCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.calfCm ? String(user.latestBodyComposition.circumferences.calfCm) : ''
  );
  const [shoulderCm, setShoulderCm] = useState<string>(
    user.latestBodyComposition?.circumferences?.shoulderCm ? String(user.latestBodyComposition.circumferences.shoulderCm) : ''
  );

  // Skinfold Caliper (mm)
  const [skinfoldProtocol, setSkinfoldProtocol] = useState<SkinfoldProtocol>('jackson_pollock_3');
  const [chestMm, setChestMm] = useState<string>('');
  const [abdomenMm, setAbdomenMm] = useState<string>('');
  const [thighMm, setThighMm] = useState<string>('');
  const [tricepsMm, setTricepsMm] = useState<string>('');
  const [subscapularMm, setSubscapularMm] = useState<string>('');
  const [midaxillaryMm, setMidaxillaryMm] = useState<string>('');
  const [suprailiacMm, setSuprailiacMm] = useState<string>('');

  // External BIA Device
  const [hasExternalBia, setHasExternalBia] = useState<boolean>(false);
  const [biaDeviceBrand, setBiaDeviceBrand] = useState<string>('');
  const [biaBodyFatPercent, setBiaBodyFatPercent] = useState<string>('');
  const [biaMuscleMassKg, setBiaMuscleMassKg] = useState<string>('');

  // Collapsible accordion states
  const [showBasicInfo, setShowBasicInfo] = useState<boolean>(true);
  const [showCircumferences, setShowCircumferences] = useState<boolean>(true);
  const [showSkinfolds, setShowSkinfolds] = useState<boolean>(true);
  const [showExternalBiaSection, setShowExternalBiaSection] = useState<boolean>(false);

  // Errors & Result state
  const [validationError, setValidationError] = useState<string | null>(null);
  const [calculatedEntry, setCalculatedEntry] = useState<BodyCompositionEntry | null>(null);

  // Feature Flag / Dev Mode state
  const isPremiumUnlocked = StorageService.isPremiumUnlocked();

  // Reset or initialize on open
  useEffect(() => {
    if (isOpen) {
      setValidationError(null);
      setCalculatedEntry(null);
      if (initialMethod) {
        setMethod(initialMethod);
      }
    }
  }, [isOpen, initialMethod]);

  if (!isOpen) return null;

  // Run calculation
  const handleCalculate = () => {
    setValidationError(null);

    const parsedAge = age ? parseInt(age, 10) : NaN;
    const parsedHeight = heightCm ? parseFloat(heightCm) : NaN;
    const parsedWeight = weightKg ? parseFloat(weightKg) : NaN;

    if (!parsedAge || parsedAge <= 0) {
      setValidationError('Mohon masukkan umur yang valid.');
      return;
    }
    if (!parsedHeight || parsedHeight <= 0) {
      setValidationError('Mohon masukkan tinggi badan (cm) yang valid.');
      return;
    }
    if (!parsedWeight || parsedWeight <= 0) {
      setValidationError('Mohon masukkan berat badan (kg) yang valid.');
      return;
    }

    const parsedWaist = waistCm ? parseFloat(waistCm) : undefined;
    const parsedNeck = neckCm ? parseFloat(neckCm) : undefined;
    const parsedHip = hipCm ? parseFloat(hipCm) : undefined;

    const circumferences: BodyCircumferences = {
      waistCm: parsedWaist,
      neckCm: parsedNeck,
      hipCm: parsedHip,
      chestCm: chestCm ? parseFloat(chestCm) : undefined,
      upperArmCm: upperArmCm ? parseFloat(upperArmCm) : undefined,
      forearmCm: forearmCm ? parseFloat(forearmCm) : undefined,
      thighCm: thighCm ? parseFloat(thighCm) : undefined,
      calfCm: calfCm ? parseFloat(calfCm) : undefined,
      shoulderCm: shoulderCm ? parseFloat(shoulderCm) : undefined,
    };

    const skinfolds: SkinfoldMeasurements = {
      chestMm: chestMm ? parseFloat(chestMm) : undefined,
      abdomenMm: abdomenMm ? parseFloat(abdomenMm) : undefined,
      thighMm: thighMm ? parseFloat(thighMm) : undefined,
      tricepsMm: tricepsMm ? parseFloat(tricepsMm) : undefined,
      subscapularMm: subscapularMm ? parseFloat(subscapularMm) : undefined,
      midaxillaryMm: midaxillaryMm ? parseFloat(midaxillaryMm) : undefined,
      suprailiacMm: suprailiacMm ? parseFloat(suprailiacMm) : undefined,
    };

    const externalBia: ExternalBiaRecord | undefined = hasExternalBia && biaBodyFatPercent
      ? {
          deviceBrandOrModel: biaDeviceBrand.trim() || 'Perangkat Timbangan BIA',
          bodyFatPercent: parseFloat(biaBodyFatPercent),
          muscleMassKg: biaMuscleMassKg ? parseFloat(biaMuscleMassKg) : undefined,
          recordedAt: new Date().toISOString(),
        }
      : undefined;

    const isResistanceTrained = user.assessment?.level === 'advanced' || user.assessment?.trainingExperience === 'above_2y';

    const result = calculateFullBodyComposition({
      method,
      gender,
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      goal: user.assessment?.goal || 'muscle_building',
      isResistanceTrained,
      circumferences,
      skinfold: method === 'skinfold_caliper' ? { protocol: skinfoldProtocol, measurements: skinfolds } : undefined,
      externalBia,
    });

    if (!result.success || !result.metrics) {
      setValidationError(result.error || 'Gagal menghitung komposisi tubuh. Periksa kelengkapan input wajib.');
      return;
    }

    const newEntry: BodyCompositionEntry = {
      id: `bc-${Date.now()}`,
      date: getLocalDateString(),
      timestamp: Date.now(),
      weightKg: parsedWeight,
      heightCm: parsedHeight,
      age: parsedAge,
      gender,
      method,
      circumferences: method !== 'skinfold_caliper' ? circumferences : undefined,
      skinfold: method === 'skinfold_caliper' ? { protocol: skinfoldProtocol, measurements: skinfolds } : undefined,
      externalBia,
      metrics: result.metrics,
      notes: notes.trim() || undefined,
    };

    setCalculatedEntry(newEntry);
  };

  const handleSaveToHistory = () => {
    if (!calculatedEntry) return;
    const updated = StorageService.saveBodyCompositionEntry(calculatedEntry);
    if (updated) {
      onSaved(updated);
      onClose();
    }
  };

  const handleDeleteHistoryEntry = (id: string) => {
    const updated = StorageService.deleteBodyCompositionEntry(id);
    if (updated) {
      onSaved(updated);
    }
  };

  // Deduplicate history entries by ID to ensure unique React keys and reliable rendering
  const history = useMemo(() => {
    const raw = user.bodyCompositionHistory || [];
    const seen = new Set<string>();
    return raw.filter((entry, idx) => {
      const key = entry.id || `bc-idx-${idx}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [user.bodyCompositionHistory]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs overflow-y-auto animate-fade-in">
      <div className="bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] relative transition-colors">
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-[#E4E8EF] dark:border-[#1E2F50] dark:bg-[#0B1426]/90 rounded-t-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold font-display tracking-tight text-[#202938] dark:text-[#F8FAFC] truncate">
                {t('bodyComp.title', 'In-Depth Body Composition Analysis')}
              </h2>
              <p className="text-xs text-[#687386] dark:text-[#8FA2BE] truncate">
                {t('bodyComp.subtitle', 'Scientific anthropometric assessment: body fat %, fat-free mass (FFM), and waist-to-height ratio.')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-10 h-10 text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-xl bg-[#F8FAFC] dark:bg-[#152340] dark:border dark:border-[#24385E] hover:bg-[#E4E8EF] dark:hover:bg-[#1B2D52] flex items-center justify-center transition shrink-0 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 pt-1 border-b border-[#E4E8EF] dark:border-[#1E2F50] dark:bg-[#0B1426]/50 flex gap-4 text-xs font-semibold overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('measure')}
            className={`min-h-[44px] pb-2.5 pt-2 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'measure'
                ? 'border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                : 'border-transparent text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{t('bodyComp.tabMeasure', 'New Measurement')}</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`min-h-[44px] pb-2.5 pt-2 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'history'
                ? 'border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                : 'border-transparent text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('bodyComp.tabHistory', 'Measurement History')} ({history.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('about')}
            className={`min-h-[44px] pb-2.5 pt-2 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'about'
                ? 'border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                : 'border-transparent text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>{t('bodyComp.tabAbout', 'Science & Validation')}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: PENGUKURAN BARU */}
          {activeTab === 'measure' && (
            <div className="space-y-5">
              {/* METHOD SELECTION */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] block">
                  {t('bodyComp.selectMethodLabel', 'Select Body Composition Method:')}
                </label>
                <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('practical_circumference');
                      setCalculatedEntry(null);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      method === 'practical_circumference'
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#2563EB] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC]'
                        : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#2563EB]/40 dark:hover:border-[#3B82F6]/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-[#2563EB] dark:text-[#60A5FA]">1. {t('bodyComp.method1Title', 'Practical')}</span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                          {t('bodyComp.method1Badge', 'Tape Measure')}
                        </span>
                      </div>
                      <span className="font-semibold block text-xs mb-1">{t('bodyComp.method1Name', 'U.S. Navy Circumference')}</span>
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {t('bodyComp.method1Desc', 'Requires only a flexible tape measure (waist, neck, & hips). Quick and simple to perform at home.')}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMethod('skinfold_caliper');
                      setCalculatedEntry(null);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      method === 'skinfold_caliper'
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#2563EB] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC]'
                        : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#2563EB]/40 dark:hover:border-[#3B82F6]/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-[#2563EB] dark:text-[#60A5FA]">2. {t('bodyComp.method2Title', 'Skinfold')}</span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                          {t('bodyComp.method2Badge', 'Caliper (mm)')}
                        </span>
                      </div>
                      <span className="font-semibold block text-xs mb-1">{t('bodyComp.method2Name', 'Jackson & Pollock')}</span>
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {t('bodyComp.method2Desc', 'Measures subcutaneous body fat skinfold pinch thickness in millimeters (mm) with a caliper.')}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMethod('athlete_tracking');
                      setCalculatedEntry(null);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      method === 'athlete_tracking'
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#2563EB] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC]'
                        : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#2563EB]/40 dark:hover:border-[#3B82F6]/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-[#2563EB] dark:text-[#60A5FA]">3. {t('bodyComp.method3Title', 'Athlete')}</span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                          {t('bodyComp.method3Badge', 'Muscle Proportion')}
                        </span>
                      </div>
                      <span className="font-semibold block text-xs mb-1">{t('bodyComp.method3Name', 'Anthropometry & BIA')}</span>
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {t('bodyComp.method3Desc', 'Track chest, biceps, thigh circumferences and symmetry, plus log external BIA smart scale readings.')}
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* SECTION A: DATA BIOMETRIK DASAR (REUSABLE ONBOARDING DATA) */}
              <div className="border-t border-[#E4E8EF] dark:border-[#1E2F50] pt-4">
                <button
                  type="button"
                  onClick={() => setShowBasicInfo(!showBasicInfo)}
                  className="w-full py-1.5 flex items-center justify-between text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                    <span>{t('bodyComp.basicDataHeader', 'Basic Biometrics (Height, Weight, Age, Gender)')}</span>
                  </span>
                  {showBasicInfo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showBasicInfo && (
                  <div className="pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                        {isEn ? 'Gender' : 'Jenis Kelamin'}
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                        className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                      >
                        <option value="male">{t('common.male', 'Pria')}</option>
                        <option value="female">{t('common.female', 'Wanita')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                        {t('biometrics.ageLabel', 'Usia (Tahun)')}
                      </label>
                      <input
                        type="number"
                        placeholder={t('common.agePlaceholder', 'Masukkan umur')}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                        {t('biometrics.heightLabel', 'Tinggi Badan (cm)')}
                      </label>
                      <input
                        type="number"
                        placeholder={t('common.heightPlaceholder', 'Tinggi badan (cm)')}
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                        {t('biometrics.weightLabel', 'Berat Badan (kg)')}
                      </label>
                      <input
                        type="number"
                        step="any"
                        placeholder={t('common.weightPlaceholder', 'Berat badan (kg)')}
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs font-bold text-[#315B96] dark:text-[#60A5FA]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION B: INPUT LINGKAR TUBUH (UNTUK METODE PRAKTIS & ATLET) */}
              {(method === 'practical_circumference' || method === 'athlete_tracking') && (
                <div className="border-t border-[#E4E8EF] dark:border-[#1E2F50] pt-4">
                  <button
                    type="button"
                    onClick={() => setShowCircumferences(!showCircumferences)}
                    className="w-full py-1.5 flex items-center justify-between text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                      <span>{isEn ? 'Body Circumference Measurements (Centimeters / cm)' : 'Pengukuran Lingkar Tubuh (Sentimeter / cm)'}</span>
                    </span>
                    {showCircumferences ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showCircumferences && (
                    <div className="pt-3 space-y-4 text-xs">
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        📏 <strong>{isEn ? 'Measurement Consistency Tips:' : 'Petunjuk Pengukuran Konsisten:'}</strong> {isEn ? 'Use a flexible tape measure without pulling too tightly. Stand upright, relax your abdomen naturally on a calm exhale (do not hold breath or suck stomach in).' : 'Gunakan pita ukur fleksibel tanpa ditarik terlalu kencang. Berdiri tegak, rilekskan perut secara alami saat mengembuskan napas santai (jangan menahan atau mengempiskan napas secara paksa).'}
                      </p>

                      {/* Required Circumference Inputs */}
                      <div className="grid sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1">
                            <span>{isEn ? 'Waist Circumference (cm)' : 'Lingkar Pinggang (cm)'}</span>
                            <span className="text-rose-500 font-bold">{isEn ? '*Required' : '*Wajib'}</span>
                          </label>
                          <input
                            type="number"
                            step="any"
                            placeholder={t('common.enterSizeCm', 'Masukkan ukuran dalam cm')}
                            value={waistCm}
                            onChange={(e) => setWaistCm(e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                          />
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                            {gender === 'male' ? (isEn ? 'Navel level, horizontal' : 'Setinggi pusar, horizontal') : (isEn ? 'Narrowest waist point' : 'Bagian pinggang tersempit')}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1">
                            <span>{isEn ? 'Neck Circumference (cm)' : 'Lingkar Leher (cm)'}</span>
                            <span className="text-rose-500 font-bold">{isEn ? '*Required' : '*Wajib'}</span>
                          </label>
                          <input
                            type="number"
                            step="any"
                            placeholder={t('common.enterSizeCm', 'Masukkan ukuran dalam cm')}
                            value={neckCm}
                            onChange={(e) => setNeckCm(e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                          />
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                            {isEn ? 'Directly below thyroid cartilage / Adam\'s apple' : 'Tepat di bawah jakun / laring'}
                          </span>
                        </div>

                        {gender === 'female' ? (
                          <div className="space-y-1">
                            <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1">
                              <span>{isEn ? 'Hip Circumference (cm)' : 'Lingkar Pinggul (cm)'}</span>
                              <span className="text-rose-500 font-bold">{isEn ? '*Required Female' : '*Wajib Wanita'}</span>
                            </label>
                            <input
                              type="number"
                              step="any"
                              placeholder={t('common.enterSizeCm', 'Masukkan ukuran dalam cm')}
                              value={hipCm}
                              onChange={(e) => setHipCm(e.target.value)}
                              className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                            />
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                              {isEn ? 'Widest part of hips / glutes' : 'Bagian terlebar bokong (glutes)'}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <label className="font-medium text-[#687386] dark:text-[#8FA2BE]">
                              {isEn ? 'Hip Circumference (Optional)' : 'Lingkar Pinggul (Opsional)'}
                            </label>
                            <input
                              type="number"
                              step="any"
                              placeholder={t('common.enterSizeCm', 'Masukkan ukuran dalam cm')}
                              value={hipCm}
                              onChange={(e) => setHipCm(e.target.value)}
                              className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                            />
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                              {isEn ? 'Complement for waist-to-hip ratio' : 'Pelengkap rasio waist-to-hip'}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Additional Athletic Circumferences (For Athlete Mode or Detailed Tracking) */}
                      {method === 'athlete_tracking' && (
                        <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3">
                          <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                            {isEn ? 'Extremity Measurements & Muscle Proportions (Optional Athlete Tracking):' : 'Ukuran Ekstremitas & Proporsi Otot (Opsional Pelacakan Atlet):'}
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-0.5">
                                {isEn ? 'Chest Circumference (cm)' : 'Lingkar Dada (cm)'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                placeholder={t('common.enterSizeCm', 'Enter measurement in cm')}
                                value={chestCm}
                                onChange={(e) => setChestCm(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-0.5">
                                {isEn ? 'Upper Arm / Biceps (cm)' : 'Lengan Atas / Bisep (cm)'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                placeholder={t('common.enterSizeCm', 'Enter measurement in cm')}
                                value={upperArmCm}
                                onChange={(e) => setUpperArmCm(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-0.5">
                                {isEn ? 'Mid-Thigh (cm)' : 'Paha Tengah (cm)'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                placeholder={t('common.enterSizeCm', 'Enter measurement in cm')}
                                value={thighCm}
                                onChange={(e) => setThighCm(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-0.5">
                                {isEn ? 'Calf (cm)' : 'Betis (cm)'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                placeholder={t('common.enterSizeCm', 'Enter measurement in cm')}
                                value={calfCm}
                                onChange={(e) => setCalfCm(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-0.5">
                                {isEn ? 'Forearm (cm)' : 'Lengan Bawah (cm)'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                placeholder={t('common.enterSizeCm', 'Enter measurement in cm')}
                                value={forearmCm}
                                onChange={(e) => setForearmCm(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-0.5">
                                {isEn ? 'Shoulder / Deltoid (cm)' : 'Bahu / Deltoid (cm)'}
                              </label>
                              <input
                                type="number"
                                step="any"
                                placeholder={t('common.enterSizeCm', 'Enter measurement in cm')}
                                value={shoulderCm}
                                onChange={(e) => setShoulderCm(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION C: SKINFOLD CALIPER (HANYA MUNCUL JIKA METODE SKINFOLD DIPILIH) */}
              {method === 'skinfold_caliper' && (
                <div className="border-t border-[#E4E8EF] dark:border-[#1E2F50] pt-4">
                  <button
                    type="button"
                    onClick={() => setShowSkinfolds(!showSkinfolds)}
                    className="w-full py-1.5 flex items-center justify-between text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Pengukuran Caliper Lipatan Kulit (Milimeter / mm)</span>
                    </span>
                    {showSkinfolds ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showSkinfolds && (
                    <div className="pt-3 space-y-4 text-xs">
                      <p className="text-amber-800 dark:text-amber-300 leading-relaxed text-xs">
                        ⚠️ <strong>Perbedaan Penting Caliper:</strong> Skinfold mengukur ketebalan jepitan lipatan kulit lemak subkutan dalam satuan milimeter (mm) menggunakan alat caliper pegas. Ini <em>bukan</em> lingkar tubuh sentimeter!
                      </p>

                      {/* Protocol Selection */}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSkinfoldProtocol('jackson_pollock_3')}
                          className={`flex-1 py-2 px-3 rounded-lg border text-center transition ${
                            skinfoldProtocol === 'jackson_pollock_3'
                              ? 'bg-[#315B96] dark:bg-[#2563EB] text-white font-bold border-[#315B96] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#081020] border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#E2EAF6]'
                          }`}
                        >
                          Protokol 3-Titik (Rekomendasi Cepat)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSkinfoldProtocol('jackson_pollock_7')}
                          className={`flex-1 py-2 px-3 rounded-lg border text-center transition ${
                            skinfoldProtocol === 'jackson_pollock_7'
                              ? 'bg-[#315B96] dark:bg-[#2563EB] text-white font-bold border-[#315B96] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#081020] border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#E2EAF6]'
                          }`}
                        >
                          Protokol 7-Titik (Komprehensif)
                        </button>
                      </div>

                      {/* Protocol 3-Sites */}
                      {skinfoldProtocol === 'jackson_pollock_3' && (
                        <div className="space-y-3">
                          <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                            {isEn
                              ? `Mandatory 3 Sites (${gender === 'male' ? 'Men: Chest, Abdomen, Thigh' : 'Women: Triceps, Suprailiac, Thigh'}):`
                              : `Titik Wajib 3-Titik (${gender === 'male' ? 'Pria: Dada, Perut, Paha' : 'Wanita: Trisep, Suprailiaka, Paha'}):`}
                          </span>

                          <div className="grid sm:grid-cols-3 gap-3">
                            {gender === 'male' ? (
                              <>
                                <div>
                                  <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                    {isEn ? 'Chest (mm) *' : 'Dada (Chest) mm *'}
                                  </label>
                                  <input
                                    type="number"
                                    step={0.5}
                                    placeholder={isEn ? 'Diagonal fold' : 'Lipatan diagonal'}
                                    value={chestMm}
                                    onChange={(e) => setChestMm(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                    {isEn ? 'Abdomen (mm) *' : 'Perut (Abdomen) mm *'}
                                  </label>
                                  <input
                                    type="number"
                                    step={0.5}
                                    placeholder={isEn ? '2 cm lateral to navel' : '2 cm lateral pusar'}
                                    value={abdomenMm}
                                    onChange={(e) => setAbdomenMm(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                    {isEn ? 'Front Thigh (mm) *' : 'Paha Depan (Thigh) mm *'}
                                  </label>
                                  <input
                                    type="number"
                                    step={0.5}
                                    placeholder={isEn ? 'Midline of thigh' : 'Garis tengah paha'}
                                    value={thighMm}
                                    onChange={(e) => setThighMm(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                                  />
                                </div>
                              </>
                            ) : (
                              <>
                                <div>
                                  <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                    {isEn ? 'Triceps (mm) *' : 'Trisep (Triceps) mm *'}
                                  </label>
                                  <input
                                    type="number"
                                    step={0.5}
                                    placeholder={isEn ? 'Vertical back of arm' : 'Vertikal belakang lengan'}
                                    value={tricepsMm}
                                    onChange={(e) => setTricepsMm(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                    {isEn ? 'Suprailiac (mm) *' : 'Suprailiaka mm *'}
                                  </label>
                                  <input
                                    type="number"
                                    step={0.5}
                                    placeholder={isEn ? 'Diagonal above iliac crest' : 'Diagonal di atas panggul'}
                                    value={suprailiacMm}
                                    onChange={(e) => setSuprailiacMm(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                    {isEn ? 'Front Thigh (mm) *' : 'Paha Depan (Thigh) mm *'}
                                  </label>
                                  <input
                                    type="number"
                                    step={0.5}
                                    placeholder={isEn ? 'Midline of thigh' : 'Garis tengah paha'}
                                    value={thighMm}
                                    onChange={(e) => setThighMm(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                                  />
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Protocol 7-Sites */}
                      {skinfoldProtocol === 'jackson_pollock_7' && (
                        <div className="space-y-3">
                          <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                            {isEn ? '7 Complete Measurement Sites (mm):' : '7 Titik Pengukuran Lengkap (mm):'}
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <div>
                              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                                {isEn ? 'Chest (mm)*' : 'Dada (mm)*'}
                              </label>
                              <input type="number" step={0.5} value={chestMm} onChange={(e) => setChestMm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                                {isEn ? 'Midaxillary (mm)*' : 'Midaksila (mm)*'}
                              </label>
                              <input type="number" step={0.5} value={midaxillaryMm} onChange={(e) => setMidaxillaryMm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                                {isEn ? 'Triceps (mm)*' : 'Trisep (mm)*'}
                              </label>
                              <input type="number" step={0.5} value={tricepsMm} onChange={(e) => setTricepsMm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                                {isEn ? 'Subscapular (mm)*' : 'Subskapula (mm)*'}
                              </label>
                              <input type="number" step={0.5} value={subscapularMm} onChange={(e) => setSubscapularMm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                                {isEn ? 'Abdomen (mm)*' : 'Perut (mm)*'}
                              </label>
                              <input type="number" step={0.5} value={abdomenMm} onChange={(e) => setAbdomenMm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                                {isEn ? 'Suprailiac (mm)*' : 'Suprailiaka (mm)*'}
                              </label>
                              <input type="number" step={0.5} value={suprailiacMm} onChange={(e) => setSuprailiacMm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]" />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                                {isEn ? 'Thigh (mm)*' : 'Paha (mm)*'}
                              </label>
                              <input type="number" step={0.5} value={thighMm} onChange={(e) => setThighMm(e.target.value)} className="w-full px-2 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SECTION D: EXTERNAL BIA SMART SCALE (OPSIONAL) */}
              {method === 'athlete_tracking' && (
                <div className="border-t border-[#E4E8EF] dark:border-[#1E2F50] pt-4">
                  <button
                    type="button"
                    onClick={() => setShowExternalBiaSection(!showExternalBiaSection)}
                    className="w-full py-1.5 flex items-center justify-between text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                      <span>{isEn ? 'External Device / BIA Smart Scale Data (Optional)' : 'Data Perangkat Eksternal / Timbangan BIA (Opsional)'}</span>
                    </span>
                    {showExternalBiaSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showExternalBiaSection && (
                    <div className="pt-3 space-y-3 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hasExternalBia}
                          onChange={(e) => setHasExternalBia(e.target.checked)}
                          className="w-4 h-4 text-[#315B96] rounded accent-[#315B96]"
                        />
                        <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                          {isEn ? 'I have data from a BIA smart scale (InBody, Tanita, Xiaomi, Garmin, etc.)' : 'Saya memiliki data dari timbangan BIA (InBody, Tanita, Xiaomi, Garmin, dll.)'}
                        </span>
                      </label>

                      {hasExternalBia && (
                        <div className="grid sm:grid-cols-3 gap-3 pt-2">
                          <div>
                            <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-1">
                              {isEn ? 'Scale Brand / Model' : 'Merek / Model Timbangan'}
                            </label>
                            <input
                              type="text"
                              placeholder={isEn ? 'e.g. InBody Dial' : 'Misal: InBody Dial'}
                              value={biaDeviceBrand}
                              onChange={(e) => setBiaDeviceBrand(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-1">
                              {isEn ? 'Scale Body Fat (%)' : 'Lemak Tubuh Timbangan (%)'}
                            </label>
                            <input
                              type="number"
                              step={0.1}
                              placeholder={isEn ? 'e.g. 18.5' : 'Misal: 18.5'}
                              value={biaBodyFatPercent}
                              onChange={(e) => setBiaBodyFatPercent(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block mb-1">
                              {isEn ? 'Scale Muscle Mass (kg)' : 'Massa Otot Timbangan (kg)'}
                            </label>
                            <input
                              type="number"
                              step={0.1}
                              placeholder={isEn ? 'e.g. 31.2' : 'Misal: 31.2'}
                              value={biaMuscleMassKg}
                              onChange={(e) => setBiaMuscleMassKg(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Optional Notes */}
              <div>
                <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                  {isEn ? 'Measurement Session Notes (Optional):' : 'Catatan Sesi Pengukuran (Opsional):'}
                </label>
                <input
                  type="text"
                  placeholder={isEn ? 'e.g. Morning fasted measurement, week 4 of program' : 'Misal: Pengukuran pagi hari sebelum sarapan, minggu ke-4 program'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                />
              </div>

              {/* Validation Error Banner */}
              {validationError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span className="leading-relaxed">{validationError}</span>
                </div>
              )}

              {/* Action: Kalkulasi */}
              {!calculatedEntry ? (
                <button
                  type="button"
                  onClick={handleCalculate}
                  className="w-full min-h-[44px] py-3 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Activity className="w-4 h-4" />
                  <span>Jalankan Analisis Komposisi Tubuh Sekarang</span>
                </button>
              ) : (
                /* SECTION: HASIL ANALISIS LENGKAP */
                <div className="space-y-4 pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Hasil Estimasi Berhasil Dihitung</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCalculatedEntry(null)}
                      className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      Ubah Input
                    </button>
                  </div>

                  {/* Unified Top Key Metric Bar */}
                  <div className="border-y border-[#E4E8EF] dark:border-[#1E2F50] dark:bg-[#0B1426]/60 rounded-xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50]">
                    <div className="p-4 space-y-1">
                      <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
                        Estimasi Lemak Tubuh
                      </span>
                      <div className="text-2xl font-bold font-display text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                        {calculatedEntry.metrics.bodyFatPercent !== undefined
                          ? `${calculatedEntry.metrics.bodyFatPercent}%`
                          : '—'}
                      </div>
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 block truncate">
                        {calculatedEntry.metrics.bodyFatCategory || 'Pelacakan Ukuran'}
                      </span>
                    </div>

                    <div className="p-4 space-y-1">
                      <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
                        Massa Bebas Lemak (FFM)
                      </span>
                      <div className="text-2xl font-bold font-display text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                        {calculatedEntry.metrics.fatFreeMassKg !== undefined
                          ? `${calculatedEntry.metrics.fatFreeMassKg} kg`
                          : '—'}
                      </div>
                      <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                        Tulang, air, organ & otot
                      </span>
                    </div>

                    <div className="p-4 space-y-1">
                      <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
                        Perkiraan Massa Lemak
                      </span>
                      <div className="text-2xl font-bold font-display text-amber-600 dark:text-amber-400 tabular-nums">
                        {calculatedEntry.metrics.fatMassKg !== undefined
                          ? `${calculatedEntry.metrics.fatMassKg} kg`
                          : '—'}
                      </div>
                      <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                        Jaringan adiposa total
                      </span>
                    </div>

                    <div className="p-4 space-y-1">
                      <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
                        Rasio Pinggang / Tinggi
                      </span>
                      <div className="text-2xl font-bold font-display text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                        {calculatedEntry.metrics.waistToHeightRatio
                          ? calculatedEntry.metrics.waistToHeightRatio
                          : `BMI ${calculatedEntry.metrics.bmi}`}
                      </div>
                      <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block truncate">
                        {calculatedEntry.metrics.waistToHeightCategory || calculatedEntry.metrics.bmiCategory}
                      </span>
                    </div>
                  </div>

                  {calculatedEntry.metrics.bmiNote && (
                    <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                      <strong>Catatan Interpretasi BMI:</strong> {calculatedEntry.metrics.bmiNote}
                    </p>
                  )}

                  <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-1.5 text-xs">
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                      Metode & Persamaan Sains yang Digunakan:
                    </span>
                    <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      <strong>Referensi:</strong> {calculatedEntry.metrics.scientificReference}
                    </p>
                    <p className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-mono break-all">
                      {calculatedEntry.metrics.formulaDetails}
                    </p>
                  </div>

                  {calculatedEntry.metrics.fitnessInsights.length > 0 && (
                    <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-1.5 text-xs">
                      <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-1.5">
                        <Award className="w-4 h-4" />
                        <span>Wawasan Fitness Berdasarkan Target Anda:</span>
                      </span>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-[#202938] dark:text-[#E2EAF6] leading-relaxed">
                        {calculatedEntry.metrics.fitnessInsights.map((ins, iIdx) => (
                          <li key={iIdx}>{ins}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed italic">
                    “Hasil ini merupakan estimasi berdasarkan data dan metode pengukuran yang digunakan, bukan pengukuran langsung atau diagnosis medis. Akurasi dapat dipengaruhi oleh teknik pengukuran, karakteristik individu, dan keterbatasan metode.”
                  </p>

                  <button
                    type="button"
                    onClick={handleSaveToHistory}
                    className="w-full min-h-[44px] py-3 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Simpan Pengukuran ke Riwayat & Progres</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RIWAYAT & ANALISIS PROGRES */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              {history.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 text-[#2563EB] dark:text-[#60A5FA] mx-auto flex items-center justify-center">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    Belum Ada Riwayat Pengukuran
                  </h4>
                  <p className="text-xs sm:text-sm text-[#687386] dark:text-[#8FA2BE] max-w-sm mx-auto leading-relaxed">
                    Belum ada riwayat pengukuran. Simpan pengukuran pertamamu untuk mulai memantau perkembangan.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('measure')}
                    className="min-h-[42px] py-2 px-4 rounded-xl bg-[#2563EB] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] transition cursor-pointer"
                  >
                    Mulai Pengukuran Pertama
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {history.length >= 2 && (
                    <div className="space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                          Perbandingan dengan Pengukuran Sebelumnya
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                          {history[0].date} vs {history[1].date}
                        </span>
                      </div>

                      <div className="border-y border-[#E4E8EF] dark:border-[#1E2F50] dark:bg-[#0B1426]/60 rounded-xl grid grid-cols-3 divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] text-center">
                        {(() => {
                          const diff = parseFloat((history[0].weightKg - history[1].weightKg).toFixed(1));
                          return (
                            <div className="p-3">
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">Berat Badan</span>
                              <span className={`text-sm font-bold tabular-nums ${diff < 0 ? 'text-emerald-600 dark:text-emerald-400' : diff > 0 ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-gray-500 dark:text-[#8FA2BE]'}`}>
                                {diff > 0 ? `+${diff}` : diff} kg
                              </span>
                            </div>
                          );
                        })()}

                        {(() => {
                          const bf1 = history[0].metrics.bodyFatPercent;
                          const bf2 = history[1].metrics.bodyFatPercent;
                          if (bf1 !== undefined && bf2 !== undefined) {
                            const diff = parseFloat((bf1 - bf2).toFixed(1));
                            return (
                              <div className="p-3">
                                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">Lemak Tubuh</span>
                                <span className={`text-sm font-bold tabular-nums ${diff < 0 ? 'text-emerald-600 dark:text-emerald-400' : diff > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-[#8FA2BE]'}`}>
                                  {diff > 0 ? `+${diff}` : diff}%
                                </span>
                              </div>
                            );
                          }
                          return null;
                        })()}

                        {(() => {
                          const ffm1 = history[0].metrics.fatFreeMassKg;
                          const ffm2 = history[1].metrics.fatFreeMassKg;
                          if (ffm1 !== undefined && ffm2 !== undefined) {
                            const diff = parseFloat((ffm1 - ffm2).toFixed(1));
                            return (
                              <div className="p-3">
                                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">Massa Bebas Lemak</span>
                                <span className={`text-sm font-bold tabular-nums ${diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                                  {diff > 0 ? `+${diff}` : diff} kg
                                </span>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>

                      {history[0].method !== history[1].method && (
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                          Metode pengukuran berbeda ({history[0].method} vs {history[1].method}). Perbandingan antar-metode memiliki perbedaan asumsi algoritma.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Clean Hairline List of Entries */}
                  <div className="space-y-2 pt-2">
                    <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                      Daftar Catatan Pengukuran ({history.length}):
                    </span>

                    <div className="border-t border-[#E4E8EF] dark:border-[#1E2F50] divide-y divide-[#E4E8EF] dark:divide-[#1E2F50]">
                      {history.map((entry, idx) => (
                        <div
                          key={entry.id ? `${entry.id}-${idx}` : `bc-entry-${idx}`}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                                {entry.date}
                              </span>
                              <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                                · {entry.metrics.methodLabel}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                              <span>Berat: <strong className="text-[#202938] dark:text-[#F8FAFC]">{entry.weightKg} kg</strong></span>
                              {entry.metrics.bodyFatPercent !== undefined && (
                                <span>· Lemak: <strong className="text-[#202938] dark:text-[#F8FAFC]">{entry.metrics.bodyFatPercent}%</strong> ({entry.metrics.bodyFatCategory})</span>
                              )}
                              {entry.metrics.fatFreeMassKg !== undefined && (
                                <span>· FFM: <strong className="text-[#202938] dark:text-[#F8FAFC]">{entry.metrics.fatFreeMassKg} kg</strong></span>
                              )}
                              {entry.circumferences?.waistCm && (
                                <span>· Pinggang: <strong className="text-[#202938] dark:text-[#F8FAFC]">{entry.circumferences.waistCm} cm</strong></span>
                              )}
                            </div>

                            {entry.notes && (
                              <p className="text-xs text-[#687386] dark:text-[#8FA2BE] italic">
                                "{entry.notes}"
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteHistoryEntry(entry.id)}
                            className="min-h-[38px] min-w-[38px] p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition self-end sm:self-center flex items-center justify-center cursor-pointer"
                            title="Hapus catatan ini"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TENTANG METODE & SAINS */}
          {activeTab === 'about' && (
            <div className="space-y-5 text-xs sm:text-sm leading-relaxed">
              <div className="space-y-2">
                <h4 className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>Filosofi & Validitas Pengukuran StartSehat</span>
                </h4>
                <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8]">
                  StartSehat menerapkan prinsip transparansi metrologi. Kami tidak pernah menyajikan estimasi antropometri seolah-olah merupakan pengukuran sinar-X DEXA presisi mutlak atau diagnosis klinis. Setiap angka diturunkan dari persamaan ilmiah terdokumentasi dengan batas populasi yang jelas.
                </p>
              </div>

              <div className="border-t border-[#E4E8EF] dark:border-[#1E2F50] divide-y divide-[#E4E8EF] dark:divide-[#1E2F50]">
                <div className="p-4 space-y-1">
                  <span className="font-semibold text-xs sm:text-sm text-[#202938] dark:text-[#F8FAFC] block">
                    1. Rumus U.S. Navy Anthropometric (Hodgdon & Beckett, 1984)
                  </span>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    Menggunakan transformasi logaritmik selisih lingkar pinggang dan leher (serta pinggul pada wanita) terhadap tinggi badan. Memiliki korelasi tinggi (r = 0.85–0.90) dengan penimbangan hidrostatik pada populasi militer dan dewasa umum.
                  </p>
                </div>

                <div className="p-4 space-y-1">
                  <span className="font-semibold text-xs sm:text-sm text-[#202938] dark:text-[#F8FAFC] block">
                    2. Protokol Skinfold Caliper Jackson & Pollock (1978 / 1980) & Persamaan Siri (1961)
                  </span>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    Menghitung densitas tubuh (Body Density) dari jumlah lipatan kulit millimeter, kemudian mengonversinya menjadi persentase lemak dengan rumus Siri: %BF = (495 / BD) - 450. Mengeliminasi bias retensi air lingkar luar, namun memerlukan caliper standar.
                  </p>
                </div>

                <div className="p-4 space-y-1">
                  <span className="font-semibold text-xs sm:text-sm text-[#202938] dark:text-[#F8FAFC] block">
                    3. Massa Bebas Lemak (Fat-Free Mass / FFM)
                  </span>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    FFM = Berat Badan - Massa Lemak. FFM mencakup seluruh komponen non-lemak (tulang kerangka, cairan tubuh, glikogen, organ dalam, dan otot rangka). FFM bukan massa otot murni terisolasi.
                  </p>
                </div>

                <div className="p-4 space-y-1">
                  <span className="font-semibold text-xs sm:text-sm text-[#202938] dark:text-[#F8FAFC] block">
                    4. Rasio Pinggang terhadap Tinggi (Waist-to-Height Ratio - WHtR)
                  </span>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    Referensi Ashwell & Gibson (2016). Nilai optimal berada di bawah 0.50 (artinya lingkar pinggang kurang dari setengah tinggi badan), yang menjadi penanda risiko adipositas visceral independen dari massa otot.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3.5 sm:px-6 border-t border-[#E4E8EF] dark:border-[#1E2F50] dark:bg-[#0B1426]/90 rounded-b-2xl flex items-center justify-between text-xs">
          <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
            StartSehat Antropometri
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] text-[#202938] dark:text-[#E2EAF6] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] font-semibold transition cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
