import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  UserProfile,
  WorkoutProgram,
  WorkoutDay,
  FitnessAssessmentSession,
  SpecificEquipment,
  ExercisePerformanceLog,
  ThemeMode,
  WorkoutSplitType,
  AdaptiveProgramProposal,
} from '../types';
import { WORKOUT_PROGRAMS } from '../data/programsData';
import {
  getProgramById,
  adaptProgramToUser,
  getUserEquippedTools,
  generateDataFlowDiagnosticReport,
  getHypertrophyCatalog,
} from '../services/programEngine';
import {
  calculateDailyNutritionProgress,
} from '../services/nutritionEngine';
import {
  computeUserNutritionTargets,
  evaluateAiRecommendedPhysicalGoal,
  PHYSICAL_GOAL_DEFINITIONS,
  recommendWorkoutProgramForUser,
  resolveActivePhysicalGoal,
} from '../services/physicalGoalService';
import {
  StorageService,
  isDayCompletedInCycleRange,
  hasValidatedDay1Assessment,
  isDayOneInitialAssessmentSlot,
  isAssessmentOnlyWorkoutRecord,
} from '../services/storageService';
import { formatDisplayDate } from '../services/dateService';
import { getCountryDisplayName, resolveUserCountryOfOrigin } from '../data/countries';
import { useAutoDateRollover } from '../hooks/useAutoDateRollover';
import { auth, saveUserProfileToFirestoreStrict } from '../services/firebase';
import { createHydrationActionController } from '../services/hydrationAction';
import { useLanguage } from '../i18n/LanguageContext';
import { WorkoutPlayerModal } from './WorkoutPlayerModal';
import { FitnessAssessmentModal } from './FitnessAssessmentModal';
import { BodyCompositionModal } from './BodyCompositionModal';
import { MealTrackerModal } from './MealTrackerModal';
import { NutritionProgressCircle } from './NutritionProgressCircle';
import { ProfileCapabilitiesView } from './ProfileCapabilitiesView';
import { EditProfileModal } from './EditProfileModal';
import { WeeklyWorkoutEvaluationCard } from './WeeklyWorkoutEvaluationCard';
import { StatusAuditModal, BiometricProfileModal } from './DashboardInfoModals';
import { PremiumUpgradeModal } from './PremiumUpgradeModal';
import { ProgressiveOverloadModal } from './ProgressiveOverloadModal';
import { EquipmentManagerModal } from './EquipmentManagerModal';
import { AdaptiveProgramProposalModal } from './AdaptiveProgramProposalModal';
import { ExerciseVisualMedia } from './ExerciseIllustration';
import {
  getSynchronizedNowMs,
  parseTimestampMs,
  resolveMembershipStatus,
  syncServerTimeOffset,
} from '../services/membershipService';
import { WinRateView } from './WinRateView';
import { BottomNavBar } from './BottomNavBar';
import { calculateWinRateSummary, formatWinRatePercent, WinRatePeriod } from '../services/winRateEngine';
import {
  Flame,
  Droplets,
  Dumbbell,
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
  Download,
  Upload,
  RefreshCw,
  Info,
  Shield,
  Plus,
  Scale,
  X,
  Activity,
  Award,
  AlertCircle,
  FileCheck,
  Check,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Target,
  TrendingUp,
  Zap,
  HelpCircle,
  Lock,
  ArrowRight,
  ClipboardList,
  User,
  Layers,
  Utensils,
  Eye,
  Crown,
  Camera,
} from 'lucide-react';

interface DashboardProps {
  user: UserProfile;
  todayDateKey?: string;
  onUpdateUser: (updatedUser: UserProfile) => void;
  onRetakeAssessment: () => void;
  onOpenTestingGuide: () => void;
  onOpenAuth?: (mode?: 'login' | 'register') => void;
  onLogout?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  desktopFooter?: React.ReactNode;
}

