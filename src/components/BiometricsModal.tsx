import React, { useState } from 'react';
import { UserProfile } from '../types';
import { StorageService } from '../services/storageService';
import {
  calculateBMI,
  calculateUSNavyBodyFat,
  ANTHROPOMETRIC_GUIDELINES,
  getAnthropometricGuideline,
  BMIResult,
  BodyFatResult,
} from '../services/biometricsService';
import {
  X,
  Scale,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Info,
  HelpCircle,
  Sparkles,
  ChevronRight,
  TrendingDown,
  Shield,
  Layers,
  Heart,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface BiometricsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateUser: (updatedUser: UserProfile) => void;
}

export const BiometricsModal: React.FC<BiometricsModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateUser,
}) => {
  const { t, language } = useLanguage();
  if (!isOpen) return null;

  const initialAssessment = user.assessment;

  // Form input states without dummy defaults
  const [heightCm, setHeightCm] = useState<string>(
    initialAssessment?.heightCm ? String(initialAssessment.heightCm) : ''
  );
  const [weightKg, setWeightKg] = useState<string>(
    initialAssessment?.weightKg ? String(initialAssessment.weightKg) : ''
  );
  const [age, setAge] = useState<string>(
    initialAssessment?.age ? String(initialAssessment.age) : ''
  );
  const [gender, setGender] = useState<'male' | 'female' | 'other'>(
    initialAssessment?.gender || 'male'
  );
  const [waistCm, setWaistCm] = useState<string>(
    initialAssessment?.waistCircumferenceCm ? String(initialAssessment.waistCircumferenceCm) : ''
  );
  const [neckCm, setNeckCm] = useState<string>(
    initialAssessment?.neckCircumferenceCm ? String(initialAssessment.neckCircumferenceCm) : ''
  );
  const [hipCm, setHipCm] = useState<string>(
    initialAssessment?.hipCircumferenceCm ? String(initialAssessment.hipCircumferenceCm) : ''
  );
  const [charGender, setCharGender] = useState<'male' | 'female' | 'neutral'>(
    initialAssessment?.characterGenderPreference || (gender === 'female' ? 'female' : 'male')
  );

  const [activeTab, setActiveTab] = useState<'overview' | 'us_navy' | 'guidelines'>('overview');
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Parse numerical values safely
  const numHeight = heightCm.trim() !== '' ? parseFloat(heightCm) : 0;
  const numWeight = weightKg.trim() !== '' ? parseFloat(weightKg) : 0;
  const numAge = age.trim() !== '' ? parseInt(age, 10) : undefined;
  const numWaist = waistCm.trim() !== '' ? parseFloat(waistCm) : 0;
  const numNeck = neckCm.trim() !== '' ? parseFloat(neckCm) : 0;
  const numHip = hipCm.trim() !== '' ? parseFloat(hipCm) : 0;

  // Real-time calculations
  const bmiResult: BMIResult = calculateBMI(numWeight, numHeight, numAge, language);
  const bodyFatResult: BodyFatResult = calculateUSNavyBodyFat({
    gender,
    heightCm: numHeight,
    waistCm: numWaist,
    neckCm: numNeck,
    hipCm: numHip,
    age: numAge,
    preferredLang: language,
  });

  const handleSave = () => {
    setValidationError(null);

    if (numHeight <= 0 && numWeight <= 0 && (!numAge || numAge <= 0)) {
      setValidationError(t('biometrics.validationError', 'Harap isi data biometrik (tinggi dan berat badan).'));
      return;
    }

    const updated = StorageService.updateAnthropometrics({
      heightCm: numHeight > 0 ? numHeight : undefined,
      weightKg: numWeight > 0 ? numWeight : undefined,
      age: numAge,
      gender,
      waistCircumferenceCm: numWaist > 0 ? numWaist : undefined,
      neckCircumferenceCm: numNeck > 0 ? numNeck : undefined,
      hipCircumferenceCm: numHip > 0 ? numHip : undefined,
      characterGenderPreference: charGender,
      bodyFatEstimatePercent: bodyFatResult.isValid ? bodyFatResult.bodyFatPercent : undefined,
    });

    if (updated) {
      onUpdateUser(updated);
      setSaveSuccessMessage(t('biometrics.saveSuccess', 'Data biometrik & estimasi body fat berhasil disimpan!'));
      setTimeout(() => {
        setSaveSuccessMessage(null);
        onClose();
      }, 1200);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] p-5 sm:p-7 max-h-[92vh] flex flex-col text-[#202938] dark:text-[#F8FAFC] transition-colors">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-4 pr-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#315B96] dark:text-[#60A5FA] mb-1">
            <Scale className="w-4 h-4" />
            <span>{t('biometrics.systemTag', 'StartSehat Anthropometric & Body Composition System')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-athletic-heading tracking-wide text-[#202938] dark:text-[#F8FAFC]">
            {t('biometrics.title', 'Biometrics Profile & Body Fat Estimation')}
          </h2>
          <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5">
            {t('biometrics.subtitle', 'Scientific evaluation: distinguishing BMI from body fat percentage without mistaking muscle mass for fat.')}
          </p>
        </div>

        {/* Tabs Bar */}
        <div className="flex border-b border-[#E4E8EF] dark:border-[#1E2F50] mb-4 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`pb-2.5 px-3 border-b-2 font-semibold transition ${
              activeTab === 'overview'
                ? 'border-[#315B96] dark:border-[#60A5FA] text-[#315B96] dark:text-[#60A5FA]'
                : 'border-transparent text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-white'
            }`}
          >
            {t('biometrics.tabOverview', 'BMI & Body Fat Summary')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('us_navy')}
            className={`pb-2.5 px-3 border-b-2 font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'us_navy'
                ? 'border-[#315B96] dark:border-[#60A5FA] text-[#315B96] dark:text-[#60A5FA]'
                : 'border-transparent text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-white'
            }`}
          >
            <span>{t('biometrics.tabUsNavy', 'Circumference Input (US Navy)')}</span>
            {bodyFatResult.isValid && (
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guidelines')}
            className={`pb-2.5 px-3 border-b-2 font-semibold transition ${
              activeTab === 'guidelines'
                ? 'border-[#315B96] dark:border-[#60A5FA] text-[#315B96] dark:text-[#60A5FA]'
                : 'border-transparent text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-white'
            }`}
          >
            {t('biometrics.tabGuidelines', 'Tape Measurement Guide')}
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* TAB 1: OVERVIEW (BMI & US NAVY COMBINED COMPARISON) */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Dual Indicators Metric Grid */}
              <div className="grid sm:grid-cols-2 gap-3">
                {/* 1. BMI Card with Strict Categorization */}
                <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] uppercase tracking-wider">
                      1. {t('biometrics.bmiTitle', 'Indeks Massa Tubuh (BMI)')}
                    </span>
                    <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {t('biometrics.ratioScreening', 'Skrining Rasio')}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl font-extrabold font-display text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                      {bmiResult.bmi || '--'}
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${bmiResult.badgeColor}`}>
                      {bmiResult.category}
                    </span>
                  </div>

                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                    {bmiResult.description}
                  </p>

                  {/* Overweight vs Obese Clarification Alert */}
                  {bmiResult.isOverweightNotObese && (
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <span>
                        <strong>{t('biometrics.clarificationTitle', 'Klarifikasi StartSehat:')}</strong> {t('biometrics.clarificationText', 'BMI 25.0–29.9 diklasifikasikan sebagai Kelebihan Berat Badan (Overweight), bukan Obesitas. BMI tidak dapat membedakan massa otot dari lemak.')}
                      </span>
                    </div>
                  )}

                  {bmiResult.isPediatric && (
                    <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-300">
                      ⚠️ <strong>{t('biometrics.pediatricAlert', 'Skrining Usia Muda:')}</strong> {t('biometrics.pediatricNote', 'Pengguna di bawah 18 tahun tidak dinilai dengan kategori dewasa secara langsung.')}
                    </div>
                  )}
                </div>

                {/* 2. Body Fat Percentage Card (US Navy) */}
                <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] uppercase tracking-wider">
                      2. {t('biometrics.bodyFatTitle', 'Estimasi Lemak Tubuh (Body Fat)')}
                    </span>
                    <span className="text-xs text-[#315B96] dark:text-[#60A5FA] font-medium">
                      US Navy Method
                    </span>
                  </div>

                  {bodyFatResult.isValid ? (
                    <>
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-3xl font-extrabold font-display text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                          {bodyFatResult.bodyFatPercent}%
                        </span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded ${bodyFatResult.categoryColor}`}>
                          {bodyFatResult.category}
                        </span>
                      </div>

                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {bodyFatResult.explanation}
                      </p>

                      <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-between text-xs">
                        <span className="text-[#687386] dark:text-[#B0C0D8]">{t('biometrics.whtrLabel', 'Rasio Pinggang-Tinggi (WHtR):')}</span>
                        <span className={`font-semibold tabular-nums ${bodyFatResult.whtrColor}`}>
                          {bodyFatResult.waistToHeightRatio} ({bodyFatResult.whtrCategory})
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2 py-2">
                      <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                        {bodyFatResult.errorReason || t('biometrics.circumferenceIncomplete', 'Data pengukuran lingkar belum lengkap.')}
                      </p>
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {t('biometrics.bmiAloneInsufficient', 'BMI saja tidak cukup untuk mengetahui persentase lemak tubuh. Lengkapi lingkar pinggang & leher untuk estimasi US Navy.')}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('us_navy')}
                        className="w-full py-2 px-3 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition"
                      >
                        {t('biometrics.fillCircumference', 'Isi Pengukuran Lingkar Tubuh')}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Scientific Disclaimer & Transparency Box */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] text-xs space-y-1.5">
                <span className="font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>{t('biometrics.principlesTitle', 'Prinsip Interpretasi Tanpa Prasangka StartSehat:')}</span>
                </span>
                <ul className="list-disc pl-4 space-y-1 text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                  <li>
                    <strong>{t('biometrics.principle1Title', 'Bukan Diagnosis Medis:')}</strong> {t('biometrics.principle1Desc', 'Seluruh indikator ini adalah alat skrining antropometri dan estimasi kebugaran umum, bukan pengganti pemeriksaan laboratorium klinis (DEXA scan, hydrostatic weighing, atau lipid panel).')}
                  </li>
                  <li>
                    <strong>{t('biometrics.principle2Title', 'Massa Otot vs Lemak:')}</strong> {t('biometrics.principle2Desc', 'Individu yang telah rutin latihan beban atau calisthenics memiliki densitas otot yang lebih padat dari lemak, sehingga BMI dapat menunjukkan angka tinggi meski persentase lemak tubuhnya ideal.')}
                  </li>
                  <li>
                    <strong>{t('biometrics.principle3Title', 'Jangan Menghakimi Bentuk Badan:')}</strong> {t('biometrics.principle3Desc', 'StartSehat tidak mengarang data atau memvonis kesehatan semata-mata dari angka timbangan.')}
                  </li>
                </ul>
              </div>

              {/* Validation error banner */}
              {validationError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Quick Biometrics Inputs Form */}
              <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-3">
                <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                  {t('biometrics.updateBaseParams', 'Perbarui Parameter Dasar:')}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                      {t('biometrics.heightLabel', 'Tinggi Badan (cm)')}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={heightCm}
                      onChange={(e) => {
                        setHeightCm(e.target.value);
                        setValidationError(null);
                      }}
                      placeholder={t('common.heightPlaceholder', 'Tinggi badan (cm)')}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                      {t('biometrics.weightLabel', 'Berat Badan (kg)')}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={weightKg}
                      onChange={(e) => {
                        setWeightKg(e.target.value);
                        setValidationError(null);
                      }}
                      placeholder={t('common.weightPlaceholder', 'Berat badan (kg)')}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                      {t('biometrics.ageLabel', 'Usia (Tahun)')}
                    </label>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => {
                        setAge(e.target.value);
                        setValidationError(null);
                      }}
                      placeholder={t('common.agePlaceholder', 'Masukkan umur')}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                      {t('biometrics.genderLabel', 'Jenis Kelamin Fisiologis')}
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                    >
                      <option value="male">{t('common.male', 'Pria')}</option>
                      <option value="female">{t('common.female', 'Wanita')}</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: US NAVY CIRCUMFERENCES DETAILED INPUT */}
          {activeTab === 'us_navy' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border border-[#E4E8EF] dark:border-[#3B82F6]/35 text-xs space-y-1">
                <span className="font-bold text-[#315B96] dark:text-[#60A5FA] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  <span>{t('biometrics.protocolTitle', 'Protokol Pengukuran Lingkar Pita US Navy:')}</span>
                </span>
                <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                  {t('biometrics.protocolDesc', 'Metode US Navy menggunakan lingkar pinggang, leher, dan pinggul (untuk wanita) dengan tingkat korelasi tinggi terhadap estimasi persentase lemak tubuh tanpa bergantung pada timbangan berat badan semata.')}
                </p>
              </div>

              {/* Form Inputs */}
              <div className="space-y-3">
                {/* Waist Circumference */}
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC]">
                      {t('biometrics.waistCircumferenceLabel', 'Lingkar Pinggang (cm) *')}
                    </label>
                    <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {t('biometrics.waistNote', 'Wajib (Setinggi pusar, rileks)')}
                    </span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={waistCm}
                    onChange={(e) => setWaistCm(e.target.value)}
                    placeholder={t('common.enterSizeCm', 'Masukkan ukuran dalam cm')}
                    className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {getAnthropometricGuideline('waist', language).instruction}
                  </p>
                </div>

                {/* Neck Circumference */}
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC]">
                      {t('biometrics.neckCircumferenceLabel', 'Lingkar Leher (cm) *')}
                    </label>
                    <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {t('biometrics.neckNote', 'Wajib (Tepat di bawah jakun)')}
                    </span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={neckCm}
                    onChange={(e) => setNeckCm(e.target.value)}
                    placeholder={t('common.enterSizeCm', 'Masukkan ukuran dalam cm')}
                    className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {getAnthropometricGuideline('neck', language).instruction}
                  </p>
                </div>

                {/* Hip Circumference (Only required for female) */}
                {gender === 'female' && (
                  <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC]">
                        {t('biometrics.hipCircumferenceLabel', 'Lingkar Pinggul / Hips (cm) *')}
                      </label>
                      <span className="text-xs text-[#EC4899] font-medium">
                        {t('biometrics.hipNoteFemale', 'Wajib untuk rumus wanita')}
                      </span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      value={hipCm}
                      onChange={(e) => setHipCm(e.target.value)}
                      placeholder={t('common.enterSizeCm', 'Masukkan ukuran dalam cm')}
                      className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                    />
                    <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {getAnthropometricGuideline('hip', language).instruction}
                    </p>
                  </div>
                )}
              </div>

              {/* Real-time Calculation Result Box */}
              {bodyFatResult.isValid ? (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{t('biometrics.verifiedResultTitle', 'Hasil Estimasi Body Fat Terverifikasi:')}</span>
                    </span>
                    <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                      {bodyFatResult.bodyFatPercent}%
                    </span>
                  </div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
                    {bodyFatResult.explanation}
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{bodyFatResult.errorReason || t('biometrics.fillAllCircumferenceInputs', 'Isi seluruh kolom pengukuran lingkar tubuh di atas.')}</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: GUIDELINES ACCORDION */}
          {activeTab === 'guidelines' && (
            <div className="space-y-3">
              {['waist', 'neck', 'hip', 'chest', 'biceps', 'thigh', 'calf'].map((key) => {
                const guide = getAnthropometricGuideline(key, language);
                return (
                  <div
                    key={key}
                    className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#202938] dark:text-[#F8FAFC]">
                        {guide.name}
                      </span>
                      <span className="text-xs text-[#315B96] dark:text-[#60A5FA]">
                        {guide.landmark}
                      </span>
                    </div>
                    <p className="text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                      {guide.instruction}
                    </p>
                    <div className="pt-1.5 border-t border-[#E4E8EF] dark:border-[#1E2F50] text-xs text-[#315B96] dark:text-[#60A5FA]">
                      💡 <strong>{t('biometrics.accuracyTips', 'Tips Akurasi:')}</strong> {guide.tips}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-3 mt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex flex-wrap items-center justify-between gap-3">
          {saveSuccessMessage ? (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{saveSuccessMessage}</span>
            </span>
          ) : (
            <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
              {t('biometrics.savedLocally', 'Tersimpan aman di profil lokal browser Anda.')}
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-xs font-medium text-[#202938] dark:text-[#E2EAF6] transition"
            >
              {t('common.close', 'Tutup')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{t('biometrics.saveButton', 'Simpan Profil Biometrik')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
