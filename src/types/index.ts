import { BodyCompositionEntry, BodyCompMethodId } from './bodyComposition';
import { DailyMealLog, DietaryPreference, FoodAllergyType, FoodBudgetTier } from './nutrition';

export type MembershipTier = 'free' | 'premium';

export type SubscriptionStatus =
  | 'none'
  | 'free_selected'
  | 'premium_selected'
  | 'premium_pending_verification'
  | 'premium_active'
  | 'premium_expired';

export type SubscriptionBillingCycle = 'monthly' | 'quarterly' | 'annual';

export interface MembershipHistoryEntry {
  id: string;
  tier: MembershipTier;
  effectiveDate: string; // Local calendar date YYYY-MM-DD
  effectiveAt: string; // ISO timestamp for chronological ordering
  source?: 'initial_plan' | 'upgrade' | 'downgrade' | 'expired' | 'sync' | 'legacy_inferred';
}

export type FitnessGoal =
  | 'fat_loss'
  | 'muscle_building'
  | 'stamina_cardio'
  | 'posture_mobility'
  | 'general_wellness';

export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type AvailableEquipment =
  | 'bodyweight_only'
  | 'home_dumbbells'
  | 'resistance_bands'
  | 'full_gym';

export type SpecificEquipment =
  | 'bodyweight'
  | 'dumbbells'
  | 'bench'
  | 'pull_up_bar'
  | 'resistance_bands'
  | 'mat'
  | 'barbell'
  | 'cable_machine'
  | 'gym_machine';

export type WorkoutDuration = '20_30_min' | '30_45_min' | '45_60_min';

export type WorkoutSplitType =
  | 'full_body'
  | 'upper_lower'
  | 'body_part'
  | 'ppl'
  | 'ai_recommended';

export type MuscleGrowthStrategy = 'bulking' | 'lean_gain' | 'cutting' | 'body_recomposition';
export type PhysicalGoalId = MuscleGrowthStrategy;

export interface MuscleStrategyRecommendation {
  strategy: MuscleGrowthStrategy;
  strategyTitle: string;
  badge: string;
  reason: string;
  timeframeEstimate: string;
  nutritionAdvice: string;
  caloricDelta: string;
  proteinTarget: string;
  confidence?: 'high' | 'moderate' | 'provisional';
  isProvisional?: boolean;
  provisionalReason?: string;
}

export interface AiPhysicalGoalRecommendation {
  recommendedGoal: MuscleGrowthStrategy;
  confidence: 'high' | 'moderate' | 'provisional';
  isProvisional: boolean;
  provisionalReason?: string;
  rationale: string;
  factorsAnalyzed: string[];
  evaluatedAt: string;
  goalScores?: Partial<Record<MuscleGrowthStrategy, number>>;
}

export interface PhysicalGoalHistoryEntry {
  id: string;
  previousGoal?: MuscleGrowthStrategy;
  newGoal: MuscleGrowthStrategy;
  source: 'onboarding' | 'profile_edit' | 'ai_accepted' | 'sync';
  changedAt: string;
  aiRecommendedAtChange?: MuscleGrowthStrategy;
  dailyCaloriesSnapshot?: number;
  macroSnapshot?: {
    proteinGrams: number;
    carbGrams: number;
    fatGrams: number;
  };
  programAdjustmentApplied?: boolean;
  notes?: string;
}

export interface CustomWorkoutScheduleConfig {
  daysPerWeek: number;
  preferredDuration: WorkoutDuration;
  selectedSplit: WorkoutSplitType;
  activeProgramId?: string;
  trainingDayIndices?: number[]; // 1..7 days of the weekly cycle designated as training days
  updatedAt: string;
}

export interface AiWorkoutProgramRecommendation {
  programId: string;
  programTitle: string;
  recommendedSplit: WorkoutSplitType;
  weeklyFrequency: number;
  muscleGroupDistribution: Array<{
    dayNumber: number;
    dayLabel: string;
    focus: string;
    isRestDay: boolean;
  }>;
  volumeProfile: string;
  estimatedMinutesPerSession: string;
  progressiveOverloadApproach: string;
  rationale: string;
  isAdjustmentNeededFromCurrent?: boolean;
  suggestedChanges?: string[];
  evaluatedAt: string;
}