const formatShortWorkoutTitle = (rawTitle: string): string => {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/^(?:Hari|Day)\s*\d+\s*[:·\-–]\s*/i, '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  todayDateKey,
  onUpdateUser,
  onRetakeAssessment,
  onOpenTestingGuide: _onOpenTestingGuide,
  onOpenAuth: _onOpenAuth,
  desktopFooter,
}) => {
  const { language, t } = useLanguage();
  const activeProgramId = user.activeProgramId || 'beginner_foundation';
  const rawProgram: WorkoutProgram =
    getProgramById(activeProgramId) || WORKOUT_PROGRAMS[0];

  // Effective user for active workout schedule generation: preserves previous schedule until user confirms adaptation
  const effectiveWorkoutUser = useMemo(() => {
    if (!user.appliedProgramEquipmentOverride) return user;
    return {
      ...user,
      assessment: user.appliedProgramEquipmentOverride,
      equipmentInventory: undefined,
      equipmentUpdatedAt: undefined,
    };
  }, [user]);

  // ADAPT PROGRAM DYNAMICALLY BASED ON MANDATORY VERIFIED EQUIPMENT,
  // PHYSICAL COMPLAINTS, AND DAY 1 ASSESSMENT PERFORMANCE
  const { adaptedProgram, insights } = useMemo(() => {
    return adaptProgramToUser(rawProgram, effectiveWorkoutUser);
  }, [rawProgram, effectiveWorkoutUser]);

  const activeProgram: WorkoutProgram = adaptedProgram;

  const { currentDateKey: autoDateKey } = useAutoDateRollover();
  const todayStr = todayDateKey || autoDateKey;

  const todaySchedule = useMemo(() => {
    return StorageService.getScheduledProgramDayForDate(activeProgram, user, todayStr);
  }, [activeProgram, user, todayStr]);

  // Active workout player & fitness assessment modal state
  // Defaults to today's calendar-aligned workout day
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(() => {
    return todaySchedule.scheduledDay.dayNumber;
  });
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [playerInitialTab, setPlayerInitialTab] = useState<'warmup' | 'workout'>('warmup');
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);
  const [isBodyCompModalOpen, setIsBodyCompModalOpen] = useState(false);
  const [isMealTrackerOpen, setIsMealTrackerOpen] = useState(false);
  const [mealTrackerInitialTab, setMealTrackerInitialTab] = useState<'form' | 'camera' | 'list' | 'targets'>('form');
  const [isProgressiveOverloadOpen, setIsProgressiveOverloadOpen] = useState(false);
  const [isPremiumUpgradeOpen, setIsPremiumUpgradeOpen] = useState(false);
  const [premiumFeatureFocus, setPremiumFeatureFocus] = useState<string | undefined>(undefined);
  const [programExplorerOpen, setProgramExplorerOpen] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [showDashboardRepeatDialog, setShowDashboardRepeatDialog] = useState<boolean>(false);
  const [showRetakeConfirmModal, setShowRetakeConfirmModal] = useState<boolean>(false);
  const [expandedDiagnosticExId, setExpandedDiagnosticExId] = useState<string | null>(null);
  const [isDiagnosticModalOpen, setIsDiagnosticModalOpen] = useState<boolean>(false);
  const [isEquipmentManagerOpen, setIsEquipmentManagerOpen] = useState<boolean>(false);
  const [activeAdaptiveProposal, setActiveAdaptiveProposal] = useState<AdaptiveProgramProposal | null>(null);
  const [isStatusAuditOpen, setIsStatusAuditOpen] = useState<boolean>(false);
  const [isBiometricModalOpen, setIsBiometricModalOpen] = useState<boolean>(false);

  // Sidebar navigation state (Workout Program, Profile & Capabilities, or Win Rate)
  const [activeSidebarMenu, setActiveSidebarMenu] = useState<'workout' | 'capabilities' | 'win_rate'>(() => {
    try {
      const saved = localStorage.getItem('eazyfit_dashboard_tab');
      if (saved === 'capabilities') return 'capabilities';
      if (saved === 'win_rate') return 'win_rate';
    } catch (e) {}
    return 'workout';
  });
  const [winRatePeriod, setWinRatePeriod] = useState<WinRatePeriod>('7d');
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);

  // Progressive disclosure: hide exercise list until user requests via "Lihat Menu Latihan"
  const [isExerciseMenuOpen, setIsExerciseMenuOpen] = useState<boolean>(false);

  // Responsive mobile navigation tab ('today' | 'quick_access' | 'capabilities' | 'win_rate')
  const [mobileTab, setMobileTab] = useState<'today' | 'quick_access' | 'capabilities' | 'win_rate'>(() => {
    try {
      const saved = localStorage.getItem('eazyfit_dashboard_tab');
      if (saved === 'capabilities') return 'capabilities';
      if (saved === 'win_rate') return 'win_rate';
    } catch (e) {}
    return 'today';
  });

  const hypertrophyCatalog = useMemo(() => {
    return getHypertrophyCatalog(user?.assessment, language);
  }, [user?.assessment, language]);

  const mainContentScrollRef = useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    try {
      localStorage.setItem('eazyfit_dashboard_tab', activeSidebarMenu);
    } catch (e) {}
    if (mainContentScrollRef.current) {
      mainContentScrollRef.current.scrollTop = 0;
    }
  }, [activeSidebarMenu]);

  React.useEffect(() => {
    const handleSyncWorkoutTab = () => {
      setActiveSidebarMenu('workout');
      setMobileTab('today');
    };
    window.addEventListener('startset:dashboard-tab-workout', handleSyncWorkoutTab);
    return () => window.removeEventListener('startset:dashboard-tab-workout', handleSyncWorkoutTab);
  }, []);

  const nextWorkoutDay: WorkoutDay = todaySchedule.scheduledDay;

  // Keep selectedDayNumber synced to today's calendar day when program or calendar date changes
  React.useEffect(() => {
    setSelectedDayNumber(todaySchedule.scheduledDay.dayNumber);
  }, [user.activeProgramId, todayStr, todaySchedule.scheduledDay.dayNumber]);

  const currentDaySchedule: WorkoutDay =
    activeProgram.schedule.find((s) => s.dayNumber === selectedDayNumber) ||
    activeProgram.schedule[0];

  const hasCompletedFitnessAssessment = hasValidatedDay1Assessment(user);
  const activeScheduleWeek = todaySchedule.cycleWeek;
  const isTodayDayOneAssessmentSlot = isDayOneInitialAssessmentSlot(
    nextWorkoutDay.dayNumber,
    activeScheduleWeek,
    hasCompletedFitnessAssessment,
    nextWorkoutDay.isAssessmentDay
  );
  const isSelectedDayOneAssessmentSlot = isDayOneInitialAssessmentSlot(
    selectedDayNumber,
    activeScheduleWeek,
    hasCompletedFitnessAssessment,
    currentDaySchedule.isAssessmentDay
  );

  // Program completion states scoped to current week cycle and today
  const isSelectedDayDoneInCycle = isDayCompletedInCycleRange(
    activeProgram.id,
    selectedDayNumber,
    user.completedWorkouts,
    todaySchedule.cycleStartDateKey,
    todaySchedule.cycleEndDateKey,
    { excludeAssessmentOnly: !isSelectedDayOneAssessmentSlot }
  );

  const isSelectedDayDone = isSelectedDayDoneInCycle;

  const isSelectedDayDoneToday = StorageService.isDayCompletedToday(
    activeProgram.id,
    selectedDayNumber,
    user.completedWorkouts,
    todayStr,
    { excludeAssessmentOnly: !isSelectedDayOneAssessmentSlot }
  );

  const programProgress = useMemo(() => {
    return StorageService.getProgramProgress(activeProgram, user.completedWorkouts);
  }, [activeProgram, user.completedWorkouts]);

  const evaluationLifecycle = useMemo(() => {
    return StorageService.resolveWeeklyEvaluationLifecycle(activeProgram, user, todayStr);
  }, [activeProgram, user, todayStr]);

  const currentWeekNumber = evaluationLifecycle.evaluationWeek;
  const weekCompletionStatus = evaluationLifecycle.completionStatus;
  const isCurrentWeekEvalSubmitted = evaluationLifecycle.isCurrentCycleEvalSubmitted;

  // User verified tools with full user profile context (preserves pull up test & equipment)
  const userTools = getUserEquippedTools(user.assessment, user);

  // Mandatory Day 1 Onboarding & Access State Gate (Requirement 1 & 2)
  const accessState = StorageService.getUserAccessState(user);
  const isProgramReady = accessState === 'program_ready';
  const [, setPromoRenderTick] = useState(0);
  const [liveNowMs, setLiveNowMs] = useState<number>(() => getSynchronizedNowMs());
  useEffect(() => {
    const handlePromoChange = () => {
      setPromoRenderTick((t) => t + 1);
      setLiveNowMs(getSynchronizedNowMs());
    };
    window.addEventListener('startset:promo-status-changed', handlePromoChange);
    window.addEventListener('startset:membership-expired', handlePromoChange);
    return () => {
      window.removeEventListener('startset:promo-status-changed', handlePromoChange);
      window.removeEventListener('startset:membership-expired', handlePromoChange);
    };
  }, []);

  const resolvedMembership = useMemo(
    () => resolveMembershipStatus(user, liveNowMs),
    [user, liveNowMs]
  );
  const isPremiumActive = resolvedMembership.isPremiumActive;

  // Live automatic expiration watcher inside Dashboard: immediately closes Premium modals on expiry
  useEffect(() => {
    let cancelled = false;
    let timerId: number | undefined;

    const evaluateExpiry = () => {
      if (cancelled) return;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        timerId = undefined;
      }

      const nowMs = getSynchronizedNowMs();
      setLiveNowMs(nowMs);
      const latest = StorageService.getCurrentUser() || user;
      const expRes = StorageService.checkAndApplyPremiumExpiration({
        user: latest,
        nowMs,
        save: true,
      });

      if (expRes.changed && expRes.user) {
        onUpdateUser({ ...expRes.user });
        if (!StorageService.isGuestUser(expRes.user)) {
          saveUserProfileToFirestoreStrict(expRes.user).catch(() => {});
        }
        if (expRes.expired) {
          setIsBodyCompModalOpen(false);
          setIsMealTrackerOpen(false);
          setIsProgressiveOverloadOpen(false);
          setBackupNotice(
            language === 'en'
              ? 'Your 30-day Premium access has ended. Switched back to Regular while keeping all your history.'
              : 'Masa aktif Premium 30 hari Anda telah berakhir. Akun beralih ke paket Reguler tanpa menghapus riwayat data Anda.'
          );
          setTimeout(() => setBackupNotice(null), 6000);
        }
      }

      const status = resolveMembershipStatus(expRes.user || latest, nowMs);
      if (status.hasActivePremiumMembership && status.expiresAt) {
        const expiresMs = parseTimestampMs(status.expiresAt);
        if (expiresMs !== null) {
          const remainingMs = Math.max(50, expiresMs - nowMs);
          const delayMs = Math.min(remainingMs + 50, 3_600_000);
          timerId = window.setTimeout(evaluateExpiry, delayMs);
        }
      }
    };

    const syncAndCheck = () => {
      syncServerTimeOffset()
        .catch(() => 0)
        .finally(() => {
          evaluateExpiry();
        });
    };

    syncAndCheck();
    window.addEventListener('focus', syncAndCheck);
    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.removeEventListener('focus', syncAndCheck);
    };
  }, [
    user.id,
    user.membershipTier,
    user.premiumExpiresAt,
    user.premiumAccessEnabled,
    language,
    onUpdateUser,
  ]);

  const handleProtectedAction = (featureName: string, action: () => void) => {
    const freshStatus = resolveMembershipStatus(StorageService.getCurrentUser() || user, getSynchronizedNowMs());
    if (freshStatus.isPremiumActive) {
      action();
    } else {
      setPremiumFeatureFocus(featureName);
      setIsPremiumUpgradeOpen(true);
    }
  };

  // Real-time Data-Flow Diagnostic Report (Requirement 4 & Diagnostics)
  const diagnosticReport = useMemo(() => {
    return generateDataFlowDiagnosticReport(user, activeProgram);
  }, [user, activeProgram]);

  const liveStreakDays = useMemo(() => {
    return StorageService.calculateStreak(user.completedWorkouts, todayStr, {
      program: activeProgram,
      programStartDate: todaySchedule.startDateKey,
    });
  }, [user.completedWorkouts, todayStr, activeProgram, todaySchedule.startDateKey]);

  // Water calculations (respect date rollover so yesterday's water never bleeds into today)
  const recommendedWater = user.assessment?.weightKg
    ? Math.round(user.assessment.weightKg * 35)
    : 2200;
  const currentWater =
    user.lastWaterDate && user.lastWaterDate !== todayStr
      ? user.hydrationLogs?.[todayStr] || 0
      : user.waterIntakeTodayMl || 0;
  const waterPercent = Math.min(100, Math.round((currentWater / recommendedWater) * 100));

  // Biometric calculation (no silent height/weight fabrication when biometrics are incomplete/invalid)
  const rawHeightCm = user.assessment?.heightCm;
  const rawWeightKg = user.assessment?.weightKg;
  const hasValidBmiInputs =
    typeof rawHeightCm === 'number' &&
    Number.isFinite(rawHeightCm) &&
    rawHeightCm >= 100 &&
    rawHeightCm <= 250 &&
    typeof rawWeightKg === 'number' &&
    Number.isFinite(rawWeightKg) &&
    rawWeightKg >= 25 &&
    rawWeightKg <= 300;
  const heightM = hasValidBmiInputs ? rawHeightCm / 100 : 0;
  const weightKg = hasValidBmiInputs ? rawWeightKg : 0;
  const bmi = hasValidBmiInputs ? parseFloat((weightKg / (heightM * heightM)).toFixed(1)) : 0;
  let bmiCategory = hasValidBmiInputs
    ? t('biometrics.bmiCategoryIdeal', 'Ideal')
    : language === 'en'
    ? 'Incomplete'
    : 'Belum lengkap';
  if (hasValidBmiInputs) {
    if (bmi < 18.5) bmiCategory = t('biometrics.bmiCategoryUnderweight', 'Underweight');
    else if (bmi > 24.9 && bmi < 29.9) bmiCategory = t('biometrics.bmiCategoryOverweight', 'Overweight');
    else if (bmi >= 30) bmiCategory = t('biometrics.bmiCategoryObese', 'Obese');
  }

  const activeStrategy = resolveActivePhysicalGoal(user);

  const aiGoalRecommendation = useMemo(() => {
    return evaluateAiRecommendedPhysicalGoal(user, language);
  }, [user, language]);

  const unifiedNutrition = useMemo(() => {
    return computeUserNutritionTargets(user, activeStrategy, language);
  }, [user, activeStrategy, language]);

  const bmrResult = unifiedNutrition.bmr;
  const tdeeResult = unifiedNutrition.tdee;
  const macroTargets = unifiedNutrition.targets;
  const safetyGuard = unifiedNutrition.safetyGuard;

  const todayMealLog = useMemo(() => {
    return user.mealLogs?.[todayStr] || StorageService.getDailyMealLog(todayStr);
  }, [user.mealLogs, todayStr]);

  const todayNutritionProgress = useMemo(() => {
    return calculateDailyNutritionProgress(todayMealLog, macroTargets);
  }, [todayMealLog, macroTargets]);

  const winRateSummary = useMemo(() => {
    return calculateWinRateSummary(user, activeProgram, winRatePeriod, language, todayStr);
  }, [user, activeProgram, winRatePeriod, language, todayStr]);

  const latestUserRef = useRef<UserProfile>(user);
  latestUserRef.current = user;
  const hydrationControllerRef = useRef(createHydrationActionController());

  // Handle water addition (mobile & desktop safe: uses live fallback user + single-tap duplicate guard + immediate Firestore sync)
  const handleAddWater = (ml: number, e?: React.MouseEvent<HTMLButtonElement>) => {
    const result = hydrationControllerRef.current.runWaterAction({
      action: 'add',
      amountMl: ml,
      currentUser: latestUserRef.current,
      eventTimeStamp: e?.timeStamp,
      onUpdateUser: (updated) => {
        latestUserRef.current = updated;
        onUpdateUser(updated);
      },
      persistToFirestore: (updated) => {
        if (auth.currentUser?.uid === updated.id) {
          return saveUserProfileToFirestoreStrict(updated);
        }
        return Promise.resolve();
      },
    });
    if (result.status === 'failed') {
      setBackupNotice(
        language === 'en'
          ? 'Could not update hydration right now. Please try again.'
          : 'Gagal memperbarui catatan hidrasi. Silakan coba lagi.'
      );
      setTimeout(() => setBackupNotice(null), 3500);
    }
  };

  const handleResetWater = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const result = hydrationControllerRef.current.runWaterAction({
      action: 'reset',
      currentUser: latestUserRef.current,
      eventTimeStamp: e?.timeStamp,
      onUpdateUser: (updated) => {
        latestUserRef.current = updated;
        onUpdateUser(updated);
      },
      persistToFirestore: (updated) => {
        if (auth.currentUser?.uid === updated.id) {
          return saveUserProfileToFirestoreStrict(updated);
        }
        return Promise.resolve();
      },
    });
    if (result.status === 'failed') {
      setBackupNotice(
        language === 'en'
          ? 'Could not reset hydration right now. Please try again.'
          : 'Gagal mereset catatan hidrasi. Silakan coba lagi.'
      );
      setTimeout(() => setBackupNotice(null), 3500);
    }
  };

  // Handle workout session completed with strict success validation
  const handleCompleteWorkout = (
    exerciseIds: string[],
    durationMinutes: number,
    performanceLogs?: ExercisePerformanceLog[],
    warmupCompleted: boolean = true,
    sessionInstanceId?: string
  ): boolean => {
    const updated = StorageService.completeWorkoutDay(
      activeProgram.id,
      selectedDayNumber,
      exerciseIds,
      durationMinutes,
      undefined,
      performanceLogs,
      warmupCompleted,
      sessionInstanceId,
      todayStr
    );
    if (updated) {
      onUpdateUser(updated);
      setBackupNotice(t('dashboard.saveSessionSuccess', 'Workout session saved successfully! History and program progress have been updated.'));
      setTimeout(() => setBackupNotice(null), 4000);
      // Preserve today's calendar day so Hero Card reflects Selesai Hari Ini until next midnight
      if (selectedDayNumber === todaySchedule.scheduledDay.dayNumber) {
        setSelectedDayNumber(todaySchedule.scheduledDay.dayNumber);
      }
      return true;
    } else {
      setBackupNotice(t('dashboard.saveSessionFail', 'Failed to save workout session. Progress was not updated.'));
      setTimeout(() => setBackupNotice(null), 4000);
      return false;
    }
  };

  // Handle Fitness Assessment completed (Transactional validation outcome)
  const handleFitnessAssessmentCompleted = (session: FitnessAssessmentSession, confirmedUser?: UserProfile) => {
    const freshUser = confirmedUser || StorageService.getCurrentUser();
    if (freshUser) {
      onUpdateUser(freshUser);
      if (todaySchedule.cycleWeek <= 1) {
        const targetProg = (freshUser.activeProgramId && getProgramById(freshUser.activeProgramId)) || activeProgram;
        const nextDay = StorageService.getNextProgramDay(targetProg, freshUser.completedWorkouts);
        setSelectedDayNumber(nextDay);
      }
    }
    setBackupNotice(t('dashboard.assessmentVerified', 'Day 1 Fitness Assessment verified. Personalized workout curriculum is now unlocked!'));
    setTimeout(() => setBackupNotice(null), 4000);
  };

  // Handle switch program directly
  const handleSwitchProgram = (newProgId: string, splitType?: WorkoutSplitType) => {
    const updated = StorageService.switchProgram(newProgId, splitType);
    if (updated) {
      onUpdateUser(updated);
      setSelectedDayNumber(1);
      setProgramExplorerOpen(false);
      setBackupNotice(t('dashboard.programChanged', 'Workout program successfully changed.'));
      setTimeout(() => setBackupNotice(null), 3000);
    }
  };

  // Handle export JSON
  const handleExportData = () => {
    const jsonStr = StorageService.exportBackupJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `StartSehat_Backup_${(user.username || user.name || 'Member').replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice(t('dashboard.backupDownloaded', 'Data backup file (JSON) downloaded successfully.'));
    setTimeout(() => setBackupNotice(null), 4000);
  };

  // Handle import JSON
  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const ok = StorageService.importBackupJson(content);
        if (ok) {
          const freshUser = StorageService.getCurrentUser();
          if (freshUser) onUpdateUser(freshUser);
          setBackupNotice(t('dashboard.backupRestored', 'Data backup restored successfully.'));
        } else {
          setBackupNotice(t('dashboard.backupFailed', 'Failed to process JSON backup file.'));
        }
        setTimeout(() => setBackupNotice(null), 4000);
      }
    };
    reader.readAsText(file);
  };

  const formatEquipmentToolLabel = (item: SpecificEquipment): string => {
    switch (item) {
      case 'bodyweight':
        return t('equipment.bodyweight', 'Bodyweight (Floor)');
      case 'mat':
        return t('equipment.mat', 'Exercise Mat');
      case 'dumbbells':
        return t('equipment.dumbbells', 'Dumbbells');
      case 'bench':
        return t('equipment.bench', 'Workout Bench');
      case 'pull_up_bar':
        return t('equipment.pull_up_bar', 'Pull-Up Bar');
      case 'resistance_bands':
        return t('equipment.resistance_bands', 'Resistance Bands');
      case 'barbell':
        return t('equipment.barbell', 'Barbell & Plates');
      case 'cable_machine':
        return t('equipment.cable_machine', 'Cable Machine');
      case 'gym_machine':
        return language === 'en' ? 'Gym Machines' : 'Mesin Gym';
      default:
        return item;
    }
  };

  const handleConfirmApplyAdaptation = async (
    exerciseLoadDecisions?: Array<{
      capabilityExerciseId?: string;
      exerciseName: string;
      weightKg?: number;
      loadType?: import('../types').DumbbellLoadType;
      reps?: number;
      sets?: number;
      saveToCapabilityRegistry?: boolean;
    }>
  ) => {
    const previousTools = getUserEquippedTools(effectiveWorkoutUser.assessment, effectiveWorkoutUser);
    const updated = StorageService.applyEquipmentProgramAdaptation({
      previousScheduleSnapshot: activeProgram.schedule,
      programId: activeProgram.id,
      programTitle: activeProgram.title,
      previousTools,
      exerciseLoadDecisions,
    });
    if (updated) {
      if (!StorageService.isGuestUser(updated)) {
        saveUserProfileToFirestoreStrict(updated).catch(() => {});
      }
      onUpdateUser(updated);
      setActiveAdaptiveProposal(null);
      setBackupNotice(
        language === 'en'
          ? 'Adapted workout program applied! Your streak, history, and baseline remain intact.'
          : 'Program latihan adaptif diterapkan! Streak, riwayat sesi, dan baseline tetap terjaga.'
      );
      setTimeout(() => setBackupNotice(null), 5000);
    }
  };

  const handleKeepCurrentProgramAdaptation = async () => {
    const updated = StorageService.dismissPendingEquipmentAdaptation({
      keepCurrentSchedule: true,
    });
    if (updated) {
      if (!StorageService.isGuestUser(updated)) {
        saveUserProfileToFirestoreStrict(updated).catch(() => {});
      }
      onUpdateUser(updated);
      setActiveAdaptiveProposal(null);
      setBackupNotice(
        language === 'en'
          ? 'Current workout schedule preserved. New equipment movements remain available in Capabilities & Progressive Overload.'
          : 'Jadwal program saat ini dipertahankan. Gerakan alat baru tetap tersedia di Kemampuan & Progressive Overload.'
      );
      setTimeout(() => setBackupNotice(null), 5000);
    }
  };

  const handleApplyPendingGoalProgramAdjustment = () => {
    const updated = StorageService.applyPendingGoalProgramAdjustment();
    if (updated) {
      if (!StorageService.isGuestUser(updated)) {
        saveUserProfileToFirestoreStrict(updated).catch(() => {});
      }
      onUpdateUser(updated);
      setBackupNotice(
        language === 'en'
          ? 'AI-recommended workout program applied! All workout logs, streaks, and nutrition records remain preserved.'
          : 'Program rekomendasi AI diterapkan! Riwayat latihan, streak, dan catatan gizi Anda tetap aman.'
      );
      setTimeout(() => setBackupNotice(null), 5000);
    }
  };

  const handleDismissPendingGoalProgramAdjustment = () => {
    const updated = StorageService.dismissPendingGoalProgramAdjustment();
    if (updated) {
      if (!StorageService.isGuestUser(updated)) {
        saveUserProfileToFirestoreStrict(updated).catch(() => {});
      }
      onUpdateUser(updated);
      setBackupNotice(
        language === 'en'
          ? 'Current workout program kept while your new Physical Goal & nutrition targets stay active.'
          : 'Program latihan saat ini dipertahankan sementara Physical Goal & target nutrisi baru tetap aktif.'
      );
      setTimeout(() => setBackupNotice(null), 5000);
    }
  };

  return (
    <div className="w-full lg:min-h-0 lg:h-full lg:flex-1 py-6 sm:py-8 lg:py-0 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col lg:flex-row lg:gap-6 lg:items-stretch lg:overflow-hidden">
      {/* Toast Notification */}
      {backupNotice && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 pointer-events-none p-4 rounded-xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC] text-xs font-medium shadow-lg dark:shadow-[0_14px_30px_-10px_rgba(2,6,23,0.8)] flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0" />
          <span>{backupNotice}</span>
        </div>
      )}

      {/* Permanent Desktop Sidebar Column (Open Flat Layout + Independent Scroll Container) */}
      <div className="hidden lg:flex lg:flex-col w-68 xl:w-72 shrink-0 lg:h-full lg:min-h-0 lg:border-r lg:border-[#E4E8EF] dark:lg:border-[#1D2D4C] dark:lg:bg-[#0A1324]">
        <aside
          aria-label={t('sidebar.mainNav', 'Navigasi Utama')}
          className="w-full h-full min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain pt-6 pb-24 pr-5 flex flex-col justify-between gap-6 transition-colors"
        >
          <div className="space-y-6">
            {/* Compact Win Rate Entry (Directly below StartSehat logo area and above Main Navigation) */}
            <button
              type="button"
              onClick={() => {
                setActiveSidebarMenu('win_rate');
                setMobileTab('win_rate');
              }}
              aria-current={activeSidebarMenu === 'win_rate' ? 'page' : undefined}
              className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between gap-3 cursor-pointer ${
                activeSidebarMenu === 'win_rate'
                  ? 'bg-[#EAF1FB] dark:bg-gradient-to-r dark:from-[#163063] dark:to-[#12254C] border-[#2563EB]/35 dark:border-[#3B82F6]/45 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]'
                  : 'bg-[#F8FAFC] dark:bg-[#111D35] border-[#E4E8EF] dark:border-[#1E2F50] hover:border-[#2563EB]/35 dark:hover:border-[#3B82F6]/45 hover:bg-[#EAF1FB]/60 dark:hover:bg-[#152340]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                    <circle
                      cx="28"
                      cy="28"
                      r="22"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      className="text-[#E4E8EF] dark:text-[#1C2D4F]"
                    />
                    {winRateSummary.overallScore !== null && winRateSummary.overallScore > 0 && (
                      <circle
                        cx="28"
                        cy="28"
                        r="22"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={`${2 * Math.PI * 22}`}
                        strokeDashoffset={`${2 * Math.PI * 22 * (1 - winRateSummary.overallScore / 100)}`}
                        className="text-[#2563EB] dark:text-[#60A5FA] transition-all duration-500 motion-reduce:transition-none"
                      />
                    )}
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums text-[#111827] dark:text-[#F8FAFC]">
                    {winRateSummary.overallScore !== null
                      ? formatWinRatePercent(winRateSummary.overallScore, language)
                      : '—'}
                  </span>
                </div>

                <div className="min-w-0">
                  <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block truncate leading-tight">
                    Win Rate
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block truncate mt-0.5">
                    Overall Performance
                  </span>
                  <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] block truncate mt-0.5">
                    {language === 'en' ? 'View Details' : 'Lihat Rincian'}
                  </span>
                </div>
              </div>

              <ChevronRight
                className={`w-4 h-4 shrink-0 ${
                  activeSidebarMenu === 'win_rate'
                    ? 'text-[#2563EB] dark:text-[#60A5FA]'
                    : 'text-[#94A3B8] dark:text-[#6B82A6]'
                }`}
              />
            </button>

            {/* Primary Navigation */}
            <div className="space-y-1">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] px-3 block mb-2">
                {t('sidebar.mainNav', 'Navigasi Utama')}
              </span>

              <button
                type="button"
                onClick={() => {
                  setActiveSidebarMenu('workout');
                  setMobileTab('today');
                }}
                className={`w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-sm transition cursor-pointer ${
                  activeSidebarMenu === 'workout'
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-r dark:from-[#163063] dark:to-[#12254C] dark:border dark:border-[#3B82F6]/40 text-[#2563EB] dark:text-[#60A5FA] font-semibold dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]'
                    : 'font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Dumbbell className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t('sidebar.workoutProgram', 'Program Latihan')}</span>
                </div>
                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    activeSidebarMenu === 'workout' ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#94A3B8] dark:text-[#6B82A6]'
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSidebarMenu('capabilities');
                  setMobileTab('capabilities');
                }}
                className={`w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-sm transition cursor-pointer ${
                  activeSidebarMenu === 'capabilities'
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-r dark:from-[#163063] dark:to-[#12254C] dark:border dark:border-[#3B82F6]/40 text-[#2563EB] dark:text-[#60A5FA] font-semibold dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]'
                    : 'font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t('sidebar.profileCapabilities', 'Profil & Data Kemampuan')}</span>
                </div>
                <ChevronRight
                  className={`w-4 h-4 shrink-0 ${
                    activeSidebarMenu === 'capabilities' ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#94A3B8] dark:text-[#6B82A6]'
                  }`}
                />
              </button>
            </div>

            {/* Quick Access & Tools (Icon + Name only) */}
            <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1D2D4C] space-y-1">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] px-3 block mb-2">
                {t('sidebar.quickAccessLabel', 'Akses Cepat')}
              </span>

              <button
                type="button"
                onClick={() => handleProtectedAction('Progressive Overload Tracking', () => setIsProgressiveOverloadOpen(true))}
                className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <TrendingUp className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                  <span className="truncate">Progressive Overload</span>
                </div>
                <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451] shrink-0" aria-label="Premium" />
              </button>

              <button
                type="button"
                onClick={() =>
                  handleProtectedAction('Pantauan Gizi & Makan', () => {
                    setMealTrackerInitialTab('form');
                    setIsMealTrackerOpen(true);
                  })
                }
                className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Utensils className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                  <span className="truncate">{t('sidebar.nutritionShort', 'Pantauan Gizi')}</span>
                </div>
                <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451] shrink-0" aria-label="Premium" />
              </button>

              <button
                type="button"
                onClick={() => setIsStatusAuditOpen(true)}
                className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                  <span className="truncate">{t('sidebar.statusAuditShort', 'Status Audit')}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleProtectedAction('Analisis Tubuh Mendalam', () => setIsBodyCompModalOpen(true))}
                className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Sparkles className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                  <span className="truncate">{t('sidebar.bodyAnalysis', 'Analisis Tubuh')}</span>
                </div>
                <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451] shrink-0" aria-label="Premium" />
              </button>

              <button
                type="button"
                onClick={() => setIsBiometricModalOpen(true)}
                className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Scale className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                  <span className="truncate">{t('sidebar.biometricsShort', 'Profil Biometrik')}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setProgramExplorerOpen(true)}
                className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Layers className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                  <span className="truncate">{t('sidebar.programCatalog', 'Katalog Program')}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setIsDiagnosticModalOpen(true)}
                className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Activity className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                  <span className="truncate">{t('sidebar.diagnostic', 'Inspeksi Diagnostik')}</span>
                </div>
              </button>
            </div>
          </div>

          {/* Minimal Account & Data Actions */}
          <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1D2D4C] space-y-1">
            <button
              type="button"
              onClick={() => setIsEditProfileModalOpen(true)}
              className="w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-[#111827] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
            >
              <User className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <span className="truncate">{t('sidebar.editProfile', 'Edit Profil')}</span>
            </button>

            <button
              type="button"
              onClick={handleExportData}
              className="w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-[#64748B] dark:text-[#B0C0D8] hover:text-[#111827] dark:hover:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
              <span className="truncate">{t('sidebar.backupJson', 'Cadangkan Data (JSON)')}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Right Main Content Column (Independent Scroll Container on Desktop, Natural Flow on Mobile/Tablet) */}
      <div
        ref={mainContentScrollRef}
        className="w-full min-w-0 lg:flex-1 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overflow-x-hidden lg:overscroll-y-contain pb-24 lg:pt-6 lg:pb-24 lg:pl-2 lg:pr-1 space-y-7"
      >
        {/* 1. Banner Status Premium yang sederhana (single location on Workout Overview) */}
        {activeSidebarMenu === 'workout' && mobileTab === 'today' && (
          isPremiumActive ? (
            <div className="rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 dark:shadow-[inset_0_1px_0_0_rgba(245,196,81,0.12)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                <p className="text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                  {language === 'en'
                    ? 'StartSehat Premium Active · Full body analysis, nutrition & overload access.'
                    : 'StartSehat Premium Aktif · Akses penuh analisis tubuh, gizi, & overload.'}
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 dark:border dark:border-[#F5C451]/30 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] shrink-0 tabular-nums">
                {language === 'en'
                  ? `Premium · ${resolvedMembership.countdown.days}d ${resolvedMembership.countdown.hours}h left`
                  : `Premium · Sisa ${resolvedMembership.countdown.days}h ${resolvedMembership.countdown.hours}j`}
              </span>
            </div>
          ) : resolvedMembership.isPremiumPaused ? (
            <div className="rounded-xl bg-amber-50/90 dark:bg-[#141E34] border border-amber-300/80 dark:border-[#F5C451]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                <p className="text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#E2EAF6]">
                  {language === 'en'
                    ? 'Premium access is temporarily paused · Active period countdown continues running.'
                    : 'Akses Premium dinonaktifkan sementara · Countdown masa aktif tetap berjalan.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 dark:border dark:border-[#F5C451]/30 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] tabular-nums">
                  {language === 'en'
                    ? `${resolvedMembership.countdown.days}d ${resolvedMembership.countdown.hours}h left`
                    : `Sisa ${resolvedMembership.countdown.days}h ${resolvedMembership.countdown.hours}j`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSidebarMenu('capabilities');
                    setMobileTab('capabilities');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span>{language === 'en' ? 'Manage in Profile' : 'Atur di Profil'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 dark:shadow-[inset_0_1px_0_0_rgba(245,196,81,0.12)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                <p className="text-xs sm:text-sm font-medium text-[#0F172A] dark:text-[#E2EAF6]">
                  {resolvedMembership.hasPreviouslyExpired
                    ? (language === 'en'
                        ? 'Your 30-day Premium period has ended · Returned to Regular (all history kept).'
                        : 'Masa aktif Premium berakhir · Beralih ke Reguler (riwayat tetap tersimpan).')
                    : (language === 'en'
                        ? 'Regular Plan · Upgrade to Premium for body analysis, nutrition & overload tracking.'
                        : 'Paket Reguler · Upgrade ke StartSehat Premium untuk analisis tubuh, gizi, & overload.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPremiumFeatureFocus(undefined);
                  setIsPremiumUpgradeOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shrink-0 dark:shadow-sm"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{language === 'en' ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
              </button>
            </div>
          )
        )}

        {/* Overview: 2. Greeting & Active Program, 3. Next Workout, 4. Progress & Streak */}
        {activeSidebarMenu === 'workout' && mobileTab === 'today' && (
          <div className="space-y-8">
            {/* 2. Sapaan pengguna, username unik, dan nama program aktif */}
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h1 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-[#111827] dark:text-[#F8FAFC] leading-tight">
                  {t('dashboard.hello', 'Halo, {name}', { name: user.name || 'Member' })}
                </h1>
                {(user.usernameNormalized || user.username) && (
                  <span className="text-sm sm:text-base font-semibold text-[#64748B] dark:text-[#8FA2BE]">
                    @{user.usernameNormalized || user.username}
                  </span>
                )}
              </div>
              <p className="text-sm sm:text-base font-medium text-[#2563EB] dark:text-[#60A5FA]">
                {activeProgram.title}
              </p>
            </div>

            {/* 3. Program Hari Ini (Sinkron Kalender Harian) */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-[#12203B] dark:to-[#0E182D] dark:border dark:border-[#253B63] shadow-xs dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_14px_30px_-14px_rgba(2,6,23,0.85)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {language === 'en'
                        ? `Today · ${formatDisplayDate(todayStr, 'en')}`
                        : `Hari Ini · ${formatDisplayDate(todayStr, 'id')}`}
                    </span>
                  </span>
                  <span className="text-[#CBD5E1] dark:text-[#4E648A]">·</span>
                  <span className="text-[#64748B] dark:text-[#8FA2BE]">
                    {language === 'en' ? `Week ${todaySchedule.cycleWeek}` : `Minggu ${todaySchedule.cycleWeek}`}
                  </span>
                  {todaySchedule.isCompletedOnDate && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{language === 'en' ? 'Completed Today' : 'Selesai Hari Ini'}</span>
                    </span>
                  )}
                  {todaySchedule.isRestDay && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#152340] text-[#64748B] dark:text-[#B0C0D8] text-xs font-semibold">
                      {language === 'en' ? 'Scheduled Rest Day' : 'Istirahat Terjadwal'}
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-snug">
                  {!isProgramReady || isTodayDayOneAssessmentSlot
                    ? `${t('common.dayNumber', 'Hari {number}', { number: 1 })} · Assessment Baseline`
                    : `${t('common.dayNumber', 'Hari {number}', { number: nextWorkoutDay.dayNumber })} · ${formatShortWorkoutTitle(nextWorkoutDay.title)}`}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!isProgramReady || !hasCompletedFitnessAssessment) {
                    setIsAssessmentModalOpen(true);
                  } else if (isTodayDayOneAssessmentSlot) {
                    setSelectedDayNumber(1);
                    setIsExerciseMenuOpen(true);
                  } else {
                    setSelectedDayNumber(nextWorkoutDay.dayNumber);
                    setIsExerciseMenuOpen(false);
                    if (nextWorkoutDay.isRestDay) return;
                    if (todaySchedule.isCompletedOnDate) {
                      setShowDashboardRepeatDialog(true);
                    } else {
                      setPlayerInitialTab('workout');
                      setIsPlayerOpen(true);
                    }
                  }
                }}
                className={`min-h-[48px] px-7 py-3 rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 shrink-0 cursor-pointer ${
                  todaySchedule.isCompletedOnDate
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : todaySchedule.isRestDay
                    ? 'bg-[#F1F5F9] dark:bg-[#152340] text-[#64748B] dark:text-[#B0C0D8] border border-[#E4E8EF] dark:border-[#24385E]'
                    : 'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)]'
                }`}
              >
                {todaySchedule.isCompletedOnDate ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>
                  {!isProgramReady || !hasCompletedFitnessAssessment
                    ? t('dashboard.startAssessment', 'Mulai Asesmen')
                    : isTodayDayOneAssessmentSlot
                    ? (language === 'en' ? 'Completed Today · Review' : 'Selesai Hari Ini · Review')
                    : nextWorkoutDay.isRestDay
                    ? language === 'en'
                      ? 'Scheduled Rest Day'
                      : 'Hari Istirahat'
                    : todaySchedule.isCompletedOnDate
                    ? language === 'en'
                      ? 'Completed Today · Review'
                      : 'Selesai Hari Ini · Review'
                    : t('dashboard.startWorkout', 'Mulai Latihan')}
                </span>
              </button>
            </div>

            {/* 4. Statistik progres latihan dan streak */}
            <div className="grid grid-cols-2 divide-x divide-[#E4E8EF] dark:divide-[#1F3152] py-2 tabular-nums">
              <div className="pr-4 sm:pr-8 flex items-center gap-4">
                <svg className="w-11 h-11 -rotate-90 shrink-0" viewBox="0 0 44 44" aria-hidden="true">
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    className="text-[#E4E8EF] dark:text-[#1C2D4F]"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 18}`}
                    strokeDashoffset={`${2 * Math.PI * 18 * (1 - programProgress.percent / 100)}`}
                    className="text-[#2563EB] dark:text-[#3B82F6] transition-all duration-500"
                  />
                </svg>
                <div className="min-w-0">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] block truncate">
                    {t('dashboard.workoutProgressLabel', 'Progres Program')}
                  </span>
                  <span className="text-2xl sm:text-3xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-tight">
                    {programProgress.percent}%
                  </span>
                </div>
              </div>

              <div className="pl-4 sm:pl-8 flex items-center gap-4">
                <Flame className="w-7 h-7 text-orange-500 fill-current shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] block truncate">
                    {t('sidebar.streakDiscipline', 'Day Streak')}
                  </span>
                  <span className="text-2xl sm:text-3xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-tight">
                    {liveStreakDays}
                  </span>
                </div>
              </div>
            </div>

            {/* 5. Widget Lingkaran Progres Gizi di Beranda (Eksklusif Premium) */}
            {isPremiumActive && (
              <section
                aria-label={language === 'en' ? "Today's Nutrition Progress" : 'Progres Gizi Hari Ini'}
                className="rounded-2xl bg-white dark:bg-gradient-to-br dark:from-[#12203B] dark:via-[#111D35] dark:to-[#181F36] border border-[#E6C775]/65 dark:border-[#F5C451]/35 p-4 sm:p-5 shadow-xs dark:shadow-[inset_0_1px_0_0_rgba(245,196,81,0.12),0_14px_30px_-14px_rgba(2,6,23,0.85)] space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Crown className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                    <h3 className="text-sm font-bold font-display text-[#111827] dark:text-[#F8FAFC] truncate">
                      {language === 'en' ? "Today's Nutrition Progress" : 'Progres Gizi Hari Ini'}
                    </h3>
                    {safetyGuard.isProvisional && !safetyGuard.isCalculationPaused && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-xs font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                        {language === 'en' ? 'Provisional' : 'Sementara'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleProtectedAction('Pantauan Gizi & Makan', () => {
                          setMealTrackerInitialTab('camera');
                          setIsMealTrackerOpen(true);
                        })
                      }
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] border border-[#BFDBFE] dark:border-[#3B82F6]/35 hover:bg-[#2563EB] hover:text-white dark:hover:bg-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      title={language === 'en' ? 'Scan meal photo with AI' : 'Scan foto makanan dengan AI'}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{language === 'en' ? 'Scan Meal' : 'Scan Foto'}</span>
                    </button>
                    <span className="px-2 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/30 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] shrink-0">
                      Premium
                    </span>
                  </div>
                </div>

                <NutritionProgressCircle
                  progress={todayNutritionProgress}
                  variant="dashboard"
                  language={language}
                />

                <div className="pt-2.5 border-t border-[#E4E8EF]/80 dark:border-[#223457]/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {language === 'en' ? 'Active Goal:' : 'Goal Aktif:'}{' '}
                      <strong className="text-[#111827] dark:text-[#F8FAFC]">
                        {language === 'en'
                          ? PHYSICAL_GOAL_DEFINITIONS[activeStrategy].shortTitleEn
                          : PHYSICAL_GOAL_DEFINITIONS[activeStrategy].shortTitleId}
                      </strong>
                    </span>
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {language === 'en' ? 'AI Recommendation:' : 'Rekomendasi AI:'}{' '}
                      <strong className="text-[#2563EB] dark:text-[#60A5FA]">
                        {language === 'en'
                          ? PHYSICAL_GOAL_DEFINITIONS[aiGoalRecommendation.recommendedGoal].shortTitleEn
                          : PHYSICAL_GOAL_DEFINITIONS[aiGoalRecommendation.recommendedGoal].shortTitleId}
                      </strong>
                      {aiGoalRecommendation.isProvisional &&
                        (language === 'en' ? ' (Provisional)' : ' (Sementara)')}
                    </span>
                    <span className="text-[#64748B] dark:text-[#B0C0D8]">
                      {language === 'en' ? 'Food Origin:' : 'Preferensi Asal:'}{' '}
                      <strong className="text-[#111827] dark:text-[#F8FAFC]">
                        {getCountryDisplayName(
                          resolveUserCountryOfOrigin(user),
                          language === 'en' ? 'en' : 'id'
                        ) || (language === 'en' ? 'International (Optional)' : 'Internasional (Opsional)')}
                      </strong>
                      {' · '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {(user.halalPriority ?? user.assessment?.halalPriority ?? true)
                          ? language === 'en'
                            ? 'Halal Priority'
                            : 'Prioritas Halal'
                          : language === 'en'
                          ? 'Standard'
                          : 'Standar'}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {!resolveUserCountryOfOrigin(user) && (
                      <button
                        type="button"
                        onClick={() => setIsEditProfileModalOpen(true)}
                        className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        {language === 'en' ? 'Set Country' : 'Pilih Negara Asal'}
                      </button>
                    )}
                    {activeStrategy !== aiGoalRecommendation.recommendedGoal && (
                      <button
                        type="button"
                        onClick={() => setIsEditProfileModalOpen(true)}
                        className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        {language === 'en' ? 'Review Goal' : 'Tinjau Goal'}
                      </button>
                    )}
                  </div>
                </div>

                {(safetyGuard.isCalculationPaused ||
                  safetyGuard.isProvisional ||
                  safetyGuard.warnings.length > 0 ||
                  safetyGuard.requiresProfessionalGuidance) && (
                  <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs space-y-1.5">
                    <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <div className="space-y-1 min-w-0">
                        {safetyGuard.isCalculationPaused && safetyGuard.pauseReason && (
                          <p className="font-semibold leading-relaxed">{safetyGuard.pauseReason}</p>
                        )}
                        {!safetyGuard.isCalculationPaused && safetyGuard.isProvisional && safetyGuard.provisionalReason && (
                          <p className="font-medium leading-relaxed">{safetyGuard.provisionalReason}</p>
                        )}
                        {safetyGuard.warnings.slice(0, 2).map((w) => (
                          <p key={w.code} className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                            • <strong>{w.title}:</strong> {w.message}
                          </p>
                        ))}
                        {safetyGuard.requiresProfessionalGuidance && safetyGuard.medicalDisclaimer && (
                          <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                            {safetyGuard.medicalDisclaimer}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

      {/* Compact Mobile Win Rate Entry (Visible on Mobile Home) */}
      {mobileTab === 'today' && (
        <button
          type="button"
          onClick={() => {
            setActiveSidebarMenu('win_rate');
            setMobileTab('win_rate');
          }}
          className="lg:hidden w-full p-3.5 rounded-2xl border text-left transition flex items-center justify-between gap-3 cursor-pointer bg-white dark:bg-[#111D35] border-[#E4E8EF] dark:border-[#223457] shadow-xs"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
              <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="text-[#E4E8EF] dark:text-[#1C2D4F]"
                />
                {winRateSummary.overallScore !== null && winRateSummary.overallScore > 0 && (
                  <circle
                    cx="28"
                    cy="28"
                    r="22"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 22}`}
                    strokeDashoffset={`${2 * Math.PI * 22 * (1 - winRateSummary.overallScore / 100)}`}
                    className="text-[#2563EB] dark:text-[#60A5FA] transition-all duration-500 motion-reduce:transition-none"
                  />
                )}
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums text-[#111827] dark:text-[#F8FAFC]">
                {winRateSummary.overallScore !== null
                  ? formatWinRatePercent(winRateSummary.overallScore, language)
                  : '—'}
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block truncate leading-tight">
                Win Rate
              </span>
              <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block truncate mt-0.5">
                Overall Performance ·{' '}
                <span className="text-[#2563EB] dark:text-[#60A5FA] font-medium">
                  {language === 'en' ? 'View Details' : 'Lihat Rincian'}
                </span>
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
        </button>
      )}

        {/* Main Active Content Area */}
        <div className="w-full space-y-6">
          {mobileTab === 'quick_access' ? (
            /* PROFILE & QUICK ACCESS MENU (Accessible across Mobile & Desktop via BottomNavBar) */
            <div data-testid="quick-access-panel" className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                  {t('dashboard.tabQuickAccess', 'Profil & Akses Cepat')}
                </h2>
                <p className="text-sm text-[#64748B] dark:text-[#B0C0D8]">
                  {language === 'en'
                    ? 'Open your nutrition tracker, body composition, workout catalog, and account settings.'
                    : 'Buka pantauan gizi, analisis komposisi tubuh, katalog program, dan pengaturan profil Anda.'}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] divide-y divide-[#E4E8EF] dark:divide-[#1E2F50] overflow-hidden">
                {[
                  {
                    label: 'Progressive Overload',
                    icon: <TrendingUp className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />,
                    isPremiumItem: true,
                    onClick: () => handleProtectedAction('Progressive Overload Tracking', () => setIsProgressiveOverloadOpen(true)),
                  },
                  {
                    label: t('sidebar.nutritionShort', 'Pantauan Gizi'),
                    icon: <Utensils className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />,
                    isPremiumItem: true,
                    onClick: () =>
                      handleProtectedAction('Pantauan Gizi & Makan', () => {
                        setMealTrackerInitialTab('form');
                        setIsMealTrackerOpen(true);
                      }),
                  },
                  {
                    label: t('sidebar.statusAuditShort', 'Status Audit'),
                    icon: <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
                    isPremiumItem: false,
                    onClick: () => setIsStatusAuditOpen(true),
                  },
                  {
                    label: t('sidebar.bodyAnalysis', 'Analisis Tubuh'),
                    icon: <Sparkles className="w-4 h-4 text-[#B8820D] dark:text-[#F5C451]" />,
                    isPremiumItem: true,
                    onClick: () => handleProtectedAction('Analisis Tubuh Mendalam', () => setIsBodyCompModalOpen(true)),
                  },
                  {
                    label: t('sidebar.biometricsShort', 'Profil Biometrik'),
                    icon: <Scale className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
                    isPremiumItem: false,
                    onClick: () => setIsBiometricModalOpen(true),
                  },
                  {
                    label: t('sidebar.programCatalog', 'Katalog Program'),
                    icon: <Layers className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
                    isPremiumItem: false,
                    onClick: () => setProgramExplorerOpen(true),
                  },
                  {
                    label: t('sidebar.diagnostic', 'Inspeksi Diagnostik'),
                    icon: <Activity className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
                    isPremiumItem: false,
                    onClick: () => setIsDiagnosticModalOpen(true),
                  },
                  {
                    label: t('sidebar.editProfile', 'Edit Profil'),
                    icon: <User className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
                    isPremiumItem: false,
                    onClick: () => setIsEditProfileModalOpen(true),
                  },
                  {
                    label: t('sidebar.backupJson', 'Cadangkan Data (JSON)'),
                    icon: <Download className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
                    isPremiumItem: false,
                    onClick: handleExportData,
                  },
                ].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={item.onClick}
                    className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left text-sm font-medium text-[#111827] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#152340] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.isPremiumItem && (
                        <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451]" />
                      )}
                      <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-[#8FA2BE]" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : activeSidebarMenu === 'win_rate' || mobileTab === 'win_rate' ? (
            <WinRateView
              summary={winRateSummary}
              period={winRatePeriod}
              onChangePeriod={setWinRatePeriod}
              language={language}
              onBackToWorkout={() => {
                setActiveSidebarMenu('workout');
                setMobileTab('today');
              }}
            />
          ) : activeSidebarMenu === 'capabilities' || mobileTab === 'capabilities' ? (
            <ProfileCapabilitiesView
              user={user}
              activeProgram={activeProgram}
              onUpdateUser={onUpdateUser}
              onRetakeFullQuestionnaire={() => setShowRetakeConfirmModal(true)}
              onGoToWorkout={() => {
                setActiveSidebarMenu('workout');
                setMobileTab('today');
              }}
              onOpenEquipmentManager={() => setIsEquipmentManagerOpen(true)}
              onReviewPendingAdaptation={() =>
                setActiveAdaptiveProposal(user.pendingEquipmentAdaptation?.proposal || null)
              }
              onOpenUpgradeModal={(featureFocus) => {
                setPremiumFeatureFocus(featureFocus);
                setIsPremiumUpgradeOpen(true);
              }}
            />
          ) : (
            <>
              {/* MANDATORY DAY 1 ASSESSMENT GATE (Requirement 1 & 2) */}
              {!isProgramReady ? (
                <div className="space-y-6">
                  {/* Main Gating Hero Card */}
                  <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_28px_-12px_rgba(2,6,23,0.75)] space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center">
                          <Lock className="w-4 h-4" />
                        </span>
                        <div>
                          <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] block">
                            {t('dashboard.gateTitle', 'StartSehat Personalization Gate')}
                          </span>
                          <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                            {t('dashboard.gateLockedNotice', 'Personal Training Menu Temporarily Locked')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {accessState === 'assessment_in_progress' ? (
                          <span className="px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-500" />
                            <span>{t('dashboard.gateStatusInProgress', 'Status: Day 1 Assessment in Progress (Draft Saved)')}</span>
                          </span>
                        ) : accessState === 'assessment_completed' ? (
                          <span className="px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{t('dashboard.gateStatusValidated', 'Status: Assessment Validated')}</span>
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                            <span>{t('dashboard.gateStatusRequired', 'Status: Day 1 Assessment Required (Unmeasured)')}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#111827] dark:text-[#F8FAFC]">
                        {t('dashboard.gateHeading', 'Day 1 Assessment Required Before Accessing Personal Workout Plan')}
                      </h2>
                      <p className="text-sm text-[#64748B] dark:text-[#B0C0D8] leading-relaxed max-w-3xl">
                        {t('dashboard.gateDescription', 'StartSehat applies data-driven personalization rather than generic routines. Your workout schedule, progressive loading, and 1–2 RIR targets are calibrated once your Day 1 baseline capability data is verified.')}
                      </p>
                    </div>

                    {/* Why This Gate Matters (clean hairline-divided strip) */}
                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] text-xs">
                      <div className="p-4 space-y-1">
                        <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                          <span>{t('dashboard.preventUnderloading', 'Prevents Underloading')}</span>
                        </span>
                        <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                          {t('dashboard.preventUnderloadingDesc', 'If you have a pull-up bar and can do 28 clean reps, you should not receive beginner knee-level routines. Baseline testing ensures you receive advanced progressions right away.')}
                        </p>
                      </div>

                      <div className="p-4 space-y-1">
                        <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                          <span>{t('dashboard.realJointProtection', 'Real Joint Protection')}</span>
                        </span>
                        <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                          {t('dashboard.realJointProtectionDesc', 'Self-assessment ensures sensitive joints are protected without risky strain.')}
                        </p>
                      </div>

                      <div className="p-4 space-y-1">
                        <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-1.5">
                          <Zap className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                          <span>{t('dashboard.realToolsSync', 'Real Equipment Synchronization')}</span>
                        </span>
                        <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                          {t('dashboard.realToolsSyncDesc', 'Your equipment is mathematically aligned with specific training days and weekly recovery.')}
                        </p>
                      </div>
                    </div>

                    {/* User Verified Equipment Status in Profile */}
                    <div className="p-4 rounded-xl bg-[#EAF1FB]/40 dark:bg-[#0D1A33] dark:border dark:border-[#1E335C] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-1.5">
                          <Dumbbell className="w-4 h-4" />
                          <span>{t('dashboard.userToolsTitle', 'Your Profile & Registered Equipment (Saved Locally):')}</span>
                        </span>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsEquipmentManagerOpen(true)}
                    className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Dumbbell className="w-3.5 h-3.5" />
                    <span>{language === 'en' ? 'Manage Equipment' : 'Kelola Peralatan'}</span>
                  </button>
                  <button
                    onClick={() => setShowRetakeConfirmModal(true)}
                    className="text-xs font-medium text-[#64748B] dark:text-[#B0C0D8] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t('dashboard.editToolsReturn', 'Edit Profile / Equipment (Return to Questionnaire)')}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                {userTools.map((tool) => (
                  <span
                    key={tool}
                    className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-[#152340] dark:border dark:border-[#24385E] text-[#111827] dark:text-[#F8FAFC] font-medium flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{formatEquipmentToolLabel(tool)}</span>
                  </span>
                ))}
              </div>

              {userTools.includes('pull_up_bar') && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    <strong>{t('diagnostic.pullUpDetected', 'Pull-Up Bar Detected in Equipment')}:</strong> {t('dashboard.pullUpDetectedNotice', 'Once your Day 1 Pull-up test is completed, the program generator will calibrate pull-up variations onto your pulling days!')}
                  </span>
                </div>
              )}
            </div>

            {/* Draft notice if user has saved draft */}
            {user.draftAssessmentState && (
              <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <span className="font-semibold">{t('dashboard.draftFoundTitle', 'Saved Assessment Draft Found:')}</span>
                  <p className="text-xs text-blue-800 dark:text-blue-300 leading-relaxed">
                    {t('dashboard.draftFoundDesc', 'You can resume your unfinished assessment without retyping previously entered data.')}
                  </p>
                </div>
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <button
                onClick={() => setIsAssessmentModalOpen(true)}
                className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-sm font-bold shadow-md hover:shadow-lg dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] transition flex items-center justify-center gap-2"
              >
                <Activity className="w-4 h-4" />
                <span>
                  {user.draftAssessmentState
                    ? t('dashboard.continueAssessmentBtn', 'Continue Day 1 Assessment (Resume Draft)')
                    : t('dashboard.startAssessmentNowBtn', 'Start Day 1 Assessment Now (Manual / Guided)')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setShowRetakeConfirmModal(true)}
                className="w-full sm:w-auto py-3.5 px-5 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#687386] dark:text-[#B0C0D8]" />
                <span>{t('dashboard.backEditQuestionnaire', 'Back / Edit Questionnaire')}</span>
              </button>

              <button
                onClick={() => setIsDiagnosticModalOpen(true)}
                className="w-full sm:w-auto py-3.5 px-5 rounded-xl border border-[#315B96]/30 dark:border-[#3B82F6]/40 bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#315B96] hover:text-white dark:hover:bg-[#2563EB] text-[#315B96] dark:text-[#60A5FA] dark:hover:text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>{t('sidebar.diagnostic', 'Diagnostic Inspection')}</span>
              </button>
            </div>
          </div>

          {/* Account-Independent Utilities & Backup (Accessible even during gate) */}
          <div className="max-w-lg">
            {/* Stage 1 Data Persistence & Backup Card */}
            <div className="p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] shadow-sm space-y-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#202938] dark:text-[#F8FAFC]">{t('dashboard.dataManagementStage1', 'Data Management (Stage 1)')}</h3>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">{t('dashboard.browserLocalStorage', 'Browser local storage')}</p>
                </div>
              </div>

              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {t('dashboard.dataManagementDesc', 'All training history and profile data are stored safely on your device.')}
              </p>

              <div className="space-y-2">
                <button
                  onClick={handleExportData}
                  className="w-full py-2 px-3 rounded-lg bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] text-xs font-medium text-[#202938] dark:text-[#F8FAFC] border border-[#E4E8EF] dark:border-[#24385E] transition flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>{t('dashboard.backupDataJson', 'Backup Data to JSON File')}</span>
                </button>

                <label className="w-full py-2 px-3 rounded-lg bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] text-xs font-medium text-[#202938] dark:text-[#F8FAFC] border border-[#E4E8EF] dark:border-[#24385E] transition flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>{t('dashboard.restoreDataJson', 'Restore Data from JSON')}</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportData}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Area A: Main Daily Activity Flow */
        <div className="space-y-6">
          {/* Pending Goal Program Adjustment Confirmation Banner */}
          {user.pendingGoalProgramAdjustment && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#EAF1FB]/70 dark:bg-gradient-to-r dark:from-[#132549] dark:to-[#101C36] border border-[#BFDBFE] dark:border-[#3B82F6]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
              <div className="flex items-start gap-2.5">
                <Target className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block">
                    {language === 'en'
                      ? 'Physical Goal Updated — Optional Program Adjustment Ready'
                      : 'Physical Goal Diperbarui — Penyesuaian Program Latihan Tersedia'}
                  </span>
                  <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
                    {user.pendingGoalProgramAdjustment.rationale}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDismissPendingGoalProgramAdjustment}
                  className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-[#1E293B] dark:text-[#E2EAF6] hover:bg-white/80 dark:hover:bg-[#1B2D52] transition cursor-pointer"
                >
                  {language === 'en' ? 'Keep Current Program' : 'Pertahankan Program Saat Ini'}
                </button>
                <button
                  type="button"
                  onClick={handleApplyPendingGoalProgramAdjustment}
                  className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {language === 'en' ? 'Apply AI Program' : 'Terapkan Program AI'}
                </button>
              </div>
            </div>
          )}

          {/* Pending Equipment Adaptation Confirmation Banner */}
          {user.pendingEquipmentAdaptation && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#EAF1FB]/70 dark:bg-gradient-to-r dark:from-[#132549] dark:to-[#101C36] border border-[#BFDBFE] dark:border-[#3B82F6]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC] block">
                    {language === 'en'
                      ? 'Equipment Changed — Adapted Workout Program Ready'
                      : 'Peralatan Diperbarui — Usulan Adaptasi Program Siap Ditinjau'}
                  </span>
                  <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
                    {user.pendingEquipmentAdaptation.proposal.summaryNotes.join(' ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleKeepCurrentProgramAdaptation}
                  className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-[#1E293B] dark:text-[#E2EAF6] hover:bg-white/80 dark:hover:bg-[#1B2D52] transition cursor-pointer"
                >
                  {language === 'en' ? 'Keep Current' : 'Nanti Saja'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveAdaptiveProposal(user.pendingEquipmentAdaptation?.proposal || null)
                  }
                  className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {language === 'en' ? 'Review Program Adaptation' : 'Tinjau Adaptasi Program'}
                </button>
              </div>
            </div>
          )}

          {/* 5. Jadwal mingguan */}
          <div className="space-y-3 pt-2">
            <h3 className="text-base sm:text-lg font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
              {t('dashboard.weeklySchedule', 'Jadwal Mingguan')}
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {activeProgram.schedule.map((day, scheduleIndex) => {
                const isSelected = selectedDayNumber === day.dayNumber;
                const isTodaySlot = day.dayNumber === todaySchedule.scheduledDay.dayNumber;
                const isPastSlotInCycle = scheduleIndex < todaySchedule.dayIndex;
                const isDayOneAssessmentSlot = isDayOneInitialAssessmentSlot(
                  day.dayNumber,
                  activeScheduleWeek,
                  hasCompletedFitnessAssessment,
                  day.isAssessmentDay
                );
                const isDaySeven = day.dayNumber === 7;
                const isDoneInCycle = isDayCompletedInCycleRange(
                  activeProgram.id,
                  day.dayNumber,
                  user.completedWorkouts,
                  todaySchedule.cycleStartDateKey,
                  todaySchedule.cycleEndDateKey,
                  { excludeAssessmentOnly: !isDayOneAssessmentSlot }
                );
                const isDoneTodaySlot = StorageService.isDayCompletedToday(
                  activeProgram.id,
                  day.dayNumber,
                  user.completedWorkouts,
                  todayStr,
                  { excludeAssessmentOnly: !isDayOneAssessmentSlot }
                );
                const isDone = isDayOneAssessmentSlot
                  ? hasCompletedFitnessAssessment || isDoneInCycle
                  : isDaySeven
                  ? isCurrentWeekEvalSubmitted || isDoneInCycle
                  : isDoneInCycle;

                const shortActivityName = isDayOneAssessmentSlot
                  ? 'Assessment'
                  : isDaySeven
                  ? (language === 'en' ? 'Evaluation' : 'Evaluasi')
                  : day.isRestDay
                  ? t('dashboard.statusRest', 'Istirahat')
                  : formatShortWorkoutTitle(day.title);

                const statusLabel = isDone
                  ? isTodaySlot && isDoneTodaySlot
                    ? (language === 'en' ? 'Completed Today' : 'Selesai Hari Ini')
                    : t('dashboard.statusCompleted', 'Selesai')
                  : day.isRestDay
                  ? t('dashboard.statusRest', 'Istirahat')
                  : isPastSlotInCycle
                  ? (language === 'en' ? 'Missed' : 'Terlewat')
                  : isTodaySlot
                  ? (language === 'en' ? 'Today' : 'Hari Ini')
                  : t('dashboard.statusIncomplete', 'Belum Selesai');

                return (
                  <button
                    key={day.dayNumber}
                    type="button"
                    onClick={() => {
                      setSelectedDayNumber(day.dayNumber);
                      setIsExerciseMenuOpen(false);
                    }}
                    className={`p-3 rounded-xl text-left transition flex flex-col justify-between min-h-[88px] cursor-pointer border ${
                      isSelected
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#2563EB]/40 dark:border-[#3B82F6]/45 text-[#2563EB] dark:text-[#60A5FA]'
                        : isTodaySlot
                        ? 'bg-white dark:bg-[#132242] border-[#2563EB]/30 dark:border-[#3B82F6]/35 text-[#202938] dark:text-[#F8FAFC]'
                        : 'bg-[#F8FAFC] dark:bg-[#111D35] border-transparent dark:border-[#1E2F50] text-[#64748B] dark:text-[#B0C0D8] hover:bg-[#F1F5F9] dark:hover:bg-[#152340]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-1">
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          isSelected || isTodaySlot ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#111827] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {t('common.dayNumber', 'Hari {number}', { number: day.dayNumber })}
                        {isTodaySlot && (
                          <span className="ml-1 text-xs font-semibold">
                            · {language === 'en' ? 'Today' : 'Hari Ini'}
                          </span>
                        )}
                      </span>
                      {isDone && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </div>

                    <p
                      className="text-xs sm:text-[13px] font-semibold leading-snug line-clamp-2 mt-1.5 text-[#111827] dark:text-[#F8FAFC]"
                    >
                      {shortActivityName}
                    </p>

                    <span
                      className={`text-xs font-medium mt-1 block truncate ${
                        isDone
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isPastSlotInCycle && !day.isRestDay
                          ? 'text-amber-600 dark:text-amber-400'
                          : isSelected || isTodaySlot
                          ? 'text-[#2563EB] dark:text-[#60A5FA]'
                          : 'text-[#64748B] dark:text-[#8FA2BE]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* DAY 1 INITIAL ASSESSMENT PANEL (Week 1 only, or while assessment pending) */}
          {isSelectedDayOneAssessmentSlot && (
            <div className="pt-5 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="text-[#2563EB] dark:text-[#60A5FA]">
                      {t('common.dayNumber', 'Hari {number}', { number: 1 })}
                    </span>
                    <span className="text-[#CBD5E1] dark:text-[#4E648A]">·</span>
                    <span
                      className={
                        hasCompletedFitnessAssessment
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {hasCompletedFitnessAssessment
                        ? t('dashboard.statusCompleted', 'Selesai')
                        : t('dashboard.statusIncomplete', 'Belum Selesai')}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                    {t('dashboard.day1BaselineMeasurement', 'Day 1: Baseline Capability Assessment')}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {hasCompletedFitnessAssessment && (
                    <button
                      type="button"
                      onClick={() => setIsExerciseMenuOpen((prev) => !prev)}
                      className="min-h-[44px] py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {isExerciseMenuOpen
                          ? t('dashboard.closeWorkoutMenu', 'Tutup Detail')
                          : t('dashboard.viewWorkoutMenu', 'Lihat Detail')}
                      </span>
                      {isExerciseMenuOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsAssessmentModalOpen(true)}
                    className="min-h-[44px] py-2.5 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-semibold transition flex items-center gap-2 cursor-pointer"
                  >
                    <Activity className="w-4 h-4" />
                    <span>
                      {hasCompletedFitnessAssessment
                        ? t('dashboard.openRetakeAssessment', 'Ulangi Asesmen')
                        : t('dashboard.startAssessmentDay1', 'Mulai Asesmen Day 1')}
                    </span>
                  </button>
                </div>
              </div>

              {/* Show Baseline Details only when expanded */}
              {isExerciseMenuOpen && user.latestFitnessAssessment && (
                <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 animate-in fade-in duration-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                    <span className="flex items-center gap-1.5">
                      <FileCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                      <span>{t('dashboard.lastCapabilityData', 'Latest Capability Data ({date}):', { date: user.latestFitnessAssessment.date })}</span>
                    </span>
                    <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-medium">
                      {user.latestFitnessAssessment.entryType === 'manual_entry'
                        ? t('dashboard.manualEntryMode', 'Manual Entry (Path A)')
                        : t('dashboard.guidedTestMode', 'Guided Test (Path B)')}
                    </span>
                  </div>

                  {/* Standardized Core 60s Tests (clean open rows, no nested boxes) */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] text-xs">
                    {user.latestFitnessAssessment.tests.map((test, tIdx) => (
                      <div
                        key={test.id ? `${test.id}-${tIdx}` : `test-${tIdx}`}
                        className="py-1 flex flex-col justify-between"
                      >
                        <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block truncate font-medium">
                          {test.name}
                        </span>
                        <div className="my-0.5">
                          <span className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] block tabular-nums">
                            {test.status === 'completed'
                              ? test.durationSeconds !== undefined
                                ? `${t('dashboard.secondsCount', '{sec} Seconds', { sec: test.durationSeconds })} ${test.durationSeconds === 60 ? t('dashboard.maxAchieved', '(Max Achieved)') : ''}`
                                : test.reps !== undefined
                                ? t('dashboard.cleanRepsCount', '{reps} Clean Reps', { reps: test.reps })
                                : `${test.workingWeightKg || 0} kg`
                              : test.status === 'stopped_pain'
                              ? t('dashboard.stoppedPain', 'Stopped (Pain Complaint)')
                              : t('dashboard.skipped', 'Skipped')}
                          </span>
                        </div>
                        {test.difficultyRating ? (
                          <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-medium tabular-nums">
                            {t('dashboard.difficultyRating', 'Difficulty: {rating}/5 🔥', { rating: test.difficultyRating })}
                          </span>
                        ) : (
                          <span className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                            {t('dashboard.noRpe', 'No RPE rating')}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Dumbbell / Gym Resistance Records Section if present */}
                  {user.latestFitnessAssessment.dumbbellRecords && user.latestFitnessAssessment.dumbbellRecords.length > 0 && (
                    <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-2.5">
                      <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] flex items-center gap-1.5">
                        <Dumbbell className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                        <span>
                          {t('dashboard.resistanceRecordTitle', 'Strength Benchmark History ({count} Exercises):', { count: user.latestFitnessAssessment.dumbbellRecords.length })}
                        </span>
                      </span>

                      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                        {user.latestFitnessAssessment.dumbbellRecords.map((db, dbIdx) => {
                          let loadText = `${db.weightKg} kg`;
                          if (db.loadType === 'per_dumbbell') loadText = `${db.weightKg} kg ${t('dashboard.perDumbbell', '(per dumbbell)')}`;
                          else if (db.loadType === 'total_both') loadText = `${db.weightKg} kg ${t('dashboard.totalBoth', '(total both dumbbells)')}`;
                          else if (db.loadType === 'barbell_total') loadText = `${db.weightKg} kg ${t('dashboard.totalBarbell', '(total barbell)')}`;
                          else if (db.loadType === 'machine_stack') loadText = `${db.weightKg} kg ${t('dashboard.machinePin', '(machine pin)')}`;
                          else if (db.loadType === 'cable_stack') loadText = `${db.weightKg} kg ${t('dashboard.cablePin', '(cable pin)')}`;
                          else if (db.loadType === 'bodyweight_plus_assist') loadText = t('dashboard.assistWeight', 'Assisted {kg} kg (counterweight)', { kg: db.weightKg });
                          else if (db.loadType === 'bodyweight') loadText = `Bodyweight (${db.reps} reps)`;

                          return (
                            <div
                              key={db.id ? `${db.id}-${dbIdx}` : `db-${dbIdx}`}
                              className="py-1"
                            >
                              <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] block truncate">
                                {db.exerciseName}
                              </span>
                              <div className="flex items-center gap-2 mt-0.5 text-xs tabular-nums">
                                <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                                  {loadText}
                                </span>
                                <span>·</span>
                                <span className="text-[#64748B] dark:text-[#B0C0D8]">
                                  {db.sets} {t('common.sets', 'sets')} × {db.reps} {t('common.reps', 'reps')}
                                </span>
                              </div>
                              {db.notes && (
                                <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] italic mt-0.5 line-clamp-1">
                                  "{db.notes}"
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Selected Workout Day (Day 2 onwards in Week 1, and all workout days including Day 1 from Week 2+) */}
          {!isSelectedDayOneAssessmentSlot && (
            <div className="pt-5 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="text-[#2563EB] dark:text-[#60A5FA]">
                      {t('common.dayNumber', 'Hari {number}', { number: selectedDayNumber })}
                    </span>
                    <span className="text-[#CBD5E1] dark:text-[#4E648A]">·</span>
                    <span
                      className={
                        isSelectedDayDone
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#64748B] dark:text-[#8FA2BE]'
                      }
                    >
                      {isSelectedDayDoneToday
                        ? (language === 'en' ? 'Completed Today' : 'Selesai Hari Ini')
                        : isSelectedDayDone
                        ? t('dashboard.statusCompleted', 'Selesai')
                        : currentDaySchedule.isRestDay
                        ? t('dashboard.statusRest', 'Istirahat')
                        : t('dashboard.statusIncomplete', 'Belum Selesai')}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-snug">
                    {formatShortWorkoutTitle(currentDaySchedule.title)}
                  </h3>
                  {!currentDaySchedule.isRestDay && (
                    <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                      {currentDaySchedule.exercises.length} {t('common.exercises', 'gerakan')} · ~{currentDaySchedule.estimatedMinutes ?? (user.assessment?.preferredDuration === '20_30_min' ? 25 : user.assessment?.preferredDuration === '45_60_min' ? 50 : 40)} {t('common.minutes', 'menit')}
                    </p>
                  )}
                </div>

                {!currentDaySchedule.isRestDay && (
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsExerciseMenuOpen((prev) => !prev)}
                      className="min-h-[44px] py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {isExerciseMenuOpen
                          ? t('dashboard.closeWorkoutMenu', 'Tutup Detail')
                          : t('dashboard.viewWorkoutMenu', 'Lihat Detail Latihan')}
                      </span>
                      {isExerciseMenuOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isSelectedDayDoneToday) {
                          setShowDashboardRepeatDialog(true);
                        } else {
                          setPlayerInitialTab('workout');
                          setIsPlayerOpen(true);
                        }
                      }}
                      className="min-h-[44px] py-2.5 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-semibold transition flex items-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {isSelectedDayDoneToday || isSelectedDayDone
                          ? t('dashboard.reviewWorkout', 'Review Sesi')
                          : t('dashboard.startWorkout', 'Mulai Latihan')}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Day 7 Weekly Workout Evaluation Box */}
              {selectedDayNumber === 7 && (
                <WeeklyWorkoutEvaluationCard
                  user={user}
                  activeProgram={activeProgram}
                  todayDateKey={todayStr}
                  weeklyAdaptationSummary={insights.weeklyEvaluationAdaptation?.summary}
                  onUpdateUser={onUpdateUser}
                  onSelectDay={(dayNum) => setSelectedDayNumber(dayNum)}
                  onOpenUpgradeModal={() => {
                    setPremiumFeatureFocus('Evaluasi & Survei Mingguan');
                    setIsPremiumUpgradeOpen(true);
                  }}
                />
              )}

              {currentDaySchedule.isRestDay ? (
                <p className="text-sm text-[#64748B] dark:text-[#B0C0D8]">
                  {t('dashboard.activeRecoveryTitle', 'Pemulihan aktif & istirahat.')}
                </p>
              ) : (
                <>
                  {!isExerciseMenuOpen ? null : (
                    /* RINCIAN MENU LATIHAN (CLEAN, SPACIOUS PROGRESSIVE DISCLOSURE) */
                    <div className="space-y-4 pt-1 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                          <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                            {t('dashboard.plannedExercisesCount', '{count} Planned Exercises', { count: currentDaySchedule.exercises.length })}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsExerciseMenuOpen(false)}
                          className="py-1.5 px-3 rounded-lg border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#64748B] dark:text-[#B0C0D8] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{t('dashboard.closeWorkoutMenu', 'Tutup Menu Latihan')}</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {currentDaySchedule.pullUpExclusionRationale && (
                        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-[#163063]/45 dark:border dark:border-[#3B82F6]/30 text-xs text-[#202938] dark:text-[#E2EAF6] flex items-start gap-2.5">
                          <Info className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] block">
                              {t('dashboard.pullUpRotationRecovery', 'Pull-up Bar Rotation & Recovery:')}
                            </span>
                            <p className="text-xs leading-relaxed">
                              {currentDaySchedule.pullUpExclusionRationale}
                            </p>
                          </div>
                        </div>
                      )}

                      {insights.weeklyEvaluationAdaptation && (
                        <div className="p-3.5 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2.5">
                          <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <span className="font-semibold text-amber-900 dark:text-amber-200 block">
                              {language === 'en'
                                ? `Adaptive Adjustment (Week ${insights.weeklyEvaluationAdaptation.weekNumber} Evaluation · ${insights.weeklyEvaluationAdaptation.ratingLabel})`
                                : `Penyesuaian Adaptif (Evaluasi Minggu ${insights.weeklyEvaluationAdaptation.weekNumber} · ${insights.weeklyEvaluationAdaptation.ratingLabel})`}
                            </span>
                            <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                              {insights.weeklyEvaluationAdaptation.summary}
                            </p>
                          </div>
                        </div>
                      )}

                      {currentDaySchedule.exercises.some((e) => e.movementPattern === 'vertical_pull' || e.name.toLowerCase().includes('pull-up')) && (
                        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <span className="font-semibold text-emerald-800 dark:text-emerald-300 block">
                              {t('dashboard.pullUpPracticeCalibrated', 'Pull-Up Bar Practice Calibrated Active:')}
                            </span>
                            <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
                              {t('dashboard.pullUpPracticeDesc', 'This session includes pull-up variations calibrated from your Pull-up Bar availability and Day 1 baseline capacity.')}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Dynamic Warm-up Integration (clean surface) */}
                      {currentDaySchedule.warmupRoutine && currentDaySchedule.warmupRoutine.length > 0 && (
                        <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                              <span className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                                {t('dashboard.integratedWarmup', 'Integrated Dynamic Warm-Up ({min} Minutes)', { min: currentDaySchedule.warmupMinutes || 5 })}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setPlayerInitialTab('warmup');
                                setIsPlayerOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                            >
                              <Flame className="w-3.5 h-3.5 fill-current" />
                              <span>{t('dashboard.startWarmup', 'Mulai Pemanasan')}</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-1 text-xs">
                            {currentDaySchedule.warmupRoutine.map((w, wIdx) => (
                              <div key={w.id} className="flex items-center gap-2 py-1">
                                <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 flex items-center justify-center text-xs font-semibold shrink-0 tabular-nums">
                                  {wIdx + 1}
                                </span>
                                <span className="font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
                                  {w.name}
                                </span>
                                <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] shrink-0 tabular-nums">
                                  · {w.durationSeconds || 45}s
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Clean Hairline-Divided Exercise Rows (larger titles, single spec line, no badge stacks) */}
                      <div className="rounded-xl border border-[#E4E8EF] dark:border-[#223457] divide-y divide-[#E4E8EF] dark:divide-[#1E2F50] overflow-hidden bg-white dark:bg-[#111D35]">
                        {currentDaySchedule.exercises.map((ex, idx) => {
                          const isDiagOpen = expandedDiagnosticExId === ex.id;
                          const loadSpec =
                            ex.workingWeightKg !== undefined
                              ? ex.isEstimatedLoad
                                ? `~${ex.workingWeightKg} kg (${language === 'en' ? 'est.' : 'est.'})`
                                : `${ex.workingWeightKg} kg`
                              : null;

                          const statusBadge = ex.isUnderchallenging
                            ? {
                                text: t('dashboard.escalationUnderchallenging', 'Naikkan Beban/Variasi'),
                                tone: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
                              }
                            : ex.progressionStage === 'overload_ready'
                            ? {
                                text: t('dashboard.readyOverload', 'Siap Overload'),
                                tone: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
                              }
                            : ex.isPersonalizedSubstitution
                            ? {
                                text: t('dashboard.safeSubstitution', 'Substitusi Aman'),
                                tone: 'bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA]',
                              }
                            : null;

                          return (
                            <div key={ex.id} className="p-4 sm:p-5 space-y-2.5">
                              <div className="flex items-start gap-3.5">
                                <span className="w-7 h-7 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] font-bold flex items-center justify-center text-xs shrink-0 mt-0.5 tabular-nums">
                                  {idx + 1}
                                </span>

                                <div className="space-y-1.5 flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-base sm:text-lg font-semibold text-[#111827] dark:text-[#F8FAFC] leading-snug">
                                      {ex.name}
                                    </h4>
                                    {statusBadge && (
                                      <span className={`text-xs px-2.5 py-0.5 rounded-md font-semibold shrink-0 ${statusBadge.tone}`}>
                                        {statusBadge.text}
                                      </span>
                                    )}
                                  </div>

                                  {/* Dedicated movement illustration before execution details (Dumbbell Chest Press only) */}
                                  <ExerciseVisualMedia exercise={ex} variant="standard" className="my-2" />

                                  {/* Unified clear spec line */}
                                  <p className="text-sm text-[#475569] dark:text-[#E2EAF6] font-medium tabular-nums">
                                    {ex.sets} {t('common.sets', 'set')} · {ex.reps}
                                    {loadSpec ? ` · ${loadSpec}` : ''}
                                    {ex.rirTarget ? ` · ${ex.rirTarget}` : ''}
                                    <span className="text-[#64748B] dark:text-[#8FA2BE] font-normal">
                                      {' '}· {ex.targetMuscle} ({ex.equipment})
                                    </span>
                                  </p>

                                  {ex.unfilledWeightWarning && (
                                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                      <div className="space-y-0.5">
                                        <p className="font-medium leading-relaxed">{ex.unfilledWeightWarning}</p>
                                        {ex.firstSetConfirmationPrompt && (
                                          <p className="text-xs text-amber-800 dark:text-amber-300">{ex.firstSetConfirmationPrompt}</p>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {(ex.intensityNote || ex.weeklyEvaluationNote || ex.progressiveOverloadSuggestion || ex.nextSessionProgression) && (
                                    <div className="space-y-1 pt-0.5 text-xs">
                                      {ex.intensityNote && (
                                        <p className="text-[#2563EB] dark:text-[#60A5FA] font-medium leading-relaxed">
                                          {ex.intensityNote}
                                        </p>
                                      )}
                                      {ex.weeklyEvaluationNote && (
                                        <p className="text-amber-700 dark:text-amber-300 font-medium leading-relaxed">
                                          {ex.weeklyEvaluationNote}
                                        </p>
                                      )}
                                      {ex.progressiveOverloadSuggestion && (
                                        <p className="text-emerald-700 dark:text-emerald-400 font-medium leading-relaxed">
                                          {ex.progressiveOverloadSuggestion}
                                        </p>
                                      )}
                                      {ex.nextSessionProgression && (
                                        <p className="text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
                                          <span className="font-semibold text-[#111827] dark:text-[#F8FAFC]">
                                            {t('dashboard.nextSessionRule', 'Next Session Rule:')}{' '}
                                          </span>
                                          {ex.nextSessionProgression}
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  {ex.substitutionReason && (
                                    <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] leading-relaxed">
                                      {ex.substitutionReason}
                                    </p>
                                  )}

                                  {/* Progressive disclosure for prescription rationale */}
                                  {ex.selectionDiagnostic && (
                                    <div className="pt-1">
                                      <button
                                        type="button"
                                        onClick={() => setExpandedDiagnosticExId(isDiagOpen ? null : ex.id)}
                                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#2563EB] dark:text-[#8FA2BE] dark:hover:text-[#60A5FA] transition cursor-pointer"
                                      >
                                        <HelpCircle className="w-3.5 h-3.5" />
                                        <span>
                                          {isDiagOpen
                                            ? t('dashboard.closePrescriptionDiag', 'Tutup Rasional Latihan')
                                            : t('dashboard.viewPrescriptionDiag', 'Lihat Rasional & Diagnostik')}
                                        </span>
                                        {isDiagOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                      </button>

                                      {isDiagOpen && (
                                        <div className="mt-2.5 pt-2.5 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-2 text-xs">
                                          <div className="grid sm:grid-cols-2 gap-3">
                                            <div>
                                              <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                                                {t('dashboard.patternTier', 'Pola Gerak & Tier')}
                                              </span>
                                              <span className="font-semibold text-[#111827] dark:text-[#F8FAFC]">
                                                {ex.selectionDiagnostic.movementPattern} ({ex.selectionDiagnostic.assessedTier})
                                              </span>
                                            </div>
                                            <div>
                                              <span className="text-xs text-[#64748B] dark:text-[#8FA2BE] block">
                                                {t('dashboard.targetRirHypertrophy', 'Target RIR & Usaha')}
                                              </span>
                                              <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                                                {ex.selectionDiagnostic.targetRir}
                                              </span>
                                            </div>
                                          </div>

                                          <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                                            {ex.selectionDiagnostic.selectionReason}
                                          </p>

                                          {ex.selectionDiagnostic.underchallengingAdjusted && (
                                            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs">
                                              <span className="font-semibold block">{t('dashboard.intensityAction', 'Penyesuaian Intensitas:')}</span>
                                              <span>
                                                {t('dashboard.intensityActionDesc', 'Previous session exceeded target RIR ({action}). Variation or resistance has been increased to ensure working sets remain in the effective 0–2 RIR range.', { action: ex.selectionDiagnostic.overloadActionTaken || '' })}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Action Buttons in Expanded View */}
                      <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPlayerInitialTab('workout');
                            setIsPlayerOpen(true);
                          }}
                          className="w-full sm:flex-1 min-h-[44px] py-2.5 px-6 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] text-white text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>
                            {isSelectedDayDone
                              ? t('dashboard.reviewWorkout', 'Review Sesi Latihan')
                              : t('dashboard.startWorkout', 'Mulai Latihan')}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsExerciseMenuOpen(false)}
                          className="w-full sm:w-auto min-h-[44px] py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ChevronUp className="w-4 h-4" />
                          <span>{t('dashboard.closeWorkoutMenu', 'Tutup Menu Latihan')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isSelectedDayDone) {
                              setShowDashboardRepeatDialog(true);
                            } else {
                              handleCompleteWorkout(
                                currentDaySchedule.exercises.map((e) => e.id),
                                30,
                                undefined,
                                true
                              );
                            }
                          }}
                          className={`w-full sm:w-auto min-h-[44px] py-2.5 px-5 rounded-xl border text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            isSelectedDayDone
                              ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                              : 'border-[#2563EB]/30 dark:border-[#3B82F6]/40 bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>
                            {isSelectedDayDone
                              ? isSelectedDayDoneToday
                                ? t('dashboard.doneTodayRepeat', 'Completed Today (Repeat?)')
                                : t('dashboard.doneEarlierRepeat', 'Completed Earlier (Repeat?)')
                              : t('dashboard.completeWorkoutNow', 'Complete Today’s Workout')}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Callout Banner: Week Complete & Ready for Evaluation */}
          {evaluationLifecycle.phase === 'available' && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/40 dark:to-amber-950/40 border border-orange-200 dark:border-orange-800/60 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Flame className="w-5 h-5 fill-white" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-orange-950 dark:text-orange-200 font-display">
                    Seluruh Sesi Latihan Minggu {currentWeekNumber} Telah Selesai!
                  </h4>
                  <p className="text-xs text-orange-800 dark:text-orange-300 mt-0.5">
                    Buka kotak Evaluasi di Day 7 untuk memberi penilaian 1–5 api agar StartSehat dapat mengalibrasi beban minggu depan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayNumber(7)}
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shrink-0 transition flex items-center gap-1.5 cursor-pointer shadow-sm self-start sm:self-auto"
              >
                <span>Buka Evaluasi Day 7</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Combined Open 2-Column Row: Hydration & Recent History */}
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] border-t border-[#E4E8EF] dark:border-[#1E2F50] pt-6 gap-6 lg:gap-0">
            {/* Hydration Tracker */}
            <div className="lg:pr-8 flex flex-col justify-between gap-4 relative z-10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Droplets className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                  <h3 className="text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC] truncate">
                    {t('dashboard.hydrationTracker', 'Hidrasi Harian')}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleResetWater(e)}
                  title={t('dashboard.resetToday', 'Reset hari ini')}
                  aria-label={t('dashboard.resetToday', 'Reset hari ini')}
                  data-testid="hydration-reset-btn"
                  className="min-w-[44px] min-h-[44px] p-2.5 inline-flex items-center justify-center text-[#64748B] dark:text-[#8FA2BE] hover:text-[#111827] dark:hover:text-[#F8FAFC] rounded-xl hover:bg-[#F5F7FA] dark:hover:bg-[#152340] active:scale-95 active:bg-[#EAF1FB] dark:active:bg-[#1B2D52] transition cursor-pointer touch-manipulation select-none shrink-0"
                >
                  <RotateCcw className="w-4 h-4 pointer-events-none" />
                </button>
              </div>

              <div className="space-y-2 tabular-nums">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-[#111827] dark:text-[#F8FAFC]">
                    {currentWater} <span className="text-sm font-medium text-[#64748B] dark:text-[#8FA2BE]">/ {recommendedWater} ml</span>
                  </span>
                  <span className="text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    {waterPercent}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#E4E8EF] dark:bg-[#0B1426] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#2563EB] dark:bg-gradient-to-r dark:from-[#3B82F6] dark:to-[#60A5FA] rounded-full transition-all duration-300"
                    style={{ width: `${waterPercent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 relative z-10">
                <button
                  type="button"
                  onClick={(e) => handleAddWater(250, e)}
                  aria-label={language === 'en' ? 'Add 250 ml water' : 'Tambah 250 ml air'}
                  data-testid="hydration-add-250-btn"
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] active:scale-[0.98] active:bg-[#DCE8FA] dark:active:bg-[#223966] border border-[#E4E8EF] dark:border-[#24385E] text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] transition flex items-center justify-center gap-1.5 cursor-pointer tabular-nums touch-manipulation select-none"
                >
                  <Plus className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] pointer-events-none shrink-0" />
                  <span className="pointer-events-none">+250 ml</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => handleAddWater(500, e)}
                  aria-label={language === 'en' ? 'Add 500 ml water' : 'Tambah 500 ml air'}
                  data-testid="hydration-add-500-btn"
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] active:scale-[0.98] active:bg-[#DCE8FA] dark:active:bg-[#223966] border border-[#E4E8EF] dark:border-[#24385E] text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] transition flex items-center justify-center gap-1.5 cursor-pointer tabular-nums touch-manipulation select-none"
                >
                  <Plus className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] pointer-events-none shrink-0" />
                  <span className="pointer-events-none">+500 ml</span>
                </button>
              </div>
            </div>

            {/* Workout History */}
            <div className="pt-6 lg:pt-0 lg:pl-8 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Award className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
                  <h3 className="text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                    {t('dashboard.workoutHistoryShort', 'Riwayat Latihan')}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                  {Object.keys(user.completedWorkouts || {}).length} {language === 'en' ? 'sessions' : 'sesi'}
                </span>
              </div>

              {Object.keys(user.completedWorkouts || {}).length === 0 ? (
                <p className="text-sm text-[#64748B] dark:text-[#8FA2BE] py-4">
                  {t('dashboard.noWorkoutsYet', 'Belum ada sesi latihan selesai.')}
                </p>
              ) : (
                <div className="divide-y divide-[#E4E8EF] dark:divide-[#1E2F50]">
                  {Object.entries(user.completedWorkouts || {})
                    .slice(-3)
                    .reverse()
                    .map(([key, record]) => {
                      const datePart = key.split('_day_')[0] || key;
                      const prog = WORKOUT_PROGRAMS.find((p) => p.id === record.programId);
                      const matchedDay = prog?.schedule.find((d) => d.dayNumber === record.dayNumber);
                      const shortDayLabel = isAssessmentOnlyWorkoutRecord(record)
                        ? 'Assessment Baseline'
                        : matchedDay
                        ? formatShortWorkoutTitle(matchedDay.title)
                        : '';
                      return (
                        <div
                          key={key}
                          className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs tabular-nums"
                        >
                          <div className="min-w-0">
                            <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block leading-snug">
                              {t('common.dayNumber', 'Hari {number}', { number: record.dayNumber })}
                              {shortDayLabel ? ` · ${shortDayLabel}` : ''}
                            </span>
                            <span className="text-xs text-[#64748B] dark:text-[#8FA2BE]">
                              {datePart} · {record.durationMinutes}m
                            </span>
                          </div>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
            </>
          )}
        </div>

        {/* Desktop Footer inside independently scrollable right pane */}
        {desktopFooter && <div className="hidden lg:block">{desktopFooter}</div>}
      </div>

      {/* Status Audit & Biometric Profile Dedicated Modals */}
      <StatusAuditModal
        isOpen={isStatusAuditOpen}
        onClose={() => setIsStatusAuditOpen(false)}
        user={user}
        userTools={userTools}
        insights={insights}
        hasCompletedFitnessAssessment={hasCompletedFitnessAssessment}
        formatEquipmentToolLabel={formatEquipmentToolLabel}
        onOpenEquipmentManager={() => setIsEquipmentManagerOpen(true)}
        onOpenDiagnostic={() => setIsDiagnosticModalOpen(true)}
      />

      <BiometricProfileModal
        isOpen={isBiometricModalOpen}
        onClose={() => setIsBiometricModalOpen(false)}
        user={user}
        bmi={bmi}
        bmiCategory={bmiCategory}
        bmrResult={bmrResult}
        tdeeResult={tdeeResult}
        macroTargets={macroTargets}
        safetyGuard={safetyGuard}
        activePhysicalGoal={activeStrategy}
        aiGoalRecommendation={aiGoalRecommendation}
        onOpenEditProfile={() => setIsEditProfileModalOpen(true)}
        onOpenUpgradeModal={(name) => {
          setPremiumFeatureFocus(name);
          setIsPremiumUpgradeOpen(true);
        }}
      />

      {/* Edit Profile Modal */}
      <EditProfileModal
        isOpen={isEditProfileModalOpen}
        onClose={() => setIsEditProfileModalOpen(false)}
        user={user}
        onProfileUpdated={(fresh) => {
          onUpdateUser(fresh);
          setBackupNotice(t('dashboard.editProfileSuccess', 'Basic profile updated successfully!'));
          setTimeout(() => setBackupNotice(null), 4000);
        }}
        onRetakeFullQuestionnaire={() => setShowRetakeConfirmModal(true)}
        onOpenEquipmentManager={() => setIsEquipmentManagerOpen(true)}
      />

      {/* Equipment Management Modal */}
      <EquipmentManagerModal
        isOpen={isEquipmentManagerOpen}
        onClose={() => setIsEquipmentManagerOpen(false)}
        user={user}
        baseProgram={rawProgram}
        onUpdateUser={(fresh) => {
          if (!StorageService.isGuestUser(fresh)) {
            saveUserProfileToFirestoreStrict(fresh).catch(() => {});
          }
          onUpdateUser(fresh);
          setBackupNotice(
            language === 'en'
              ? 'Equipment inventory saved without altering your progress.'
              : 'Inventaris peralatan disimpan tanpa mereset progres latihan.'
          );
          setTimeout(() => setBackupNotice(null), 4000);
        }}
        onProposalReady={(proposal, freshUser) => {
          if (!StorageService.isGuestUser(freshUser)) {
            saveUserProfileToFirestoreStrict(freshUser).catch(() => {});
          }
          onUpdateUser(freshUser);
          setActiveAdaptiveProposal(proposal);
        }}
      />

      {/* Adaptive Program Confirmation Modal */}
      {activeAdaptiveProposal && (
        <AdaptiveProgramProposalModal
          isOpen={Boolean(activeAdaptiveProposal)}
          proposal={activeAdaptiveProposal}
          currentProgram={activeProgram}
          onConfirmApply={handleConfirmApplyAdaptation}
          onKeepCurrentProgram={handleKeepCurrentProgramAdaptation}
          onClose={() => setActiveAdaptiveProposal(null)}
        />
      )}

      {/* Program Explorer Drawer / Modal */}
      {programExplorerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 dark:bg-black/65 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-3xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl p-6 sm:p-7 space-y-4 shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] max-h-[90vh] overflow-y-auto transition-colors">
            <div className="flex items-center justify-between border-b border-[#E4E8EF] dark:border-[#1E2F50] pb-3">
              <div>
                <h3 className="text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
                  {t('dashboard.programExplorerTitle', 'StartSehat Complete Program Catalog')}
                </h3>
                <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                  {t('dashboard.programExplorerDesc', 'Select a structured curriculum adapted to your current training phase.')}
                </p>
              </div>
              <button
                onClick={() => setProgramExplorerOpen(false)}
                className="p-1.5 rounded-lg text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const aiProg = recommendWorkoutProgramForUser(user, activeStrategy, language);
              const goalDef = PHYSICAL_GOAL_DEFINITIONS[activeStrategy];
              return (
                <div className="p-4 rounded-xl bg-[#EAF1FB]/70 dark:bg-[#0B1426] border border-[#BFDBFE] dark:border-[#24385E] space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {language === 'en' ? 'AI Program Recommendation' : 'Rekomendasi Program AI'} · {aiProg.programTitle}
                      </span>
                    </span>
                    <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                      {language === 'en' ? goalDef.shortTitleEn : goalDef.shortTitleId} · {aiProg.weeklyFrequency} {language === 'en' ? 'days/wk' : 'hr/mgg'} · {aiProg.estimatedMinutesPerSession}
                    </span>
                  </div>
                  <p className="text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
                    {aiProg.rationale}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] block">
                        {language === 'en' ? 'Volume Profile:' : 'Profil Volume:'}
                      </span>
                      <span className="text-[#64748B] dark:text-[#8FA2BE]">{aiProg.volumeProfile}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] block">
                        {language === 'en' ? 'Progressive Overload Focus:' : 'Pendekatan Progressive Overload:'}
                      </span>
                      <span className="text-[#64748B] dark:text-[#8FA2BE]">{aiProg.progressiveOverloadApproach}</span>
                    </div>
                  </div>
                  {insights.physicalGoalAdaptation && (
                    <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] pt-1">
                      {insights.physicalGoalAdaptation.title} — {insights.physicalGoalAdaptation.trainingFocus}
                    </p>
                  )}
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProgramExplorerOpen(false);
                        setIsEditProfileModalOpen(true);
                      }}
                      className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      {language === 'en' ? 'Customize Training & Rest Days in Profile →' : 'Kustomisasi Hari Latihan & Istirahat di Profil →'}
                    </button>
                    {aiProg.programId !== activeProgram.id && (
                      <button
                        type="button"
                        onClick={() => handleSwitchProgram(aiProg.programId, aiProg.recommendedSplit)}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
                      >
                        {language === 'en' ? 'Use AI Recommended Program' : 'Gunakan Rekomendasi AI'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="grid sm:grid-cols-2 gap-3.5">
              {hypertrophyCatalog.map((item) => {
                const isCurrent =
                  (item.splitType === 'ai_recommended' && user.assessment?.selectedSplit === 'ai_recommended') ||
                  (user.assessment?.selectedSplit === item.splitType) ||
                  (!user.assessment?.selectedSplit && user.activeProgramId === item.programId);

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border transition flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] shadow-xs ring-1 ring-[#315B96]/30'
                        : item.isAiRecommended
                        ? 'bg-[#EAF1FB]/50 dark:bg-gradient-to-br dark:from-[#163063]/55 dark:to-[#0F1E3B] border-[#2563EB]/40 dark:border-[#3B82F6]/45'
                        : 'bg-[#F5F7FA] dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#1E2F50]'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                            {item.badge}
                          </span>
                          {item.isAiRecommended && (
                            <span className="text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{language === 'en' ? 'AI Pick' : 'Rekomendasi AI'}</span>
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] font-medium tabular-nums">
                          {item.daysPerWeekLabel} · {item.durationLabel}
                        </span>
                      </div>

                      <h4 className="text-base font-bold text-[#111827] dark:text-[#F8FAFC] font-display">{item.title}</h4>
                      <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">{item.subtitle}</p>
                      <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-2 leading-relaxed">
                        {item.description}
                      </p>

                      {/* Schedule breakdown preview */}
                      <div className="mt-3 pt-2.5 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                        <span className="text-xs font-semibold text-[#64748B] dark:text-[#8FA2BE] block mb-1">
                          {language === 'en' ? 'Weekly Split Breakdown:' : 'Pembagian Sesi Mingguan:'}
                        </span>
                        <p className="text-xs text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                          {item.schedulePreview.slice(0, 5).map((d, dIdx) => (
                            <React.Fragment key={d.dayNumber}>
                              {dIdx > 0 && <span className="mx-1.5 text-slate-300 dark:text-[#4E648A]">·</span>}
                              <span className={d.isRestDay ? 'text-[#64748B] dark:text-[#8FA2BE]' : 'font-medium'}>
                                H{d.dayNumber}: {d.isRestDay ? 'Rest' : d.focus.split(',')[0]}
                              </span>
                            </React.Fragment>
                          ))}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-between">
                      <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                        {item.levelLabel}
                      </span>
                      {isCurrent ? (
                        <span className="px-3 py-1.5 rounded-lg bg-[#315B96] dark:bg-[#2563EB] text-white text-xs font-semibold shadow-xs">
                          {t('dashboard.currentActive', 'Currently Active')}
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSwitchProgram(item.programId, item.splitType)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-xs"
                        >
                          {t('dashboard.applyProgram', 'Apply This Split')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fitness Assessment Modal (Day 1 Focus) */}
      {isAssessmentModalOpen && (
        <FitnessAssessmentModal
          isOpen={isAssessmentModalOpen}
          onClose={() => setIsAssessmentModalOpen(false)}
          user={user}
          onAssessmentCompleted={handleFitnessAssessmentCompleted}
        />
      )}

      {/* Active Workout Player Modal */}
      {isPlayerOpen && (
        <WorkoutPlayerModal
          isOpen={isPlayerOpen}
          onClose={() => setIsPlayerOpen(false)}
          programTitle={activeProgram.title}
          programId={activeProgram.id}
          workoutDay={currentDaySchedule}
          genderPreference={user.latestBodyComposition?.gender === 'female' ? 'female' : 'male'}
          initialTab={playerInitialTab}
          isAlreadyCompleted={isSelectedDayDone}
          onCompleteSession={handleCompleteWorkout}
        />
      )}

      {/* Body Composition Deep Analysis Modal (Premium) */}
      {isBodyCompModalOpen && (
        <BodyCompositionModal
          isOpen={isBodyCompModalOpen}
          onClose={() => setIsBodyCompModalOpen(false)}
          user={user}
          onSaved={onUpdateUser}
          onOpenUpgradeModal={() => {
            setIsBodyCompModalOpen(false);
            setPremiumFeatureFocus('Analisis Tubuh Mendalam');
            setIsPremiumUpgradeOpen(true);
          }}
        />
      )}

      {/* Meal & Nutrition Tracker Modal (Premium) */}
      {isMealTrackerOpen && (
        <MealTrackerModal
          isOpen={isMealTrackerOpen}
          onClose={() => setIsMealTrackerOpen(false)}
          user={user}
          onUpdateUser={onUpdateUser}
          targets={macroTargets}
          todayDateKey={todayStr}
          initialTab={mealTrackerInitialTab}
          onOpenUpgradeModal={() => {
            setIsMealTrackerOpen(false);
            setPremiumFeatureFocus('Pantauan Gizi & Makan');
            setIsPremiumUpgradeOpen(true);
          }}
        />
      )}

      {/* Progressive Overload Tracking Modal (Premium) */}
      {isProgressiveOverloadOpen && (
        <ProgressiveOverloadModal
          isOpen={isProgressiveOverloadOpen}
          onClose={() => setIsProgressiveOverloadOpen(false)}
          user={user}
          activeProgram={activeProgram}
          onUpdateUser={onUpdateUser}
          onOpenUpgradeModal={() => {
            setIsProgressiveOverloadOpen(false);
            setPremiumFeatureFocus('Progressive Overload Tracking');
            setIsPremiumUpgradeOpen(true);
          }}
        />
      )}

      {/* Premium Upgrade Modal */}
      {isPremiumUpgradeOpen && (
        <PremiumUpgradeModal
          isOpen={isPremiumUpgradeOpen}
          onClose={() => {
            setIsPremiumUpgradeOpen(false);
            setPremiumFeatureFocus(undefined);
          }}
          user={user}
          onUpdateUser={onUpdateUser}
          onConfirmUpgrade={(_finalPrice) => {
            setIsPremiumUpgradeOpen(false);
            setPremiumFeatureFocus(undefined);
            setBackupNotice(t('dashboard.upgradeSuccess', 'Selamat! Akun Anda telah berhasil di-upgrade ke StartSehat Premium. Seluruh fitur kini terbuka.'));
            setTimeout(() => setBackupNotice(null), 4000);
          }}
          onGoToProfile={() => {
            setIsPremiumUpgradeOpen(false);
            setPremiumFeatureFocus(undefined);
            setActiveSidebarMenu('capabilities');
            setMobileTab('capabilities');
          }}
          defaultFeatureFocus={premiumFeatureFocus}
        />
      )}

      {/* Repeat Workout Confirmation Dialog (Section J Requirements 4, 5, 6) */}
      {showDashboardRepeatDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm sm:max-w-md bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl p-6 shadow-2xl text-center space-y-4 text-[#202938] dark:text-[#F8FAFC]">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold font-display">
                {t('dashboard.todayWorkoutDone', 'Workout Completed Today!')}
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {t('dashboard.repeatWorkoutPrompt', 'You have already completed this workout. Would you like to repeat it?')}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDashboardRepeatDialog(false)}
                className="w-full py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition"
              >
                {t('dashboard.noDone', 'No, Done')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDashboardRepeatDialog(false);
                  setPlayerInitialTab('workout');
                  setIsPlayerOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-xs transition"
              >
                {t('dashboard.yesRepeat', 'Yes, Repeat Workout')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Repeating Questionnaire (Requirement 2) */}
      {showRetakeConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm sm:max-w-md bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl p-6 shadow-2xl text-center space-y-4 text-[#202938] dark:text-[#F8FAFC]">
            <div className="w-12 h-12 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center mx-auto border border-[#E4E8EF] dark:border-[#24385E]">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div className="space-y-2 text-center">
              <h3 className="text-base sm:text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
                {t('dashboard.retakeQuestionnaireTitle', 'Do you want to retake the questionnaire?')}
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {t('dashboard.retakeQuestionnaireDesc', 'Your assessment data will be updated and your personal training program will be recalculated based on your latest answers.')}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowRetakeConfirmModal(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold transition"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRetakeConfirmModal(false);
                  onRetakeAssessment();
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-sm"
              >
                {t('dashboard.yesRetakeQuestionnaire', 'Yes, Retake Questionnaire')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Diagnostic Inspection Modal (Real State & Data Flow Audit) */}
      {isDiagnosticModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 dark:bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-2xl p-5 sm:p-7 text-[#202938] dark:text-[#F8FAFC] max-h-[90vh] flex flex-col transition-colors">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
                    {t('dashboard.diagTitle', 'Data Flow & Personalization Diagnostic Inspection')}
                  </h3>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {t('dashboard.diagSubtitle', 'Real-time audit connecting questionnaire inputs, saved assessment, and workout generator.')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsDiagnosticModalOpen(false)}
                className="p-1.5 text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto py-4 space-y-5 text-xs">
              {/* Access State Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div>
                  <span className="text-xs text-[#64748B] dark:text-[#B0C0D8] block">{t('dashboard.diagAccessStatus', 'Onboarding Access Status:')}</span>
                  <span className="font-bold text-sm text-[#111827] dark:text-[#F8FAFC] capitalize">
                    {diagnosticReport.onboardingAccessState.replace('_', ' ')}
                  </span>
                </div>
                <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                  diagnosticReport.onboardingAccessState === 'program_ready'
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                }`}>
                  {diagnosticReport.onboardingAccessState === 'program_ready'
                    ? t('dashboard.diagProgramUnlocked', 'Program Unlocked')
                    : t('dashboard.diagMenuGated', 'Workout Menu Gated')}
                </span>
              </div>

              {/* Equipment Audit */}
              <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3">
                <span className="font-semibold text-sm text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{t('dashboard.diagEquipmentAudit', 'Real Equipment Availability Audit:')}</span>
                </span>
                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[#64748B] dark:text-[#B0C0D8] block text-xs">{t('dashboard.diagSavedProfile', 'Equipment Saved in Profile:')}</span>
                    <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] mt-0.5 block">
                      {diagnosticReport.savedEquipment.length > 0 ? diagnosticReport.savedEquipment.join(', ') : 'bodyweight'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] dark:text-[#B0C0D8] block text-xs">{t('dashboard.diagGeneratorReceived', 'Equipment Received by Workout Generator:')}</span>
                    <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] mt-0.5 block">
                      {diagnosticReport.generatorToolsReceived.join(', ')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className={`w-2.5 h-2.5 rounded-full ${diagnosticReport.pullUpBarReceivedByGenerator ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  <span className="text-[#64748B] dark:text-[#B0C0D8]">
                    {t('dashboard.diagPullUpStatus', 'Pull-up Bar Status:')} <strong className="text-[#111827] dark:text-[#F8FAFC]">{diagnosticReport.pullUpBarReceivedByGenerator ? t('dashboard.diagPullUpConnected', 'Detected & Connected to Generator') : t('dashboard.diagPullUpNotListed', 'Not Registered')}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className={`w-2.5 h-2.5 rounded-full ${diagnosticReport.dumbbellsReceivedByGenerator ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  <span className="text-[#64748B] dark:text-[#B0C0D8]">
                    {t('dashboard.diagDumbbellStatus', 'Pair of Dumbbells Status:')} <strong className="text-[#111827] dark:text-[#F8FAFC]">{diagnosticReport.dumbbellsReceivedByGenerator ? t('dashboard.diagDumbbellConnected', 'Connected ({desc})', { desc: diagnosticReport.dumbbellStatusDescription }) : t('dashboard.diagDumbbellNotListed', 'Not Registered')}</strong>
                  </span>
                </div>
              </div>

              {/* Assessment Results Stored */}
              <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3">
                <span className="font-semibold text-sm text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{t('dashboard.diagBaselineTitle', 'Saved Baseline Assessment Data (Day 1 Record):')}</span>
                </span>
                {diagnosticReport.latestAssessmentResults.length > 0 ? (
                  <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                    {diagnosticReport.latestAssessmentResults.map((r) => (
                      <div key={r.testId} className="py-1">
                        <span className="text-[#64748B] dark:text-[#B0C0D8] block text-xs truncate">{r.testName}</span>
                        <span className="font-bold text-[#111827] dark:text-[#F8FAFC] tabular-nums">
                          {r.durationSeconds !== undefined ? `${r.durationSeconds} ${t('common.seconds', 'sec')}` : `${r.reps || 0} ${t('dashboard.cleanRepsCount', '{reps} Clean Reps', { reps: r.reps || 0 })}`}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    {t('dashboard.diagNoResultsYet', 'No physical assessment results recorded yet. Complete Day 1 assessment to activate this data.')}
                  </p>
                )}
              </div>

              {/* Pull-Up Movement Plan & Rationale Audit */}
              <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3">
                <span className="font-semibold text-sm text-[#111827] dark:text-[#F8FAFC] flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{t('dashboard.diagPullUpPlan', 'Pull-Up Movement Plan & Weekly Distribution Audit:')}</span>
                </span>
                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[#64748B] dark:text-[#B0C0D8] block text-xs">{t('dashboard.diagCalibratedPullUp', 'Calibrated Pull-Up Variation:')}</span>
                    <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] mt-0.5 block">
                      {diagnosticReport.weeklyPullingPlan.pullUpExerciseName || t('dashboard.diagNoPullUpDirect', 'No direct pull-ups (or equipment unverified)')}
                    </span>
                  </div>
                  {diagnosticReport.weeklyPullingPlan.pullUpExercisePrescription && (
                    <div>
                      <span className="text-[#64748B] dark:text-[#B0C0D8] block text-xs">{t('dashboard.diagPrescription', 'Set & Rep Prescription:')}</span>
                      <span className="font-semibold text-[#111827] dark:text-[#F8FAFC] mt-0.5 block">
                        {diagnosticReport.weeklyPullingPlan.pullUpExercisePrescription}
                      </span>
                    </div>
                  )}
                </div>

                {/* Day-by-Day Rationale */}
                <div className="space-y-2 pt-1">
                  <span className="text-xs font-semibold text-[#64748B] dark:text-[#B0C0D8] block">
                    {t('dashboard.diagDayByDayRationale', 'Pull-Up Presence / Exclusion Rationale per Workout Day:')}
                  </span>
                  <div className="divide-y divide-[#E4E8EF] dark:divide-[#1E2F50] text-xs">
                    {Object.entries(diagnosticReport.weeklyPullingPlan.pullUpExclusionRationaleByDay).map(([dNum, rat]) => (
                      <div key={dNum} className="py-2 flex items-start gap-2.5">
                        <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] text-xs shrink-0 tabular-nums">
                          {t('common.dayNumber', 'Day {number}', { number: dNum })}
                        </span>
                        <span className="text-[#64748B] dark:text-[#B0C0D8] leading-relaxed">
                          {rat}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsDiagnosticModalOpen(false)}
                className="py-2 px-4 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition"
              >
                {t('dashboard.diagClose', 'Close Inspection')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Fixed Bottom Navigation (Mobile & Desktop) */}
      <BottomNavBar
        activeTab={mobileTab}
        onSelectTab={(tab) => {
          setMobileTab(tab);
          if (tab === 'today') {
            setActiveSidebarMenu('workout');
          } else if (tab === 'capabilities') {
            setActiveSidebarMenu('capabilities');
          } else if (tab === 'quick_access') {
            setActiveSidebarMenu('workout');
          }
          if (mainContentScrollRef.current) {
            mainContentScrollRef.current.scrollTop = 0;
          }
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            const container = document.getElementById('main-scroll-container');
            if (container) {
              container.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }
        }}
        onOpenCameraMealScan={() =>
          handleProtectedAction('Pantauan Gizi & Makan', () => {
            setMealTrackerInitialTab('camera');
            setIsMealTrackerOpen(true);
          })
        }
        language={language}
      />
    </div>
  );
};
