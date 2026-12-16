import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Dumbbell,
  History,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AdaptiveDayExerciseChange,
  AdaptiveProgramProposal,
  DumbbellLoadType,
  WorkoutProgram,
} from '../types';
import { formatToolName } from '../services/equipmentAdaptationService';
import { CAPABILITY_BY_ID } from '../data/capabilitiesRegistry';
import { useLanguage } from '../i18n/LanguageContext';

interface AdaptiveProgramProposalModalProps {
  isOpen: boolean;
  proposal: AdaptiveProgramProposal | null;
  currentProgram: WorkoutProgram;
  onConfirmApply: (
    loadDecisions: Array<{
      capabilityExerciseId?: string;
      exerciseName: string;
      weightKg?: number;
      loadType?: DumbbellLoadType;
      reps?: number;
      sets?: number;
      saveToCapabilityRegistry?: boolean;
    }>
  ) => void;
  onKeepCurrentProgram: () => void;
  onClose: () => void;
}

export const AdaptiveProgramProposalModal: React.FC<AdaptiveProgramProposalModalProps> = ({
  isOpen,
  proposal,
  currentProgram,
  onConfirmApply,
  onKeepCurrentProgram,
  onClose,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [editableWeights, setEditableWeights] = useState<Record<string, string>>({});
  const [saveCapabilityFlags, setSaveCapabilityFlags] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen || !proposal) return;
    const weightsInit: Record<string, string> = {};
    const flagsInit: Record<string, boolean> = {};
    proposal.dayChanges.forEach((chg, idx) => {
      const key = `${chg.dayNumber}_${chg.proposedExerciseId}_${idx}`;
      if (chg.recommendedWeightKg !== undefined) {
        weightsInit[key] = String(chg.recommendedWeightKg);
      }
      flagsInit[key] = false;
    });
    setEditableWeights(weightsInit);
    setSaveCapabilityFlags(flagsInit);
  }, [isOpen, proposal]);

  if (!isOpen || !proposal) return null;

  const groupedByDay = proposal.dayChanges.reduce<Record<number, Array<AdaptiveDayExerciseChange & { _key: string }>>>(
    (acc, item, idx) => {
      const key = `${item.dayNumber}_${item.proposedExerciseId}_${idx}`;
      if (!acc[item.dayNumber]) acc[item.dayNumber] = [];
      acc[item.dayNumber].push({ ...item, _key: key });
      return acc;
    },
    {}
  );

  const handleConfirm = () => {
    const decisions = proposal.dayChanges
      .map((chg, idx) => {
        const key = `${chg.dayNumber}_${chg.proposedExerciseId}_${idx}`;
        const rawWeight = editableWeights[key];
        const parsedWeight = rawWeight ? parseFloat(rawWeight) : chg.recommendedWeightKg;
        const parsedReps = parseInt((chg.reps || '').match(/\d+/)?.[0] || '10', 10);
        return {
          capabilityExerciseId: chg.capabilityExerciseId,
          exerciseName: chg.proposedExerciseName,
          weightKg: Number.isFinite(parsedWeight) ? parsedWeight : undefined,
          loadType: chg.loadType || 'per_dumbbell',
          reps: parsedReps,
          sets: chg.sets || 3,
          saveToCapabilityRegistry: Boolean(saveCapabilityFlags[key]),
        };
      })
      .filter((d) => d.saveToCapabilityRegistry && d.weightKg !== undefined && d.weightKg > 0);

    onConfirmApply(decisions);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 dark:bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-4 sm:px-6 border-b border-[#E4E8EF] dark:border-[#1E2F50] bg-[#F8FAFC] dark:bg-[#0B1426] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] border border-[#315B96]/25 dark:border-[#3B82F6]/45 text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#202938] dark:text-[#F8FAFC]">
                {isEn ? 'Adaptive Workout Proposal Ready' : 'Penawaran Adaptasi Program Latihan'}
              </h2>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                {isEn
                  ? `Review how StartSehat adapts "${currentProgram.title}" to your new equipment. Nothing changes in your schedule until you confirm.`
                  : `Tinjau penyesuaian untuk "${currentProgram.title}" sesuai alat terbaru Anda. Jadwal latihan belum berubah sebelum Anda konfirmasi.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-white transition shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Equipment Diff Summary */}
          <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] rounded-xl border border-[#E4E8EF] dark:border-[#223457] overflow-hidden text-xs">
            <div className="p-3.5 bg-[#F8FAFC] dark:bg-[#0B1426]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#687386] dark:text-[#8FA2BE] block mb-1">
                {isEn ? 'Previous Equipment' : 'Peralatan Sebelumnya'}
              </span>
              <span className="font-semibold text-[#202938] dark:text-[#E2EAF6]">
                {proposal.previousToolsLabel}
              </span>
            </div>
            <div className="p-3.5 bg-[#EAF1FB]/50 dark:bg-gradient-to-br dark:from-[#163063]/70 dark:to-[#11244A]/70">
              <span className="text-xs font-bold uppercase tracking-wider text-[#315B96] dark:text-[#60A5FA] block mb-1">
                {isEn ? 'Updated Equipment' : 'Peralatan Terbaru'}
              </span>
              <span className="font-bold text-[#202938] dark:text-white">
                {proposal.nextToolsLabel}
              </span>
            </div>
          </div>

          {/* Zero Progress Reset Reassurance */}
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-700/50 flex items-start gap-2.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-emerald-900 dark:text-emerald-200 block">
                {isEn ? 'Zero Progress Reset Guaranteed' : 'Progres Latihan Anda Tetap Utuh 100%'}
              </span>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                {isEn
                  ? 'Streak, total completed workouts, Progressive Overload history, Day 1 baseline, and start date stay untouched. Your previous schedule is archived automatically as a snapshot.'
                  : 'Streak, total workout selesai, riwayat Progressive Overload, baseline Assessment Day 1, dan tanggal mulai program tidak direset. Jadwal sebelumnya otomatis diarsipkan sebagai snapshot riwayat.'}
              </p>
            </div>
          </div>

          {/* Newly Unlocked Capabilities & PO Catalog Notice */}
          {proposal.newlyUnlockedCapabilityIds.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#202938] dark:text-white flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>
                    {isEn
                      ? `${proposal.newlyUnlockedCapabilityIds.length} Movements Synced to Capability Registry & Progressive Overload`
                      : `${proposal.newlyUnlockedCapabilityIds.length} Gerakan Baru Aktif di Capability Registry & Progressive Overload`}
                  </span>
                </span>
              </div>
              <p className="text-xs font-medium text-[#202938] dark:text-[#E2EAF6] leading-relaxed">
                {proposal.newlyUnlockedCapabilityIds
                  .slice(0, 8)
                  .map((id) => CAPABILITY_BY_ID[id]?.name || id)
                  .join(' · ')}
                {proposal.newlyUnlockedCapabilityIds.length > 8 && (
                  <span className="text-[#687386] dark:text-[#B0C0D8]">
                    {' '}· +{proposal.newlyUnlockedCapabilityIds.length - 8} {isEn ? 'more' : 'lainnya'}
                  </span>
                )}
              </p>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {isEn
                  ? 'No fake baseline or workout history was generated. Unmeasured movements start as "Not yet recorded" until you log your actual set or confirm a starting load below.'
                  : 'Tidak ada data kemampuan atau log latihan palsu yang dibuat. Gerakan baru berstatus "Belum ada data kemampuan" kecuali Anda mengonfirmasi beban awal di bawah.'}
              </p>
            </div>
          )}

          {/* Summary notes */}
          <div className="space-y-1.5">
            {proposal.summaryNotes.map((note, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-[#202938] dark:text-[#E2EAF6]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                <span>{note}</span>
              </div>
            ))}
          </div>

          {/* Day-by-Day Changes Preview */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#687386] dark:text-[#8FA2BE]">
              {isEn ? 'Proposed Workout Schedule Adjustments' : 'Ringkasan Adaptasi Jadwal Latihan'}
            </h3>

            {Object.entries(groupedByDay).map(([dayNum, changes]) => (
              <div
                key={dayNum}
                className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-[#F8FAFC] dark:bg-[#0B1426] overflow-hidden"
              >
                <div className="px-3.5 py-2.5 bg-white dark:bg-[#152340] border-b border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#202938] dark:text-white">
                    {isEn ? `Day ${dayNum}` : `Hari ${dayNum}`}: {changes[0]?.dayTitle}
                  </span>
                  <span className="text-xs text-[#687386] dark:text-[#B0C0D8] tabular-nums">
                    {changes.filter((c) => c.action !== 'kept').length} {isEn ? 'adapted' : 'diadaptasi'}
                  </span>
                </div>

                <div className="divide-y divide-[#E4E8EF] dark:divide-[#1E2F50]">
                  {changes.map((chg) => {
                    const isChanged = chg.action !== 'kept';
                    return (
                      <div key={chg._key} className="p-3.5 space-y-2 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0 flex-1">
                            {isChanged ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs line-through text-[#687386] dark:text-[#8FA2BE]">
                                  {chg.previousExerciseName}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0" />
                                <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA]">
                                  {chg.proposedExerciseName}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                                {chg.proposedExerciseName}
                              </span>
                            )}
                            <p className="text-xs text-[#687386] dark:text-[#B0C0D8] tabular-nums">
                              {chg.sets} set × {chg.reps} • {chg.proposedEquipment}
                            </p>
                          </div>

                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              chg.action === 'kept'
                                ? 'text-slate-500 dark:text-[#B0C0D8]'
                                : chg.action === 'removed_incompatible'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {chg.action === 'kept'
                              ? isEn ? 'Retained' : 'Dipertahankan'
                              : chg.action === 'removed_incompatible'
                              ? isEn ? 'Tool Replaced' : 'Pengganti Alat'
                              : isEn ? 'Equipment Upgrade' : 'Adaptasi Alat Baru'}
                          </span>
                        </div>

                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                          {chg.rationale}
                        </p>

                        {/* Smart Initial Load Recommendation (Editable & Opt-in) */}
                        {isChanged && chg.recommendedWeightKg !== undefined && (
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5 flex-1">
                              <span className="text-xs font-semibold text-[#202938] dark:text-white block">
                                {isEn ? 'Suggested Starting Weight (Editable):' : 'Saran Beban Awal StartSehat (Bisa Diubah):'}
                              </span>
                              {chg.loadRationale && (
                                <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block leading-snug">
                                  {chg.loadRationale}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0.5"
                                  value={editableWeights[chg._key] ?? String(chg.recommendedWeightKg)}
                                  onChange={(e) =>
                                    setEditableWeights((prev) => ({
                                      ...prev,
                                      [chg._key]: e.target.value,
                                    }))
                                  }
                                  className="w-16 px-2 py-1 rounded-md border border-[#E4E8EF] dark:border-[#24385E] bg-[#F8FAFC] dark:bg-[#081020] text-xs font-bold text-[#202938] dark:text-white tabular-nums"
                                />
                                <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">kg</span>
                              </div>
                              {chg.capabilityExerciseId && (
                                <label className="flex items-center gap-1.5 text-xs text-[#315B96] dark:text-[#60A5FA] cursor-pointer font-medium">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(saveCapabilityFlags[chg._key])}
                                    onChange={(e) =>
                                      setSaveCapabilityFlags((prev) => ({
                                        ...prev,
                                        [chg._key]: e.target.checked,
                                      }))
                                    }
                                  />
                                  <span>{isEn ? 'Save cap' : 'Catat target'}</span>
                                </label>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-6 border-t border-[#E4E8EF] dark:border-[#1E2F50] bg-[#F8FAFC] dark:bg-[#0B1426] flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onKeepCurrentProgram}
            className="flex-1 py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition cursor-pointer"
          >
            {isEn
              ? 'Save Equipment Only (Keep Current Schedule)'
              : 'Simpan Alat Saja (Pertahankan Jadwal Saat Ini)'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-[1.3] py-2.5 px-5 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isEn ? 'Apply Adapted Program' : 'Terapkan Program Adaptasi'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