export interface PendingGoalProgramAdjustment {
  id: string;
  createdAt: string;
  previousGoal: MuscleGrowthStrategy;
  nextGoal: MuscleGrowthStrategy;
  recommendedProgramId: string;
  recommendedProgramTitle: string;
  recommendedSplit: WorkoutSplitType;
  weeklyFrequency: number;
  summaryNotes: string[];
  rationale: string;
}

export interface SplitOptionInfo {
  id: WorkoutSplitType;
  programId: string;
  title: string;
  subtitle: string;
  description: string;
  recommendedForSchedule: string;
  isAiRecommended?: boolean;
}

export interface HypertrophyCatalogItem {
  id: string;
  splitType: WorkoutSplitType;
  programId: string;
  title: string;
  badge: string;
  subtitle: string;
  description: string;
  philosophy: string;
  recommendedDaysPerWeek: number | string;
  daysPerWeekLabel: string;
  durationLabel: string;
  levelLabel: string;
  level: FitnessLevel;
  isAiRecommended: boolean;
  aiRationale?: string;
  suitableEquipment: AvailableEquipment[];
  schedulePreview: Array<{
    dayNumber: number;
    title: string;
    focus: string;
    isRestDay: boolean;
    exerciseCount: number;
  }>;
}

export type PhysicalLimitation =
  | 'none'
  | 'knee_pain'
  | 'lower_back_pain'
  | 'shoulder_neck_tension';

// Expanded physical complaint locations
export type BodyComplaintLocation =
  | 'bahu'
  | 'siku'
  | 'pergelangan_tangan'
  | 'jari_tangan'
  | 'leher'
  | 'punggung_atas'
  | 'punggung_bawah'
  | 'pinggul'
  | 'lutut'
  | 'pergelangan_kaki'
  | 'telapak_kaki'
  | 'lainnya';

export type ComplaintType = 'nyeri' | 'kaku_terbatas' | 'riwayat_cedera' | 'kondisi_lain';
export type ComplaintSeverity = 'ringan' | 'sedang' | 'berat';
export type BodySide = 'kiri' | 'kanan' | 'kedua_sisi' | 'tengah';
export type RecoveryStatus = 'aktif' | 'pemulihan';

export interface PhysicalComplaintItem {
  location: BodyComplaintLocation;
  customLocationName?: string;
  complaintType: ComplaintType;
  severityLevel: ComplaintSeverity;
  triggerMovement?: string;
  side: BodySide;
  notes?: string;
  recoveryStatus: RecoveryStatus;
}

export type ThemeMode = 'light' | 'dark';
export type AppLanguage = 'en' | 'id';
export type TextSize = 'small' | 'medium' | 'large';

export type FitnessTestStatus = 'completed' | 'skipped' | 'unavailable' | 'stopped_pain';

export type DifficultyRating = 1 | 2 | 3 | 4 | 5;

export interface FitnessTestRecord {
  id: string;
  name: string;
  category: 'upper_body' | 'core' | 'lower_body' | 'pull';
  movementVariation?: string;
  reps?: number;
  durationSeconds?: number;
  sets?: number;
  workingWeightKg?: number;
  difficultyRating?: DifficultyRating;
  status: FitnessTestStatus;
  terminationReason?: string;
  notes?: string;
  measuredDate: string;
  capabilityExerciseId?: string;
  source?: 'initial_assessment' | 'progressive_overload' | 'manual_capability';
  sourceLogId?: string;
  updatedAt?: string;
}

export interface CapabilityHistoryEntry {
  id: string;
  capabilityExerciseId: string;
  exerciseName: string;
  category: 'bodyweight' | 'resistance';
  action: 'initial_baseline' | 'manual_update' | 'manual_delete';
  source: 'initial_assessment' | 'manual_capability';
  measuredDate: string;
  recordedAt: string;
  reps?: number;
  durationSeconds?: number;
  weightKg?: number;
  sets?: number;
  loadType?: DumbbellLoadType;
  movementVariation?: string;
  difficultyRating?: DifficultyRating;
  notes?: string;
}

