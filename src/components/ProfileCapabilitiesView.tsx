import React, { useState, useMemo } from 'react';
import {
  UserProfile,
  WorkoutProgram,
  FitnessTestRecord,
  DumbbellExerciseRecord,
  DumbbellLoadType,
  DifficultyRating,
} from '../types';
import { StorageService } from '../services/storageService';
import {
  ProfileCapabilitiesTab,
  buildVisibleCapabilitiesForProfileView,
  findCapabilityBodyweightRecord,
  getEffectiveCapabilities,
  getUnmappedPerformanceLogsForAudit,
} from '../services/capabilitySyncService';
import {
  ALL_CAPABILITY_EXERCISES,
  ExerciseCapabilityDefinition,
} from '../data/capabilitiesRegistry';
import { EditProfileModal } from './EditProfileModal';
import { CapabilityRecordModal } from './CapabilityRecordModal';
import { DifficultyFlameRating } from './DifficultyFlameRating';
import { ExerciseVisualMedia } from './ExerciseIllustration';
import {
  extractEquipmentInventoryFromProfile,
  formatInventoryChips,
} from '../services/equipmentAdaptationService';
import {
  formatMembershipExpiryDate,
  getSynchronizedNowMs,
  resolveMembershipStatus,
  syncServerTimeOffset,
} from '../services/membershipService';
import {
  computeUserNutritionTargets,
  PHYSICAL_GOAL_DEFINITIONS,
  resolveActivePhysicalGoal,
} from '../services/physicalGoalService';
import { auth, saveUserProfileToFirestoreStrict } from '../services/firebase';
import { PremiumUpgradeModal } from './PremiumUpgradeModal';
import { useLanguage } from '../i18n/LanguageContext';
import {
  ClipboardList,
  User,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  Sparkles,
  RefreshCw,
  Scale,
  Calendar,
  Clock,
  Dumbbell,
  Shield,
  Layers,
  ChevronRight,
  TrendingUp,
  Info,
  Check,
  X,
  History,
  SlidersHorizontal,
  Crown,
  Lock,
  ArrowRight,
} from 'lucide-react';

interface ProfileCapabilitiesViewProps {
  user: UserProfile;
  activeProgram?: WorkoutProgram | null;
  onUpdateUser: (updatedUser: UserProfile) => void;
  onRetakeFullQuestionnaire: () => void;
  onGoToWorkout?: () => void;
  onOpenEquipmentManager?: () => void;
  onReviewPendingAdaptation?: () => void;
  onOpenUpgradeModal?: (featureFocus?: string) => void;
}

