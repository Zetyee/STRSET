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
import { formatDisplayDate, shiftLocalDate } from '../services/dateService';
import { getCountryDisplayName, resolveUserCountryOfOrigin } from '../data/countries';
import { useAutoDateRollover } from '../hooks/useAutoDateRollover';
import { auth, saveUserProfileToFirestoreStrict } from '../services/firebase';
import { createHydrationActionController } from '../services/hydrationAction';
import { useLanguage } from '../i18n/LanguageContext';
import { WorkoutPlayerModal } from './WorkoutPlayerModal';
import { FitnessAssessmentModal } from './FitnessAssessmentModal';
import { BodyCompositionModal } from './BodyCompositionModal';
import { MealTrackerModal } from './MealTrackerModal';
import { ProfileCapabilitiesView } from './ProfileCapabilitiesView';
import { EditProfileModal } from './EditProfileModal';
import { WeeklyWorkoutEvaluationCard } from './WeeklyWorkoutEvaluationCard';
import { StatusAuditModal, BiometricProfileModal } from './DashboardInfoModals';
import { PremiumUpgradeModal } from './PremiumUpgradeModal';
import { ProgressiveOverloadModal } from './ProgressiveOverloadModal';
import { EquipmentManagerModal } from './EquipmentManagerModal';
import { AdaptiveProgramProposalModal } from './AdaptiveProgramProposalModal';
import { ExerciseVisualMedia } from './ExerciseIllustration';
import { ExerciseGuideModal, ExerciseGuideInput } from './ExerciseGuideModal';
import {
  getSynchronizedNowMs,
  parseTimestampMs,
  resolveMembershipStatus,
  syncServerTimeOffset,
} from '../services/membershipService';
import { WinRateView } from './WinRateView';
import { BottomNavBar } from './BottomNavBar';
import { ProgressOverviewView } from './ProgressOverviewView';
import { WeeklyScheduleSection, WeeklyScheduleItemState } from './WeeklyScheduleSection';
import { TodayHydrationNutritionCard } from './TodayHydrationNutritionCard';
import { TodayVisualAsset } from './TodayVisualAsset';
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
  Moon,
  Clock,
  BookOpen,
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
  const [hasStartedTodayWorkout, setHasStartedTodayWorkout] = useState<boolean>(false);
  const [playerInitialTab, setPlayerInitialTab] = useState<'warmup' | 'workout'>('warmup');
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);
  const [isBodyCompModalOpen, setIsBodyCompModalOpen] = useState(false);
  const [isMealTrackerOpen, setIsMealTrackerOpen] = useState(false);
  const [mealTrackerInitialTab, setMealTrackerInitialTab] = useState<'form' | 'camera' | 'list' | 'targets'>('form');
  const [mealTrackerDirectCamera, setMealTrackerDirectCamera] = useState(false);
  const [mealTrackerLaunchNonce, setMealTrackerLaunchNonce] = useState(0);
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
  const [guideExercise, setGuideExercise] = useState<ExerciseGuideInput | null>(null);

  // Sidebar navigation state (Workout Program, Progress Overview, Profile & Capabilities, or Win Rate)
  const [activeSidebarMenu, setActiveSidebarMenu] = useState<'workout' | 'progress_overview' | 'capabilities' | 'win_rate'>(() => {
    try {
      const saved = localStorage.getItem('eazyfit_dashboard_tab');
      if (saved === 'progress_overview') return 'progress_overview';
      if (saved === 'capabilities') return 'capabilities';
      if (saved === 'win_rate') return 'win_rate';
    } catch (e) {}
    return 'workout';
  });
  const [winRatePeriod, setWinRatePeriod] = useState<WinRatePeriod>('7d');
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);

  // Progressive disclosure: hide exercise list until user requests via "Lihat Menu Latihan"
  const [isExerciseMenuOpen, setIsExerciseMenuOpen] = useState<boolean>(false);

  // Responsive mobile navigation tab ('today' | 'quick_access' | 'progress_overview' | 'capabilities' | 'win_rate')
  const [mobileTab, setMobileTab] = useState<'today' | 'quick_access' | 'progress_overview' | 'capabilities' | 'win_rate'>(() => {
    try {
      const saved = localStorage.getItem('eazyfit_dashboard_tab');
      if (saved === 'progress_overview') return 'progress_overview';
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
    const activeDraft = StorageService.getActiveWorkoutSession(user.id);
    const matchesTodayDraft = Boolean(
      activeDraft &&
        activeDraft.programId === activeProgram.id &&
        activeDraft.dayNumber === todaySchedule.scheduledDay.dayNumber
    );
    setHasStartedTodayWorkout(matchesTodayDraft);
  }, [user.id, user.activeProgramId, activeProgram.id, todayStr, todaySchedule.scheduledDay.dayNumber]);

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

  const isTodayWorkoutDone =
    todaySchedule.isCompletedOnDate ||
    (isTodayDayOneAssessmentSlot && hasCompletedFitnessAssessment);

  const isTodayWorkoutInProgress =
    !isTodayWorkoutDone &&
    !nextWorkoutDay.isRestDay &&
    ((isTodayDayOneAssessmentSlot && Boolean(user.draftAssessmentState)) ||
      (isPlayerOpen && selectedDayNumber === nextWorkoutDay.dayNumber) ||
      hasStartedTodayWorkout);

  const shouldShowSelectedDayDetail =
    isExerciseMenuOpen ||
    selectedDayNumber !== nextWorkoutDay.dayNumber ||
    selectedDayNumber === 7;

  const weeklyScheduleItems: WeeklyScheduleItemState[] = useMemo(() => {
    const fallbackMinutes =
      user.assessment?.preferredDuration === '20_30_min'
        ? 25
        : user.assessment?.preferredDuration === '45_60_min'
        ? 50
        : 40;

    return activeProgram.schedule.map((day, scheduleIndex) => {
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

      const displayTitle = isDayOneAssessmentSlot
        ? 'Assessment Baseline'
        : isDaySeven
        ? language === 'en'
          ? 'Weekly Evaluation & Active Recovery'
          : 'Evaluasi Mingguan & Pemulihan Aktif'
        : day.isRestDay
        ? t('dashboard.statusRest', 'Istirahat & Pemulihan')
        : formatShortWorkoutTitle(day.title);

      const dateKey = todaySchedule.cycleStartDateKey
        ? shiftLocalDate(todaySchedule.cycleStartDateKey, scheduleIndex)
        : undefined;

      return {
        day,
        dateKey,
        displayTitle,
        isSelected,
        isTodaySlot,
        isPastSlotInCycle,
        isDone,
        isDoneToday: isDoneTodaySlot,
        isDayOneAssessmentSlot,
        isDaySeven,
        isDetailExpanded: isSelected && shouldShowSelectedDayDetail,
        estimatedMinutes: day.estimatedMinutes ?? fallbackMinutes,
      };
    });
  }, [
    activeProgram,
    selectedDayNumber,
    todaySchedule,
    activeScheduleWeek,
    hasCompletedFitnessAssessment,
    user.completedWorkouts,
    user.assessment?.preferredDuration,
    todayStr,
    isCurrentWeekEvalSubmitted,
    shouldShowSelectedDayDetail,
    language,
    t,
  ]);

  const weeklyCompletedDaysCount = useMemo(
    () => weeklyScheduleItems.filter((item) => item.isDone).length,
    [weeklyScheduleItems]
  );

  const weeklyScheduleSectionRef = useRef<HTMLDivElement | null>(null);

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
      setHasStartedTodayWorkout(false);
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
    <div className="w-full lg:min-h-0 lg:h-full lg:flex-1 py-4 sm:py-6 lg:py-0 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto flex flex-col lg:overflow-hidden">
      {/* Toast Notification */}
      {backupNotice && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 pointer-events-none p-4 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2E4873] text-[#202938] dark:text-[#F8FAFC] text-xs font-medium shadow-lg dark:shadow-[0_14px_30px_-10px_rgba(2,6,23,0.8)] flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0" />
          <span>{backupNotice}</span>
        </div>
      )}

      {/* Main Content Column (Full width without left sidebar; Bottom Navigation is primary nav) */}
      <div
        ref={mainContentScrollRef}
        className="w-full min-w-0 lg:flex-1 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overflow-x-hidden lg:overscroll-y-contain pb-24 lg:pt-5 lg:pb-24 space-y-2.5 sm:space-y-3"
      >
        {/* Overview: 1. Greeting Card, 2. Today Information Card, Notifications, 3. Your Workout Card */}
        {activeSidebarMenu === 'workout' && mobileTab === 'today' && (
          <div className="space-y-2.5 sm:space-y-3.5">
            {/* 1. GREETING CARD — User greeting only */}
            <header
              data-testid="dashboard-welcome-section"
              className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] px-4 py-2.5 sm:px-5 sm:py-3.5 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06),0_10px_24px_-16px_rgba(2,6,23,0.7)]"
            >
              <h1 className="text-xl sm:text-3xl font-extrabold italic uppercase font-display tracking-tight text-[#111827] dark:text-[#F8FAFC] leading-tight truncate">
                {t('dashboard.hello', 'Halo, {name}', { name: user.name || 'Member' })}!
              </h1>
            </header>

            {/* 2. TODAY INFORMATION CARD — Compact dynamic local date + membership indicator */}
            <div
              data-testid="today-information-card"
              className="ss-card-secondary rounded-xl bg-white dark:bg-[#111D35] px-3 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="font-sans text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                  {language === 'en' ? 'Today' : 'Hari Ini'}
                </span>
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334E7D] shrink-0">
                  ·
                </span>
                <span className="font-sans text-xs sm:text-sm font-medium text-[#111827] dark:text-[#F8FAFC] truncate tabular-nums">
                  {formatDisplayDate(todayStr, language)}
                </span>
              </div>

              <div className="shrink-0">
                {isPremiumActive ? (
                  <div
                    title="Premium"
                    className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg bg-[#FDF8EA] dark:bg-[#192238] border border-[#D8B454]/65 dark:border-[#F5C451]/35 text-[11px] font-semibold text-[#92600A] dark:text-[#F5C451] tabular-nums"
                  >
                    <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451] shrink-0" />
                    <span className="whitespace-nowrap">
                      <span className="hidden sm:inline">Premium · </span>
                      {language === 'en'
                        ? `${resolvedMembership.countdown.days}d ${resolvedMembership.countdown.hours}h`
                        : `${resolvedMembership.countdown.days}h ${resolvedMembership.countdown.hours}j`}
                    </span>
                  </div>
                ) : resolvedMembership.isPremiumPaused ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSidebarMenu('capabilities');
                      setMobileTab('capabilities');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-[#141E34] border border-amber-300/80 dark:border-[#F5C451]/35 text-[11px] font-semibold text-[#92600A] dark:text-[#F5C451] transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Crown className="w-3 h-3 shrink-0" />
                    <span>{language === 'en' ? 'Paused' : 'Dijeda'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPremiumFeatureFocus(undefined);
                      setIsPremiumUpgradeOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#E5AD24] hover:bg-[#D49B18] text-[#0F172A] text-[11px] font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Crown className="w-3 h-3 shrink-0" />
                    <span>{language === 'en' ? 'Upgrade' : 'Premium'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* COMPACT ADAPTIVE NOTIFICATIONS (Goal & Equipment Changes) */}
            {isProgramReady && user.pendingGoalProgramAdjustment && (
              <div
                data-testid="pending-goal-adjustment-banner"
                className="p-4 rounded-2xl bg-[#F4F8FE] dark:bg-[#11203D] border border-[#BFDBFE] dark:border-[#3B82F6]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                    <Target className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {language === 'en'
                        ? 'Goal Updated · Program Adjustment Ready'
                        : 'Target Diperbarui · Penyesuaian Program Tersedia'}
                    </p>
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-[#B0C0D8] leading-snug line-clamp-2">
                      {user.pendingGoalProgramAdjustment.rationale}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDismissPendingGoalProgramAdjustment}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#2E4873] bg-white dark:bg-[#152340] text-xs font-semibold text-[#1E293B] dark:text-[#E2EAF6] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] transition cursor-pointer"
                  >
                    {language === 'en' ? 'Keep Current' : 'Pertahankan'}
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyPendingGoalProgramAdjustment}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
                  >
                    {language === 'en' ? 'Apply AI Program' : 'Terapkan Program'}
                  </button>
                </div>
              </div>
            )}

            {isProgramReady && user.pendingEquipmentAdaptation && (
              <div
                data-testid="adaptive-program-notification"
                className="p-4 rounded-2xl bg-[#F4F8FE] dark:bg-[#11203D] border border-[#BFDBFE] dark:border-[#3B82F6]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {language === 'en'
                        ? 'Equipment Changed · Adapted Schedule Ready'
                        : 'Peralatan Diperbarui · Adaptasi Program Tersedia'}
                    </p>
                    <p className="text-xs sm:text-sm text-[#475569] dark:text-[#B0C0D8] leading-snug">
                      {language === 'en'
                        ? 'Your exercise lineup matches your updated equipment.'
                        : 'Latihan disesuaikan dengan peralatan terbaru.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleKeepCurrentProgramAdaptation}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#2E4873] bg-white dark:bg-[#152340] text-xs font-semibold text-[#1E293B] dark:text-[#E2EAF6] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] transition cursor-pointer"
                  >
                    {language === 'en' ? 'Keep Current' : 'Keep Current'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveAdaptiveProposal(user.pendingEquipmentAdaptation?.proposal || null)
                    }
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
                  >
                    {language === 'en' ? 'Review Program Adaptation' : 'Review Program Adaptation'}
                  </button>
                </div>
              </div>
            )}

            {/* B. TODAY'S WORKOUT HERO (Primary Focus with 3D Dumbbell Visual) */}
            {isProgramReady && (
              <section
                aria-label={language === 'en' ? "Today's Workout" : 'Latihan Hari Ini'}
                data-testid="today-workout-card"
                className="relative overflow-hidden p-3.5 sm:px-5 sm:py-4 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-[#12203B] dark:to-[#0E182D] border border-[#2563EB]/35 dark:border-[#3B82F6]/45 shadow-[inset_0_1px_0_0_rgba(37,99,235,0.06),0_2px_10px_-4px_rgba(37,99,235,0.12)] dark:shadow-[inset_0_1px_0_0_rgba(96,165,250,0.1),0_14px_30px_-14px_rgba(2,6,23,0.85)] space-y-2.5"
              >
                <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-5">
                  <div className="space-y-1 min-w-0 flex-1">
                    {/* Explicit 4-state workout status */}
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold">
                      {isTodayWorkoutDone ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{language === 'en' ? 'Completed' : 'Selesai'}</span>
                        </span>
                      ) : nextWorkoutDay.isRestDay && !isTodayDayOneAssessmentSlot ? (
                        <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-[#9FB2CE]">
                          <Moon className="w-3.5 h-3.5 shrink-0" />
                          <span>{language === 'en' ? 'Rest Day' : 'Istirahat'}</span>
                        </span>
                      ) : isTodayWorkoutInProgress ? (
                        <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA]">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{language === 'en' ? 'In Progress' : 'Berlangsung'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA]">
                          <Zap className="w-3.5 h-3.5 shrink-0" />
                          <span>{language === 'en' ? 'Not Started' : 'Belum Dimulai'}</span>
                        </span>
                      )}

                      <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334E7D]">
                        ·
                      </span>
                      <span className="text-[#64748B] dark:text-[#8FA2BE] font-medium">
                        {t('common.dayNumber', 'Hari {number}', { number: nextWorkoutDay.dayNumber })}
                      </span>

                      {!nextWorkoutDay.isRestDay && !isTodayDayOneAssessmentSlot && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334E7D]">
                            ·
                          </span>
                          <span className="text-[#64748B] dark:text-[#8FA2BE] font-medium tabular-nums">
                            {nextWorkoutDay.exercises.length}{' '}
                            {language === 'en' ? 'exercises' : 'gerakan'} · ~
                            {nextWorkoutDay.estimatedMinutes ??
                              (user.assessment?.preferredDuration === '20_30_min'
                                ? 25
                                : user.assessment?.preferredDuration === '45_60_min'
                                ? 50
                                : 40)}{' '}
                            {language === 'en' ? 'min' : 'mnt'}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-lg sm:text-2xl font-extrabold uppercase tracking-tight font-display text-[#111827] dark:text-[#F8FAFC] leading-tight break-words">
                      {isTodayDayOneAssessmentSlot
                        ? 'Assessment Baseline Day 1'
                        : nextWorkoutDay.isRestDay
                        ? language === 'en'
                          ? 'Active Recovery & Rest'
                          : 'Pemulihan Aktif & Istirahat'
                        : formatShortWorkoutTitle(nextWorkoutDay.title)}
                    </h2>

                    <p className="font-sans text-[11px] sm:text-xs font-medium text-[#64748B] dark:text-[#8FA2BE] truncate">
                      {activeProgram.title} ·{' '}
                      {language === 'en'
                        ? `Week ${todaySchedule.cycleWeek}`
                        : `Minggu ${todaySchedule.cycleWeek}`}
                    </p>
                  </div>

                  {/* Proportional 3D Dumbbell Hardware Visual (No text overlap) */}
                  <TodayVisualAsset
                    variant="dumbbell"
                    className="w-20 h-20 sm:w-28 sm:h-28 -my-2 -mr-1 sm:-my-3 sm:mr-0 opacity-95"
                  />
                </div>

                {/* Action Row: Single standout Primary CTA + Smaller Secondary Action */}
                <div className="relative z-10 flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!hasCompletedFitnessAssessment) {
                        setIsAssessmentModalOpen(true);
                      } else if (isTodayDayOneAssessmentSlot) {
                        setSelectedDayNumber(1);
                        setIsExerciseMenuOpen(true);
                      } else if (nextWorkoutDay.isRestDay) {
                        if (nextWorkoutDay.dayNumber === 7) {
                          setSelectedDayNumber(7);
                          setIsExerciseMenuOpen(true);
                        }
                        weeklyScheduleSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                      } else {
                        setSelectedDayNumber(nextWorkoutDay.dayNumber);
                        if (isTodayWorkoutDone) {
                          setShowDashboardRepeatDialog(true);
                        } else {
                          setHasStartedTodayWorkout(true);
                          setPlayerInitialTab('workout');
                          setIsPlayerOpen(true);
                        }
                      }
                    }}
                    className={`flex-1 sm:flex-initial sm:min-w-[200px] min-h-[42px] sm:min-h-[44px] px-4 sm:px-6 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      isTodayWorkoutDone
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : nextWorkoutDay.isRestDay && !isTodayDayOneAssessmentSlot
                        ? 'bg-[#F1F5F9] dark:bg-[#152340] text-[#111827] dark:text-[#F8FAFC] border border-[#C8D3E2] dark:border-[#2E4873] hover:bg-[#E2E8F0] dark:hover:bg-[#1B2D52]'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.55)] dark:shadow-[0_8px_22px_-6px_rgba(37,99,235,0.7)]'
                    }`}
                  >
                    {isTodayWorkoutDone ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : nextWorkoutDay.isRestDay && !isTodayDayOneAssessmentSlot ? (
                      <Moon className="w-4 h-4 shrink-0" />
                    ) : (
                      <Play className="w-4 h-4 fill-current shrink-0" />
                    )}
                    <span>
                      {!hasCompletedFitnessAssessment
                        ? user.draftAssessmentState
                          ? language === 'en'
                            ? 'Resume Assessment'
                            : 'Lanjutkan Asesmen'
                          : t('dashboard.startAssessment', 'Mulai Asesmen')
                        : isTodayDayOneAssessmentSlot
                        ? language === 'en'
                          ? 'Review Assessment'
                          : 'Lihat Asesmen'
                        : nextWorkoutDay.isRestDay
                        ? nextWorkoutDay.dayNumber === 7
                          ? language === 'en'
                            ? 'Open Weekly Evaluation'
                            : 'Buka Evaluasi Mingguan'
                          : language === 'en'
                          ? 'View Weekly Schedule'
                          : 'Lihat Jadwal'
                        : isTodayWorkoutDone
                        ? language === 'en'
                          ? 'Review Session'
                          : 'Review Sesi'
                        : isTodayWorkoutInProgress
                        ? language === 'en'
                          ? 'Resume Workout'
                          : 'Lanjutkan Latihan'
                        : t('dashboard.startWorkout', 'Mulai Latihan')}
                    </span>
                  </button>

                  {!nextWorkoutDay.isRestDay && !isTodayDayOneAssessmentSlot && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDayNumber(nextWorkoutDay.dayNumber);
                        setIsExerciseMenuOpen((prev) =>
                          selectedDayNumber === nextWorkoutDay.dayNumber ? !prev : true
                        );
                      }}
                      className="min-h-[38px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-[#475569] dark:text-[#CBD5E1] text-[11px] sm:text-xs font-semibold transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>
                        {selectedDayNumber === nextWorkoutDay.dayNumber && isExerciseMenuOpen
                          ? t('dashboard.closeWorkoutMenu', 'Tutup Menu')
                          : t('dashboard.viewWorkoutMenu', 'Lihat Menu Latihan')}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Main Active Content Area */}
        <div className="w-full space-y-3 sm:space-y-4">
          {mobileTab === 'quick_access' ? (
            /* PROFILE & QUICK ACCESS MENU (Accessible across Mobile & Desktop via BottomNavBar) */
            <div
              data-testid="quick-access-panel"
              className="ss-card-primary rounded-2xl bg-white dark:bg-[#111D35] overflow-hidden shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_0_0_rgba(148,163,184,0.06)]"
            >
              <div className="ss-divider-b px-4 py-3.5 sm:px-5 sm:py-4 space-y-0.5 bg-[#F8FAFC]/80 dark:bg-[#0E182D]">
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                  {t('dashboard.tabQuickAccess', 'Profil & Akses Cepat')}
                </h2>
                <p className="text-sm text-[#64748B] dark:text-[#B0C0D8]">
                  {language === 'en' ? 'Tools & settings' : 'Fitur & pengaturan akun'}
                </p>
              </div>
              <div className="divide-y divide-[#D2DCE9] dark:divide-[#243B61]">
                {[
                  {
                    label: `Win Rate (${
                      winRateSummary.overallScore !== null
                        ? formatWinRatePercent(winRateSummary.overallScore, language)
                        : '—'
                    })`,
                    icon: <Award className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />,
                    isPremiumItem: false,
                    onClick: () => {
                      setActiveSidebarMenu('win_rate');
                      setMobileTab('win_rate');
                    },
                  },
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
                        setMealTrackerDirectCamera(false);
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
          ) : activeSidebarMenu === 'progress_overview' || mobileTab === 'progress_overview' ? (
            <ProgressOverviewView
              user={user}
              activeProgram={activeProgram}
              todayDateKey={todayStr}
              language={language}
              winRateSummary={winRateSummary}
              winRatePeriod={winRatePeriod}
              onChangeWinRatePeriod={setWinRatePeriod}
              onOpenWinRateDetails={() => {
                setActiveSidebarMenu('win_rate');
                setMobileTab('win_rate');
                if (mainContentScrollRef.current) mainContentScrollRef.current.scrollTop = 0;
                const container = document.getElementById('main-scroll-container');
                if (container) container.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              liveStreakDays={liveStreakDays}
              weeklyScheduleItems={weeklyScheduleItems.map((item) => ({
                dayNumber: item.day.dayNumber,
                displayTitle: item.displayTitle,
                isDone: item.isDone,
                isTodaySlot: item.isTodaySlot,
                isRestDay: Boolean(item.day.isRestDay),
              }))}
              programProgress={programProgress}
              todayNutritionProgress={todayNutritionProgress}
              safetyGuard={safetyGuard}
              activeGoalLabel={
                language === 'en'
                  ? PHYSICAL_GOAL_DEFINITIONS[activeStrategy].shortTitleEn
                  : PHYSICAL_GOAL_DEFINITIONS[activeStrategy].shortTitleId
              }
              countryLabel={
                getCountryDisplayName(
                  resolveUserCountryOfOrigin(user),
                  language === 'en' ? 'en' : 'id'
                ) || (language === 'en' ? 'International' : 'Internasional')
              }
              halalPriorityLabel={
                (user.halalPriority ?? user.assessment?.halalPriority ?? true)
                  ? language === 'en'
                    ? 'Halal Priority'
                    : 'Prioritas Halal'
                  : language === 'en'
                  ? 'Standard'
                  : 'Standar'
              }
              showProfileAction={
                activeStrategy !== aiGoalRecommendation.recommendedGoal ||
                !resolveUserCountryOfOrigin(user)
              }
              profileActionLabel={
                !resolveUserCountryOfOrigin(user)
                  ? language === 'en'
                    ? 'Set Country'
                    : 'Pilih Negara Asal'
                  : language === 'en'
                  ? 'Review Goal'
                  : 'Tinjau Goal'
              }
              onOpenEditProfile={() => setIsEditProfileModalOpen(true)}
              isPremiumActive={isPremiumActive}
              onOpenCameraScan={() =>
                handleProtectedAction('Pantauan Gizi & Makan', () => {
                  setMealTrackerInitialTab('camera');
                  setMealTrackerDirectCamera(true);
                  setMealTrackerLaunchNonce((n) => n + 1);
                  setIsMealTrackerOpen(true);
                })
              }
              onOpenMealTracker={() =>
                handleProtectedAction('Pantauan Gizi & Makan', () => {
                  setMealTrackerDirectCamera(false);
                  setMealTrackerInitialTab('form');
                  setIsMealTrackerOpen(true);
                })
              }
              onOpenUpgradeModal={(featureFocus) => {
                setPremiumFeatureFocus(featureFocus);
                setIsPremiumUpgradeOpen(true);
              }}
              onBackToWorkout={() => {
                setActiveSidebarMenu('workout');
                setMobileTab('today');
                if (mainContentScrollRef.current) mainContentScrollRef.current.scrollTop = 0;
                const container = document.getElementById('main-scroll-container');
                if (container) container.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : activeSidebarMenu === 'win_rate' || mobileTab === 'win_rate' ? (
            <WinRateView
              summary={winRateSummary}
              period={winRatePeriod}
              onChangePeriod={setWinRatePeriod}
              language={language}
              onBackToWorkout={() => {
                setActiveSidebarMenu('workout');
                setMobileTab('today');
                if (mainContentScrollRef.current) mainContentScrollRef.current.scrollTop = 0;
                const container = document.getElementById('main-scroll-container');
                if (container) container.scrollTo({ top: 0, behavior: 'smooth' });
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
                if (mainContentScrollRef.current) mainContentScrollRef.current.scrollTop = 0;
                const container = document.getElementById('main-scroll-container');
                if (container) container.scrollTo({ top: 0, behavior: 'smooth' });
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
                <div className="space-y-6" data-testid="assessment-gate-section">
                  {/* Main Gating Hero Card */}
                  <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_28px_-12px_rgba(2,6,23,0.75)] space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-10 h-10 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                          <Lock className="w-4 h-4" />
                        </span>
                        <div>
                          <span className="text-xs sm:text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] block">
                            {t('dashboard.gateTitle', 'StartSehat Personalization Gate')}
                          </span>
                          <span className="text-xs text-[#64748B] dark:text-[#B0C0D8]">
                            {t('dashboard.gateLockedNotice', 'Personal Training Menu Temporarily Locked')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {accessState === 'assessment_in_progress' ? (
                          <span className="text-xs sm:text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] flex items-center gap-1.5">
                            <Clock className="w-4 h-4 shrink-0" />
                            <span>{t('dashboard.gateStatusInProgress', 'Status: Day 1 Assessment in Progress (Draft Saved)')}</span>
                          </span>
                        ) : accessState === 'assessment_completed' ? (
                          <span className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{t('dashboard.gateStatusValidated', 'Status: Assessment Validated')}</span>
                          </span>
                        ) : (
                          <span className="text-xs sm:text-sm font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{t('dashboard.gateStatusRequired', 'Status: Day 1 Assessment Required (Unmeasured)')}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#111827] dark:text-[#F8FAFC]">
                        {language === 'en' ? 'Complete Day 1 Assessment' : 'Selesaikan Asesmen Day 1'}
                      </h2>
                      <p className="text-sm text-[#64748B] dark:text-[#B0C0D8]">
                        {language === 'en'
                          ? 'Calibrates your exercises, weights, and joint safety.'
                          : 'Mengkalibrasi gerakan, beban, dan keamanan sendi Anda.'}
                      </p>
                    </div>

                    {/* Key Calibration Benefits */}
                    <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#2B436B] grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D2DCE9] dark:divide-[#243B61] text-xs">
                      <div className="p-3.5 flex items-center gap-2 font-semibold text-[#111827] dark:text-[#F8FAFC]">
                        <CheckCircle2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                        <span>{language === 'en' ? 'Matched Load & Reps' : 'Beban & Repetisi Tepat'}</span>
                      </div>

                      <div className="p-3.5 flex items-center gap-2 font-semibold text-[#111827] dark:text-[#F8FAFC]">
                        <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                        <span>{t('dashboard.realJointProtection', 'Perlindungan Sendi')}</span>
                      </div>

                      <div className="p-3.5 flex items-center gap-2 font-semibold text-[#111827] dark:text-[#F8FAFC]">
                        <Zap className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                        <span>{t('dashboard.realToolsSync', 'Sesuai Peralatan')}</span>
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
                    className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-[#152340] dark:border dark:border-[#2E4873] text-[#111827] dark:text-[#F8FAFC] font-medium flex items-center gap-1.5"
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
                    {language === 'en' ? 'Pull-Up Bar synced for pulling days.' : 'Pull-Up Bar aktif untuk hari latihan pull.'}
                  </span>
                </div>
              )}
            </div>

            {/* Draft notice if user has saved draft */}
            {user.draftAssessmentState && (
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-xs text-blue-900 dark:text-blue-200 flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="font-semibold">
                  {language === 'en' ? 'Saved Assessment Draft Ready' : 'Draf Asesmen Tersimpan Siap Dilanjutkan'}
                </span>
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
                    ? language === 'en' ? 'Resume Assessment' : 'Lanjutkan Asesmen'
                    : language === 'en' ? 'Start Day 1 Assessment' : 'Mulai Asesmen Day 1'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setShowRetakeConfirmModal(true)}
                className="w-full sm:w-auto py-3.5 px-5 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#687386] dark:text-[#B0C0D8]" />
                <span>{t('dashboard.backEditQuestionnaire', 'Edit Kuesioner')}</span>
              </button>

              <button
                onClick={() => setIsDiagnosticModalOpen(true)}
                className="w-full sm:w-auto py-3.5 px-5 rounded-xl border border-[#315B96]/30 dark:border-[#3B82F6]/40 bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#315B96] hover:text-white dark:hover:bg-[#2563EB] text-[#315B96] dark:text-[#60A5FA] dark:hover:text-white text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>{t('sidebar.diagnostic', 'Diagnostik')}</span>
              </button>
            </div>
          </div>

          {/* Account-Independent Utilities & Backup (Accessible even during gate) */}
          <div className="max-w-lg">
            {/* Stage 1 Data Persistence & Backup Card */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#202938] dark:text-[#F8FAFC]">{t('dashboard.dataManagementStage1', 'Cadangan Data')}</h3>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">{t('dashboard.browserLocalStorage', 'Tersimpan di perangkat')}</p>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  onClick={handleExportData}
                  className="w-full py-2 px-3 rounded-lg bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] text-xs font-medium text-[#202938] dark:text-[#F8FAFC] border border-[#C8D3E2] dark:border-[#2E4873] transition flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>{t('dashboard.backupDataJson', 'Backup Data to JSON File')}</span>
                </button>

                <label className="w-full py-2 px-3 rounded-lg bg-[#F5F7FA] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#1B2D52] text-xs font-medium text-[#202938] dark:text-[#F8FAFC] border border-[#C8D3E2] dark:border-[#2E4873] transition flex items-center justify-center gap-1.5 cursor-pointer">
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
        /* Today compact flow: Weekly Schedule -> Hydration & Nutrition Split Card -> Detail -> Recent History */
        <div className="space-y-2.5 sm:space-y-3.5">
          {/* 4. WEEKLY SCHEDULE CARD */}
          <div ref={weeklyScheduleSectionRef} className="space-y-2.5 sm:space-y-3.5">
            <WeeklyScheduleSection
              title={t('dashboard.weeklySchedule', 'Jadwal Mingguan')}
              weekLabel={
                language === 'en'
                  ? `Week ${activeScheduleWeek}`
                  : `Minggu ${activeScheduleWeek}`
              }
              completedDaysCount={weeklyCompletedDaysCount}
              totalDaysCount={weeklyScheduleItems.length}
              items={weeklyScheduleItems}
              language={language}
              formatDayLabel={(dayNum) =>
                t('common.dayNumber', 'Hari {number}', { number: dayNum })
              }
              onSelectDay={(dayNum) => {
                if (selectedDayNumber === dayNum) {
                  setIsExerciseMenuOpen((prev) => !prev);
                } else {
                  setSelectedDayNumber(dayNum);
                  setIsExerciseMenuOpen(true);
                }
              }}
            />

            {/* 5. HYDRATION & TODAY'S NUTRITION SPLIT CARD */}
            <TodayHydrationNutritionCard
              language={language}
              currentWaterMl={currentWater}
              targetWaterMl={recommendedWater}
              waterPercent={waterPercent}
              onAddWater={handleAddWater}
              onResetWater={handleResetWater}
              nutritionProgress={todayNutritionProgress}
              mealsLoggedCount={todayMealLog?.items?.length || 0}
              isPremiumActive={isPremiumActive}
              onOpenNutritionTracker={() =>
                handleProtectedAction('Pantauan Gizi & Makan', () => {
                  setMealTrackerDirectCamera(false);
                  setMealTrackerInitialTab('form');
                  setIsMealTrackerOpen(true);
                })
              }
              onOpenUpgrade={() => {
                setPremiumFeatureFocus('Pantauan Gizi & Makan');
                setIsPremiumUpgradeOpen(true);
              }}
            />

            {/* Callout Banner: Week Complete & Ready for Evaluation (when available & Day 7 isn't already open) */}
            {evaluationLifecycle.phase === 'available' && selectedDayNumber !== 7 && (
              <div className="p-4 rounded-2xl bg-[#FDF8EA] dark:bg-[#182136] border border-[#D8B454]/70 dark:border-[#F5C451]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#E5AD24] text-[#0F172A] flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111827] dark:text-[#F8FAFC] font-display">
                      {language === 'en'
                        ? `Week ${currentWeekNumber} Completed!`
                        : `Latihan Minggu ${currentWeekNumber} Selesai!`}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#B0C0D8]">
                      {language === 'en' ? 'Rate effort on Day 7.' : 'Nilai intensitas di Day 7.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDayNumber(7);
                    setIsExerciseMenuOpen(true);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold shrink-0 transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                >
                  <span>{language === 'en' ? 'Open Day 7 Evaluation' : 'Buka Evaluasi Day 7'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* SELECTED DAY DETAIL PANEL (Only rendered when inspecting a day or Day 7 evaluation) */}
          {shouldShowSelectedDayDetail && isSelectedDayOneAssessmentSlot && (
            <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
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
                      className="min-h-[44px] py-2.5 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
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
                <div className="pt-4 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-3 animate-in fade-in duration-200">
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
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 pt-2 border-t border-[#C8D3E2] dark:border-[#243B61] text-xs">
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
                    <div className="pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-2.5">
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

          {/* Selected Workout Day Detail (when inspecting another day, Day 7 Evaluation, or expanded Today) */}
          {shouldShowSelectedDayDetail && !isSelectedDayOneAssessmentSlot && (
            <div
              data-testid="selected-day-detail-panel"
              className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] space-y-4 shadow-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold">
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
                        ? language === 'en'
                          ? 'Completed Today'
                          : 'Selesai Hari Ini'
                        : isSelectedDayDone
                        ? t('dashboard.statusCompleted', 'Selesai')
                        : currentDaySchedule.isRestDay
                        ? t('dashboard.statusRest', 'Istirahat')
                        : t('dashboard.statusIncomplete', 'Belum Selesai')}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold font-display text-[#111827] dark:text-[#F8FAFC] leading-snug break-words">
                    {formatShortWorkoutTitle(currentDaySchedule.title)}
                  </h3>
                  {!currentDaySchedule.isRestDay && (
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                      {currentDaySchedule.exercises.length} {t('common.exercises', 'gerakan')} · ~
                      {currentDaySchedule.estimatedMinutes ??
                        (user.assessment?.preferredDuration === '20_30_min'
                          ? 25
                          : user.assessment?.preferredDuration === '45_60_min'
                          ? 50
                          : 40)}{' '}
                      {t('common.minutes', 'menit')}
                    </p>
                  )}
                </div>

                {!currentDaySchedule.isRestDay && (
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsExerciseMenuOpen((prev) => !prev)}
                      className="min-h-[44px] py-2.5 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] dark:bg-[#152340] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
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
                          if (selectedDayNumber === nextWorkoutDay.dayNumber) {
                            setHasStartedTodayWorkout(true);
                          }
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
                      <div className="flex items-center justify-between pb-3 border-b border-[#C8D3E2] dark:border-[#243B61]">
                        <div className="flex items-center gap-2">
                          <Eye className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                          <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
                            {t('dashboard.plannedExercisesCount', '{count} Planned Exercises', { count: currentDaySchedule.exercises.length })}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsExerciseMenuOpen(false)}
                          className="py-1.5 px-3 rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#64748B] dark:text-[#B0C0D8] text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{t('dashboard.closeWorkoutMenu', 'Tutup Menu Latihan')}</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {currentDaySchedule.pullUpExclusionRationale && (
                        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-[#163063]/45 dark:border dark:border-[#3B82F6]/30 text-xs text-[#202938] dark:text-[#E2EAF6] flex items-center gap-2">
                          <Info className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                          <span>{currentDaySchedule.pullUpExclusionRationale}</span>
                        </div>
                      )}

                      {insights.weeklyEvaluationAdaptation && (
                        <div className="p-3 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-950 dark:text-amber-100 flex items-center gap-2">
                          <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>
                            {language === 'en'
                              ? `Week ${insights.weeklyEvaluationAdaptation.weekNumber}: ${insights.weeklyEvaluationAdaptation.ratingLabel}`
                              : `Minggu ${insights.weeklyEvaluationAdaptation.weekNumber}: ${insights.weeklyEvaluationAdaptation.ratingLabel}`}
                          </span>
                        </div>
                      )}

                      {/* Dynamic Warm-up Integration (clean surface) */}
                      {currentDaySchedule.warmupRoutine && currentDaySchedule.warmupRoutine.length > 0 && (
                        <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                              <span className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                                {language === 'en'
                                  ? `Warm-Up (${currentDaySchedule.warmupMinutes || 5} min)`
                                  : `Pemanasan (${currentDaySchedule.warmupMinutes || 5} mnt)`}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (currentDaySchedule.dayNumber === nextWorkoutDay.dayNumber && !currentDaySchedule.isRestDay) {
                                  setHasStartedTodayWorkout(true);
                                }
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
                              <div key={w.id} className="flex items-center justify-between gap-2 py-1">
                                <div className="flex items-center gap-2 min-w-0">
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
                                <button
                                  type="button"
                                  data-testid="lihat-panduan-btn"
                                  onClick={() =>
                                    setGuideExercise({
                                      id: w.id,
                                      name: w.name,
                                      targetMuscle: w.targetArea,
                                      equipment: 'bodyweight',
                                      isWarmup: true,
                                      purpose: w.purpose,
                                      targetArea: w.targetArea,
                                      coachingCue: w.coachingCue,
                                      lowImpactAlternative: w.lowImpactAlternative,
                                    })
                                  }
                                  className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline shrink-0 cursor-pointer"
                                >
                                  Lihat Panduan
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Clean Minimalist Exercise Rows with Illustration & Lihat Panduan Modal */}
                      <div className="rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] divide-y divide-[#D2DCE9] dark:divide-[#243B61] overflow-hidden bg-white dark:bg-[#111D35]">
                        {currentDaySchedule.exercises.map((ex, idx) => {
                          const loadSpec =
                            ex.workingWeightKg !== undefined
                              ? ex.isEstimatedLoad
                                ? `~${ex.workingWeightKg} kg`
                                : `${ex.workingWeightKg} kg`
                              : null;

                          const statusBadge = ex.isUnderchallenging
                            ? {
                                text: language === 'en' ? 'Increase Load' : 'Naikkan Beban',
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

                                <div className="space-y-2 flex-1 min-w-0">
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

                                  <ExerciseVisualMedia
                                    exercise={ex}
                                    variant="standard"
                                    className="my-1"
                                    headerAction={
                                      <button
                                        type="button"
                                        data-testid="lihat-panduan-btn"
                                        onClick={() => setGuideExercise(ex)}
                                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#DCE8FA] dark:hover:bg-[#1D3E7E] text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                                      >
                                        <BookOpen className="w-3.5 h-3.5" />
                                        <span>Lihat Panduan</span>
                                      </button>
                                    }
                                  />

                                  {/* Unified clear spec line */}
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm text-[#475569] dark:text-[#E2EAF6] font-medium tabular-nums">
                                      {ex.sets} {t('common.sets', 'set')} × {ex.reps}
                                      {loadSpec ? ` · ${loadSpec}` : ''}
                                      {ex.rirTarget ? ` · ${ex.rirTarget}` : ''}
                                      <span className="text-[#64748B] dark:text-[#8FA2BE] font-normal">
                                        {' '}· {ex.targetMuscle}
                                      </span>
                                    </p>
                                  </div>

                                  {ex.unfilledWeightWarning && (
                                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                      <p className="font-medium leading-snug">{ex.unfilledWeightWarning}</p>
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
                            if (currentDaySchedule.dayNumber === nextWorkoutDay.dayNumber && !currentDaySchedule.isRestDay && !isSelectedDayDone) {
                              setHasStartedTodayWorkout(true);
                            }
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
                          className="w-full sm:w-auto min-h-[44px] py-2.5 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#111827] dark:text-[#F8FAFC] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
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

          {/* Progress Overview has been moved exclusively to its dedicated Progress Overview page */}

          {/* E. QUICK INFORMATION (Hydration + Recent Workouts + Modal Shortcuts) */}
          <section
            aria-label={language === 'en' ? 'Quick Information' : 'Informasi Cepat'}
            data-testid="quick-information-section"
            className="space-y-4"
          >
            <div className="ss-card-secondary rounded-2xl bg-white dark:bg-[#111D35] px-4 py-3 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                {language === 'en' ? 'Quick Information' : 'Informasi Cepat'}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                <button
                  type="button"
                  onClick={() => setIsStatusAuditOpen(true)}
                  className="hover:underline cursor-pointer"
                >
                  {t('sidebar.statusAuditShort', 'Status Audit')}
                </button>
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334E7D]">·</span>
                <button
                  type="button"
                  onClick={() => setIsBiometricModalOpen(true)}
                  className="hover:underline cursor-pointer"
                >
                  {t('sidebar.biometricsShort', 'Profil Biometrik')}
                </button>
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334E7D]">·</span>
                <button
                  type="button"
                  onClick={() => setProgramExplorerOpen(true)}
                  className="hover:underline cursor-pointer"
                >
                  {t('sidebar.programCatalog', 'Katalog Program')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {/* Recent Workout History */}
              <div className="p-5 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Award className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
                    <h3 className="text-base font-bold font-display text-[#111827] dark:text-[#F8FAFC]">
                      {t('dashboard.workoutHistoryShort', 'Riwayat Latihan')}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-[#64748B] dark:text-[#8FA2BE] tabular-nums">
                    {Object.keys(user.completedWorkouts || {}).length}{' '}
                    {language === 'en' ? 'sessions' : 'sesi'}
                  </span>
                </div>

                {Object.keys(user.completedWorkouts || {}).length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#8FA2BE] py-4">
                    {t('dashboard.noWorkoutsYet', 'Belum ada sesi latihan selesai.')}
                  </p>
                ) : (
                  <div className="divide-y divide-[#D2DCE9] dark:divide-[#243B61]">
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
                              <span className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] block leading-snug break-words">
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
          </section>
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
          <div className="w-full max-w-3xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl p-6 sm:p-7 space-y-4 shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] max-h-[90vh] overflow-y-auto transition-colors">
            <div className="flex items-center justify-between border-b border-[#C8D3E2] dark:border-[#243B61] pb-3">
              <div>
                <h3 className="text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
                  {language === 'en' ? 'Workout Programs' : 'Katalog Program'}
                </h3>
                <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                  {language === 'en' ? 'Select your training split' : 'Pilih program latihan Anda'}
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
                <div className="p-4 rounded-xl bg-[#EAF1FB]/70 dark:bg-[#0B1426] border border-[#BFDBFE] dark:border-[#2E4873] space-y-2 text-xs">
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
                        : 'bg-[#F5F7FA] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61]'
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
                      <p className="text-xs text-[#64748B] dark:text-[#B0C0D8] mt-0.5">{item.subtitle}</p>

                      {/* Schedule breakdown preview */}
                      <div className="mt-3 pt-2.5 border-t border-[#C8D3E2] dark:border-[#243B61]">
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

                    <div className="mt-3 pt-2.5 border-t border-[#C8D3E2] dark:border-[#243B61] flex items-center justify-between">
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

      {/* Active Workout Player Modal (Full Screen) */}
      {isPlayerOpen && (
        <WorkoutPlayerModal
          isOpen={isPlayerOpen}
          onClose={() => setIsPlayerOpen(false)}
          programTitle={activeProgram.title}
          programId={activeProgram.id}
          workoutDay={currentDaySchedule}
          userId={user.id}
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
          onClose={() => {
            setIsMealTrackerOpen(false);
            setMealTrackerDirectCamera(false);
          }}
          user={user}
          onUpdateUser={onUpdateUser}
          targets={macroTargets}
          todayDateKey={todayStr}
          initialTab={mealTrackerInitialTab}
          directCameraMode={mealTrackerDirectCamera}
          cameraLaunchNonce={mealTrackerLaunchNonce}
          onOpenUpgradeModal={() => {
            setIsMealTrackerOpen(false);
            setMealTrackerDirectCamera(false);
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
          <div className="w-full max-w-sm sm:max-w-md bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl p-6 shadow-2xl text-center space-y-4 text-[#202938] dark:text-[#F8FAFC]">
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
                className="w-full py-2.5 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition"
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
          <div className="w-full max-w-sm sm:max-w-md bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl p-6 shadow-2xl text-center space-y-4 text-[#202938] dark:text-[#F8FAFC]">
            <div className="w-12 h-12 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center mx-auto border border-[#C8D3E2] dark:border-[#2E4873]">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div className="space-y-1 text-center">
              <h3 className="text-base sm:text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
                {language === 'en' ? 'Retake Questionnaire?' : 'Ulangi Kuesioner?'}
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {language === 'en'
                  ? 'Program will recalculate from your new answers.'
                  : 'Program akan disesuaikan ulang berdasarkan jawaban baru.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowRetakeConfirmModal(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white dark:bg-[#152340] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] text-[#202938] dark:text-[#F8FAFC] text-xs font-semibold transition"
              >
                {t('common.cancel', 'Batal')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRetakeConfirmModal(false);
                  onRetakeAssessment();
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-sm"
              >
                {language === 'en' ? 'Retake' : 'Ya, Ulangi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Diagnostic Inspection Modal (Real State & Data Flow Audit) */}
      {isDiagnosticModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 dark:bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-3xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl shadow-2xl p-5 sm:p-7 text-[#202938] dark:text-[#F8FAFC] max-h-[90vh] flex flex-col transition-colors">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#C8D3E2] dark:border-[#243B61]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold font-display text-[#202938] dark:text-[#F8FAFC]">
                    {t('dashboard.diagTitle', 'Inspeksi Diagnostik')}
                  </h3>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                    {language === 'en' ? 'Equipment & assessment sync' : 'Sinkronisasi alat & asesmen'}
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
              <div className="pt-4 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-3">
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
              <div className="pt-4 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-3">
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
              <div className="pt-4 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-3">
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
                  <div className="divide-y divide-[#D2DCE9] dark:divide-[#243B61] text-xs">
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
            <div className="pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] flex items-center justify-end">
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
      {/* Fixed Bottom Navigation (Hidden while Full-Screen Workout Player is active) */}
      {!isPlayerOpen && (
        <BottomNavBar
          activeTab={mobileTab}
          onSelectTab={(tab) => {
            setMobileTab(tab);
            if (tab === 'today') {
              setActiveSidebarMenu('workout');
            } else if (tab === 'progress_overview') {
              setActiveSidebarMenu('progress_overview');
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
              setMealTrackerDirectCamera(true);
              setMealTrackerLaunchNonce((n) => n + 1);
              setIsMealTrackerOpen(true);
            })
          }
          language={language}
        />
      )}

      <ExerciseGuideModal
        isOpen={Boolean(guideExercise)}
        onClose={() => setGuideExercise(null)}
        exercise={guideExercise}
      />
    </div>
  );
};