export type ResistanceExerciseCategory =
  | 'chest'
  | 'shoulders'
  | 'triceps'
  | 'back'
  | 'biceps'
  | 'legs'
  | 'other';

export type ResistanceEquipmentType =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'assisted_machine';

export type DumbbellLoadType =
  | 'per_dumbbell'
  | 'total_both'
  | 'barbell_total'
  | 'machine_stack'
  | 'cable_stack'
  | 'bodyweight_plus_assist'
  | 'bodyweight';

export interface DumbbellExerciseRecord {
  id: string;
  exerciseName: string; // e.g. 'Dumbbell Bicep Curl', 'Barbell Bench Press', 'Lat Pulldown', etc.
  customExerciseName?: string;
  loadType: DumbbellLoadType;
  weightKg: number;
  reps: number;
  sets: number;
  notes?: string;
  category?: ResistanceExerciseCategory;
  equipmentType?: ResistanceEquipmentType;
  assistWeightKg?: number;
  measuredDate?: string;
  difficultyRating?: DifficultyRating;
  movementVariation?: string;
  capabilityExerciseId?: string;
  source?: 'initial_assessment' | 'progressive_overload' | 'manual_capability';
  sourceLogId?: string;
  updatedAt?: string;
}

export type GymExerciseRecord = DumbbellExerciseRecord;
export type ResistanceExerciseRecord = DumbbellExerciseRecord;

export interface FitnessAssessmentSession {
  id: string;
  date: string;
  entryType: 'manual_entry' | 'guided_test';
  tests: FitnessTestRecord[];
  dumbbellRecords?: DumbbellExerciseRecord[];
  notes?: string;
  summaryBaseline?: string;
}

export type DumbbellType = 'fixed' | 'adjustable';

export interface DumbbellEquipmentConfig {
  hasDumbbells: boolean;
  dumbbellType: DumbbellType;
  quantityMode?: 'single' | 'pair';
  // Fixed type
  fixedWeightKg?: number; // Berat 1 dumbbell (kg)
  hasDifferentWeights?: boolean; // Opsi jika berat kiri dan kanan berbeda
  fixedWeightLeftKg?: number; // Berat dumbbell kiri (kg)
  fixedWeightRightKg?: number; // Berat dumbbell kanan (kg)
  leftWeightKg?: number;
  rightWeightKg?: number;
  // Adjustable type
  adjustableMinWeightKg?: number; // Berat minimum per dumbbell (kg)
  adjustableMaxWeightKg?: number; // Berat maksimum per dumbbell (kg)
  adjustableStepKg?: number; // Kenaikan beban per langkah opsional (kg)
  minWeightKg?: number;
  maxWeightKg?: number;
  weightStepKg?: number;
}

export interface BarbellEquipmentConfig {
  hasBarbell: boolean;
  barWeightKg: number;
  maxTotalWeightKg: number;
  availablePlatesKg?: number[];
}

export type ResistanceBandLevel = 'light' | 'medium' | 'heavy';

export interface ResistanceBandConfig {
  hasResistanceBands: boolean;
  levels: ResistanceBandLevel[];
}

export interface PullUpBarConfig {
  hasPullUpBar: boolean;
  mountType?: 'doorway' | 'wall' | 'tower';
}

export interface BenchConfig {
  hasBench: boolean;
  benchType?: 'flat' | 'adjustable_incline';
}

export interface UserEquipmentInventory {
  environment: 'home' | 'gym';
  dumbbells: DumbbellEquipmentConfig;
  barbell: BarbellEquipmentConfig;
  resistanceBands: ResistanceBandConfig;
  pullUpBar: PullUpBarConfig;
  bench: BenchConfig;
  hasMat: boolean;
  hasCableMachine: boolean;
  hasGymMachine: boolean;
  updatedAt: string;
}

export interface ProgramSnapshotRecord {
  id: string;
  savedAt: string;
  reason: 'equipment_change' | 'manual_switch';
  programId: string;
  programTitle: string;
  equipmentSummary: string;
  equipmentSnapshot: SpecificEquipment[];
  schedule: WorkoutDay[];
}

