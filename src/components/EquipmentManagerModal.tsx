import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Dumbbell,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  AdaptiveProgramProposal,
  ResistanceBandLevel,
  UserAssessment,
  UserEquipmentInventory,
  UserProfile,
  WorkoutProgram,
} from '../types';
import {
  buildAdaptiveProgramProposal,
  diffEquipmentInventory,
  extractEquipmentInventoryFromProfile,
  validateEquipmentInventory,
} from '../services/equipmentAdaptationService';
import { StorageService } from '../services/storageService';
import { saveUserProfileToFirestoreStrict } from '../services/firebase';
import { useLanguage } from '../i18n/LanguageContext';

interface EquipmentManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  baseProgram: WorkoutProgram;
  onUpdateUser: (user: UserProfile) => void;
  onProposalReady?: (proposal: AdaptiveProgramProposal, updatedUser: UserProfile) => void;
}

export const EquipmentManagerModal: React.FC<EquipmentManagerModalProps> = ({
  isOpen,
  onClose,
  user,
  baseProgram,
  onUpdateUser,
  onProposalReady,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [inventory, setInventory] = useState<UserEquipmentInventory>(() =>
    extractEquipmentInventoryFromProfile(user)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const loaded = extractEquipmentInventoryFromProfile(user);
    setInventory(loaded);
    setErrorMsg(null);
  }, [isOpen, user]);

  if (!isOpen) return null;

  const toggleBandLevel = (level: ResistanceBandLevel) => {
    setInventory((prev) => {
      const current = prev.resistanceBands.levels || [];
      const exists = current.includes(level);
      const next = exists ? current.filter((l) => l !== level) : [...current, level];
      return {
        ...prev,
        resistanceBands: {
          ...prev.resistanceBands,
          levels: next.length > 0 ? next : [level],
        },
      };
    });
  };

  const handleEnvironmentChange = (env: 'home' | 'gym') => {
    setInventory((prev) => {
      if (env === 'gym') {
        return {
          ...prev,
          environment: 'gym',
          dumbbells: { ...prev.dumbbells, hasDumbbells: true },
          barbell: { ...prev.barbell, hasBarbell: true, barWeightKg: prev.barbell.barWeightKg || 20, maxTotalWeightKg: Math.max(prev.barbell.maxTotalWeightKg || 60, 120) },
          bench: { hasBench: true, benchType: 'adjustable_incline' },
          pullUpBar: { ...prev.pullUpBar, hasPullUpBar: true },
          hasCableMachine: true,
          hasGymMachine: true,
        };
      }
      return {
        ...prev,
        environment: 'home',
        hasCableMachine: false,
        hasGymMachine: false,
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg(null);

    const normalizedInventory: UserEquipmentInventory = {
      ...inventory,
      updatedAt: new Date().toISOString(),
    };

    const validation = validateEquipmentInventory(normalizedInventory, language);
    if (!validation.isValid) {
      setErrorMsg(validation.error);
      return;
    }

    setIsSaving(true);
    try {
      const previousInventory = extractEquipmentInventoryFromProfile(
        user,
        user.appliedProgramEquipmentOverride || user.assessment
      );
      const prevAssessmentSnapshot = JSON.parse(
        JSON.stringify(user.appliedProgramEquipmentOverride || user.assessment || {})
      ) as UserAssessment;

      const diff = diffEquipmentInventory(previousInventory, normalizedInventory, language);
      const shouldProposeAdaptation =
        diff.hasMeaningfulChange &&
        (diff.addedTools.length > 0 ||
          diff.removedTools.length > 0 ||
          normalizedInventory.environment !== previousInventory.environment);

      const proposal = shouldProposeAdaptation
        ? buildAdaptiveProgramProposal({
            user,
            baseProgram,
            previousInventory,
            nextInventory: normalizedInventory,
            language,
          })
        : undefined;

      const updatedUser = StorageService.saveEquipmentInventory(normalizedInventory, {
        proposal,
        previousAssessmentSnapshot: prevAssessmentSnapshot,
      });

      if (!updatedUser) {
        setErrorMsg(
          isEn
            ? 'Failed to save equipment preferences locally.'
            : 'Gagal menyimpan konfigurasi peralatan ke penyimpanan lokal.'
        );
        return;
      }

      if (!updatedUser.isGuest && !updatedUser.id.startsWith('demo-')) {
        try {
          await saveUserProfileToFirestoreStrict(updatedUser);
        } catch (err) {
          console.warn('[EquipmentManagerModal] Firestore sync deferred:', err);
        }
      }

      onUpdateUser(updatedUser);
      onClose();

      if (proposal && onProposalReady) {
        onProposalReady(proposal, updatedUser);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-4 sm:px-6 border-b border-[#E4E8EF] dark:border-[#1E2F50] bg-[#F8FAFC] dark:bg-[#0B1426] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] border border-[#315B96]/25 dark:border-[#3B82F6]/35 text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#202938] dark:text-[#F8FAFC]">
                {isEn ? 'Manage Training Equipment' : 'Kelola Peralatan Latihan'}
              </h2>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                {isEn
                  ? 'Add, edit, or remove your equipment anytime without retaking Day 1 Assessment or resetting progress.'
                  : 'Tambah, ubah, atau hapus peralatan latihan kapan saja tanpa mengulang Assessment Day 1 dan tanpa mereset progres.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-white hover:bg-[#E4E8EF]/60 dark:hover:bg-[#152340] transition shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Guarantee Notice */}
          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-2.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-emerald-900 dark:text-emerald-200 leading-relaxed">
              {isEn
                ? 'Your streak, completed workouts, Day 1 baseline, Capability Registry, and Progressive Overload logs stay 100% intact. Any workout schedule changes require your explicit confirmation first.'
                : 'Streak, riwayat latihan, baseline Assessment Day 1, Capability Registry, dan riwayat Progressive Overload tetap tersimpan utuh. Perubahan program latihan akan ditawarkan terlebih dahulu untuk dikonfirmasi.'}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Training Environment Switch */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-[#687386] dark:text-[#B0C0D8] block">
              {isEn ? 'Training Location' : 'Lokasi & Akses Latihan'}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleEnvironmentChange('home')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  inventory.environment === 'home'
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-white'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#1E2F50] text-[#687386] dark:text-[#B0C0D8]'
                }`}
              >
                <span className="text-xs font-bold block">
                  {isEn ? 'Home / Bodyweight Setup' : 'Rumah / Tanpa Akses Gym'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleEnvironmentChange('gym')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  inventory.environment === 'gym'
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-white'
                    : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#1E2F50] text-[#687386] dark:text-[#B0C0D8]'
                }`}
              >
                <span className="text-xs font-bold block">
                  {isEn ? 'Commercial / Full Gym' : 'Akses Gym Lengkap'}
                </span>
              </button>
            </div>
          </div>

          {/* 1. DUMBBELLS */}
          <div className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-[#F8FAFC] dark:bg-[#0B1426] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Dumbbell className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                <div>
                  <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                    Dumbbell
                  </span>
                  {inventory.dumbbells.hasDumbbells && (
                    <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {isEn ? 'Single or pair, fixed or adjustable load range' : 'Tunggal atau sepasang, fixed atau adjustable (kg)'}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setInventory((prev) => ({
                    ...prev,
                    dumbbells: { ...prev.dumbbells, hasDumbbells: !prev.dumbbells.hasDumbbells },
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  inventory.dumbbells.hasDumbbells
                    ? 'bg-[#315B96] dark:bg-[#2563EB] border-[#315B96] dark:border-[#3B82F6] text-white'
                    : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8]'
                }`}
              >
                {inventory.dumbbells.hasDumbbells
                  ? isEn ? 'Owned ✓' : 'Dimiliki ✓'
                  : isEn ? '+ Add' : '+ Tambah'}
              </button>
            </div>

            {inventory.dumbbells.hasDumbbells && (
              <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] block mb-1">
                      {isEn ? 'Quantity Setup' : 'Jumlah Kepemilikan'}
                    </label>
                    <select
                      value={inventory.dumbbells.quantityMode || 'pair'}
                      onChange={(e) =>
                        setInventory((prev) => ({
                          ...prev,
                          dumbbells: {
                            ...prev.dumbbells,
                            quantityMode: e.target.value as 'single' | 'pair',
                          },
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#202938] dark:text-white text-xs"
                    >
                      <option value="pair">{isEn ? 'Pair (Left & Right)' : 'Sepasang (Kiri & Kanan)'}</option>
                      <option value="single">{isEn ? 'Single Dumbbell' : 'Tunggal (1 Buah)'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] block mb-1">
                      {isEn ? 'Dumbbell Type' : 'Tipe Dumbbell'}
                    </label>
                    <select
                      value={inventory.dumbbells.dumbbellType}
                      onChange={(e) =>
                        setInventory((prev) => ({
                          ...prev,
                          dumbbells: {
                            ...prev.dumbbells,
                            dumbbellType: e.target.value as 'fixed' | 'adjustable',
                          },
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#202938] dark:text-white text-xs"
                    >
                      <option value="adjustable">{isEn ? 'Adjustable (Bisa Ubah Beban)' : 'Adjustable (Bisa Diatur)'}</option>
                      <option value="fixed">{isEn ? 'Fixed Weight' : 'Fixed (Beban Tetap)'}</option>
                    </select>
                  </div>
                </div>

                {inventory.dumbbells.dumbbellType === 'fixed' ? (
                  <div className="space-y-2.5">
                    <label className="flex items-center gap-2 text-xs text-[#202938] dark:text-[#E2EAF6] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(inventory.dumbbells.hasDifferentWeights)}
                        onChange={(e) =>
                          setInventory((prev) => ({
                            ...prev,
                            dumbbells: {
                              ...prev.dumbbells,
                              hasDifferentWeights: e.target.checked,
                            },
                          }))
                        }
                        className="rounded border-[#E4E8EF] dark:border-[#24385E]"
                      />
                      <span>
                        {isEn
                          ? 'Left and right dumbbell weights differ'
                          : 'Berat dumbbell kiri dan kanan berbeda'}
                      </span>
                    </label>

                    {inventory.dumbbells.hasDifferentWeights ? (
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div>
                          <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                            {isEn ? 'Left Weight (kg)' : 'Berat Kiri (kg)'}
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            value={inventory.dumbbells.fixedWeightLeftKg ?? ''}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setInventory((prev) => ({
                                ...prev,
                                dumbbells: {
                                  ...prev.dumbbells,
                                  fixedWeightLeftKg: Number.isNaN(val) ? undefined : val,
                                  leftWeightKg: Number.isNaN(val) ? undefined : val,
                                },
                              }));
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                            {isEn ? 'Right Weight (kg)' : 'Berat Kanan (kg)'}
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            value={inventory.dumbbells.fixedWeightRightKg ?? ''}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setInventory((prev) => ({
                                ...prev,
                                dumbbells: {
                                  ...prev.dumbbells,
                                  fixedWeightRightKg: Number.isNaN(val) ? undefined : val,
                                  rightWeightKg: Number.isNaN(val) ? undefined : val,
                                },
                              }));
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs">
                        <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                          {isEn ? 'Weight per Dumbbell (kg)' : 'Berat per Dumbbell (kg)'}
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          value={inventory.dumbbells.fixedWeightKg ?? ''}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setInventory((prev) => ({
                              ...prev,
                              dumbbells: {
                                ...prev.dumbbells,
                                fixedWeightKg: Number.isNaN(val) ? undefined : val,
                              },
                            }));
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                        {isEn ? 'Min (kg)' : 'Minimum (kg)'}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={inventory.dumbbells.adjustableMinWeightKg ?? inventory.dumbbells.minWeightKg ?? ''}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setInventory((prev) => ({
                            ...prev,
                            dumbbells: {
                              ...prev.dumbbells,
                              adjustableMinWeightKg: Number.isNaN(val) ? undefined : val,
                              minWeightKg: Number.isNaN(val) ? undefined : val,
                            },
                          }));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                        {isEn ? 'Max (kg)' : 'Maksimum (kg)'}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        value={inventory.dumbbells.adjustableMaxWeightKg ?? inventory.dumbbells.maxWeightKg ?? ''}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setInventory((prev) => ({
                            ...prev,
                            dumbbells: {
                              ...prev.dumbbells,
                              adjustableMaxWeightKg: Number.isNaN(val) ? undefined : val,
                              maxWeightKg: Number.isNaN(val) ? undefined : val,
                            },
                          }));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                        {isEn ? 'Step (kg)' : 'Step (kg)'}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={inventory.dumbbells.adjustableStepKg ?? inventory.dumbbells.weightStepKg ?? ''}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setInventory((prev) => ({
                            ...prev,
                            dumbbells: {
                              ...prev.dumbbells,
                              adjustableStepKg: Number.isNaN(val) ? undefined : val,
                              weightStepKg: Number.isNaN(val) ? undefined : val,
                            },
                          }));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. BENCH & PULL-UP BAR */}
          <div className="grid sm:grid-cols-2 gap-3">
            {/* Bench */}
            <div className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-[#F8FAFC] dark:bg-[#0B1426] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                    Workout Bench
                  </span>
                  {inventory.bench.hasBench && (
                    <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {isEn ? 'Unlocks bench presses & incline work' : 'Membuka Dumbbell/Barbell Bench Press'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setInventory((prev) => ({
                      ...prev,
                      bench: { ...prev.bench, hasBench: !prev.bench.hasBench },
                    }))
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 ${
                    inventory.bench.hasBench
                      ? 'bg-[#315B96] dark:bg-[#2563EB] border-[#315B96] dark:border-[#3B82F6] text-white'
                      : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] dark:hover:bg-[#1B2D52]'
                  }`}
                >
                  {inventory.bench.hasBench ? (isEn ? 'Yes ✓' : 'Ada ✓') : isEn ? '+ Add' : '+ Tambah'}
                </button>
              </div>
              {inventory.bench.hasBench && (
                <select
                  value={inventory.bench.benchType || 'flat'}
                  onChange={(e) =>
                    setInventory((prev) => ({
                      ...prev,
                      bench: {
                        ...prev.bench,
                        benchType: e.target.value as 'flat' | 'adjustable_incline',
                      },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white text-xs"
                >
                  <option value="flat">Flat Bench</option>
                  <option value="adjustable_incline">Adjustable (Flat / Incline)</option>
                </select>
              )}
            </div>

            {/* Pull-Up Bar */}
            <div className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-[#F8FAFC] dark:bg-[#0B1426] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                    Pull-Up Bar
                  </span>
                  {inventory.pullUpBar.hasPullUpBar && (
                    <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {isEn ? 'Pull-ups, chin-ups & hanging abs' : 'Pull-Up, Chin-Up & Hanging Raise'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setInventory((prev) => ({
                      ...prev,
                      pullUpBar: { ...prev.pullUpBar, hasPullUpBar: !prev.pullUpBar.hasPullUpBar },
                    }))
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 ${
                    inventory.pullUpBar.hasPullUpBar
                      ? 'bg-[#315B96] dark:bg-[#2563EB] border-[#315B96] dark:border-[#3B82F6] text-white'
                      : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] dark:hover:bg-[#1B2D52]'
                  }`}
                >
                  {inventory.pullUpBar.hasPullUpBar ? (isEn ? 'Yes ✓' : 'Ada ✓') : isEn ? '+ Add' : '+ Tambah'}
                </button>
              </div>
              {inventory.pullUpBar.hasPullUpBar && (
                <select
                  value={inventory.pullUpBar.mountType || 'doorway'}
                  onChange={(e) =>
                    setInventory((prev) => ({
                      ...prev,
                      pullUpBar: {
                        ...prev.pullUpBar,
                        mountType: e.target.value as 'doorway' | 'wall' | 'tower',
                      },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white text-xs"
                >
                  <option value="doorway">Doorway Pull-Up Bar</option>
                  <option value="wall">Wall-Mounted Bar</option>
                  <option value="tower">Power Tower / Rack</option>
                </select>
              )}
            </div>
          </div>

          {/* 3. BARBELL & WEIGHT PLATES */}
          <div className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-[#F8FAFC] dark:bg-[#0B1426] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                  Barbell & Weight Plates
                </span>
                {inventory.barbell.hasBarbell && (
                  <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {isEn ? 'Olympic or standard barbell + plates total load' : 'Batang barbel + pelat beban (total kg)'}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setInventory((prev) => ({
                    ...prev,
                    barbell: { ...prev.barbell, hasBarbell: !prev.barbell.hasBarbell },
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  inventory.barbell.hasBarbell
                    ? 'bg-[#315B96] dark:bg-[#2563EB] border-[#315B96] dark:border-[#3B82F6] text-white'
                    : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] dark:hover:bg-[#1B2D52]'
                }`}
              >
                {inventory.barbell.hasBarbell ? (isEn ? 'Owned ✓' : 'Dimiliki ✓') : isEn ? '+ Add' : '+ Tambah'}
              </button>
            </div>
            {inventory.barbell.hasBarbell && (
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] text-xs">
                <div>
                  <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                    {isEn ? 'Bar Weight (kg)' : 'Berat Batang Bar (kg)'}
                  </label>
                  <input
                    type="number"
                    min="2"
                    step="0.5"
                    value={inventory.barbell.barWeightKg}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setInventory((prev) => ({
                        ...prev,
                        barbell: { ...prev.barbell, barWeightKg: Number.isNaN(val) ? 0 : val },
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                    {isEn ? 'Max Total Load (kg)' : 'Maksimal Total Beban (kg)'}
                  </label>
                  <input
                    type="number"
                    min="5"
                    step="2.5"
                    value={inventory.barbell.maxTotalWeightKg}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setInventory((prev) => ({
                        ...prev,
                        barbell: { ...prev.barbell, maxTotalWeightKg: Number.isNaN(val) ? 0 : val },
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#081020] text-[#202938] dark:text-white tabular-nums"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. RESISTANCE BAND */}
          <div className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-[#F8FAFC] dark:bg-[#0B1426] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                  Resistance Band
                </span>
                {inventory.resistanceBands.hasResistanceBands && (
                  <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {isEn ? 'Rows, pulldowns & joint rehab' : 'Tarikan punggung & rehabilitasi'}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setInventory((prev) => ({
                    ...prev,
                    resistanceBands: {
                      ...prev.resistanceBands,
                      hasResistanceBands: !prev.resistanceBands.hasResistanceBands,
                    },
                  }))
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 ${
                  inventory.resistanceBands.hasResistanceBands
                    ? 'bg-[#315B96] dark:bg-[#2563EB] border-[#315B96] dark:border-[#3B82F6] text-white'
                    : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] dark:hover:bg-[#1B2D52]'
                }`}
              >
                {inventory.resistanceBands.hasResistanceBands ? (isEn ? 'Yes ✓' : 'Ada ✓') : isEn ? '+ Add' : '+ Tambah'}
              </button>
            </div>
            {inventory.resistanceBands.hasResistanceBands && (
              <div className="flex flex-wrap gap-1.5">
                {(['light', 'medium', 'heavy'] as ResistanceBandLevel[]).map((lvl) => {
                  const active = inventory.resistanceBands.levels.includes(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => toggleBandLevel(lvl)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'bg-[#315B96]/15 dark:bg-[#163063] border-[#315B96] dark:border-[#3B82F6]/45 text-[#315B96] dark:text-[#60A5FA]'
                          : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8]'
                      }`}
                    >
                      {lvl === 'light' ? (isEn ? 'Light' : 'Ringan') : lvl === 'medium' ? (isEn ? 'Medium' : 'Sedang') : isEn ? 'Heavy' : 'Berat'}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5. OTHER / GYM ACCESS EXTRAS */}
          <div className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-[#F8FAFC] dark:bg-[#0B1426] p-3.5 space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#687386] dark:text-[#8FA2BE] block">
              {isEn ? 'Additional Equipment' : 'Peralatan Tambahan'}
            </span>
            <div className="grid sm:grid-cols-3 gap-2 text-xs">
              <label className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inventory.hasMat}
                  onChange={(e) => setInventory((prev) => ({ ...prev, hasMat: e.target.checked }))}
                />
                <span className="text-[#202938] dark:text-[#E2EAF6]">
                  {isEn ? 'Exercise Mat' : 'Matras Latihan'}
                </span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inventory.hasCableMachine}
                  onChange={(e) =>
                    setInventory((prev) => ({ ...prev, hasCableMachine: e.target.checked }))
                  }
                />
                <span className="text-[#202938] dark:text-[#E2EAF6]">Cable Machine</span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inventory.hasGymMachine}
                  onChange={(e) =>
                    setInventory((prev) => ({ ...prev, hasGymMachine: e.target.checked }))
                  }
                />
                <span className="text-[#202938] dark:text-[#E2EAF6]">Gym Machines</span>
              </label>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition cursor-pointer"
            >
              {isEn ? 'Cancel' : 'Batal'}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-[1.5] py-2.5 px-5 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? (
                <span>{isEn ? 'Analyzing Equipment...' : 'Menyimpan & Menganalisis...'}</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isEn ? 'Save Equipment & Analyze Program' : 'Simpan Alat & Analisis Program'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
