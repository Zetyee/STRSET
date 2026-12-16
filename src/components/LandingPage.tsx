import React, { useMemo } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { getHypertrophyCatalog } from '../services/programEngine';
import { StorageService } from '../services/storageService';
import { WorkoutSplitType } from '../types';
import {
  Sparkles,
  Dumbbell,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Clock,
  HelpCircle,
  PlayCircle,
  Activity,
  Layers,
  TrendingUp,
  Target,
  Cpu,
  Crown,
  Check,
} from 'lucide-react';
import { PremiumPromoBadge } from './PremiumPromoBadge';

interface LandingPageProps {
  hasCompletedAssessment: boolean;
  activeProgramId?: string;
  onStartOnboarding: () => void;
  onGoToWorkout: () => void;
  onOpenTestingGuide: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  hasCompletedAssessment,
  activeProgramId,
  onStartOnboarding,
  onGoToWorkout,
  onOpenTestingGuide,
}) => {
  const { t, language } = useLanguage();

  const currentUser = StorageService.getCurrentUser();

  const catalogSplits = useMemo(() => {
    return getHypertrophyCatalog(currentUser?.assessment, language);
  }, [currentUser?.assessment, language]);

  const handleSelectSplit = (programId: string, splitType?: WorkoutSplitType) => {
    if (!hasCompletedAssessment) {
      onStartOnboarding();
      return;
    }
    StorageService.switchProgram(programId, splitType);
    onGoToWorkout();
  };

  return (
    <div className="space-y-12 sm:space-y-16 md:space-y-20 py-6 sm:py-10 md:py-14">
      {/* HERO SECTION */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] mb-4">
          StartSehat · {t('landing.badge', 'StartSehat Personal Coaching')}
        </p>

        <h1 className="font-sport text-3xl sm:text-5xl lg:text-6xl font-black italic tracking-tighter text-[#111827] dark:text-[#F8FAFC] leading-[1.02] sm:leading-[0.98] uppercase">
          {t('landing.hero1', 'STOP GUESSING.')} <br className="hidden sm:inline" />
          <span className="text-[#2563EB] dark:text-[#60A5FA]">{t('landing.hero2', 'START MOVING.')}</span>
        </h1>

        <p className="mt-4 sm:mt-5 text-sm sm:text-base md:text-lg text-[#687386] dark:text-[#B0C0D8] max-w-2xl mx-auto leading-relaxed font-sans">
          {t(
            'landing.heroSubtitle',
            'Platform AI personal workout coach berbasis sains untuk pembentukan otot (hypertrophy) terstruktur. Disesuaikan dengan kapasitas fisik, alat latihan nyata, dan ketersediaan waktu Anda.'
          )}
        </p>

        {/* Action Buttons */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
          {!hasCompletedAssessment ? (
            <button
              onClick={onStartOnboarding}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-sm font-semibold transition shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_8px_22px_-6px_rgba(37,99,235,0.55)] flex items-center justify-center gap-2 group font-sans"
            >
              <span>{t('landing.startAssessment', 'Mulai Konsultasi & Personalisasi')}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          ) : (
            <button
              onClick={onGoToWorkout}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-sm font-semibold transition shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_8px_22px_-6px_rgba(37,99,235,0.55)] flex items-center justify-center gap-2 group font-sans"
            >
              <PlayCircle className="w-4 h-4 text-white" />
              <span>{t('landing.startWorkoutNow', 'Mulai Latihan Hari Ini')}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          )}
        </div>

        {/* Trust Badges */}
        <div className="mt-12 pt-8 border-t border-[#E4E8EF] dark:border-[#1D2D4C] flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs text-[#687386] dark:text-[#B0C0D8]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{t('landing.trust1', 'Algoritma Ramah Sendi & Biomekanika Aman')}</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{t('landing.trust2', 'Opsi Bodyweight, Dumbbell & Gym Komprehensif')}</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{t('landing.trust3', 'Data Aman Tersimpan Lokal di Browser')}</span>
          </div>
        </div>
      </section>

      {/* PROMO UJI COBA GRATIS STARTSET PREMIUM */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <PremiumPromoBadge
          variant="banner"
          showFeaturesList
        />
      </section>

      {/* PENGENALAN WEBSITE & NILAI UTAMA STARTSET */}
      <section id="about-startset" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20">
        <div className="p-6 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_32px_-12px_rgba(2,6,23,0.75)]">
          {/* Header intro */}
          <div className="max-w-3xl mb-8 sm:mb-10">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] mb-2.5">
              <Cpu className="w-3.5 h-3.5" />
              <span>{t('landing.introKicker', 'AI Personal Workout Coach')}</span>
            </p>
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold text-[#111827] dark:text-[#F8FAFC] font-display tracking-tight leading-tight">
              {t(
                'landing.introTitle',
                'Pelatih Pribadi AI untuk Pembentukan Otot & Hypertrophy Terstruktur'
              )}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
              {t(
                'landing.introP1',
                'StartSehat adalah platform AI personal workout coach yang berfokus pada hypertrophy (pembentukan dan penguatan otot). Kami menggantikan kebingungan memilih latihan acak di gym atau rumah dengan kurikulum ilmiah yang menghitung volume, frekuensi, dan progressive overload sesuai data tubuh Anda.'
              )}
            </p>
            <p className="mt-2.5 text-sm sm:text-base text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
              {t(
                'landing.introP2',
                'Filosofi kami berakar pada dua prinsip: START (titik awal yang terukur dan realistis dari Day 1 Assessment) serta SET (set demi set latihan dengan beban, repetisi, dan istirahat terpandu). Konsistensi dan adaptasi bertahap mengalahkan latihan ekstrem tanpa arah.'
              )}
            </p>
          </div>

          {/* 3 Core Pillars (Clean Hairline-Separated Columns) */}
          <div className="grid md:grid-cols-3 gap-6 md:gap-8 pt-8 border-t border-[#E4E8EF] dark:border-[#223457] mb-8">
            {/* Pillar 1: 5 Hypertrophy Splits */}
            <div>
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-[#163063] dark:border dark:border-[#3B82F6]/30 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center mb-3.5">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] mb-2">
                {t('landing.introPillar1Title', '5 Pilihan Workout Split Hypertrophy')}
              </h3>
              <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {t(
                  'landing.introPillar1Desc',
                  'Katalog dan konsultasi disinkronkan secara presisi: Full Body (3 hari), Upper/Lower (4 hari), Body Part (5 hari), Push/Pull/Legs (6 hari), atau AI Recommended dinamis.'
                )}
              </p>
            </div>

            {/* Pillar 2: Progressive Overload */}
            <div>
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 dark:border dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3.5">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] mb-2">
                {t('landing.introPillar2Title', 'Progressive Overload Berbasis Data')}
              </h3>
              <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {t(
                  'landing.introPillar2Desc',
                  'Pencatatan repetisi aktual, rekomendasi kenaikan beban dumbbell/mesin, dan evaluasi mingguan otomatis untuk memastikan pertumbuhan otot tanpa plateau.'
                )}
              </p>
            </div>

            {/* Pillar 3: Joint-Safe Biomechanics */}
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/30 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center mb-3.5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] mb-2">
                {t('landing.introPillar3Title', 'Biomekanika & Keamanan Sendi')}
              </h3>
              <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {t(
                  'landing.introPillar3Desc',
                  'Filter sensitivitas lutut, bahu, dan pinggang. AI menggantikan gerakan berisiko tinggi dengan variasi aman tanpa mengurangi rangsangan hipertrofi.'
                )}
              </p>
            </div>
          </div>

          {/* Interactive CTAs in Introduction */}
          <div className="pt-6 border-t border-[#E4E8EF] dark:border-[#223457] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#687386] dark:text-[#B0C0D8]">
              <Target className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>{t('landing.introFooterNote', 'Konsultasi hanya 2 menit · Tersedia opsi Rumah (Dumbbell) & Full Gym')}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <button
                onClick={onStartOnboarding}
                className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-2 shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_6px_18px_-6px_rgba(37,99,235,0.5)]"
              >
                <span>{t('landing.introCtaConsultation', 'Mulai Konsultasi & Personalisasi AI')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <a
                href="#curriculum-catalog"
                className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-medium transition flex items-center justify-center gap-1.5"
              >
                <span>{t('landing.introCtaSplits', 'Jelajahi 5 Pilihan Split')}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 4 CORE ADVANTAGES */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] mb-2">
            {t('landing.benefitsBadge', 'StartSehat Benefits')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-display tracking-tight">
            {t('landing.whyTitle', 'Mengapa Memilih StartSehat?')}
          </h2>
          <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mt-2 max-w-lg mx-auto">
            {t('landing.whySubtitle', 'Stop guessing. Arah latihan jelas, volume terhitung ilmiah, dan panduan set-by-set yang terukur.')}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: t('landing.adv1Title', 'Arah Jelas: Stop Guessing'),
              desc: t('landing.adv1Desc', 'Bukan tebakan acak. Profil Anda dicocokkan dengan biomekanika, kapasitas fisik, dan waktu pemulihan terukur.'),
              icon: Layers,
            },
            {
              title: t('landing.adv2Title', 'Ramah Sendi & Tanpa Hentakan'),
              desc: t('landing.adv2Desc', 'Memiliki keluhan lutut atau pinggang? StartSehat menyediakan alternatif gerakan tanpa beban kompresi berbahaya.'),
              icon: ShieldCheck,
            },
            {
              title: t('landing.adv3Title', 'Split Fleksibel (3–6 Hari)'),
              desc: t('landing.adv3Desc', 'Sesuaikan dengan jadwal dan recovery. Dari Full Body 3 hari hingga Push/Pull/Legs 6 hari.'),
              icon: Clock,
            },
            {
              title: t('landing.adv4Title', 'Interactive Checklist & Rest Timer'),
              desc: t('landing.adv4Desc', 'Panduan set-demi-set dengan countdown waktu istirahat otomatis dan petunjuk posisi sendi yang presisi.'),
              icon: Activity,
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] hover:border-[#2563EB]/40 dark:hover:border-[#3B82F6]/50 transition-colors shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/30 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#202938] dark:text-[#F8FAFC] mb-2">{item.title}</h3>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PROGRAM CATALOGUE PREVIEW — 5 HYPERTROPHY SPLITS */}
      <section id="curriculum-catalog" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] mb-2">
              {t('landing.catalogBadge', 'Curriculum Catalog')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-display tracking-tight">
              {t('landing.catalogTitle', '5 Workout Split StartSehat untuk Hypertrophy')}
            </h2>
            <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] mt-1.5 max-w-2xl">
              {t(
                'landing.catalogSubtitle',
                'Disinkronkan dengan 5 pilihan split pada Konsultasi & Personalisasi: Full Body, Upper/Lower, Body Part Split, Push/Pull/Legs (PPL), dan rekomendasi dinamis AI.'
              )}
            </p>
          </div>
          {!hasCompletedAssessment ? (
            <button
              onClick={onStartOnboarding}
              className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] flex items-center gap-1.5 transition-colors shrink-0"
            >
              <span>{t('landing.catalogFind', 'Tentukan Split Optimal dengan Konsultasi')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onGoToWorkout}
              className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] flex items-center gap-1.5 transition-colors shrink-0"
            >
              <span>{t('landing.catalogOpenMine', 'Buka Program Aktif Saya')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {catalogSplits.map((item) => {
            const isActive = activeProgramId === item.programId;
            return (
              <div
                key={item.id}
                className={`p-6 rounded-2xl bg-white dark:bg-[#111D35] border transition-all shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] flex flex-col justify-between relative ${
                  item.isAiRecommended
                    ? 'border-[#2563EB] dark:border-[#3B82F6]/70 ring-1 ring-[#2563EB]/40 dark:ring-[#3B82F6]/30 bg-gradient-to-b from-blue-50/40 to-transparent dark:from-[#163063]/55 dark:via-[#111D35] dark:to-[#111D35]'
                    : isActive
                    ? 'border-emerald-500 dark:border-emerald-400/70 ring-1 ring-emerald-500/40'
                    : 'border-[#E4E8EF] dark:border-[#223457] hover:border-[#2563EB]/50 dark:hover:border-[#3B82F6]/50'
                }`}
              >
                <div>
                  {/* Top Status & Frequency */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`text-xs font-semibold ${
                        isActive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : item.isAiRecommended
                          ? 'inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'text-[#2563EB] dark:text-[#60A5FA]'
                      }`}
                    >
                      {item.isAiRecommended && !isActive && <Sparkles className="w-3.5 h-3.5" />}
                      {isActive
                        ? t('landing.activeBadge', 'Program Aktif Anda')
                        : item.isAiRecommended
                        ? `${item.badge} · ${t('landing.aiPick', 'AI Pick')}`
                        : item.badge}
                    </span>

                    <span className="text-xs text-[#687386] dark:text-[#B0C0D8] font-medium tabular-nums shrink-0">
                      {item.recommendedDaysPerWeek} {t('common.daysPerWeek', 'days / week')}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#202938] dark:text-[#F8FAFC] font-display">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-1.5 leading-relaxed">
                    {item.subtitle}
                  </p>

                  {/* Schedule Preview */}
                  {item.schedulePreview && item.schedulePreview.length > 0 && (
                    <div className="mt-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#223457]">
                      <p className="text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] mb-1.5">
                        {t('landing.schedulePreview', 'Jadwal Hari Latihan')}
                      </p>
                      <p className="text-xs text-slate-700 dark:text-[#E2EAF6] leading-relaxed">
                        {item.schedulePreview.map((dayItem, dIdx) => (
                          <React.Fragment key={dIdx}>
                            {dIdx > 0 && <span className="text-slate-300 dark:text-[#4E648A] mx-1.5">·</span>}
                            <span className={dayItem.isRestDay ? 'text-slate-400 dark:text-[#8FA2BE]' : 'font-medium'}>
                              {dayItem.title}
                            </span>
                          </React.Fragment>
                        ))}
                      </p>
                    </div>
                  )}

                  {/* Meta Stats */}
                  <div className="my-4 pt-3 border-t border-[#E4E8EF] dark:border-[#223457] space-y-1.5 text-xs text-[#687386] dark:text-[#B0C0D8]">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                      <span>{item.durationLabel}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Dumbbell className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                      <span>{item.levelLabel}</span>
                    </div>
                  </div>
                </div>

                {/* Card Action */}
                {!hasCompletedAssessment ? (
                  <button
                    onClick={onStartOnboarding}
                    className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#2563EB] hover:text-white dark:hover:bg-[#2563EB] dark:hover:text-white text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold transition border border-[#E4E8EF] dark:border-[#24385E] hover:border-[#2563EB] flex items-center justify-center gap-1.5 mt-2"
                  >
                    <span>{t('landing.selectProgram', 'Pilih Split Ini')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={() => handleSelectSplit(item.programId, item.splitType)}
                    className={`w-full min-h-[44px] py-2.5 rounded-xl text-xs font-semibold transition border flex items-center justify-center gap-1.5 mt-2 ${
                      isActive
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                        : item.isAiRecommended
                        ? 'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white border-[#2563EB]'
                        : 'bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#2563EB] hover:text-white text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#24385E]'
                    }`}
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>
                      {isActive
                        ? t('landing.openTodayWorkout', 'Buka Latihan Hari Ini')
                        : t('landing.applyThisSplit', 'Terapkan Split Ini')}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-display">
            {t('landing.faqTitle', 'Pertanyaan Umum (FAQ)')}
          </h2>
          <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] mt-1">
            {t('landing.faqSubtitle', 'Informasi seputar cara kerja AI coach dan personalisasi StartSehat.')}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] divide-y divide-[#E4E8EF] dark:divide-[#223457] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]">
          {[
            {
              q: t('landing.faq1Q', 'Saya belum pernah latihan angkat beban, apakah StartSehat aman untuk saya?'),
              a: t('landing.faq1A', 'Sangat aman. Algoritma kami memulai dari Day 1 Assessment untuk menentukan batas beban awal, mengajarkan teknik dasar tanpa risiko cedera sendi.'),
            },
            {
              q: t('landing.faq2Q', 'Apakah saya wajib memiliki peralatan gym lengkap?'),
              a: t('landing.faq2A', 'Tidak. Anda bisa memilih mode Rumah dengan Dumbbell saja, Bodyweight, atau Full Commercial Gym. AI akan mengadaptasi seluruh gerakan sesuai alat yang Anda centang.'),
            },
            {
              q: t('landing.faq3Q', 'Bagaimana jika saya memiliki keluhan sendi (lutut/pinggang/bahu)?'),
              a: t('landing.faq3A', 'Pilih riwayat sensitivitas saat konsultasi. StartSehat secara otomatis memfilter latihan yang memberikan stres kompresi berlebih dan menggantinya dengan variasi joint-friendly.'),
            },
            {
              q: t('landing.faq4Q', 'Bagaimana AI Recommended menentukan split terbaik?'),
              a: t('landing.faq4A', 'AI menganalisis ketersediaan hari mingguan Anda, pengalaman latihan, kapasitas pemulihan, dan target otot untuk memilih antara Full Body (3 hari), Upper/Lower (4 hari), Body Part (5 hari), atau PPL (6 hari).'),
            },
          ].map((faq, i) => (
            <div key={i} className="p-5 sm:px-6 space-y-1.5">
              <h3 className="text-sm font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                <span>{faq.q}</span>
              </h3>
              <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] leading-relaxed pl-6">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* BOTTOM CTA BANNER */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-10 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_32px_-12px_rgba(2,6,23,0.75)] text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] mb-3">
            StartSehat · {t('brand.by', 'Personal Coaching')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-display max-w-lg mx-auto">
            {t('landing.readyTitle', 'Siap Memulai Transformasi Otot Anda Bersama StartSehat?')}
          </h2>
          <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] max-w-md mx-auto mt-2 mb-6 leading-relaxed">
            {t('landing.readySubtitle', 'Stop Guessing. Start Moving. Cukup 2 menit konsultasi untuk mendapatkan kurikulum hypertrophy yang terbukti dan aman.')}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {!hasCompletedAssessment ? (
              <button
                onClick={onStartOnboarding}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_8px_22px_-6px_rgba(37,99,235,0.55)] flex items-center justify-center gap-2 group"
              >
                <span>{t('landing.startAssessment', 'Mulai Konsultasi & Personalisasi')}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            ) : (
              <button
                onClick={onGoToWorkout}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_8px_22px_-6px_rgba(37,99,235,0.55)] flex items-center justify-center gap-2 group"
              >
                <PlayCircle className="w-3.5 h-3.5 text-white" />
                <span>{t('landing.startWorkoutNow', 'Mulai Latihan Hari Ini')}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            )}
            <button
              onClick={onOpenTestingGuide}
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-medium transition"
            >
              {t('nav.testingGuide', 'Panduan Pengujian')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