export interface AdaptiveDayExerciseChange {
  dayNumber: number;
  dayTitle: string;
  action: 'kept' | 'substituted' | 'enhanced' | 'removed_incompatible';
  previousExerciseName: string;
  previousEquipment: string;
  proposedExerciseId: string;
  proposedExerciseName: string;
  proposedEquipment: string;
  sets: number;
  reps: string;
  restSeconds: number;
  recommendedWeightKg?: number;
  loadType?: DumbbellLoadType;
  loadRationale?: string;
  rationale: string;
  capabilityExerciseId?: string;
}

export interface AdaptiveProgramProposal {
  id: string;
  createdAt: string;
  addedTools: SpecificEquipment[];
  removedTools: SpecificEquipment[];
  updatedSpecs: SpecificEquipment[];
  previousToolsLabel: string;
  nextToolsLabel: string;
  newlyUnlockedCapabilityIds: string[];
  dayChanges: AdaptiveDayExerciseChange[];
  summaryNotes: string[];
}

export interface PendingEquipmentAdaptation {
  proposal: AdaptiveProgramProposal;
  previousEquipmentSnapshot: UserAssessment;
  nextInventory: UserEquipmentInventory;
}

export interface UserAssessment {
  goal: FitnessGoal;
  level: FitnessLevel;
  equipment: AvailableEquipment;
  daysPerWeek: number; // 2 to 5
  preferredDuration: WorkoutDuration;
  physicalLimitation: PhysicalLimitation; // Backwards compatible fallback
  hasPullUpBarAccess?: boolean;
  hasBench?: boolean;
  hasDumbbells?: boolean;
  hasBarbell?: boolean;
  hasResistanceBands?: boolean;
  dumbbellConfig?: DumbbellEquipmentConfig;
  dumbbellType?: DumbbellType;
  dumbbellFixedWeightKg?: number;
  dumbbellHasDifferentWeights?: boolean;
  dumbbellWeightLeftKg?: number;
  dumbbellWeightRightKg?: number;
  dumbbellMinWeightKg?: number;
  dumbbellMaxWeightKg?: number;
  dumbbellStepKg?: number;
  dumbbellRecords?: DumbbellExerciseRecord[];
  specificEquipment?: SpecificEquipment[];
  complaints?: PhysicalComplaintItem[];
  hasNoComplaints?: boolean;
  injuryNotes?: string;
  trainingExperience?: 'beginner_under_6m' | '6_to_12m' | '1_to_2y' | 'above_2y';
  recentConsistency?: 'rare_0_1' | 'moderate_2_3' | 'consistent_4_plus';
  gender?: 'male' | 'female' | 'other';
  age?: number;
  heightCm?: number;
  weightKg?: number;
  targetWeightKg?: number;
  waistCircumferenceCm?: number;
  neckCircumferenceCm?: number;
  hipCircumferenceCm?: number;
  characterGenderPreference?: 'male' | 'female' | 'neutral';
  bodyCompositionTrack?: 'standard_free' | 'premium_deep_analysis';
  selectedBodyCompMethod?: BodyCompMethodId;
  premiumBodyComp?: BodyCompositionEntry;
  selectedSplit?: WorkoutSplitType;
  recommendedSplit?: WorkoutSplitType;
  muscleStrategy?: MuscleGrowthStrategy;
  activityLevel?: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extremely_active';
  countryOfOrigin?: string;
  halalPriority?: boolean;
  dietaryPreference?: DietaryPreference;
  foodAllergies?: FoodAllergyType[];
  dislikedFoods?: string[];
  foodBudget?: FoodBudgetTier;
  dietaryPreferencesUpdatedAt?: string;
  selectedPlan?: MembershipTier;
  isCompleted?: boolean;
  completedAt?: string;
  version?: number;
}

export type MovementPattern =
  | 'horizontal_push'
  | 'vertical_push'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'carry'
  | 'core'
  | 'isolation';

export type ExerciseCategory =
  | 'main_compound'
  | 'accessory'
  | 'core'
  | 'warmup_mobility'
  | 'rehab_prehab';

export interface WarmupExercise {
  id: string;
  capabilityExerciseId?: string;
  name: string;
  targetArea: string;
  purpose: string;
  durationSeconds?: number;
  reps?: string;
  coachingCue: string;
  movementPattern?: MovementPattern;
  contraindicatedBodyParts?: BodyComplaintLocation[];
  lowImpactAlternative?: string;
  equipment?: string;
}