export const ProfileCapabilitiesView: React.FC<ProfileCapabilitiesViewProps> = ({
  user,
  activeProgram,
  onUpdateUser,
  onRetakeFullQuestionnaire,
  onGoToWorkout,
  onOpenEquipmentManager,
  onReviewPendingAdaptation,
  onOpenUpgradeModal,
}) => {
  const { t, language } = useLanguage();
  const isEn = language === 'en';
  const assessment = user.assessment || ({} as any);

  // Modals state
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isCapabilityModalOpen, setIsCapabilityModalOpen] = useState(false);
  const [isLocalUpgradeOpen, setIsLocalUpgradeOpen] = useState(false);
  const [selectedDefinitionForModal, setSelectedDefinitionForModal] =
    useState<ExerciseCapabilityDefinition | null>(null);
  const [editingDataForModal, setEditingDataForModal] = useState<any>(null);

  // Server-synchronized 1-second live clock for real-time countdown (zero Firestore tick writes)
  const [liveNowMs, setLiveNowMs] = useState<number>(() => getSynchronizedNowMs());
  const resolvedMembership = useMemo(
    () => resolveMembershipStatus(user, liveNowMs),
    [user, liveNowMs]
  );

  React.useEffect(() => {
    let active = true;
    const syncAndRefresh = () => {
      syncServerTimeOffset()
        .catch(() => 0)
        .finally(() => {
          if (active) setLiveNowMs(getSynchronizedNowMs());
        });
    };
    syncAndRefresh();
    window.addEventListener('focus', syncAndRefresh);
    return () => {
      active = false;
      window.removeEventListener('focus', syncAndRefresh);
    };
  }, [user.id, user.premiumExpiresAt, user.membershipTier]);

  const [isTogglingPremiumAccess, setIsTogglingPremiumAccess] = useState(false);

  React.useEffect(() => {
    const statusNow = resolveMembershipStatus(user, getSynchronizedNowMs());
    if (!statusNow.hasActivePremiumMembership) return;

    const timer = window.setInterval(() => {
      const currentNowMs = getSynchronizedNowMs();
      setLiveNowMs(currentNowMs);

      const check = resolveMembershipStatus(user, currentNowMs);
      if (!check.hasActivePremiumMembership) {
        window.clearInterval(timer);
        const latest = StorageService.getCurrentUser() || user;
        const expResult = StorageService.checkAndApplyPremiumExpiration({
          user: latest,
          nowMs: currentNowMs,
          save: true,
        });
        if (expResult.changed && expResult.user) {
          onUpdateUser({ ...expResult.user });
          if (!StorageService.isGuestUser(expResult.user)) {
            saveUserProfileToFirestoreStrict(expResult.user).catch(() => {});
          }
          window.dispatchEvent(
            new CustomEvent('startset:membership-expired', {
              detail: { userId: expResult.user.id, expiredAt: expResult.user.premiumExpiredAt },
            })
          );
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    user,
    user.membershipTier,
    user.subscriptionStatus,
    user.premiumExpiresAt,
    user.premiumAccessEnabled,
    onUpdateUser,
  ]);

  const handleOpenUpgrade = () => {
    if (onOpenUpgradeModal) {
      onOpenUpgradeModal();
    } else {
      setIsLocalUpgradeOpen(true);
    }
  };

  const handleTogglePremiumAccess = async () => {
    if (isTogglingPremiumAccess) return;

    const authorizedUid = auth.currentUser?.uid || null;
    if (StorageService.isGuestUser(user) || !authorizedUid || authorizedUid !== user.id) {
      setToastNotice(
        isEn
          ? 'Only the signed-in account owner can change Premium access.'
          : 'Perubahan toggle hanya dapat dilakukan oleh pemilik akun yang berwenang.'
      );
      setTimeout(() => setToastNotice(null), 4000);
      return;
    }

    setIsTogglingPremiumAccess(true);
    const previousSnapshot = JSON.parse(JSON.stringify(user)) as UserProfile;

    try {
      const nowMs = getSynchronizedNowMs();
      const currentStatus = resolveMembershipStatus(user, nowMs);
      const nextEnabled = !currentStatus.isPremiumAccessEnabled;

      const res = StorageService.setPremiumAccessEnabled(nextEnabled, {
        user: { ...user },
        nowMs,
        save: true,
        skipSyncListener: true,
        authorizedUid,
      });

      if (!res.success || !res.user) {
        if (res.reason === 'expired' && res.user) {
          onUpdateUser({ ...res.user });
          if (!StorageService.isGuestUser(res.user)) {
            saveUserProfileToFirestoreStrict(res.user).catch(() => {});
          }
          setToastNotice(
            isEn
              ? 'Your Premium period has expired. Purchase a new Premium membership to regain access.'
              : 'Masa aktif Premium telah habis. Dapatkan membership Premium baru untuk mengaktifkan akses kembali.'
          );
        } else {
          setToastNotice(
            isEn
              ? 'An active Premium membership is required to enable Premium access.'
              : 'Toggle hanya dapat diaktifkan jika Anda memiliki membership Premium yang masih aktif.'
          );
        }
        setTimeout(() => setToastNotice(null), 4500);
        return;
      }

      const updatedUser = { ...res.user };
      onUpdateUser(updatedUser);

      try {
        await saveUserProfileToFirestoreStrict(updatedUser);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('startset:promo-status-changed'));
        }
        setToastNotice(
          nextEnabled
            ? isEn
              ? 'Premium access is active.'
              : 'Akses Premium aktif.'
            : isEn
            ? 'Premium access is temporarily paused.'
            : 'Akses Premium dinonaktifkan sementara.'
        );
      } catch (err) {
        console.error('Failed to persist premiumAccessEnabled to Firestore:', err);
        StorageService.saveCurrentUser(previousSnapshot, { skipSyncListener: true });
        StorageService.setPremiumUnlocked(StorageService.isPremiumActive(previousSnapshot));
        onUpdateUser(previousSnapshot);
        setToastNotice(
          isEn
            ? 'Failed to save toggle state to Firestore. Please try again.'
            : 'Gagal menyimpan status toggle ke Firestore. Silakan coba lagi.'
        );
      }
      setTimeout(() => setToastNotice(null), 4000);
    } finally {
      setIsTogglingPremiumAccess(false);
    }
  };

  // Deletion confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'bodyweight' | 'resistance';
    id: string;
    name: string;
  } | null>(null);

  // Notifications
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [showRecalibrateBanner, setShowRecalibrateBanner] = useState<boolean>(false);

  // Tabs & filters
  const [activeTab, setActiveTab] = useState<ProfileCapabilitiesTab>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'recorded' | 'unrecorded'>('all');
  const [filterMyEquipmentOnly, setFilterMyEquipmentOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Unified resolved Exercise Capability Registry view (combines Day 1 Baseline, manual updates, and latest valid Progressive Overload logs)
  const latestSession = user.latestFitnessAssessment;
  const effectiveCapabilities = useMemo(() => getEffectiveCapabilities(user), [user]);
  const unmappedAuditItems = useMemo(() => getUnmappedPerformanceLogsForAudit(user), [user]);

  // Helper to check if a bodyweight or rehab/mobility exercise has user data
  const findBodyweightRecord = (exId: string): FitnessTestRecord | undefined => {
    return findCapabilityBodyweightRecord(user, effectiveCapabilities, exId)?.record;
  };

  // Helper to check if a resistance exercise has user data
  const findResistanceRecord = (exId: string, _exName: string): DumbbellExerciseRecord | undefined => {
    return effectiveCapabilities.resistanceMap[exId]?.record;
  };

  const equipmentInventory = useMemo(() => extractEquipmentInventoryFromProfile(user), [user]);
  const equipmentChips = useMemo(
    () => formatInventoryChips(equipmentInventory, language),
    [equipmentInventory, language]
  );

  // Master list & filtered list derived via shared Single-Source-of-Truth visibility helper
  const { baseExercises, filteredExercises } = useMemo(
    () =>
      buildVisibleCapabilitiesForProfileView({
        user,
        activeProgram,
        effectiveCapabilities,
        filterMyEquipmentOnly,
        activeTab,
        statusFilter,
        searchQuery,
      }),
    [user, activeProgram, effectiveCapabilities, filterMyEquipmentOnly, activeTab, statusFilter, searchQuery]
  );

  // Statistics calculation for the summary bar
  const stats = useMemo(() => {
    let recordedCount = 0;
    let unrecordedCount = 0;

    baseExercises.forEach((ex) => {
      const isBw = ex.category === 'bodyweight';
      const hasData = isBw ? Boolean(findBodyweightRecord(ex.id)) : Boolean(findResistanceRecord(ex.id, ex.name));
      if (hasData) recordedCount++;
      else unrecordedCount++;
    });

    // Last updated date from synchronized records
    const latestDateStr =
      effectiveCapabilities.lastUpdatedDate ||
      latestSession?.date ||
      assessment.completedAt?.split('T')[0] ||
      (language === 'en' ? 'Today' : 'Hari ini');

    return {
      recordedCount,
      unrecordedCount,
      totalCount: baseExercises.length,
      lastUpdated: latestDateStr,
    };
  }, [baseExercises, effectiveCapabilities, latestSession, assessment]);

  const tabCounts = useMemo(() => {
    return {
      all: baseExercises.length,
      mainTotal: baseExercises.length,
      bodyweight: baseExercises.filter((ex) => ex.category === 'bodyweight').length,
      dumbbell: baseExercises.filter((ex) => ex.category === 'dumbbell').length,
      gym_machine: baseExercises.filter((ex) => ex.category === 'gym_machine').length,
    };
  }, [baseExercises]);

  const activeTabTotalCount =
    activeTab === 'all' ? tabCounts.all : tabCounts[activeTab];

  // Basic Profile Calculations (never fabricate silent 170/68 when missing)
  const rawH = assessment.heightCm;
  const rawW = assessment.weightKg;
  const hasValidHw =
    typeof rawH === 'number' &&
    Number.isFinite(rawH) &&
    rawH >= 100 &&
    rawH <= 250 &&
    typeof rawW === 'number' &&
    Number.isFinite(rawW) &&
    rawW >= 25 &&
    rawW <= 300;
  const bmi = hasValidHw ? parseFloat((rawW! / Math.pow(rawH! / 100, 2)).toFixed(1)) : 0;
  let bmiCategory = language === 'en' ? 'Normal' : 'Ideal';
  if (!hasValidHw) bmiCategory = language === 'en' ? 'Incomplete' : 'Belum lengkap';
  else if (bmi < 18.5) bmiCategory = language === 'en' ? 'Underweight' : 'Kurang';
  else if (bmi > 24.9 && bmi < 29.9) bmiCategory = language === 'en' ? 'Overweight' : 'Kelebihan';
  else if (bmi >= 30) bmiCategory = language === 'en' ? 'Obese' : 'Obesitas';

  const formatGoal = (g?: string) => {
    if (language === 'en') {
      switch (g) {
        case 'fat_loss':
          return 'Fat Loss & Lean Definition';
        case 'stamina_cardio':
          return 'Stamina & Cardio Endurance';
        case 'posture_mobility':
          return 'Joint Health & Posture';
        case 'general_wellness':
          return 'General Functional Fitness';
        case 'muscle_building':
        default:
          return 'Muscle Building (Hypertrophy)';
      }
    }
    switch (g) {
      case 'fat_loss':
        return 'Penurunan Lemak (Fat Loss)';
      case 'stamina_cardio':
        return 'Stamina & Kardiorespirasi';
      case 'posture_mobility':
        return 'Kebugaran Sendi & Postur';
      case 'general_wellness':
        return 'Kebugaran Menyeluruh (Wellness)';
      case 'muscle_building':
      default:
        return 'Membangun Otot (Hypertrophy)';
    }
  };

  const formatExperience = (exp?: string) => {
    if (language === 'en') {
      switch (exp) {
        case 'beginner_under_6m':
          return 'Beginner (< 6 months)';
        case '6_to_12m':
          return 'Early Intermediate (6–12 months)';
        case '1_to_2y':
          return 'Intermediate (1–2 years)';
        case 'above_2y':
          return 'Experienced (> 2 years)';
        default:
          return 'Beginner';
      }
    }
    switch (exp) {
      case 'beginner_under_6m':
        return 'Pemula (< 6 bulan)';
      case '6_to_12m':
        return 'Menengah Awal (6–12 bulan)';
      case '1_to_2y':
        return 'Menengah (1–2 tahun)';
      case 'above_2y':
        return 'Berpengalaman (> 2 tahun)';
      default:
        return 'Pemula';
    }
  };

  const formatConsistency = (c?: string) => {
    if (language === 'en') {
      switch (c) {
        case 'rare_0_1':
          return 'Rare (0–1x / week)';
        case 'moderate_2_3':
          return 'Moderate (2–3x / week)';
        case 'consistent_4_plus':
          return 'Consistent (4+ times / week)';
        default:
          return 'Moderate';
      }
    }
    switch (c) {
      case 'rare_0_1':
        return 'Jarang (0–1x / minggu)';
      case 'moderate_2_3':
        return 'Sedang (2–3x / minggu)';
      case 'consistent_4_plus':
        return 'Konsisten (4+ kali / minggu)';
      default:
        return 'Sedang';
    }
  };

  // Handlers for updating capability records
  const handleSaveBodyweight = (record: {
    id: string;
    name: string;
    movementVariation?: string;
    reps?: number;
    durationSeconds?: number;
    difficultyRating?: DifficultyRating;
    notes?: string;
    measuredDate?: string;
  }) => {
    const updated = StorageService.updateBodyweightCapability(record);
    if (updated) {
      onUpdateUser(updated);
      setToastNotice(`Data kemampuan "${record.name}" berhasil disimpan!`);
      setShowRecalibrateBanner(true);
      setTimeout(() => setToastNotice(null), 4000);
    }
  };

  const handleSaveResistance = (record: {
    id: string;
    exerciseName: string;
    customExerciseName?: string;
    loadType: DumbbellLoadType;
    weightKg: number;
    reps: number;
    sets: number;
    notes?: string;
    category?: any;
    equipmentType?: any;
    measuredDate?: string;
  }) => {
    const updated = StorageService.saveResistanceCapability(record);
    if (updated) {
      onUpdateUser(updated);
      setToastNotice(`Data beban "${record.exerciseName}" (${record.weightKg} kg) berhasil disimpan!`);
      setShowRecalibrateBanner(true);
      setTimeout(() => setToastNotice(null), 4000);
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const updated = StorageService.deleteCapabilityRecord(deleteTarget.type, deleteTarget.id);
    if (updated) {
      onUpdateUser(updated);
      setToastNotice(`Data kemampuan "${deleteTarget.name}" berhasil dihapus.`);
      setTimeout(() => setToastNotice(null), 4000);
    }
    setDeleteTarget(null);
  };

  const handleRecalibrateProgram = () => {
    const updated = StorageService.recalibrateActiveProgram();
    if (updated) {
      onUpdateUser(updated);
      setShowRecalibrateBanner(false);
      setToastNotice('Program latihan aktif berhasil diselaraskan dengan data kemampuan terbaru Anda!');
      setTimeout(() => setToastNotice(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastNotice && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 p-4 rounded-xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] text-xs font-medium shadow-lg flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2 max-w-sm">
          <CheckCircle2 className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0" />
          <span>{toastNotice}</span>
        </div>
      )}

      {/* Recalibrate Banner when capability changed */}
      {showRecalibrateBanner && (
        <div className="p-4 rounded-2xl bg-[#EAF1FB] dark:bg-gradient-to-r dark:from-[#142A54] dark:to-[#112142] border border-[#315B96]/30 dark:border-[#3B82F6]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold text-[#202938] dark:text-[#F8FAFC] block">
                {language === 'en' ? 'Latest Capability Data Saved!' : 'Data Kemampuan Terbaru Tersimpan!'}
              </span>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {language === 'en'
                  ? 'These updates will be factored into your next workout session. To align loads and variations in your current active program now, click the button on the right.'
                  : 'Perubahan ini akan dipertimbangkan pada sesi latihan berikutnya. Jika ingin menyelaraskan beban dan variasi pada program aktif Anda sekarang, klik tombol di sebelah kanan.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowRecalibrateBanner(false)}
              className="px-3 py-1.5 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] text-xs font-medium text-[#687386] dark:text-[#B0C0D8] hover:bg-white dark:hover:bg-[#152340] transition"
            >
              {language === 'en' ? 'Close' : 'Tutup'}
            </button>
            <button
              onClick={handleRecalibrateProgram}
              className="px-3.5 py-1.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'Recalibrate Program Now' : 'Perbarui Program Sekarang'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Pending Equipment Adaptation Banner */}
      {user.pendingEquipmentAdaptation && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold text-amber-900 dark:text-amber-200 block">
                {language === 'en'
                  ? 'Adaptive Program Update Available'
                  : 'Penyesuaian Program Tersedia untuk Alat Baru Anda'}
              </span>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                {user.pendingEquipmentAdaptation.proposal.summaryNotes.join(' ')}
              </p>
            </div>
          </div>
          {onReviewPendingAdaptation && (
            <button
              type="button"
              onClick={onReviewPendingAdaptation}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition shrink-0 shadow-xs cursor-pointer"
            >
              {language === 'en' ? 'Review Program Adaptation' : 'Tinjau Adaptasi Program'}
            </button>
          )}
        </div>
      )}

      {/* Header Bar (Open, borderless) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
              {user.name || 'Member'}
            </span>
            {(user.usernameNormalized || user.username) && (
              <span className="text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                @{user.usernameNormalized || user.username}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            {t('profile.title', 'Profile & Capabilities')}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#B0C0D8] mt-1 max-w-2xl leading-relaxed">
            {t('profile.subtitle', 'View, add, and update your physical performance records anytime without re-taking Day 1 Assessment.')}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenEquipmentManager && (
            <button
              type="button"
              onClick={onOpenEquipmentManager}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 hover:bg-[#2563EB] hover:text-white text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{language === 'en' ? 'Manage Equipment' : 'Kelola Peralatan'}</span>
            </button>
          )}

          <button
            onClick={() => setIsEditProfileOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] border border-[#E4E8EF] dark:border-[#24385E] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
          >
            <Edit2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <span>{t('profile.editBaseProfile', 'Edit Base Profile')}</span>
          </button>

          <button
            onClick={() => {
              setSelectedDefinitionForModal(null);
              setEditingDataForModal(null);
              setIsCapabilityModalOpen(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_6px_16px_-6px_rgba(37,99,235,0.5)]"
          >
            <Plus className="w-4 h-4" />
            <span>{t('profile.addMovementData', 'Add Movement Data')}</span>
          </button>
        </div>
      </div>

      {/* Unified Open Summary Strip */}
      <div className="border-y border-[#E4E8EF] dark:border-[#223457] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#223457] py-4">
        <div className="py-2 sm:pr-5">
          <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block font-medium">
            {t('profile.recordedMovements', 'Recorded Movements')}
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold font-display text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
              {stats.recordedCount}
            </span>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">{language === 'en' ? 'Exercises' : 'Gerakan'}</span>
          </div>
        </div>

        <div className="py-2 sm:px-5">
          <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block font-medium">
            {t('profile.unrecordedMovements', 'Unrecorded Movements')}
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] tabular-nums">
              {stats.unrecordedCount}
            </span>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">{language === 'en' ? 'Exercises' : 'Gerakan'}</span>
          </div>
        </div>

        <div className="py-2 sm:px-5">
          <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block font-medium">
            {t('profile.lastUpdated', 'Last Updated')}
          </span>
          <div className="mt-1">
            <span className="text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC] block tabular-nums">
              {stats.lastUpdated}
            </span>
          </div>
        </div>

        <div className="py-2 sm:pl-5 flex flex-col justify-between">
          <div>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block font-medium">
              {t('profile.registeredTools', 'Registered Equipment Access')}
            </span>
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] capitalize mt-1 truncate block">
              {assessment.equipment === 'full_gym'
                ? (language === 'en' ? 'Full Gym Access' : 'Peralatan Gym Lengkap')
                : assessment.equipment === 'home_dumbbells'
                ? (language === 'en' ? 'Home Dumbbells' : 'Dumbbell di Rumah')
                : (language === 'en' ? 'Bodyweight Only' : 'Tanpa Alat (Bodyweight)')}
            </span>
          </div>
          <button
            onClick={() => setFilterMyEquipmentOnly(!filterMyEquipmentOnly)}
            className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline text-left mt-1 cursor-pointer"
          >
            {filterMyEquipmentOnly
              ? (language === 'en' ? 'Show All Equipment' : 'Tampilkan Semua Alat')
              : (language === 'en' ? 'Filter by My Equipment' : 'Tampilkan Sesuai Alat Saya')}
          </button>
        </div>
      </div>

      {/* SECTION 0: STATUS MEMBERSHIP & MASA AKTIF (Real-time Server-Synced Countdown + Access Toggle) */}
      <div className="pb-6 border-b border-[#E4E8EF] dark:border-[#223457] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {resolvedMembership.hasActivePremiumMembership ? (
              <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
            ) : (
              <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
            )}
            <h2 className="text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
              {isEn ? 'Premium Membership & Active Period' : 'Premium Membership & Masa Aktif'}
            </h2>
          </div>

          {resolvedMembership.hasActivePremiumMembership ? (
            <button
              type="button"
              onClick={handleOpenUpgrade}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FDF8EA] dark:bg-[#F5C451]/15 border border-[#E6C775]/70 dark:border-[#F5C451]/35 hover:bg-[#FEF0C7] dark:hover:bg-[#F5C451]/25 text-[#92600A] dark:text-[#F5C451] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{isEn ? 'Extend (+30 Days)' : 'Perpanjang (+30 Hari)'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenUpgrade}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{isEn ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {resolvedMembership.hasActivePremiumMembership ? (
          <div className="rounded-2xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:via-[#17223A] dark:to-[#1F2438] border border-[#E6C775]/65 dark:border-[#F5C451]/35 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] block">
                  {isEn ? 'Membership Status' : 'Status Membership'}
                </span>
                <span className="text-base sm:text-lg font-bold font-display text-[#92600A] dark:text-[#F5C451] flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <span>Premium</span>
                  <span className="text-xs font-semibold text-[#64748B] dark:text-[#B0C0D8]">
                    · {isEn ? '30-Day Active Pass' : 'Aktif 30 Hari'}
                  </span>
                </span>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">
                  {isEn ? 'Expires on' : 'Berakhir pada'}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                  {formatMembershipExpiryDate(resolvedMembership.expiresAt, language)}
                </span>
              </div>
            </div>

            {/* Premium Access ON/OFF Toggle Row */}
            <div
              className={`rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                resolvedMembership.isPremiumAccessEnabled
                  ? 'bg-emerald-50/75 dark:bg-emerald-950/25 border-emerald-300/80 dark:border-emerald-700/50'
                  : 'bg-amber-50/90 dark:bg-[#0B1426] border-amber-300/90 dark:border-[#F5C451]/35'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${
                      resolvedMembership.isPremiumAccessEnabled
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-amber-900 dark:text-[#F5C451]'
                    }`}
                  >
                    {resolvedMembership.isPremiumAccessEnabled ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {resolvedMembership.isPremiumAccessEnabled
                        ? isEn
                          ? 'Premium access is active.'
                          : 'Akses Premium aktif.'
                        : isEn
                        ? 'Premium access is temporarily paused.'
                        : 'Akses Premium dinonaktifkan sementara.'}
                    </span>
                  </span>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
                  {resolvedMembership.isPremiumAccessEnabled
                    ? isEn
                      ? 'All Premium features are enabled. Turning this OFF temporarily locks Premium features without stopping your 30-day countdown.'
                      : 'Seluruh fitur Premium dapat digunakan. Mematikan tombol ini akan mengunci fitur Premium sementara tanpa menghentikan countdown 30 hari.'
                    : isEn
                    ? 'Your Premium membership has not ended. Feature access is temporarily disabled while your 30-day active countdown continues running.'
                    : 'Membership Premium Anda belum berakhir. Akses fitur dikunci sementara, dan masa aktif 30 hari tetap berjalan hingga tanggal kedaluwarsa.'}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center">
                <span
                  className={`text-xs font-bold uppercase tracking-wider tabular-nums ${
                    resolvedMembership.isPremiumAccessEnabled
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-800 dark:text-[#F5C451]'
                  }`}
                >
                  {resolvedMembership.isPremiumAccessEnabled ? 'ON' : 'OFF'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={resolvedMembership.isPremiumAccessEnabled}
                  aria-label={isEn ? 'Toggle Premium Access' : 'Tombol Akses Premium'}
                  disabled={isTogglingPremiumAccess}
                  onClick={handleTogglePremiumAccess}
                  data-testid="premium-access-toggle"
                  className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                    resolvedMembership.isPremiumAccessEnabled
                      ? 'bg-emerald-600 border-emerald-700 dark:bg-emerald-500 dark:border-emerald-400'
                      : 'bg-slate-300 border-slate-400 dark:bg-[#24385E] dark:border-[#3B5282]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      resolvedMembership.isPremiumAccessEnabled ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* 4-Unit Real-Time Countdown Strip (Always visible & running in both ON and OFF states) */}
            <div className="space-y-1.5">
              {resolvedMembership.isPremiumPaused && (
                <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#92600A] dark:text-[#F5C451]">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isEn
                      ? 'Active Period Countdown (Continues Running While Paused)'
                      : 'Countdown Masa Aktif Tetap Berjalan'}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-4 divide-x divide-[#E6C775]/45 dark:divide-[#F5C451]/20 border-y border-[#E6C775]/45 dark:border-[#F5C451]/20 py-3 text-center tabular-nums">
                <div className="px-2">
                  <span className="text-2xl sm:text-3xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] block leading-none">
                    {String(resolvedMembership.countdown.days).padStart(2, '0')}
                  </span>
                  <span className="text-xs font-medium text-[#92600A] dark:text-[#F5C451] mt-1.5 block">
                    {isEn ? 'Days' : 'Hari'}
                  </span>
                </div>
                <div className="px-2">
                  <span className="text-2xl sm:text-3xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] block leading-none">
                    {String(resolvedMembership.countdown.hours).padStart(2, '0')}
                  </span>
                  <span className="text-xs font-medium text-[#92600A] dark:text-[#F5C451] mt-1.5 block">
                    {isEn ? 'Hours' : 'Jam'}
                  </span>
                </div>
                <div className="px-2">
                  <span className="text-2xl sm:text-3xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] block leading-none">
                    {String(resolvedMembership.countdown.minutes).padStart(2, '0')}
                  </span>
                  <span className="text-xs font-medium text-[#92600A] dark:text-[#F5C451] mt-1.5 block">
                    {isEn ? 'Minutes' : 'Menit'}
                  </span>
                </div>
                <div className="px-2">
                  <span className="text-2xl sm:text-3xl font-bold font-display text-[#B8820D] dark:text-[#F5C451] block leading-none">
                    {String(resolvedMembership.countdown.seconds).padStart(2, '0')}
                  </span>
                  <span className="text-xs font-medium text-[#92600A] dark:text-[#F5C451] mt-1.5 block">
                    {isEn ? 'Seconds' : 'Detik'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#B0C0D8]">
              {resolvedMembership.startedAt && (
                <span>
                  {isEn ? 'Activated:' : 'Aktif sejak:'}{' '}
                  <strong className="text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                    {formatMembershipExpiryDate(resolvedMembership.startedAt, language)}
                  </strong>
                </span>
              )}
              <span>
                {isEn
                  ? 'Toggling access ON/OFF never extends, pauses, or resets the 30-day countdown.'
                  : 'Mengubah toggle ON/OFF tidak memperpanjang, menjeda, atau mengatur ulang countdown 30 hari.'}
              </span>
            </div>
          </div>
        ) : resolvedMembership.hasPreviouslyExpired ? (
          <div className="rounded-2xl bg-amber-50/70 dark:bg-[#111D35] border border-amber-300/80 dark:border-[#F5C451]/35 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] block">
                  {isEn ? 'Membership Status' : 'Status Membership'}
                </span>
                <span className="text-base sm:text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2 mt-0.5">
                  <span>{isEn ? 'Regular (Free)' : 'Reguler (Free)'}</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-[#F5C451]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {isEn ? 'Premium Active Period Has Ended' : 'Masa Aktif Premium Telah Berakhir'}
                </span>
              </div>
            </div>

            {/* Disabled Toggle State for Expired Membership */}
            <div className="rounded-xl border border-amber-300/70 dark:border-[#24385E] bg-white/70 dark:bg-[#0B1426] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block">
                  {isEn
                    ? 'Premium access toggle unavailable (Countdown: 0)'
                    : 'Toggle akses Premium dinonaktifkan (Countdown: 0)'}
                </span>
                <p className="text-[#64748B] dark:text-[#B0C0D8]">
                  {isEn
                    ? 'Your 30-day Premium period has expired. Purchase a new Premium membership to re-enable access.'
                    : 'Masa aktif telah habis. Dapatkan membership Premium baru untuk memperoleh akses kembali.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 opacity-60">
                <span className="text-xs font-bold uppercase text-slate-500 dark:text-[#8FA2BE]">
                  OFF
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={false}
                  aria-disabled={true}
                  disabled={true}
                  aria-label={isEn ? 'Premium Access Unavailable' : 'Tombol Akses Premium Tidak Tersedia'}
                  data-testid="premium-access-toggle"
                  className="relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border bg-slate-200 border-slate-300 dark:bg-[#152340] dark:border-[#24385E] cursor-not-allowed"
                >
                  <span className="inline-block h-5 w-5 transform rounded-full bg-white shadow-sm translate-x-1" />
                </button>
              </div>
            </div>

            {(resolvedMembership.expiredAt || resolvedMembership.expiresAt) && (
              <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                {isEn ? 'Ended on:' : 'Berakhir pada:'}{' '}
                <strong className="text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                  {formatMembershipExpiryDate(
                    resolvedMembership.expiredAt || resolvedMembership.expiresAt,
                    language
                  )}
                </strong>
              </p>
            )}

            <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
              {isEn
                ? 'Your account has returned to Regular. All workout logs, streaks, hydration, nutrition logs, and body measurements remain safely preserved. Upgrade anytime to unlock Premium tools for another 30 days.'
                : 'Akun Anda kini kembali menggunakan paket Reguler. Seluruh riwayat latihan, streak, hidrasi, catatan nutrisi, dan pengukuran tubuh tetap tersimpan aman. Upgrade kembali untuk membuka fitur Premium selama 30 hari.'}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] block">
                  {isEn ? 'Membership Status' : 'Status Membership'}
                </span>
                <span className="text-base sm:text-lg font-bold font-display text-[#2563EB] dark:text-[#60A5FA] mt-0.5 block">
                  {isEn ? 'Regular (Free)' : 'Reguler (Free)'}
                </span>
              </div>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451]" />
                <span>
                  {isEn ? 'Premium features locked' : 'Fitur Premium terkunci'}
                </span>
              </span>
            </div>

            {/* Disabled Toggle State for Regular/Free User */}
            <div className="rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#111D35] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <span className="font-bold text-[#111827] dark:text-[#F8FAFC] block">
                  {isEn
                    ? 'Premium access toggle unavailable (Countdown: 0)'
                    : 'Toggle akses Premium tidak aktif (Countdown: 0)'}
                </span>
                <p className="text-[#64748B] dark:text-[#B0C0D8]">
                  {isEn
                    ? 'Requires an active StartSehat Premium membership.'
                    : 'Memerlukan membership StartSehat Premium yang aktif untuk mengaktifkan kontrol akses.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 opacity-60">
                <span className="text-xs font-bold uppercase text-slate-500 dark:text-[#8FA2BE]">
                  OFF
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={false}
                  aria-disabled={true}
                  disabled={true}
                  aria-label={isEn ? 'Premium Access Unavailable' : 'Tombol Akses Premium Tidak Tersedia'}
                  data-testid="premium-access-toggle"
                  className="relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border bg-slate-200 border-slate-300 dark:bg-[#152340] dark:border-[#24385E] cursor-not-allowed"
                >
                  <span className="inline-block h-5 w-5 transform rounded-full bg-white shadow-sm translate-x-1" />
                </button>
              </div>
            </div>

            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
              {isEn
                ? 'Upgrade to StartSehat Premium (30-day access) to unlock Deep Body Analysis, Nutrition & Meal Tracking, Food Recommendations, Calorie/Macro Targets, Progressive Overload, and Weekly Evaluation.'
                : 'Upgrade ke StartSehat Premium (masa aktif 30 hari) untuk membuka Analisis Tubuh Mendalam, Pantauan Gizi & Makan, Saran Makanan, Target Kalori/Makro, Progressive Overload, dan Evaluasi Mingguan.'}
            </p>
          </div>
        )}
      </div>

      {/* SECTION 1: DATA PROFIL DASAR (Open section, no wrapper card) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
            <h2 className="text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
              {t('profile.userProfileHeading', 'User Physical Baseline & Preferences')}
            </h2>
          </div>
          <button
            onClick={() => setIsEditProfileOpen(true)}
            className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>{t('common.edit', 'Edit Profile')}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-4">
          <div>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{language === 'en' ? 'Height' : 'Tinggi Badan'}</span>
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block mt-1 tabular-nums">
              {assessment.heightCm ? `${assessment.heightCm} cm` : '—'}
            </span>
          </div>

          <div>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{language === 'en' ? 'Weight' : 'Berat Badan'}</span>
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block mt-1 tabular-nums">
              {assessment.weightKg ? `${assessment.weightKg} kg` : '—'}
            </span>
            <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] block mt-0.5 tabular-nums">
              {hasValidHw ? `BMI: ${bmi} (${bmiCategory})` : bmiCategory}
            </span>
          </div>

          <div>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">
              {language === 'en' ? 'Active Physical Goal' : 'Physical Goal Aktif'}
            </span>
            {(() => {
              const goalId = resolveActivePhysicalGoal(user);
              const def = PHYSICAL_GOAL_DEFINITIONS[goalId];
              const nutritionBundle = computeUserNutritionTargets(user, goalId, language);
              const nutritionTargets = nutritionBundle.targets;
              const isPaused = nutritionBundle.safetyGuard.isCalculationPaused || nutritionTargets.isPaused;
              return (
                <>
                  <span className="text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] block mt-1 line-clamp-1">
                    {language === 'en' ? def.shortTitleEn : def.shortTitleId}
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block mt-0.5 tabular-nums">
                    {isPaused
                      ? language === 'en'
                        ? 'Profile confirmation needed'
                        : 'Perlu konfirmasi data profil'
                      : `~${nutritionTargets.dailyCalories} ${language === 'en' ? 'kcal/day' : 'kkal/hari'}${nutritionTargets.isProvisional ? (language === 'en' ? ' (Provisional)' : ' (Sementara)') : ''} · ${assessment.level || 'beginner'}`}
                  </span>
                </>
              );
            })()}
          </div>

          <div>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{language === 'en' ? 'Experience & Routine' : 'Pengalaman & Rutinitas'}</span>
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block mt-1 line-clamp-1">
              {formatExperience(assessment.trainingExperience)}
            </span>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block mt-0.5">
              {formatConsistency(assessment.recentConsistency)}
            </span>
          </div>

          <div>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{language === 'en' ? 'Schedule & Duration' : 'Jadwal & Durasi'}</span>
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block mt-1 tabular-nums">
              {assessment.daysPerWeek || 3} {language === 'en' ? 'Days / Week' : 'Hari / Minggu'}
            </span>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block mt-0.5">
              {assessment.preferredDuration === '20_30_min'
                ? (language === 'en' ? '20–30 Minutes' : '20–30 Menit')
                : assessment.preferredDuration === '45_60_min'
                ? (language === 'en' ? '45–60 Minutes' : '45–60 Menit')
                : (language === 'en' ? '30–45 Minutes' : '30–45 Menit')}
            </span>
          </div>

          <div>
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{language === 'en' ? 'Joint Health' : 'Kondisi Sendi'}</span>
            {assessment.hasNoComplaints || !assessment.complaints || assessment.complaints.length === 0 ? (
              <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>{language === 'en' ? 'Pain-Free' : 'Bebas Keluhan'}</span>
              </span>
            ) : (
              <span className="text-sm font-semibold text-amber-600 dark:text-amber-400 block mt-1 truncate">
                {assessment.complaints.length} {language === 'en' ? 'Joints Protected' : 'Sendi Diproteksi'}
              </span>
            )}
            <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block mt-0.5 truncate">
              {assessment.injuryNotes ? `"${assessment.injuryNotes}"` : (language === 'en' ? 'Active protection' : 'Proteksi aktif')}
            </span>
          </div>
        </div>

        {user.pendingGoalProgramAdjustment && (
          <div className="p-3.5 rounded-xl bg-[#EAF1FB]/75 dark:bg-[#132549] border border-[#BFDBFE] dark:border-[#3B82F6]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <span className="font-bold text-[#1E3A8A] dark:text-[#DBEAFE] block">
                {language === 'en'
                  ? 'Optional AI Program Adjustment Pending'
                  : 'Usulan Penyesuaian Program AI Tersedia'}
              </span>
              <p className="text-[#475569] dark:text-[#B0C0D8]">
                {user.pendingGoalProgramAdjustment.rationale}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const updated = StorageService.dismissPendingGoalProgramAdjustment();
                  if (updated) onUpdateUser(updated);
                }}
                className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#24385E] bg-white dark:bg-[#152340] text-xs font-semibold cursor-pointer"
              >
                {language === 'en' ? 'Keep Current' : 'Pertahankan'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const updated = StorageService.applyPendingGoalProgramAdjustment();
                  if (updated) onUpdateUser(updated);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                {language === 'en' ? 'Apply AI Program' : 'Terapkan'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 1.5: PERALATAN LATIHAN SAYA (Open hairline-separated section) */}
      <div className="pt-6 border-t border-[#E4E8EF] dark:border-[#223457] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>{language === 'en' ? 'My Training Equipment' : 'Peralatan Latihan Saya'}</span>
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-0.5">
              {language === 'en'
                ? 'Update equipment inventory anytime without resetting workout progress.'
                : 'Tambah, ubah, atau hapus peralatan latihan kapan saja tanpa mereset progres.'}
            </p>
          </div>
          {onOpenEquipmentManager && (
            <button
              type="button"
              onClick={onOpenEquipmentManager}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/35 hover:bg-[#2563EB] hover:text-white text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'Add / Edit Equipment' : 'Tambah / Ubah Peralatan'}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
          {equipmentChips.map((chip, chipIdx) => (
            <span
              key={`${chip.tool}_${chipIdx}`}
              className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{chip.label}</span>
              {chip.detail && (
                <span className="text-xs font-normal text-[#64748B] dark:text-[#B0C0D8]">
                  · {chip.detail}
                </span>
              )}
            </span>
          ))}
        </div>

        {user.equipmentUpdatedAt && (
          <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
            {language === 'en' ? 'Last equipment update:' : 'Terakhir diperbarui:'}{' '}
            <strong className="text-[#111827] dark:text-[#F8FAFC] tabular-nums">
              {user.equipmentUpdatedAt.split('T')[0]}
            </strong>
          </p>
        )}
      </div>

      {/* SECTION 2: BAGIAN KHUSUS DATA KEMAMPUAN GERAKAN (Open header + grid without outer wrapper box) */}
      <div className="pt-6 border-t border-[#E4E8EF] dark:border-[#223457] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>{t('profile.capabilitiesListHeading', 'Exercise Capability Registry')}</span>
              </h2>
              <span
                data-testid="capabilities-registry-count"
                className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] bg-[#EAF1FB] dark:bg-[#163063] border border-[#BFDBFE]/70 dark:border-[#3B82F6]/35 px-2.5 py-0.5 rounded-lg tabular-nums"
              >
                {filteredExercises.length !== activeTabTotalCount
                  ? language === 'en'
                    ? `${filteredExercises.length} of ${activeTabTotalCount} Movements`
                    : `${filteredExercises.length} dari ${activeTabTotalCount} Gerakan`
                  : language === 'en'
                  ? `${filteredExercises.length} Movements`
                  : `${filteredExercises.length} Gerakan`}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-1">
              {language === 'en'
                ? 'Measured performance data across bodyweight, dumbbells, and gym machines.'
                : 'Data terukur untuk gerakan berat badan, dumbbell, dan mesin gym.'}
              <span
                data-testid="capabilities-category-breakdown"
                className="ml-1.5 font-medium text-[#111827] dark:text-[#E2E8F0] tabular-nums"
              >
                ({tabCounts.bodyweight} Bodyweight · {tabCounts.dumbbell} Dumbbell · {tabCounts.gym_machine}{' '}
                {language === 'en' ? 'Gym/Machine' : 'Gym/Mesin'})
              </span>
            </p>
            {filterMyEquipmentOnly && tabCounts.mainTotal < ALL_CAPABILITY_EXERCISES.length && (
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 flex flex-wrap items-center gap-1.5">
                <span>
                  {language === 'en'
                    ? `Filtered to your equipment (${tabCounts.mainTotal} of ${ALL_CAPABILITY_EXERCISES.length} main movements shown).`
                    : `Sedang difilter sesuai alat Anda (${tabCounts.mainTotal} dari ${ALL_CAPABILITY_EXERCISES.length} gerakan utama).`}
                </span>
                <button
                  type="button"
                  onClick={() => setFilterMyEquipmentOnly(false)}
                  className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  {language === 'en'
                    ? `Show All (${ALL_CAPABILITY_EXERCISES.length})`
                    : `Tampilkan Semua (${ALL_CAPABILITY_EXERCISES.length})`}
                </button>
              </p>
            )}
          </div>

          {/* Search bar */}
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#B0C0D8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'en' ? 'Search exercise or muscle...' : 'Cari gerakan atau otot...'}
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#111827] dark:text-[#F8FAFC] placeholder:dark:text-[#8FA2BE] focus:outline-hidden focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-[#64748B] dark:text-[#B0C0D8] cursor-pointer"
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Categories Tabs & Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E4E8EF] dark:border-[#223457]">
          <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-[#081020] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] overflow-x-auto">
            <button
              type="button"
              data-testid="capabilities-tab-all"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'all'
                  ? 'bg-white dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {t('profile.allCategories', 'All Categories')} ({tabCounts.all})
            </button>
            <button
              type="button"
              data-testid="capabilities-tab-bodyweight"
              onClick={() => setActiveTab('bodyweight')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'bodyweight'
                  ? 'bg-white dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {t('profile.tabBodyweight', 'A. Bodyweight / No Equipment')} ({tabCounts.bodyweight})
            </button>
            <button
              type="button"
              data-testid="capabilities-tab-dumbbell"
              onClick={() => setActiveTab('dumbbell')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'dumbbell'
                  ? 'bg-white dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {t('profile.tabDumbbell', 'B. Dumbbell Exercises')} ({tabCounts.dumbbell})
            </button>
            <button
              type="button"
              data-testid="capabilities-tab-gym_machine"
              onClick={() => setActiveTab('gym_machine')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition whitespace-nowrap cursor-pointer tabular-nums ${
                activeTab === 'gym_machine'
                  ? 'bg-white dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {t('profile.tabGym', 'C. Gym & Machine Exercises')} ({tabCounts.gym_machine})
            </button>
          </div>

          {/* Status Segmented Filter */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-xs text-[#687386] dark:text-[#B0C0D8] hidden sm:inline">Status:</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#F8FAFC] dark:bg-[#081020] rounded-lg border border-[#E4E8EF] dark:border-[#1E2F50]">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-[#163063] text-[#202938] dark:text-[#F8FAFC] shadow-2xs font-semibold'
                    : 'text-[#687386] dark:text-[#B0C0D8]'
                }`}
              >
                {t('profile.statusAll', 'All')}
              </button>
              <button
                onClick={() => setStatusFilter('recorded')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition cursor-pointer ${
                  statusFilter === 'recorded'
                    ? 'bg-white dark:bg-[#163063] text-emerald-700 dark:text-emerald-400 shadow-2xs font-semibold'
                    : 'text-[#687386] dark:text-[#B0C0D8]'
                }`}
              >
                {t('profile.statusRecorded', 'Recorded')}
              </button>
              <button
                onClick={() => setStatusFilter('unrecorded')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition cursor-pointer ${
                  statusFilter === 'unrecorded'
                    ? 'bg-white dark:bg-[#163063] text-[#202938] dark:text-[#F8FAFC] shadow-2xs font-semibold'
                    : 'text-[#687386] dark:text-[#B0C0D8]'
                }`}
              >
                {t('profile.statusUnrecorded', 'Unrecorded')}
              </button>
            </div>
          </div>
        </div>

        {/* Exercises Cards Grid */}
        {filteredExercises.length === 0 ? (
          <div className="p-8 text-center bg-[#F8FAFC] dark:bg-[#0B1426] rounded-2xl border border-[#E4E8EF] dark:border-[#223457] space-y-3">
            <Info className="w-6 h-6 text-[#687386] dark:text-[#B0C0D8] mx-auto" />
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[#202938] dark:text-[#F8FAFC]">
                Tidak ada gerakan yang sesuai dengan kriteria filter
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] max-w-md mx-auto">
                Coba ubah kata kunci pencarian atau aktifkan opsi "Tampilkan Semua Alat". Anda juga dapat memasukkan gerakan baru melalui tombol Tambah Data Gerakan.
              </p>
            </div>
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setFilterMyEquipmentOnly(false);
              }}
              className="px-4 py-2 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredExercises.map((def) => {
              const isBw = def.category === 'bodyweight';
              const resolvedBw = isBw
                ? findCapabilityBodyweightRecord(user, effectiveCapabilities, def.id)
                : null;
              const resolvedRes = !isBw ? effectiveCapabilities.resistanceMap[def.id] : undefined;
              const bwRecord = resolvedBw?.record;
              const resRecord = resolvedRes?.record;
              const hasData = isBw ? Boolean(bwRecord) : Boolean(resRecord);
              const recordSource = isBw ? resolvedBw?.source : resolvedRes?.source;
              const baselineRef = isBw ? resolvedBw?.baseline : resolvedRes?.baseline;

              const lastUpdatedDate =
                (isBw ? bwRecord?.measuredDate : resRecord?.measuredDate) ||
                latestSession?.date ||
                'Terverifikasi';

              return (
                <div
                  key={def.id}
                  data-testid="capability-card"
                  data-exercise-id={def.id}
                  data-exercise-category={def.category}
                  data-exercise-group={def.registryGroup || 'main_workout'}
                  className={`p-5 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                    hasData
                      ? 'bg-white dark:bg-[#111D35] border-[#E4E8EF] dark:border-[#223457] hover:border-[#2563EB]/40 dark:hover:border-[#3B82F6]/50 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]'
                      : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#1D2D4C]'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top Row: Name & Subtle Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[#202938] dark:text-[#F8FAFC] leading-snug">
                          {def.name}
                        </h3>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5">
                          {def.targetMuscleGroup} · {def.equipmentLabel}
                        </p>
                      </div>

                      {hasData ? (
                        <span
                          className={`shrink-0 text-xs font-semibold flex items-center gap-1 ${
                            recordSource === 'progressive_overload'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {recordSource === 'progressive_overload' ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {recordSource === 'progressive_overload'
                              ? language === 'en'
                                ? 'Overload'
                                : 'Overload'
                              : language === 'en'
                              ? 'Recorded'
                              : 'Terdata'}
                          </span>
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs font-medium text-[#687386] dark:text-[#B0C0D8]">
                          Belum ada data
                        </span>
                      )}
                    </div>

                    {/* Centralized Static Exercise Illustration or Placeholder */}
                    <ExerciseVisualMedia
                      exercise={{
                        id: def.id,
                        canonicalId: def.id,
                        name: def.name,
                        equipment: def.equipmentLabel,
                      }}
                      variant="compact"
                    />

                    {/* Capability Metrics Readout (Flat, Unboxed) */}
                    {hasData ? (
                      <div className="pt-3 border-t border-[#E4E8EF]/70 dark:border-[#223457] space-y-1.5 text-xs">
                        {isBw && bwRecord ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-lg font-bold font-display text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                                  {bwRecord.durationSeconds !== undefined
                                    ? `${bwRecord.durationSeconds} Detik`
                                    : def.unit.includes('siklus')
                                    ? `${bwRecord.reps || 0} Siklus`
                                    : `${bwRecord.reps || 0} Reps`}
                                </span>
                                <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                                  {bwRecord.durationSeconds !== undefined
                                    ? 'Durasi Terukur'
                                    : def.unit.includes('siklus')
                                    ? 'Pernapasan'
                                    : 'Bersih'}
                                  {bwRecord.workingWeightKg ? ` + ${bwRecord.workingWeightKg} kg` : ''}
                                </span>
                              </div>

                              {bwRecord.difficultyRating && (
                                <DifficultyFlameRating value={bwRecord.difficultyRating} size="sm" readOnly />
                              )}
                            </div>

                            <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                              Variasi: <strong className="text-[#202938] dark:text-[#F8FAFC]">{bwRecord.movementVariation || 'Standar'}</strong>
                              {' · '}Diukur: <strong className="text-[#202938] dark:text-[#F8FAFC] tabular-nums">{lastUpdatedDate}</strong>
                            </p>

                            {recordSource === 'progressive_overload' &&
                              baselineRef &&
                              (baselineRef.reps !== undefined || baselineRef.durationSeconds !== undefined) && (
                                <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                                  Baseline Day 1:{' '}
                                  <strong className="text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                                    {baselineRef.durationSeconds !== undefined
                                      ? `${baselineRef.durationSeconds} detik`
                                      : `${baselineRef.reps} reps`}
                                  </strong>
                                  {baselineRef.measuredDate ? ` (${baselineRef.measuredDate})` : ''}
                                </p>
                              )}

                            {bwRecord.notes && (
                              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] italic line-clamp-1">
                                "{bwRecord.notes}"
                              </p>
                            )}
                          </>
                        ) : resRecord ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-lg font-bold font-display text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                                  {resRecord.weightKg} kg
                                </span>
                                <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                                  {resRecord.loadType === 'per_dumbbell'
                                    ? 'per sisi dumbbell'
                                    : resRecord.loadType === 'total_both'
                                    ? 'total beban'
                                    : resRecord.loadType === 'barbell_total'
                                    ? 'total barbel'
                                    : resRecord.loadType === 'machine_stack'
                                    ? 'pin mesin'
                                    : resRecord.loadType === 'cable_stack'
                                    ? 'pin kabel'
                                    : 'beban kerja'}
                                </span>
                              </div>

                              <span className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                                {resRecord.sets} set × {resRecord.reps} reps
                              </span>
                            </div>

                            <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                              {resRecord.movementVariation && (
                                <>
                                  Variasi: <strong className="text-[#202938] dark:text-[#F8FAFC]">{resRecord.movementVariation}</strong> ·{' '}
                                </>
                              )}
                              Diukur: <strong className="text-[#202938] dark:text-[#F8FAFC] tabular-nums">{lastUpdatedDate}</strong>
                            </p>

                            {recordSource === 'progressive_overload' &&
                              baselineRef &&
                              baselineRef.weightKg !== undefined && (
                                <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                                  Baseline Day 1:{' '}
                                  <strong className="text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                                    {baselineRef.weightKg} kg × {baselineRef.reps || 0} reps
                                  </strong>
                                  {baselineRef.measuredDate ? ` (${baselineRef.measuredDate})` : ''}
                                </p>
                              )}

                            {resRecord.notes && (
                              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] italic line-clamp-1">
                                "{resRecord.notes}"
                              </p>
                            )}
                          </>
                        ) : null}
                      </div>
                    ) : (
                      <p className="pt-3 border-t border-[#E4E8EF]/60 dark:border-[#1D2D4C] text-xs text-[#687386] dark:text-[#B0C0D8]">
                        Belum ada catatan repetisi atau beban untuk gerakan ini.
                      </p>
                    )}
                  </div>

                  {/* Action Buttons Row */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4E8EF]/70 dark:border-[#223457]/70 text-xs">
                    {hasData ? (
                      <>
                        <button
                          onClick={() => {
                            setDeleteTarget({
                              type: isBw ? 'bodyweight' : 'resistance',
                              id: isBw ? bwRecord!.id : resRecord!.id,
                              name: def.name,
                            });
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus Data</span>
                        </button>

                        <button
                          onClick={() => {
                            setSelectedDefinitionForModal(def);
                            if (isBw && bwRecord) {
                              setEditingDataForModal({
                                isBodyweight: true,
                                reps: bwRecord.reps,
                                durationSeconds: bwRecord.durationSeconds,
                                variation: bwRecord.movementVariation,
                                difficultyRating: bwRecord.difficultyRating,
                                notes: bwRecord.notes,
                                exerciseName: def.name,
                              });
                            } else if (resRecord) {
                              setEditingDataForModal({
                                isBodyweight: false,
                                weightKg: resRecord.weightKg,
                                reps: resRecord.reps,
                                sets: resRecord.sets,
                                loadType: resRecord.loadType,
                                notes: resRecord.notes,
                                exerciseName: def.name,
                                category: def.category,
                                equipmentType: resRecord.equipmentType,
                              });
                            }
                            setIsCapabilityModalOpen(true);
                          }}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] hover:border-[#2563EB] dark:hover:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                          <span>Edit</span>
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => {
                          setSelectedDefinitionForModal(def);
                          setEditingDataForModal(null);
                          setIsCapabilityModalOpen(true);
                        }}
                        className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Catat Kemampuan</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {unmappedAuditItems.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {language === 'en'
                  ? `Performance Logs Flagged for Audit (${unmappedAuditItems.length})`
                  : `Catatan Gerakan Ditandai untuk Audit (${unmappedAuditItems.length})`}
              </span>
            </div>
            <p className="text-xs text-amber-800/90 dark:text-amber-200/90 leading-relaxed">
              {language === 'en'
                ? 'Combined superset pairs or unrecognized movements remain safely stored in Progressive Overload history without being merged blindly into single Registry entries:'
                : 'Gerakan superset gabungan atau gerakan khusus yang tidak dapat dipetakan 1:1 tetap aman tersimpan di riwayat Progressive Overload tanpa digabung sembarangan ke Registry:'}
            </p>
            <ul className="space-y-1 text-xs text-amber-900 dark:text-amber-200 pl-4 list-disc">
              {unmappedAuditItems.map((item) => (
                <li key={item.exerciseId}>
                  <strong>{item.exerciseName}</strong> · {item.logsCount}{' '}
                  {language === 'en' ? 'logs' : 'catatan'} ({item.latestDate}) —{' '}
                  {item.reason === 'combined_superset'
                    ? language === 'en'
                      ? 'Combined superset (audit)'
                      : 'Superset gabungan (audit)'
                    : language === 'en'
                    ? 'Needs movement mapping audit'
                    : 'Perlu audit pemetaan gerakan'}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* SECTION 3: RIWAYAT SNAPSHOT ADAPTASI PROGRAM (Open hairline section) */}
      {(user.programAdaptationHistory || []).length > 0 && (
        <div className="pt-6 border-t border-[#E4E8EF] dark:border-[#223457] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
                <History className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>{language === 'en' ? 'Program Adaptation Snapshots' : 'Riwayat Snapshot Program'}</span>
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-0.5">
                {language === 'en'
                  ? 'Archived schedules saved before each equipment adaptation so all past training sessions remain traceable.'
                  : 'Arsip jadwal sebelum setiap adaptasi peralatan agar riwayat sesi dan progres masa lalu tetap dapat ditelusuri.'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#E4E8EF] dark:divide-[#223457] border-t border-[#E4E8EF] dark:border-[#223457]">
            {(user.programAdaptationHistory || [])
              .slice()
              .reverse()
              .map((snap) => (
                <div
                  key={snap.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                        {snap.programTitle}
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] tabular-nums">
                        · {snap.savedAt.split('T')[0]}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                      {snap.equipmentSummary}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] shrink-0 tabular-nums">
                    {snap.schedule.length}{' '}
                    {language === 'en' ? 'days archived' : 'hari diarsipkan'}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Deleting Capability Record */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl p-6 shadow-xl dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_48px_-12px_rgba(2,6,23,0.85)] space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC]">
                  Hapus Data Kemampuan?
                </h3>
                <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                  {deleteTarget.name}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
              Data kemampuan untuk <strong>{deleteTarget.name}</strong> akan dikembalikan ke status "Belum ada data". Riwayat sesi latihan Anda yang sudah selesai tidak akan terpengaruh.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs"
              >
                Hapus Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        user={user}
        onProfileUpdated={(fresh) => {
          onUpdateUser(fresh);
          setToastNotice('Profil dasar berhasil diperbarui!');
          setTimeout(() => setToastNotice(null), 4000);
        }}
        onRetakeFullQuestionnaire={onRetakeFullQuestionnaire}
        onOpenEquipmentManager={onOpenEquipmentManager}
      />

      <CapabilityRecordModal
        isOpen={isCapabilityModalOpen}
        onClose={() => {
          setIsCapabilityModalOpen(false);
          setSelectedDefinitionForModal(null);
          setEditingDataForModal(null);
        }}
        user={user}
        initialDefinition={selectedDefinitionForModal}
        initialData={editingDataForModal}
        onSaveBodyweight={handleSaveBodyweight}
        onSaveResistance={handleSaveResistance}
      />

      {!onOpenUpgradeModal && (
        <PremiumUpgradeModal
          isOpen={isLocalUpgradeOpen}
          onClose={() => setIsLocalUpgradeOpen(false)}
          user={user}
          onUpdateUser={onUpdateUser}
          onConfirmUpgrade={() => setIsLocalUpgradeOpen(false)}
        />
      )}
    </div>
  );
};