export interface ExerciseSelectionDiagnostic {
  userGoal: FitnessGoal;
  relevantAssessmentResult: string;
  selectedDifficultyOrProgression: string;
  availableEquipmentConsidered: SpecificEquipment[];
  prescribedSetsAndReps: string;
  targetRir: string;
  selectionReason: string;
  progressionDetermination: string;
  isUnderchallenging?: boolean;
  intensityMismatchFlag?: boolean;
  movementPattern?: MovementPattern;
  assessedTier?: string;
  underchallengingAdjusted?: boolean;
  overloadActionTaken?: string;
}

export interface Exercise {
  id: string;
  name: string;
  targetMuscle: string;
  equipment: string;
  requiredEquipment?: SpecificEquipment[]; // Required items, strictly checked against user profile
  optionalEquipment?: SpecificEquipment[];
  targetMuscleGroup?: string;
  movementPattern?: MovementPattern;
  exerciseCategory?: ExerciseCategory;
  suitableGoals?: FitnessGoal[];
  difficultyLevel?: 'beginner' | 'intermediate' | 'advanced';
  sets: number;
  reps: string;
  restSeconds: number;
  coachingCue: string;
  lowImpactAlternative?: string;
  easierVariation?: string;
  harderVariation?: string;
  contraindicatedBodyParts?: BodyComplaintLocation[];
  videoTips?: string;
  workingWeightKg?: number;
  isPersonalizedSubstitution?: boolean;
  substitutionReason?: string;
  rirTarget?: string;
  intensityNote?: string;
  nextSessionProgression?: string;
  progressiveOverloadSuggestion?: string;
  progressionStage?: 'baseline_conservative' | 'calibrated_active' | 'overload_ready' | 'recovery_adjusted';
  progressionTier?: number;
  progressionTierLabel?: string;
  isUnderchallenging?: boolean;
  isEstimatedLoad?: boolean;
  hasUserRecordedWeight?: boolean;
  loadSource?: 'user_recorded' | 'estimated_baseline' | 'bodyweight' | 'not_applicable';
  unfilledWeightWarning?: string;
  firstSetConfirmationPrompt?: string;
  selectionDiagnostic?: ExerciseSelectionDiagnostic;
  weeklyEvaluationNote?: string;
  canonicalId?: string;
  capabilityExerciseId?: string;
  secondaryMuscles?: string[];
  imageUrl?: string;
  imageAlt?: string;
}

export interface ExercisePerformanceLog {
  id: string;
  exerciseId: string;
  userId?: string;
  exerciseName?: string;
  capabilityExerciseId?: string;
  movementVariation?: string;
  loadType?: DumbbellLoadType;
  durationSeconds?: number;
  date: string;
  recordedAt?: string;
  weightKg?: number;
  repsCompleted: number;
  setsCompleted: number;
  rpeRating?: number; // 1-5 or 1-10
  rirObserved?: number; // Perkiraan repetisi tersisa aktual
  formQuality: 'good' | 'fair' | 'struggling';
  notes?: string;
  source?: 'progressive_overload_modal' | 'workout_player' | 'manual_capability';
  isValidated?: boolean;
  programId?: string;
  capabilitySyncStatus?: 'mapped' | 'audit_required';
  capabilityAuditReason?: 'combined_superset' | 'unrecognized_exercise';
}

export interface WorkoutDay {
  dayNumber: number;
  title: string;
  focus: string;
  isRestDay: boolean;
  isAssessmentDay?: boolean;
  warmupMinutes: number;
  cooldownMinutes: number;
  exercises: Exercise[];
  warmupRoutine?: WarmupExercise[];
  pullUpExclusionRationale?: string;
  estimatedMinutes?: number;
  durationTargetRange?: { minMinutes: number; maxMinutes: number };
  estimatedDurationBreakdown?: {
    warmupMinutes: number;
    workAndRestMinutes: number;
    transitionMinutes: number;
    cooldownMinutes: number;
  };
}

export interface WorkoutProgram {
  id: string;
  title: string;
  subtitle: string;
  level: FitnessLevel;
  primaryGoal: FitnessGoal;
  recommendedDaysPerWeek: number;
  recommendedDuration: string;
  suitableEquipment: AvailableEquipment[];
  description: string;
  philosophy: string;
  schedule: WorkoutDay[];
  badge: string;
  splitType?: WorkoutSplitType;
}

export interface MovementPatternProficiency {
  pattern: MovementPattern;
  patternLabel: string;
  status: 'measured' | 'history_provided' | 'conservative_starting_point';
  confidenceNote: string;
  currentLevel: 'starter' | 'intermediate' | 'advanced';
  progressionTier?: 1 | 2 | 3 | 4;
  progressionTierLabel?: string;
  demandedProgressionType?: 'external_load' | 'unilateral_high_demand' | 'advanced_leverage_tempo' | 'standard_bodyweight' | 'assisted_foundation';
}

export interface WeeklyEvaluationRecord {
  id: string;
  userId?: string;
  programId: string;
  weekNumber: number;
  difficultyRating: DifficultyRating; // 1 | 2 | 3 | 4 | 5
  submittedAt: string; // ISO string
  completedWorkoutsCount: number;
  totalRequiredSessions: number;
  status: 'submitted';
  userNotes?: string;
  adaptationSummary?: string;
  adaptedTargetWeek?: number;
}

export interface PersonalizationInsight {
  equipmentAdaptations: string[];
  complaintAdaptations: string[];
  assessmentCalibrations: string[];
  safetyWarnings: string[];
  movementProficiencies?: MovementPatternProficiency[];
  progressiveOverloadNotes?: string[];
  intensityMismatchFlags?: string[];
  weeklyEvaluationAdaptation?: {
    weekNumber: number;
    rating: DifficultyRating;
    ratingLabel: string;
    summary: string;
    recommendations: string[];
  };
  physicalGoalAdaptation?: {
    activeGoal: MuscleGrowthStrategy;
    title: string;
    trainingFocus: string;
    overloadStyle: string;
    volumeGuidance: string;
  };
  diagnosticsSummary?: Array<{
    exerciseId: string;
    exerciseName: string;
    movementPattern: MovementPattern;
    diagnostic: ExerciseSelectionDiagnostic;
  }>;
}

export type AssessmentAccessState =
  | 'assessment_required'
  | 'assessment_in_progress'
  | 'assessment_completed'
  | 'program_ready';

export interface DataFlowDiagnosticReport {
  timestamp: string;
  onboardingAccessState: AssessmentAccessState;
  sourceAssessmentId?: string;
  savedEquipment: SpecificEquipment[];
  generatorToolsReceived: SpecificEquipment[];
  hasPullUpBar: boolean;
  pullUpBarReceivedByGenerator: boolean;
  hasDumbbells: boolean;
  dumbbellsReceivedByGenerator: boolean;
  dumbbellConfig?: DumbbellEquipmentConfig;
  dumbbellStatusDescription: string;
  latestAssessmentResults: Array<{
    testId: string;
    testName: string;
    reps?: number;
    durationSeconds?: number;
    category: string;
    unit: string;
  }>;
  dumbbellRecordsCount: number;
  selectedGoal: string;
  activeProgramId: string;
  programTitle: string;
  scheduleDaysCount: number;
  weeklyPullingPlan: {
    hasDedicatedPullDay: boolean;
    pullUpExerciseFound: boolean;
    pullUpExerciseName?: string;
    pullUpExercisePrescription?: string;
    pullUpExclusionRationaleByDay: Record<number, string>;
  };
}

export interface UserProfile {
  id: string;
  name: string;
  username?: string;
  usernameNormalized?: string;
  updatedAt?: string;
  usernameConflictDetected?: boolean;
  email: string;
  createdAt: string;
  isGuest?: boolean;
  preferredLanguage?: AppLanguage;
  themePreference?: ThemeMode;
  textSizePreference?: TextSize;
  membershipTier?: MembershipTier;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionBillingCycle?: SubscriptionBillingCycle;
  subscriptionPriceIdr?: number;
  subscriptionVerifiedAt?: string;
  selectedPlanAt?: string;
  premiumStartedAt?: string;
  premiumExpiresAt?: string;
  premiumExpiredAt?: string;
  premiumAccessEnabled?: boolean;
  premiumAccessUpdatedAt?: string;
  membershipHistory?: MembershipHistoryEntry[];
  assessment?: UserAssessment;
  hasCompletedAssessment?: boolean;
  activeProgramId?: string;
  previousProgramIds?: string[];
  onboardingAccessState?: AssessmentAccessState;
  lastGeneratedProgramId?: string;
  lastAssessmentRecordId?: string;
  completedWorkouts: {
    [dateKey: string]: {
      programId: string;
      dayNumber: number;
      completedExercises: string[];
      durationMinutes: number;
      notes?: string;
      warmupCompleted?: boolean;
      completedDate?: string;
      completedAt?: string;
      sessionInstanceId?: string;
      weekNumber?: number;
      isAssessmentOnly?: boolean;
    };
  };
  weeklyEvaluations?: WeeklyEvaluationRecord[];
  latestWeeklyEvaluation?: WeeklyEvaluationRecord;
  currentProgramWeek?: number;
  draftWeeklyRating?: DifficultyRating;
  exercisePerformanceLogs?: {
    [exerciseId: string]: ExercisePerformanceLog[];
  };
  draftAssessmentSession?: Partial<FitnessAssessmentSession>;
  draftAssessmentState?: {
    entryType?: 'manual_entry' | 'guided_test';
    manualPushUps?: string;
    manualPlankSec?: string;
    manualSquats?: string;
    manualPullUps?: string;
    manualLastMeasured?: string;
    manualDifficulty?: DifficultyRating;
    manualNotes?: string;
    dumbbellRecords?: DumbbellExerciseRecord[];
    guidedResults?: Record<string, Partial<FitnessTestRecord>>;
    currentTestIndex?: number;
  };
  initialBaselineAssessment?: FitnessAssessmentSession;
  latestFitnessAssessment?: FitnessAssessmentSession;
  fitnessAssessmentHistory?: FitnessAssessmentSession[];
  capabilitySyncUpdatedAt?: string;
  capabilityDismissedAt?: Record<string, string>;
  capabilityChangeHistory?: CapabilityHistoryEntry[];
  deletedPerformanceLogIds?: Record<string, string>;
  latestBodyComposition?: BodyCompositionEntry;
  bodyCompositionHistory?: BodyCompositionEntry[];
  waterIntakeTodayMl: number;
  lastWaterDate: string;
  hydrationLogs?: {
    [dateStr: string]: number;
  };
  streakDays: number;
  lastActiveDate: string;
  mealLogs?: {
    [dateStr: string]: DailyMealLog;
  };
  deletedMealItemIds?: Record<string, string>;
  programStartDate?: string;
  equipmentInventory?: UserEquipmentInventory;
  equipmentUpdatedAt?: string;
  programAdaptationHistory?: ProgramSnapshotRecord[];
  appliedProgramEquipmentOverride?: UserAssessment;
  pendingEquipmentAdaptation?: PendingEquipmentAdaptation;
  activePhysicalGoal?: MuscleGrowthStrategy;
  physicalGoalUpdatedAt?: string;
  physicalGoalSource?: 'user' | 'ai_accepted';
  physicalGoalHistory?: PhysicalGoalHistoryEntry[];
  aiRecommendedGoal?: AiPhysicalGoalRecommendation;
  aiRecommendedProgram?: AiWorkoutProgramRecommendation;
  customWorkoutSchedule?: CustomWorkoutScheduleConfig;
  pendingGoalProgramAdjustment?: PendingGoalProgramAdjustment;
  countryOfOrigin?: string;
  halalPriority?: boolean;
  dietaryPreference?: DietaryPreference;
  foodAllergies?: FoodAllergyType[];
  dislikedFoods?: string[];
  foodBudget?: FoodBudgetTier;
  dietaryPreferencesUpdatedAt?: string;
}

export * from './bodyComposition';
export * from './nutrition';

export interface DailyWorkoutLog {
  date: string;
  programId: string;
  dayNumber: number;
  exercisesDone: string[];
  totalTimeMinutes: number;
  rating?: number;
}
