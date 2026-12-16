import React, { useState } from 'react';
import {
  UserAssessment,
  UserProfile,
  FitnessGoal,
  FitnessLevel,
  AvailableEquipment,
  WorkoutDuration,
  PhysicalLimitation,
  PhysicalComplaintItem,
  BodyComplaintLocation,
  ComplaintType,
  ComplaintSeverity,
  BodySide,
  SpecificEquipment,
  BodyCompositionEntry,
  DumbbellType,
  DumbbellEquipmentConfig,
  WorkoutSplitType,
  MuscleGrowthStrategy,
  MuscleStrategyRecommendation,
  SplitOptionInfo,
} from '../types';
import {
  matchWorkoutProgram,
  MatchingResult,
  validateDumbbellInputs as checkDumbbellInputs,
  getProgramById,
  determineMuscleGrowthStrategy,
  getSplitOptions,
} from '../services/programEngine';
import { calculateFullBodyComposition } from '../services/bodyCompositionEngine';
import {
  calculateMacronutrientTargets,
  getFilteredFoodRecommendations,
  ACTIVITY_MULTIPLIERS,
} from '../services/nutritionEngine';
import {
  computeUserNutritionTargets,
  evaluateAiRecommendedPhysicalGoal,
  PHYSICAL_GOAL_DEFINITIONS,
  recommendWorkoutProgramForUser,
} from '../services/physicalGoalService';
import {
  buildPersonalizedDailyMealPlan,
  generateSampleMealStructure,
} from '../data/nutritionFoodRegistry';
import { parseDislikedFoodsInput } from '../services/mealPlanEngine';
import {
  ActivityLevel,
  DietaryPreference,
  FoodAllergyType,
  FoodBudgetTier,
  FoodCategory,
} from '../types/nutrition';
import { CountrySelector } from './CountrySelector';
import {
  BodyCompMethodId,
  SkinfoldProtocol,
  BodyCircumferences,
  SkinfoldMeasurements,
  ExternalBiaRecord,
} from '../types/bodyComposition';
import { StorageService } from '../services/storageService';
import { getLocalDateString } from '../services/dateService';
import { BodyCompositionModal } from './BodyCompositionModal';
import { PremiumUpgradeModal } from './PremiumUpgradeModal';
import { useLanguage } from '../i18n/LanguageContext';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Dumbbell,
  Shield,
  Activity,
  Calendar,
  Clock,
  Sparkles,
  Award,
  Info,
  AlertTriangle,
  AlertCircle,
  Plus,
  Trash2,
  Check,
  CheckCircle2,
  TrendingUp,
  Zap,
  Target,
  Layers,
  Scale,
  Droplets,
  Utensils,
  Flame,
  Lock,
  Unlock,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Crown,
  Globe,
  ShieldCheck,
} from 'lucide-react';

interface OnboardingFlowProps {
  onComplete: (assessment: UserAssessment, selectedProgramId: string) => void;
  onCancel: () => void;
  initialAssessment?: UserAssessment;
  currentUser?: UserProfile | null;
  onUpdateUser?: (updated: UserProfile) => void;
}

const BODY_LOCATION_OPTIONS: { id: BodyComplaintLocation; label: string; sublabel: string }[] = [
  { id: 'bahu', label: 'Shoulder', sublabel: 'Rotator cuff, deltoid, or shoulder capsule' },
  { id: 'siku', label: 'Elbow', sublabel: 'Epicondylitis, inner/outer elbow joint' },
  { id: 'pergelangan_tangan', label: 'Wrist', sublabel: 'Pain on push-up support or 90° extension' },
  { id: 'jari_tangan', label: 'Fingers / Hand', sublabel: 'Grip strength or finger joint discomfort' },
  { id: 'leher', label: 'Neck (Cervical)', sublabel: 'Upper trapezius stiffness or cervical tension' },
  { id: 'punggung_atas', label: 'Upper Back / Scapula', sublabel: 'Thoracic, rhomboids, or screen posture fatigue' },
  { id: 'punggung_bawah', label: 'Lower Back / Lumbar', sublabel: 'Lumbar spine, disc, or erector spinae muscles' },
  { id: 'pinggul', label: 'Hip', sublabel: 'Hip joint, labrum, or tight hip flexors' },
  { id: 'lutut', label: 'Knee', sublabel: 'Patella, ligaments, meniscus, or deep squat ache' },
  { id: 'pergelangan_kaki', label: 'Ankle', sublabel: 'Sprain history, achilles tendon, or dorsiflexion limit' },
  { id: 'telapak_kaki', label: 'Foot / Plantar', sublabel: 'Plantar fascia or impact sensitivity' },
  { id: 'lainnya', label: 'Other Location', sublabel: 'Specify custom body area or joint' },
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  onComplete,
  onCancel,
  initialAssessment,
  currentUser,
  onUpdateUser,
}) => {
  const { t, language } = useLanguage();
  const [currentStep, setCurrentStep] = useState(1);

  // Form states with sensible defaults - Focused solely on Muscle Growth & Hypertrophy
  const [goal, setGoal] = useState<FitnessGoal>('muscle_building');
  const [level, setLevel] = useState<FitnessLevel>(initialAssessment?.level || 'beginner');
  const [trainingExperience, setTrainingExperience] = useState<
    'beginner_under_6m' | '6_to_12m' | '1_to_2y' | 'above_2y'
  >(initialAssessment?.trainingExperience || 'beginner_under_6m');
  const [recentConsistency, setRecentConsistency] = useState<
    'rare_0_1' | 'moderate_2_3' | 'consistent_4_plus'
  >(initialAssessment?.recentConsistency || 'moderate_2_3');
  
  // Step 3: Equipment states
  const [mainEquipmentChoice, setMainEquipmentChoice] = useState<'bodyweight_only' | 'full_gym' | null>(() => {
    if (initialAssessment?.equipment === 'full_gym') return 'full_gym';
    if (initialAssessment?.equipment) return 'bodyweight_only';
    return null;
  });
  const [equipment, setEquipment] = useState<AvailableEquipment>(
    initialAssessment?.equipment || 'bodyweight_only'
  );
  const [hasDumbbells, setHasDumbbells] = useState<boolean>(
    initialAssessment?.hasDumbbells || initialAssessment?.equipment === 'home_dumbbells' || false
  );
  const [hasBench, setHasBench] = useState<boolean>(initialAssessment?.hasBench || false);
  const [hasPullUpBarAccess, setHasPullUpBarAccess] = useState<boolean>(
    initialAssessment?.hasPullUpBarAccess || false
  );
  const [hasResistanceBands, setHasResistanceBands] = useState<boolean>(
    initialAssessment?.hasResistanceBands || initialAssessment?.equipment === 'resistance_bands' || false
  );
  const [hasMat, setHasMat] = useState<boolean>(true);
  const [hasBarbell, setHasBarbell] = useState<boolean>(initialAssessment?.equipment === 'full_gym' || false);

  // Step 3: Dumbbell Detailed Specs State
  const initialDb = initialAssessment?.dumbbellConfig;
  const [dumbbellType, setDumbbellType] = useState<DumbbellType>(
    initialAssessment?.dumbbellType || initialDb?.dumbbellType || 'fixed'
  );
  // Fixed dumbbell state
  const [dumbbellFixedWeightKg, setDumbbellFixedWeightKg] = useState<string>(
    initialAssessment?.dumbbellFixedWeightKg?.toString() ||
      initialDb?.fixedWeightKg?.toString() ||
      ''
  );
  const [hasDifferentDumbbellWeights, setHasDifferentDumbbellWeights] = useState<boolean>(
    initialAssessment?.dumbbellHasDifferentWeights ||
      initialDb?.hasDifferentWeights ||
      false
  );
  const [dumbbellLeftWeightKg, setDumbbellLeftWeightKg] = useState<string>(
    initialAssessment?.dumbbellWeightLeftKg?.toString() ||
      initialDb?.fixedWeightLeftKg?.toString() ||
      initialDb?.leftWeightKg?.toString() ||
      ''
  );
  const [dumbbellRightWeightKg, setDumbbellRightWeightKg] = useState<string>(
    initialAssessment?.dumbbellWeightRightKg?.toString() ||
      initialDb?.fixedWeightRightKg?.toString() ||
      initialDb?.rightWeightKg?.toString() ||
      ''
  );

  // Adjustable dumbbell state
  const [dumbbellMinWeightKg, setDumbbellMinWeightKg] = useState<string>(
    initialAssessment?.dumbbellMinWeightKg?.toString() ||
      initialDb?.adjustableMinWeightKg?.toString() ||
      initialDb?.minWeightKg?.toString() ||
      ''
  );
  const [dumbbellMaxWeightKg, setDumbbellMaxWeightKg] = useState<string>(
    initialAssessment?.dumbbellMaxWeightKg?.toString() ||
      initialDb?.adjustableMaxWeightKg?.toString() ||
      initialDb?.maxWeightKg?.toString() ||
      ''
  );
  const [dumbbellWeightStepKg, setDumbbellWeightStepKg] = useState<string>(
    initialAssessment?.dumbbellStepKg?.toString() ||
      initialDb?.adjustableStepKg?.toString() ||
      initialDb?.weightStepKg?.toString() ||
      ''
  );
  const [dumbbellValidationError, setDumbbellValidationError] = useState<string | null>(null);
  const [equipmentValidationError, setEquipmentValidationError] = useState<string | null>(null);

  // Step 4: Schedule commitment
  const [daysPerWeek, setDaysPerWeek] = useState<number>(initialAssessment?.daysPerWeek || 3);
  const [preferredDuration, setPreferredDuration] = useState<WorkoutDuration>(
    initialAssessment?.preferredDuration || '30_45_min'
  );

  // Step 5: Expanded Physical Complaints
  const [hasNoComplaints, setHasNoComplaints] = useState<boolean>(
    initialAssessment?.hasNoComplaints ?? (initialAssessment?.physicalLimitation === 'none' || !initialAssessment?.physicalLimitation)
  );
  const [complaints, setComplaints] = useState<PhysicalComplaintItem[]>(() => {
    if (initialAssessment?.complaints && initialAssessment.complaints.length > 0) {
      return initialAssessment.complaints;
    }
    // Convert legacy limitation
    if (initialAssessment?.physicalLimitation === 'knee_pain') {
      return [{
        location: 'lutut',
        side: 'kedua_sisi',
        severityLevel: 'sedang',
        complaintType: 'nyeri',
        recoveryStatus: 'aktif',
        triggerMovement: 'Squat dalam atau lompatan',
      }];
    }
    if (initialAssessment?.physicalLimitation === 'lower_back_pain') {
      return [{
        location: 'punggung_bawah',
        side: 'tengah',
        severityLevel: 'sedang',
        complaintType: 'nyeri',
        recoveryStatus: 'aktif',
        triggerMovement: 'Beban membungkuk atau sit-up',
      }];
    }
    if (initialAssessment?.physicalLimitation === 'shoulder_neck_tension') {
      return [
        {
          location: 'bahu',
          side: 'kedua_sisi',
          severityLevel: 'sedang',
          complaintType: 'kaku_terbatas',
          recoveryStatus: 'aktif',
          triggerMovement: 'Duduk laptop lama',
        },
        {
          location: 'leher',
          side: 'tengah',
          severityLevel: 'ringan',
          complaintType: 'kaku_terbatas',
          recoveryStatus: 'aktif',
        },
      ];
    }
    return [];
  });

  // Draft complaint inputs
  const [draftLocation, setDraftLocation] = useState<BodyComplaintLocation>('lutut');
  const [draftCustomLocation, setDraftCustomLocation] = useState<string>('');
  const [draftSide, setDraftSide] = useState<BodySide>('kedua_sisi');
  const [draftSeverity, setDraftSeverity] = useState<ComplaintSeverity>('sedang');
  const [draftType, setDraftType] = useState<ComplaintType>('nyeri');
  const [draftTrigger, setDraftTrigger] = useState<string>('');
  const [draftStatus, setDraftStatus] = useState<'aktif' | 'pemulihan'>('aktif');
  const [showAddComplaintForm, setShowAddComplaintForm] = useState<boolean>(false);

  // Biometrics
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState<string>(initialAssessment?.age ? String(initialAssessment.age) : '');
  const [heightCm, setHeightCm] = useState<string>(initialAssessment?.heightCm ? String(initialAssessment.heightCm) : '');
  const [weightKg, setWeightKg] = useState<string>(initialAssessment?.weightKg ? String(initialAssessment.weightKg) : '');
  const [targetWeightKg, setTargetWeightKg] = useState<string>(
    initialAssessment?.targetWeightKg ? String(initialAssessment.targetWeightKg) : ''
  );
  const [biometricsValidationError, setBiometricsValidationError] = useState<string | null>(null);

  // Step 6: Body Composition Track Selection (Free vs Premium)
  const [bodyCompTrack, setBodyCompTrack] = useState<'standard_free' | 'premium_deep_analysis'>(() => {
    if (initialAssessment?.bodyCompositionTrack) return initialAssessment.bodyCompositionTrack;
    return StorageService.isPremiumActive() ? 'premium_deep_analysis' : 'standard_free';
  });
  const [selectedBodyCompMethod, setSelectedBodyCompMethod] = useState<BodyCompMethodId>(() => {
    return initialAssessment?.selectedBodyCompMethod || initialAssessment?.premiumBodyComp?.method || 'practical_circumference';
  });

  // Circumferences for US Navy / Anthropometry
  const [premiumWaistCm, setPremiumWaistCm] = useState<string>(
    initialAssessment?.waistCircumferenceCm?.toString() ||
    initialAssessment?.premiumBodyComp?.circumferences?.waistCm?.toString() || ''
  );
  const [premiumNeckCm, setPremiumNeckCm] = useState<string>(
    initialAssessment?.neckCircumferenceCm?.toString() ||
    initialAssessment?.premiumBodyComp?.circumferences?.neckCm?.toString() || ''
  );
  const [premiumHipCm, setPremiumHipCm] = useState<string>(
    initialAssessment?.hipCircumferenceCm?.toString() ||
    initialAssessment?.premiumBodyComp?.circumferences?.hipCm?.toString() || ''
  );

  // Skinfold Caliper inputs (mm)
  const [skinfoldProtocol, setSkinfoldProtocol] = useState<SkinfoldProtocol>(
    initialAssessment?.premiumBodyComp?.skinfold?.protocol || 'jackson_pollock_3'
  );
  const [skinfoldChestMm, setSkinfoldChestMm] = useState<string>(
    initialAssessment?.premiumBodyComp?.skinfold?.measurements?.chestMm?.toString() || ''
  );
  const [skinfoldAbdomenMm, setSkinfoldAbdomenMm] = useState<string>(
    initialAssessment?.premiumBodyComp?.skinfold?.measurements?.abdomenMm?.toString() || ''
  );
  const [skinfoldThighMm, setSkinfoldThighMm] = useState<string>(
    initialAssessment?.premiumBodyComp?.skinfold?.measurements?.thighMm?.toString() || ''
  );
  const [skinfoldTricepsMm, setSkinfoldTricepsMm] = useState<string>(
    initialAssessment?.premiumBodyComp?.skinfold?.measurements?.tricepsMm?.toString() || ''
  );
  const [skinfoldSubscapularMm, setSkinfoldSubscapularMm] = useState<string>(
    initialAssessment?.premiumBodyComp?.skinfold?.measurements?.subscapularMm?.toString() || ''
  );
  const [skinfoldMidaxillaryMm, setSkinfoldMidaxillaryMm] = useState<string>(
    initialAssessment?.premiumBodyComp?.skinfold?.measurements?.midaxillaryMm?.toString() || ''
  );
  const [skinfoldSuprailiacMm, setSkinfoldSuprailiacMm] = useState<string>(
    initialAssessment?.premiumBodyComp?.skinfold?.measurements?.suprailiacMm?.toString() || ''
  );

  // Athlete Tracking & BIA inputs
  const [athleteChestCm, setAthleteChestCm] = useState<string>(
    initialAssessment?.premiumBodyComp?.circumferences?.chestCm?.toString() || ''
  );
  const [athleteArmCm, setAthleteArmCm] = useState<string>(
    initialAssessment?.premiumBodyComp?.circumferences?.upperArmCm?.toString() || ''
  );
  const [athleteForearmCm, setAthleteForearmCm] = useState<string>(
    initialAssessment?.premiumBodyComp?.circumferences?.forearmCm?.toString() || ''
  );
  const [athleteThighCm, setAthleteThighCm] = useState<string>(
    initialAssessment?.premiumBodyComp?.circumferences?.thighCm?.toString() || ''
  );
  const [athleteCalfCm, setAthleteCalfCm] = useState<string>(
    initialAssessment?.premiumBodyComp?.circumferences?.calfCm?.toString() || ''
  );
  const [athleteShoulderCm, setAthleteShoulderCm] = useState<string>(
    initialAssessment?.premiumBodyComp?.circumferences?.shoulderCm?.toString() || ''
  );
  const [hasExternalBia, setHasExternalBia] = useState<boolean>(
    Boolean(initialAssessment?.premiumBodyComp?.externalBia)
  );
  const [biaBrand, setBiaBrand] = useState<string>(
    initialAssessment?.premiumBodyComp?.externalBia?.deviceBrandOrModel || ''
  );
  const [biaBodyFatPercent, setBiaBodyFatPercent] = useState<string>(
    initialAssessment?.premiumBodyComp?.externalBia?.bodyFatPercent?.toString() || ''
  );
  const [biaMuscleMassKg, setBiaMuscleMassKg] = useState<string>(
    initialAssessment?.premiumBodyComp?.externalBia?.muscleMassKg?.toString() || ''
  );

  const [premiumResult, setPremiumResult] = useState<BodyCompositionEntry | null>(
    initialAssessment?.premiumBodyComp || null
  );
  const [premiumCalcError, setPremiumCalcError] = useState<string | null>(null);

  const handleCalculateOnboardingPremium = () => {
    setPremiumCalcError(null);
    const isEn = language === 'en';
    const parsedWaist = premiumWaistCm ? parseFloat(premiumWaistCm) : undefined;
    const parsedNeck = premiumNeckCm ? parseFloat(premiumNeckCm) : undefined;
    const parsedHip = premiumHipCm ? parseFloat(premiumHipCm) : undefined;

    let circumferences: BodyCircumferences | undefined;
    let skinfolds: SkinfoldMeasurements | undefined;
    let externalBia: ExternalBiaRecord | undefined;

    if (selectedBodyCompMethod === 'practical_circumference') {
      if (!parsedWaist || !parsedNeck) {
        setPremiumCalcError(
          isEn
            ? 'Waist and neck circumferences are required to estimate body fat via U.S. Navy.'
            : 'Lingkar pinggang dan leher wajib diisi untuk menghitung estimasi lemak tubuh metode US Navy.'
        );
        return;
      }
      if (gender === 'female' && !parsedHip) {
        setPremiumCalcError(
          isEn
            ? 'Hip circumference is required for US Navy calculation in females.'
            : 'Lingkar pinggul wajib diisi untuk kalkulasi US Navy pada wanita.'
        );
        return;
      }
      circumferences = {
        waistCm: parsedWaist,
        neckCm: parsedNeck,
        hipCm: parsedHip,
      };
    } else if (selectedBodyCompMethod === 'skinfold_caliper') {
      const cMm = skinfoldChestMm ? parseFloat(skinfoldChestMm) : undefined;
      const aMm = skinfoldAbdomenMm ? parseFloat(skinfoldAbdomenMm) : undefined;
      const tMm = skinfoldThighMm ? parseFloat(skinfoldThighMm) : undefined;
      const triMm = skinfoldTricepsMm ? parseFloat(skinfoldTricepsMm) : undefined;
      const subMm = skinfoldSubscapularMm ? parseFloat(skinfoldSubscapularMm) : undefined;
      const midMm = skinfoldMidaxillaryMm ? parseFloat(skinfoldMidaxillaryMm) : undefined;
      const supMm = skinfoldSuprailiacMm ? parseFloat(skinfoldSuprailiacMm) : undefined;

      skinfolds = {
        chestMm: cMm,
        abdomenMm: aMm,
        thighMm: tMm,
        tricepsMm: triMm,
        subscapularMm: subMm,
        midaxillaryMm: midMm,
        suprailiacMm: supMm,
      };

      if (skinfoldProtocol === 'jackson_pollock_3') {
        if (gender === 'male' && (cMm === undefined || aMm === undefined || tMm === undefined)) {
          setPremiumCalcError(
            isEn
              ? 'Jackson & Pollock 3-Site Men requires Chest, Abdomen, and Thigh skinfolds (mm).'
              : 'Protokol Jackson & Pollock 3-Titik Pria membutuhkan ketebalan lipatan Dada, Perut, dan Paha (dalam mm).'
          );
          return;
        }
        if (gender === 'female' && (triMm === undefined || supMm === undefined || tMm === undefined)) {
          setPremiumCalcError(
            isEn
              ? 'Jackson & Pollock 3-Site Women requires Triceps, Suprailiac, and Thigh skinfolds (mm).'
              : 'Protokol Jackson & Pollock 3-Titik Wanita membutuhkan ketebalan lipatan Trisep, Suprailiaka, dan Paha (dalam mm).'
          );
          return;
        }
      } else {
        if (
          cMm === undefined ||
          midMm === undefined ||
          triMm === undefined ||
          subMm === undefined ||
          aMm === undefined ||
          supMm === undefined ||
          tMm === undefined
        ) {
          setPremiumCalcError(
            isEn
              ? '7-Site protocol requires all 7 skinfold sites in millimeters (mm).'
              : 'Protokol 7-Titik membutuhkan 7 titik lengkap dalam milimeter (mm).'
          );
          return;
        }
      }
    } else {
      // athlete_tracking
      circumferences = {
        waistCm: parsedWaist,
        neckCm: parsedNeck,
        hipCm: parsedHip,
        chestCm: athleteChestCm ? parseFloat(athleteChestCm) : undefined,
        upperArmCm: athleteArmCm ? parseFloat(athleteArmCm) : undefined,
        forearmCm: athleteForearmCm ? parseFloat(athleteForearmCm) : undefined,
        thighCm: athleteThighCm ? parseFloat(athleteThighCm) : undefined,
        calfCm: athleteCalfCm ? parseFloat(athleteCalfCm) : undefined,
        shoulderCm: athleteShoulderCm ? parseFloat(athleteShoulderCm) : undefined,
      };

      if (hasExternalBia && biaBodyFatPercent) {
        externalBia = {
          deviceBrandOrModel: biaBrand.trim() || (isEn ? 'Smart Scale BIA Device' : 'Perangkat Timbangan BIA'),
          bodyFatPercent: parseFloat(biaBodyFatPercent),
          muscleMassKg: biaMuscleMassKg ? parseFloat(biaMuscleMassKg) : undefined,
          recordedAt: new Date().toISOString(),
        };
      }
    }

    const parsedAge = age ? parseInt(age, 10) : NaN;
    const parsedHeight = heightCm ? parseFloat(heightCm) : NaN;
    const parsedWeight = weightKg ? parseFloat(weightKg) : NaN;

    if (!parsedAge || parsedAge <= 0 || !parsedHeight || parsedHeight <= 0 || !parsedWeight || parsedWeight <= 0) {
      setPremiumCalcError(
        isEn
          ? 'Please enter valid basic biometrics (Age, Height, Weight) first.'
          : 'Mohon isi data biometrik dasar (Usia, Tinggi, Berat) terlebih dahulu.'
      );
      return;
    }

    const res = calculateFullBodyComposition({
      method: selectedBodyCompMethod,
      gender,
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      goal,
      isResistanceTrained: level === 'advanced' || trainingExperience === 'above_2y',
      circumferences,
      skinfold: selectedBodyCompMethod === 'skinfold_caliper' && skinfolds ? {
        protocol: skinfoldProtocol,
        measurements: skinfolds,
      } : undefined,
      externalBia,
    });

    if (!res.success || !res.metrics) {
      setPremiumCalcError(res.error || t('onboarding.errorCalcFailed', 'Gagal menghitung. Periksa rentang input.'));
      return;
    }

    const entry: BodyCompositionEntry = {
      id: `bc-onboard-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      date: getLocalDateString(),
      timestamp: Date.now(),
      weightKg: parsedWeight,
      heightCm: parsedHeight,
      age: parsedAge,
      gender,
      method: selectedBodyCompMethod,
      circumferences,
      skinfold: selectedBodyCompMethod === 'skinfold_caliper' && skinfolds ? {
        protocol: skinfoldProtocol,
        measurements: skinfolds,
      } : undefined,
      externalBia,
      metrics: res.metrics,
      notes: t('onboarding.initialMeasurementNote', 'Pengukuran awal saat onboarding StartSehat.'),
    };

    setPremiumResult(entry);
    setBodyCompTrack('premium_deep_analysis');
  };

  // Result state
  const [matchResult, setMatchResult] = useState<MatchingResult | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string>('');
  const [selectedSplit, setSelectedSplit] = useState<WorkoutSplitType>(
    initialAssessment?.selectedSplit || 'ai_recommended'
  );
  const [activeStrategy, setActiveStrategy] = useState<MuscleGrowthStrategy>(
    initialAssessment?.muscleStrategy || 'body_recomposition'
  );

  // Premium & Nutrition States for Step 7
  const [isBodyCompModalOpen, setIsBodyCompModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeFeatureFocus, setUpgradeFeatureFocus] = useState<string | undefined>(undefined);
  const [isPremiumUnlockedState, setIsPremiumUnlockedState] = useState<boolean>(() =>
    StorageService.isPremiumUnlocked()
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    () => initialAssessment?.activityLevel || 'lightly_active'
  );
  const [foodCategoryFilter, setFoodCategoryFilter] = useState<FoodCategory | 'all'>('all');
  const [foodPreferenceFilter, setFoodPreferenceFilter] = useState<DietaryPreference>(
    () => initialAssessment?.dietaryPreference || currentUser?.dietaryPreference || 'all'
  );
  const [showFullFoodMenu, setShowFullFoodMenu] = useState<boolean>(false);
  const [countryOfOrigin, setCountryOfOrigin] = useState<string>(
    () =>
      (currentUser?.countryOfOrigin !== undefined
        ? currentUser.countryOfOrigin
        : initialAssessment?.countryOfOrigin) ?? ''
  );
  const [halalPriority, setHalalPriority] = useState<boolean>(
    () => initialAssessment?.halalPriority ?? currentUser?.halalPriority ?? true
  );
  const [foodAllergies, setFoodAllergies] = useState<FoodAllergyType[]>(
    () => initialAssessment?.foodAllergies ?? currentUser?.foodAllergies ?? []
  );
  const [dislikedFoodsInput, setDislikedFoodsInput] = useState<string>(
    () => (initialAssessment?.dislikedFoods ?? currentUser?.dislikedFoods ?? []).join(', ')
  );
  const [foodBudget, setFoodBudget] = useState<FoodBudgetTier>(
    () => initialAssessment?.foodBudget ?? currentUser?.foodBudget ?? 'standard'
  );
  const [selectedSlotAlternatives, setSelectedSlotAlternatives] = useState<Record<string, string>>({});

  const totalSteps = 6;

  // Add a complaint
  const handleAddComplaint = () => {
    if (draftLocation === 'lainnya' && !draftCustomLocation.trim()) {
      return;
    }

    const newItem: PhysicalComplaintItem = {
      location: draftLocation,
      customLocationName: draftLocation === 'lainnya' ? draftCustomLocation.trim() : undefined,
      side: draftSide,
      severityLevel: draftSeverity,
      complaintType: draftType,
      recoveryStatus: draftStatus,
      triggerMovement: draftTrigger.trim() || undefined,
    };

    setComplaints((prev) => [...prev, newItem]);
    setHasNoComplaints(false);
    setShowAddComplaintForm(false);
    setDraftTrigger('');
    setDraftCustomLocation('');
  };

  const handleRemoveComplaint = (index: number) => {
    setComplaints((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setHasNoComplaints(true);
      }
      return next;
    });
  };

  // Derive legacy physical limitation for backward compatibility
  const deriveLegacyLimitation = (): PhysicalLimitation => {
    if (hasNoComplaints || complaints.length === 0) return 'none';
    const locs = complaints.map((c) => c.location);
    if (locs.includes('lutut')) return 'knee_pain';
    if (locs.includes('punggung_bawah')) return 'lower_back_pain';
    if (locs.includes('bahu') || locs.includes('leher')) return 'shoulder_neck_tension';
    return 'none';
  };

  const validateDumbbellInputs = (): boolean => {
    if (equipment === 'full_gym' || mainEquipmentChoice === 'full_gym') {
      return true;
    }
    const res = checkDumbbellInputs(
      hasDumbbells,
      dumbbellType,
      dumbbellFixedWeightKg,
      hasDifferentDumbbellWeights,
      dumbbellLeftWeightKg,
      dumbbellRightWeightKg,
      dumbbellMinWeightKg,
      dumbbellMaxWeightKg,
      dumbbellWeightStepKg,
      language
    );
    setDumbbellValidationError(res.error);
    return res.isValid;
  };

  const constructSpecificEquipment = (): SpecificEquipment[] => {
    if (equipment === 'full_gym' || mainEquipmentChoice === 'full_gym') {
      const tools: SpecificEquipment[] = [
        'bodyweight',
        'mat',
        'bench',
        'pull_up_bar',
        'resistance_bands',
        'barbell',
        'cable_machine',
        'gym_machine',
        'dumbbells',
      ];
      return tools;
    }
    const tools: SpecificEquipment[] = ['bodyweight'];
    if (hasMat) tools.push('mat');
    if (hasDumbbells) tools.push('dumbbells');
    if (hasBench) tools.push('bench');
    if (hasPullUpBarAccess) tools.push('pull_up_bar');
    if (hasResistanceBands) tools.push('resistance_bands');
    if (hasBarbell) tools.push('barbell');
    return tools;
  };

  const buildUserAssessment = (): UserAssessment => {
    const specificTools = constructSpecificEquipment();
    const isFullGym = equipment === 'full_gym' || mainEquipmentChoice === 'full_gym';
    const effectiveEquipment: AvailableEquipment =
      isFullGym
        ? 'full_gym'
        : hasDumbbells
        ? 'home_dumbbells'
        : hasResistanceBands
        ? 'resistance_bands'
        : 'bodyweight_only';

    const dbConfig: DumbbellEquipmentConfig | undefined = !isFullGym && hasDumbbells
      ? {
          hasDumbbells: true,
          dumbbellType,
          fixedWeightKg:
            dumbbellType === 'fixed' && !hasDifferentDumbbellWeights
              ? parseFloat(dumbbellFixedWeightKg) || 10
              : undefined,
          hasDifferentWeights: dumbbellType === 'fixed' ? hasDifferentDumbbellWeights : false,
          fixedWeightLeftKg:
            dumbbellType === 'fixed' && hasDifferentDumbbellWeights
              ? parseFloat(dumbbellLeftWeightKg) || 10
              : undefined,
          fixedWeightRightKg:
            dumbbellType === 'fixed' && hasDifferentDumbbellWeights
              ? parseFloat(dumbbellRightWeightKg) || 10
              : undefined,
          leftWeightKg:
            dumbbellType === 'fixed' && hasDifferentDumbbellWeights
              ? parseFloat(dumbbellLeftWeightKg) || 10
              : undefined,
          rightWeightKg:
            dumbbellType === 'fixed' && hasDifferentDumbbellWeights
              ? parseFloat(dumbbellRightWeightKg) || 10
              : undefined,
          adjustableMinWeightKg:
            dumbbellType === 'adjustable' ? parseFloat(dumbbellMinWeightKg) || 2 : undefined,
          adjustableMaxWeightKg:
            dumbbellType === 'adjustable' ? parseFloat(dumbbellMaxWeightKg) || 20 : undefined,
          adjustableStepKg:
            dumbbellType === 'adjustable' && dumbbellWeightStepKg.trim() !== ''
              ? parseFloat(dumbbellWeightStepKg)
              : undefined,
          minWeightKg:
            dumbbellType === 'adjustable' ? parseFloat(dumbbellMinWeightKg) || 2 : undefined,
          maxWeightKg:
            dumbbellType === 'adjustable' ? parseFloat(dumbbellMaxWeightKg) || 20 : undefined,
          weightStepKg:
            dumbbellType === 'adjustable' && dumbbellWeightStepKg.trim() !== ''
              ? parseFloat(dumbbellWeightStepKg)
              : undefined,
        }
      : undefined;

    return {
      goal,
      level,
      trainingExperience,
      recentConsistency,
      equipment: effectiveEquipment,
      hasPullUpBarAccess: isFullGym ? true : hasPullUpBarAccess,
      hasBench: isFullGym ? true : hasBench,
      hasDumbbells: isFullGym ? true : hasDumbbells,
      hasResistanceBands: isFullGym ? true : hasResistanceBands,
      hasBarbell: isFullGym ? true : hasBarbell,
      dumbbellConfig: dbConfig,
      dumbbellType: !isFullGym && hasDumbbells ? dumbbellType : undefined,
      dumbbellFixedWeightKg:
        !isFullGym && hasDumbbells && dumbbellType === 'fixed' && !hasDifferentDumbbellWeights
          ? parseFloat(dumbbellFixedWeightKg) || 10
          : undefined,
      dumbbellHasDifferentWeights:
        !isFullGym && hasDumbbells && dumbbellType === 'fixed' ? hasDifferentDumbbellWeights : false,
      dumbbellWeightLeftKg:
        !isFullGym && hasDumbbells && dumbbellType === 'fixed' && hasDifferentDumbbellWeights
          ? parseFloat(dumbbellLeftWeightKg) || 10
          : undefined,
      dumbbellWeightRightKg:
        !isFullGym && hasDumbbells && dumbbellType === 'fixed' && hasDifferentDumbbellWeights
          ? parseFloat(dumbbellRightWeightKg) || 10
          : undefined,
      dumbbellMinWeightKg:
        !isFullGym && hasDumbbells && dumbbellType === 'adjustable'
          ? parseFloat(dumbbellMinWeightKg) || 2
          : undefined,
      dumbbellMaxWeightKg:
        !isFullGym && hasDumbbells && dumbbellType === 'adjustable'
          ? parseFloat(dumbbellMaxWeightKg) || 20
          : undefined,
      dumbbellStepKg:
        !isFullGym && hasDumbbells && dumbbellType === 'adjustable' && dumbbellWeightStepKg.trim() !== ''
          ? parseFloat(dumbbellWeightStepKg)
          : undefined,
      specificEquipment: specificTools,
      daysPerWeek,
      preferredDuration,
      activityLevel,
      physicalLimitation: deriveLegacyLimitation(),
      complaints: hasNoComplaints ? [] : complaints,
      hasNoComplaints,
      gender,
      age: age ? parseInt(age, 10) : undefined,
      heightCm: heightCm ? parseFloat(heightCm) : undefined,
      weightKg: weightKg ? parseFloat(weightKg) : undefined,
      targetWeightKg: targetWeightKg ? parseFloat(targetWeightKg) : undefined,
      bodyCompositionTrack: bodyCompTrack,
      selectedBodyCompMethod,
      premiumBodyComp: premiumResult || undefined,
      selectedSplit,
      recommendedSplit: matchResult?.aiRecommendedSplit,
      muscleStrategy: activeStrategy,
      selectedPlan: StorageService.isPremiumActive(currentUser) ? 'premium' : 'free',
      countryOfOrigin: countryOfOrigin.trim(),
      halalPriority,
      dietaryPreference: foodPreferenceFilter,
      foodAllergies,
      dislikedFoods: parseDislikedFoodsInput(dislikedFoodsInput),
      foodBudget,
      dietaryPreferencesUpdatedAt: new Date().toISOString(),
    };
  };

  const handleSelectSplit = (splitId: WorkoutSplitType) => {
    setSelectedSplit(splitId);
    if (!matchResult) return;
    if (splitId === 'ai_recommended') {
      setSelectedProgramId(matchResult.primaryProgram.id);
    } else {
      setSelectedProgramId(`split_${splitId}`);
    }
  };

  const handleSelectStrategy = (strat: MuscleGrowthStrategy) => {
    setActiveStrategy(strat);
  };

  const handleNext = (overrideEquipment?: AvailableEquipment) => {
    const activeEq = overrideEquipment || equipment;
    if (currentStep === 3) {
      if (!overrideEquipment && !mainEquipmentChoice) {
        setEquipmentValidationError(
          language === 'en'
            ? 'Please choose an equipment access option before continuing.'
            : 'Silakan pilih salah satu opsi peralatan sebelum melanjutkan.'
        );
        return;
      }
      setEquipmentValidationError(null);
      if (activeEq !== 'full_gym') {
        if (!validateDumbbellInputs()) {
          return;
        }
      }
    }
    if (currentStep === 6) {
      const parsedAge = age ? parseInt(age, 10) : NaN;
      const parsedHeight = heightCm ? parseFloat(heightCm) : NaN;
      const parsedWeight = weightKg ? parseFloat(weightKg) : NaN;
      const parsedTargetWeight = targetWeightKg.trim() !== '' ? parseFloat(targetWeightKg) : undefined;

      if (!Number.isFinite(parsedAge) || parsedAge < 10 || parsedAge > 95) {
        setBiometricsValidationError(
          language === 'en'
            ? 'Please enter a valid age between 10 and 95 years.'
            : 'Mohon masukkan umur yang valid antara 10 hingga 95 tahun.'
        );
        return;
      }
      if (!Number.isFinite(parsedHeight) || parsedHeight < 100 || parsedHeight > 250) {
        setBiometricsValidationError(
          language === 'en'
            ? 'Please enter a valid height between 100 and 250 cm.'
            : 'Mohon masukkan tinggi badan (cm) yang valid antara 100 hingga 250 cm.'
        );
        return;
      }
      if (!Number.isFinite(parsedWeight) || parsedWeight < 25 || parsedWeight > 300) {
        setBiometricsValidationError(
          language === 'en'
            ? 'Please enter a valid weight between 25 and 300 kg.'
            : 'Mohon masukkan berat badan (kg) yang valid antara 25 hingga 300 kg.'
        );
        return;
      }
      if (parsedTargetWeight !== undefined) {
        const impliedTargetBmi = parsedTargetWeight / Math.pow(parsedHeight / 100, 2);
        if (!Number.isFinite(parsedTargetWeight) || parsedTargetWeight < 25 || parsedTargetWeight > 300 || impliedTargetBmi < 14.5) {
          setBiometricsValidationError(
            language === 'en'
              ? 'Target weight is out of realistic range for your height (minimum target BMI 14.5).'
              : 'Target berat badan tidak realistis atau terlalu rendah untuk tinggi badan Anda (BMI target minimal 14.5).'
          );
          return;
        }
      }
      setBiometricsValidationError(null);
    }
    if (currentStep < totalSteps) {
      setCurrentStep((prev) => prev + 1);
    } else {
      // Step 6 completed -> calculate match incorporating verified physical test records & latest body comp
      const assessment = buildUserAssessment();
      const userContextForMatch = currentUser
        ? {
            ...currentUser,
            assessment,
            ...(premiumResult ? { latestBodyComposition: premiumResult } : {}),
          }
        : undefined;
      const result = matchWorkoutProgram(assessment, userContextForMatch, language);
      setMatchResult(result);
      setSelectedProgramId(result.primaryProgram.id);
      setSelectedSplit('ai_recommended');
      if (result.strategyRecommendation) {
        setActiveStrategy(result.strategyRecommendation.strategy);
      }

      // Persist draft assessment & biometrics so state is never lost on refresh or navigation
      let user = StorageService.getCurrentUser() || currentUser;
      if (user) {
        user.assessment = {
          ...assessment,
          selectedPlan: user.membershipTier || StorageService.getMembershipTier() || 'free',
        };
        if (premiumResult) {
          user.latestBodyComposition = premiumResult;
        }
        StorageService.saveCurrentUser(user);
        if (onUpdateUser) {
          onUpdateUser(user);
        }
      }

      setCurrentStep(7); // Result screen

      // Scroll to top so user sees the analysis result immediately
      if (typeof window !== 'undefined') {
        const mainContainer = document.getElementById('main-scroll-container');
        if (mainContainer) {
          mainContainer.scrollTop = 0;
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    }
  };

  const handleSelectBodyweight = () => {
    setMainEquipmentChoice('bodyweight_only');
    setEquipment('bodyweight_only');
    setEquipmentValidationError(null);
    if (mainEquipmentChoice === 'full_gym') {
      setHasDumbbells(false);
      setHasBench(false);
      setHasPullUpBarAccess(false);
      setHasResistanceBands(false);
      setHasBarbell(false);
    }
  };

  const handleSelectGym = () => {
    setMainEquipmentChoice('full_gym');
    setEquipment('full_gym');
    setHasDumbbells(true);
    setHasBench(true);
    setHasPullUpBarAccess(true);
    setHasResistanceBands(true);
    setHasBarbell(true);
    setDumbbellValidationError(null);
    setEquipmentValidationError(null);
    // User remains on Step 3 and can review, switch, or click Lanjutkan
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    } else {
      onCancel();
    }
  };

  const handleFinalSubmit = () => {
    const assessment = buildUserAssessment();
    if (!assessment.goal || !assessment.level || !assessment.equipment || !assessment.daysPerWeek || !assessment.preferredDuration) {
      return;
    }
    onComplete(assessment, selectedProgramId);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] py-8 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl p-6 sm:p-10 shadow-sm dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_18px_38px_-14px_rgba(2,6,23,0.85)] relative transition-colors">
        {/* Progress Bar (for Steps 1 to 6) */}
        {currentStep <= 6 && (
          <div className="mb-8">
            <div className="flex items-center justify-between text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] mb-2">
              <span className="flex items-center gap-1.5 text-[#315B96] dark:text-[#60A5FA]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('onboarding.consultationAudit', 'StartSehat Consultation & Personalization Audit')}</span>
              </span>
              <span>
                {t('onboarding.stepOf', 'Step {step} of {total}', { step: currentStep, total: totalSteps })}
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#E4E8EF] dark:bg-[#081020] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#315B96] dark:bg-gradient-to-r dark:from-[#3B82F6] dark:to-[#60A5FA] rounded-full transition-all duration-300"
                style={{ width: `${(currentStep / totalSteps) * 100}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* STEP 1: TUJUAN UTAMA - FOKUS TUNGGAL: MEMBANGUN MASSA OTOT */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div>
              <div className="inline-block px-2.5 py-0.5 bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] border border-[#E4E8EF] dark:border-[#3B82F6]/35 text-xs font-semibold rounded-md mb-2">
                {t('onboarding.step1GoalBadge', 'Langkah 1: Fokus Membangun Massa Otot')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                {t('onboarding.step1GoalTitle', 'Membangun Massa Otot (Muscle Growth & Hypertrophy)')}
              </h2>
              <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mt-1">
                {t('onboarding.step1GoalSubtitle', 'Konsultasi & audit personalisasi StartSehat secara khusus mengkalibrasi progressive overload, split sesi mingguan, dan strategi hipertrofi Anda.')}
              </p>
            </div>

            {/* Single Focused Goal Card */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#EAF1FB]/60 dark:bg-gradient-to-br dark:from-[#163063]/75 dark:to-[#0F1F40] border-2 border-[#315B96] dark:border-[#3B82F6] shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#315B96] dark:bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Dumbbell className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-base sm:text-lg text-[#202938] dark:text-[#F8FAFC] block">
                      {t('onboarding.step1FocusSelected', 'Fokus Terpilih: Membangun Massa Otot (Muscle Growth & Hypertrophy)')}
                    </span>
                    <span className="text-xs text-[#315B96] dark:text-[#60A5FA] font-semibold">
                      {language === 'en' ? 'Hypertrophy & Strength Stimulus' : 'Stimulus Hipertrofi & Kekuatan Terstruktur'}
                    </span>
                  </div>
                </div>
                <div className="p-1 rounded-full bg-[#315B96] dark:bg-[#2563EB] text-white shrink-0 mt-0.5">
                  <Check className="w-4 h-4" />
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#687386] dark:text-[#CBD5E1] leading-relaxed">
                {t('onboarding.step1FocusDesc', 'Pendekatan ilmiah terstruktur untuk memicu sintesis protein otot, membentuk massa otot tanpa lemak (lean mass), dan meningkatkan kekuatan fungsional dengan proteksi biomekanika sendi.')}
              </p>

              {/* 3 Pillars (Clean Hairline Columns) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#315B96]/20 dark:border-[#3B82F6]/25">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    <CheckCircle className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                    <span>{language === 'en' ? 'Verified Equipment' : 'Alat Nyata'}</span>
                  </div>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                    {t('onboarding.step1Pillar1', 'Presisi Peralatan Nyata (Beban Tubuh, Dumbbell, atau Gym Lengkap)')}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{language === 'en' ? 'Joint Safeguards' : 'Proteksi Sendi'}</span>
                  </div>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                    {t('onboarding.step1Pillar2', 'Proteksi Sendi & Biomekanika Tanpa Risiko Cedera')}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>{language === 'en' ? 'AI Strategy Match' : 'Strategi AI'}</span>
                  </div>
                  <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                    {t('onboarding.step1Pillar3', 'Kalibrasi Strategi AI (Bulking, Lean Gain, atau Body Recomposition)')}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] flex items-start gap-2.5 text-xs text-[#687386] dark:text-[#B0C0D8]">
              <Info className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
              <span>
                {t('onboarding.step1Notice', 'Seluruh 5 langkah konsultasi berikutnya akan digunakan untuk menentukan strategi pertumbuhan otot (Bulking, Lean Gain, atau Body Recomposition) dan split latihan yang paling optimal.')}
              </span>
            </div>
          </div>
        )}

        {/* STEP 2: PENGALAMAN & TINGKAT KEMAMPUAN */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div>
              <div className="inline-block px-2.5 py-0.5 bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] border border-[#E4E8EF] dark:border-[#3B82F6]/35 text-xs font-semibold rounded-md mb-2">
                {t('onboarding.step2LevelBadge', 'Step 2: Experience Level')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                {t('onboarding.step2Title', 'What is your current fitness experience?')}
              </h2>
              <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mt-1">
                {t('onboarding.step2Subtitle', 'Helps us calibrate starting volume, exercise difficulty, and recovery demands.')}
              </p>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: 'beginner',
                  title: t('onboarding.levelBeginner', 'Complete Beginner (First time / Long hiatus)'),
                  badge: t('onboarding.levelBeginnerBadge', 'Most Popular'),
                  desc: t('onboarding.levelBeginnerDesc', 'New to working out or on break >6 months. Needs joint-friendly foundational guidance.'),
                },
                {
                  id: 'intermediate',
                  title: t('onboarding.levelIntermediate', 'Intermediate (Familiar with basics / Re-entry)'),
                  badge: t('onboarding.levelIntermediateBadge', 'Understands Basics'),
                  desc: t('onboarding.levelIntermediateDesc', 'Comfortable with push-ups, squats, and bracing. Seeks disciplined structure.'),
                },
                {
                  id: 'advanced',
                  title: t('onboarding.levelAdvanced', 'Advanced (Consistently active >1 year)'),
                  badge: t('onboarding.levelAdvancedBadge', 'High Challenge'),
                  desc: t('onboarding.levelAdvancedDesc', 'Accustomed to high-intensity training and progressive overload.'),
                },
              ].map((item) => {
                const isSelected = level === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setLevel(item.id as FitnessLevel)}
                    className={`w-full p-4 rounded-xl text-left border transition-all flex items-start justify-between ${
                      isSelected
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm'
                        : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/40 hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC]">{item.title}</span>
                        <span className="text-xs font-medium text-[#315B96] dark:text-[#60A5FA]">
                          · {item.badge}
                        </span>
                      </div>
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">{item.desc}</p>
                    </div>
                    {isSelected && <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 ml-3 mt-1" />}
                  </button>
                );
              })}
            </div>

            {/* Sub-section: Lama Pengalaman Nyata & Konsistensi 4-8 Minggu Terakhir */}
            <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                  {t('onboarding.trainingExpTitle', 'Previous Training Background:')}
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { id: 'beginner_under_6m', label: t('onboarding.expUnder6m', '< 6 Months (Beginner)') },
                    { id: '6_to_12m', label: t('onboarding.exp6to12m', '6 – 12 Months') },
                    { id: '1_to_2y', label: t('onboarding.exp1to2y', '1 – 2 Years') },
                    { id: 'above_2y', label: t('onboarding.expAbove2y', '> 2 Years (Experienced)') },
                  ].map((exp) => (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => setTrainingExperience(exp.id as any)}
                      className={`p-3 rounded-lg border text-left transition ${
                        trainingExperience === exp.id
                          ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#315B96] dark:text-[#60A5FA] font-semibold'
                          : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#E2EAF6] dark:hover:bg-[#152340]'
                      }`}
                    >
                      <span className="block">{exp.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                  {t('onboarding.consistencyTitle', 'Recent Consistency (Past Month):')}
                </label>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {[
                    { id: 'rare_0_1', label: t('onboarding.consistencyRare', '0–1x/week (Rare / Irregular)') },
                    { id: 'moderate_2_3', label: t('onboarding.consistencyModerate', '2–3x/week (Moderate)') },
                    { id: 'consistent_4_plus', label: t('onboarding.consistencyConsistent', '4+x/week (Highly Active)') },
                  ].map((con) => (
                    <button
                      key={con.id}
                      type="button"
                      onClick={() => setRecentConsistency(con.id as any)}
                      className={`p-3 rounded-lg border text-left transition ${
                        recentConsistency === con.id
                          ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#315B96] dark:text-[#60A5FA] font-semibold'
                          : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#E2EAF6] dark:hover:bg-[#152340]'
                      }`}
                    >
                      <span className="block leading-tight">{con.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] text-xs text-[#687386] dark:text-[#B0C0D8]">
                <strong>{language === 'en' ? 'Independent Evaluation Principle:' : 'Prinsip Penilaian Independen:'}</strong> {language === 'en' ? 'Years of general experience do not automatically make every movement advanced. Push-ups, pull-ups, squats, and dumbbell loads are assessed separately based on verified baselines.' : 'Pengalaman bertahun-tahun tidak otomatis membuat seluruh gerakan diset ke tingkat lanjutan. Kemampuan push-up, pull-up, squat, dan beban dumbbell dinilai secara terpisah berdasarkan hasil aktual dan riwayat terverifikasi.'}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: PERALATAN NYATA (STRICT EQUIPMENT REQUIREMENTS) */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div>
              <div className="inline-block px-2.5 py-0.5 bg-[#EAF1FB] dark:bg-[#163063]/80 text-[#315B96] dark:text-[#60A5FA] border border-[#E4E8EF] dark:border-[#3B82F6]/30 text-xs font-semibold rounded-md mb-2">
                {t('onboarding.step3Badge', 'Step 3: Real Equipment')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                {t('onboarding.step3Title', 'What equipment do you actually have access to?')}
              </h2>
              <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mt-1">
                {t('onboarding.step3Subtitle', 'StartSehat enforces strict verification: exercises requiring tools are only recommended if verified present.')}
              </p>
            </div>

            {/* Main Environment Preference */}
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'bodyweight_only',
                  title: t('onboarding.bodyweightOnlyTitle', 'No Equipment (Bodyweight Only)'),
                  desc: t('onboarding.bodyweightOnlyDesc', 'Rely purely on your own bodyweight on a flat floor or mat.'),
                },
                {
                  id: 'full_gym',
                  title: t('onboarding.fullGymTitle', 'Full Gym Access'),
                  desc: t('onboarding.fullGymDesc', 'Access to a fitness center with benches, barbells, cables, and machines.'),
                },
              ].map((item) => {
                const isSelected = mainEquipmentChoice === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'bodyweight_only') {
                        handleSelectBodyweight();
                      } else {
                        handleSelectGym();
                      }
                    }}
                    className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm dark:shadow-[0_4px_16px_-4px_rgba(37,99,235,0.3)]'
                        : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC]">{item.title}</span>
                        {isSelected && <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />}
                      </div>
                      <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Equipment Validation Error Banner */}
            {equipmentValidationError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{equipmentValidationError}</span>
              </div>
            )}

            {/* Granular Verified Equipment Checklist */}
            {mainEquipmentChoice === 'bodyweight_only' && (
              <div className="p-5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] uppercase tracking-wide">
                    {t('onboarding.checklistTitle', 'VERIFY THE EQUIPMENT YOU ACTUALLY OWN (CHECKLIST):')}
                  </h4>
                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-0.5">
                    {t('onboarding.checklistSubtitle', 'Only check tools that are genuinely ready and safe to use. Never check unverified household furniture.')}
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2.5 p-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50">
                    <input
                      type="checkbox"
                      checked={hasDumbbells}
                      onChange={(e) => setHasDumbbells(e.target.checked)}
                      className="w-4 h-4 text-[#315B96] rounded accent-[#315B96]"
                    />
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                      {t('equipment.dumbbellsPair', 'A Pair of Dumbbells')}
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50">
                    <input
                      type="checkbox"
                      checked={hasBench}
                      onChange={(e) => setHasBench(e.target.checked)}
                      className="w-4 h-4 text-[#315B96] rounded accent-[#315B96]"
                    />
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                      {t('equipment.benchTitle', 'Flat Workout Bench')}
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50">
                    <input
                      type="checkbox"
                      checked={hasPullUpBarAccess}
                      onChange={(e) => setHasPullUpBarAccess(e.target.checked)}
                      className="w-4 h-4 text-[#315B96] rounded accent-[#315B96]"
                    />
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                      {t('equipment.pullupBarTitle', 'Sturdy Pull-Up Bar')}
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50">
                    <input
                      type="checkbox"
                      checked={hasResistanceBands}
                      onChange={(e) => setHasResistanceBands(e.target.checked)}
                      className="w-4 h-4 text-[#315B96] rounded accent-[#315B96]"
                    />
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                      {t('equipment.resistanceBandsTitle', 'Resistance Bands')}
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50">
                    <input
                      type="checkbox"
                      checked={hasMat}
                      onChange={(e) => setHasMat(e.target.checked)}
                      className="w-4 h-4 text-[#315B96] rounded accent-[#315B96]"
                    />
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                      {t('equipment.matTitle', 'Exercise / Yoga Mat')}
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] cursor-pointer hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50">
                    <input
                      type="checkbox"
                      checked={hasBarbell}
                      onChange={(e) => setHasBarbell(e.target.checked)}
                      className="w-4 h-4 text-[#315B96] rounded accent-[#315B96]"
                    />
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                      {t('equipment.barbellTitle', 'Barbell & Weight Plates')}
                    </span>
                  </label>
                </div>

                {/* Granular Dumbbell Configuration (Only shown when hasDumbbells is checked) */}
                {hasDumbbells && (
                  <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#111D35] border border-[#315B96]/30 dark:border-[#3B82F6]/35 shadow-xs space-y-4 transition-all">
                    <div className="flex items-start gap-2.5">
                      <div className="p-2 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5">
                        <Dumbbell className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC]">
                          {t('onboarding.dbSpecsTitle', 'Dumbbell Specifications')}
                        </h4>
                        <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-0.5">
                          {t('onboarding.dbSpecsSubtitle', 'StartSehat will calibrate exercise selection, reps, tempo, and load recommendations based on the dumbbells you actually own.')}
                        </p>
                      </div>
                    </div>

                    {/* 2. PILIH JENIS DUMBBELL */}
                    <div className="space-y-2 pt-1 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                      <label className="block text-xs font-bold text-[#202938] dark:text-[#F8FAFC]">
                        {t('onboarding.dbTypeQuestion', 'Jenis dumbbell apa yang Anda miliki?')}
                      </label>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDumbbellType('fixed');
                            setDumbbellValidationError(null);
                          }}
                          className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                            dumbbellType === 'fixed'
                              ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-xs'
                              : 'bg-[#F5F7FA] dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#687386] dark:text-[#8FA2BE] hover:bg-white dark:hover:bg-[#152340]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-xs text-[#202938] dark:text-[#F8FAFC]">
                                {t('onboarding.dbFixedTitle', 'Fixed / Non-Adjustable')}
                              </span>
                              {dumbbellType === 'fixed' && (
                                <CheckCircle className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                              )}
                            </div>
                            <p className="text-xs leading-relaxed opacity-90">
                              {t('onboarding.dbFixedDesc', 'Berat dumbbell tetap dan tidak dapat diubah (contoh: dumbbell cor/karet).')}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDumbbellType('adjustable');
                            setDumbbellValidationError(null);
                          }}
                          className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                            dumbbellType === 'adjustable'
                              ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-xs'
                              : 'bg-[#F5F7FA] dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#687386] dark:text-[#8FA2BE] hover:bg-white dark:hover:bg-[#152340]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-xs text-[#202938] dark:text-[#F8FAFC]">
                                {t('onboarding.dbAdjustableTitle', 'Adjustable')}
                              </span>
                              {dumbbellType === 'adjustable' && (
                                <CheckCircle className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                              )}
                            </div>
                            <p className="text-xs leading-relaxed opacity-90">
                              {t('onboarding.dbAdjustableDesc', 'Berat dumbbell dapat diubah dengan menambah atau mengurangi plat beban.')}
                            </p>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* 3. INPUT FIXED / NON-ADJUSTABLE */}
                    {dumbbellType === 'fixed' && (
                      <div className="space-y-3 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                          <input
                            type="checkbox"
                            checked={hasDifferentDumbbellWeights}
                            onChange={(e) => {
                              setHasDifferentDumbbellWeights(e.target.checked);
                              setDumbbellValidationError(null);
                            }}
                            className="w-3.5 h-3.5 rounded text-[#315B96] accent-[#315B96]"
                          />
                          <span>{t('onboarding.dbDiffWeights', 'Dumbbell kiri dan kanan memiliki berat berbeda')}</span>
                        </label>

                        {!hasDifferentDumbbellWeights ? (
                          <div>
                            <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                              {t('onboarding.dbSingleWeight', 'Berat Satu Dumbbell (kg)')}
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                step="any"
                                value={dumbbellFixedWeightKg}
                                onChange={(e) => {
                                  setDumbbellFixedWeightKg(e.target.value);
                                  setDumbbellValidationError(null);
                                }}
                                placeholder={language === 'en' ? 'Weight in kg' : 'Berat dumbbell (kg)'}
                                className="w-full px-3 py-2 pr-10 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                              />
                              <span className="absolute right-3 top-2 text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                                kg
                              </span>
                            </div>
                            <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-1.5 flex items-start gap-1">
                              <span>
                                {language === 'en' ? (
                                  <>Enter the weight for <strong>one dumbbell</strong>, not the combined pair. E.g. if each dumbbell weighs 10 kg, enter <strong>10 kg</strong>.</>
                                ) : (
                                  <>Masukkan berat untuk <strong>satu dumbbell</strong>, bukan total sepasang. Contoh: jika masing-masing dumbbell berbobot 10 kg, isi <strong>10 kg</strong>.</>
                                )}
                              </span>
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                  {t('onboarding.dbLeftWeight', 'Berat Dumbbell Kiri (kg)')}
                                </label>
                                <div className="relative">
                                  <input
                                    type="number"
                                    min={0.5}
                                    step={0.5}
                                    value={dumbbellLeftWeightKg}
                                    onChange={(e) => {
                                      setDumbbellLeftWeightKg(e.target.value);
                                      setDumbbellValidationError(null);
                                    }}
                                    placeholder="10"
                                    className="w-full px-3 py-2 pr-10 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                                  />
                                  <span className="absolute right-3 top-2 text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                                    kg
                                  </span>
                                </div>
                              </div>

                              <div>
                                <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                                  {t('onboarding.dbRightWeight', 'Berat Dumbbell Kanan (kg)')}
                                </label>
                                <div className="relative">
                                  <input
                                    type="number"
                                    min={0.5}
                                    step={0.5}
                                    value={dumbbellRightWeightKg}
                                    onChange={(e) => {
                                      setDumbbellRightWeightKg(e.target.value);
                                      setDumbbellValidationError(null);
                                    }}
                                    placeholder="10"
                                    className="w-full px-3 py-2 pr-10 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                                  />
                                  <span className="absolute right-3 top-2 text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                                    kg
                                  </span>
                                </div>
                              </div>
                            </div>
                            <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                              {t('onboarding.dbAsymmetricInfo', 'Masukkan berat masing-masing dumbbell kiri dan kanan dalam kg (angka positif).')}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* 4. INPUT ADJUSTABLE */}
                    {dumbbellType === 'adjustable' && (
                      <div className="space-y-3 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                              {t('onboarding.dbMinWeight', 'Berat Minimum per Dumbbell (kg) *')}
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                min={0.5}
                                step={0.5}
                                value={dumbbellMinWeightKg}
                                onChange={(e) => {
                                  setDumbbellMinWeightKg(e.target.value);
                                  setDumbbellValidationError(null);
                                }}
                                placeholder={language === 'en' ? 'e.g. 2' : 'Contoh: 2'}
                                className="w-full px-3 py-2 pr-10 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                              />
                              <span className="absolute right-3 top-2 text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                                kg
                              </span>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                              {t('onboarding.dbMaxWeight', 'Berat Maksimum per Dumbbell (kg) *')}
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                min={0.5}
                                step={0.5}
                                value={dumbbellMaxWeightKg}
                                onChange={(e) => {
                                  setDumbbellMaxWeightKg(e.target.value);
                                  setDumbbellValidationError(null);
                                }}
                                placeholder={language === 'en' ? 'e.g. 20' : 'Contoh: 20'}
                                className="w-full px-3 py-2 pr-10 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                              />
                              <span className="absolute right-3 top-2 text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                                kg
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                          {language === 'en' ? (
                            <>The range applies to <strong>one dumbbell</strong>, not the pair combined (e.g. Minimum 2 kg, Maximum 20 kg).</>
                          ) : (
                            <>Rentang tersebut berlaku untuk <strong>satu dumbbell</strong>, bukan gabungan keduanya (Contoh: Minimum 2 kg, Maksimum 20 kg).</>
                          )}
                        </p>

                        <div>
                          <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                            {t('onboarding.dbStepWeight', 'Kenaikan beban per langkah (kg)')} <span className="font-normal text-[#687386] dark:text-[#8FA2BE]">({t('common.optional', 'Opsional')})</span>
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min={0.25}
                              step={0.25}
                              value={dumbbellWeightStepKg}
                              onChange={(e) => {
                                setDumbbellWeightStepKg(e.target.value);
                                setDumbbellValidationError(null);
                              }}
                              placeholder={language === 'en' ? 'e.g. 1, 2, or 2.5 kg' : 'Misal: 1, 2, atau 2.5 kg'}
                              className="w-full px-3 py-2 pr-10 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                            />
                            <span className="absolute right-3 top-2 text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                              kg
                            </span>
                          </div>
                          <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-1">
                            {t('onboarding.dbStepNote', 'Opsional: Digunakan untuk memberikan rekomendasi kenaikan plat beban yang lebih presisi sesuai set dumbbell Anda.')}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* VALIDATION ERROR BANNER */}
                    {dumbbellValidationError && (
                      <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{dumbbellValidationError}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Anti-furniture safety guarantee */}
                <div className="p-3 rounded-lg bg-white dark:bg-[#152340] border border-[#E4E8EF] dark:border-[#24385E] text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                  {language === 'en' ? (
                    <><strong>StartSehat Safety Principle:</strong> We never substitute missing equipment with unverified chairs, tables, or door frames. If equipment is unavailable, exercises are replaced with official floor/mat variations.</>
                  ) : (
                    <><strong>Prinsip Keamanan StartSehat:</strong> Kami tidak pernah mengganti alat yang belum Anda centang dengan kursi, meja, atau kusen pintu rumah yang tidak terverifikasi. Jika alat tidak tersedia, gerakan akan diganti dengan variasi lantai/matras berstandar resmi.</>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: FREKUENSI & DURASI */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <div>
              <div className="inline-block px-2.5 py-0.5 bg-[#EAF1FB] dark:bg-[#163063]/80 text-[#315B96] dark:text-[#60A5FA] border border-[#E4E8EF] dark:border-[#3B82F6]/30 text-xs font-semibold rounded-md mb-2">
                {t('onboarding.step4Badge', 'Step 4: Time Commitment')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                {t('onboarding.step4Title', 'How many days & time are realistic for you?')}
              </h2>
              <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mt-1">
                {t('onboarding.step4Subtitle', 'The best schedule is the one you can stick to consistently week after week.')}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] mb-2.5 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                <span>{t('onboarding.daysPerWeek', 'Training Frequency per Week')}</span>
              </label>
              <div className="grid grid-cols-4 gap-2.5">
                {[2, 3, 4, 5].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDaysPerWeek(days)}
                    className={`py-3 px-2 rounded-xl border text-center transition font-display ${
                      daysPerWeek === days
                        ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white font-bold border-[#315B96] dark:border-[#3B82F6] shadow-sm'
                        : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                    }`}
                  >
                    <span className="text-sm font-semibold tabular-nums block">{days} {t('common.days', 'Days')}</span>
                    <span className="text-xs block opacity-85">
                      {days === 3 ? t('onboarding.recommended', 'Recommended') : days === 2 ? t('onboarding.minimal', 'Minimal') : t('onboarding.intensive', 'Intensive')}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] mb-2.5 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                <span>{t('onboarding.sessionDuration', 'Average Session Duration')}</span>
              </label>
              <div className="space-y-2">
                {[
                  {
                    id: '20_30_min',
                    title: t('onboarding.dur2030Title', '20 - 30 Minutes (Express & Efficient)'),
                    desc: t('onboarding.dur2030Desc', 'Quick and easy to fit into busy daily schedules.'),
                  },
                  {
                    id: '30_45_min',
                    title: t('onboarding.dur3045Title', '30 - 45 Minutes (Optimal Standard)'),
                    desc: t('onboarding.dur3045Desc', 'The ideal sweet spot covering warm-up, core training, and cool-down.'),
                  },
                  {
                    id: '45_60_min',
                    title: t('onboarding.dur4560Title', '45 - 60 Minutes (Comprehensive & Detailed)'),
                    desc: t('onboarding.dur4560Desc', 'Extra time for exercise variations and supplementary sets.'),
                  },
                ].map((dur) => {
                  const isSelected = preferredDuration === dur.id;
                  return (
                    <button
                      key={dur.id}
                      type="button"
                      onClick={() => setPreferredDuration(dur.id as WorkoutDuration)}
                      className={`w-full p-3.5 rounded-xl border text-left transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm'
                          : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC]">{dur.title}</p>
                        <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-0.5">{dur.desc}</p>
                      </div>
                      {isSelected && <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Tingkat Aktivitas Harian di Luar Latihan */}
            <div className="pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
              <label className="block text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] mb-2 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                <span>{language === "en" ? "Daily Lifestyle Activity Level (Outside Workouts)" : "Tingkat Aktivitas Harian di Luar Latihan (Gaya Hidup & NEAT)"}</span>
              </label>
              <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mb-3">
                {language === "en"
                  ? "Calibrates your baseline energy expenditure (BMR & TDEE) alongside your workout frequency."
                  : "Mengkalibrasi pengeluaran energi harian (BMR & TDEE) bersama frekuensi latihan Anda."}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {(Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).slice(0, 4).map((lvlKey) => {
                  const isSel = activityLevel === lvlKey;
                  const item = ACTIVITY_MULTIPLIERS[lvlKey];
                  return (
                    <button
                      key={lvlKey}
                      type="button"
                      onClick={() => setActivityLevel(lvlKey)}
                      className={`p-3.5 rounded-xl border text-left transition flex items-start justify-between ${
                        isSel
                          ? "bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm ring-1 ring-[#315B96] dark:ring-[#3B82F6]"
                          : "bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]"
                      }`}
                    >
                      <div className="space-y-1 pr-2">
                        <div className="flex items-center gap-1.5 font-semibold text-xs text-[#202938] dark:text-[#F8FAFC]">
                          <span>{language === "en" ? item.labelEn.split("(")[0] : item.labelId.split("(")[0]}</span>
                          <span className="text-xs text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                            · ×{item.multiplier}
                          </span>
                        </div>
                        <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                          {language === "en" ? item.descEn : item.descId}
                        </p>
                      </div>
                      {isSel && <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: FORMULIR KELUHAN FISIK & SENDI LENGKAP */}
        {currentStep === 5 && (
          <div className="space-y-6">
            <div>
              <div className="inline-block px-2.5 py-0.5 bg-[#EAF1FB] dark:bg-[#163063]/80 text-[#315B96] dark:text-[#60A5FA] border border-[#E4E8EF] dark:border-[#3B82F6]/30 text-xs font-semibold rounded-md mb-2">
                {t('onboarding.step5Badge', 'Step 5: Joint Safety & Limitations')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                {t('onboarding.step5Title', 'Do you have any joint sensitivities or complaints?')}
              </h2>
              <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mt-1">
                {t('onboarding.step5Subtitle', 'StartSehat maps anatomical locations to block contraindicated movements and provide joint-friendly variations.')}
              </p>
            </div>

            {/* Option A: No complaints */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setHasNoComplaints(true);
                  setComplaints([]);
                  setShowAddComplaintForm(false);
                }}
                className={`w-full p-4 rounded-xl text-left border transition-all flex items-start justify-between ${
                  hasNoComplaints && complaints.length === 0
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm'
                    : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                }`}
              >
                <div>
                  <span className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                    {t('onboarding.noComplaintsTitle', 'Healthy & Prime (No Joint Complaints)')}
                  </span>
                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                    {t('onboarding.noComplaintsDesc', 'All joints, knees, shoulders, and spine are healthy and ready for standard exercise variations.')}
                  </p>
                </div>
                {hasNoComplaints && complaints.length === 0 && (
                  <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 ml-3 mt-1" />
                )}
              </button>

              {/* Option B: Has complaints */}
              <button
                type="button"
                onClick={() => {
                  setHasNoComplaints(false);
                  if (complaints.length === 0) {
                    setShowAddComplaintForm(true);
                  }
                }}
                className={`w-full p-4 rounded-xl text-left border transition-all flex items-start justify-between ${
                  !hasNoComplaints || complaints.length > 0
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm'
                    : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                }`}
              >
                <div>
                  <span className="font-semibold text-sm text-[#202938] dark:text-[#F8FAFC] block mb-0.5">
                    {t('onboarding.hasComplaintsTitle', 'I Have Joint Sensitivities or Specific Physical Complaints')}
                  </span>
                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                    {t('onboarding.hasComplaintsDesc', 'Select specific locations (e.g. knees, lower back, wrists, shoulders) so the engine automatically swaps risky movements.')}
                  </p>
                </div>
                {(!hasNoComplaints || complaints.length > 0) && (
                  <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 ml-3 mt-1" />
                )}
              </button>
            </div>

            {/* List of active complaints */}
            {(!hasNoComplaints || complaints.length > 0) && (
              <div className="space-y-4 pt-2">
                {complaints.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#315B96] dark:text-[#60A5FA]">
                        {t('onboarding.recordedComplaints', `Recorded Complaints (${complaints.length}):`, { count: complaints.length })}
                      </span>
                      {!showAddComplaintForm && (
                        <button
                          type="button"
                          onClick={() => setShowAddComplaintForm(true)}
                          className="text-xs text-[#315B96] dark:text-[#60A5FA] font-semibold hover:underline flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t('onboarding.addAnotherLocation', 'Add Another Location')}</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {complaints.map((c, idx) => {
                        const opt = BODY_LOCATION_OPTIONS.find((b) => b.id === c.location);
                        const locName = c.location === 'lainnya' ? c.customLocationName : t('complaint.loc.' + c.location, opt?.label || '');
                        return (
                          <div
                            key={idx}
                            className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-[#202938] dark:text-[#F8FAFC]">
                                  {locName}
                                </span>
                                <span
                                  className={`text-xs font-semibold ${
                                    c.severityLevel === 'berat'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : c.severityLevel === 'sedang'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-[#315B96] dark:text-[#60A5FA]'
                                  }`}
                                >
                                  · {t('common.level', 'Level')}: {c.severityLevel === 'berat' ? t('onboarding.severitySevereShort', 'SEVERE') : c.severityLevel === 'sedang' ? t('onboarding.severityModerateShort', 'MODERATE') : t('onboarding.severityMildShort', 'MILD')}
                                </span>
                                <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                                  ({c.side === 'kedua_sisi' ? t('onboarding.bothSides', 'Both Sides') : c.side === 'kiri' ? t('onboarding.leftSide', 'Left Side') : c.side === 'kanan' ? t('onboarding.rightSide', 'Right Side') : t('onboarding.midArea', 'Center Spine')})
                                </span>
                              </div>
                              <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                                {c.complaintType === 'nyeri' ? t('onboarding.typePain', 'Pain under load') : c.complaintType === 'kaku_terbatas' ? t('onboarding.typeStiff', 'Stiff / limited mobility') : t('onboarding.typeInjuryHistory', 'Injury history')} • {t('common.status', 'Status')}: {c.recoveryStatus}
                                {c.triggerMovement && ` • ${t('onboarding.trigger', 'Trigger')}: "${c.triggerMovement}"`}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveComplaint(idx)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                              title={t('common.delete', 'Delete complaint')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Complaint Entry Sub-Form */}
                {(showAddComplaintForm || complaints.length === 0) && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111D35] border-2 border-dashed border-[#315B96]/40 dark:border-[#3B82F6]/40 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#315B96] dark:text-[#60A5FA]">
                        {t('onboarding.addComplaintFormTitle', 'Add Joint Complaint Form')}
                      </span>
                      {complaints.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAddComplaintForm(false)}
                          className="text-xs text-[#687386] dark:text-[#8FA2BE] hover:underline"
                        >
                          {t('common.cancel', 'Cancel')}
                        </button>
                      )}
                    </div>

                    {/* Location Select Grid */}
                    <div>
                      <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-2">
                        {t('onboarding.selectLocationTitle', 'Select Joint / Body Area:')}
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                        {BODY_LOCATION_OPTIONS.map((item) => {
                          const isSelected = draftLocation === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setDraftLocation(item.id)}
                              className={`p-2.5 rounded-lg border text-left transition ${
                                isSelected
                                  ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white font-semibold border-[#315B96] dark:border-[#3B82F6]'
                                  : 'bg-[#F5F7FA] dark:bg-[#0B1426] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#223457] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 dark:hover:bg-[#152340]'
                              }`}
                            >
                              <span className="block truncate font-medium text-xs">{t('complaint.loc.' + item.id, item.label)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {draftLocation === 'lainnya' && (
                      <div>
                        <label className="block text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] mb-1">
                          {t('onboarding.customLocationLabel', 'Specific Body Part / Joint Name:')}
                        </label>
                        <input
                          type="text"
                          value={draftCustomLocation}
                          onChange={(e) => setDraftCustomLocation(e.target.value)}
                          placeholder={language === 'en' ? 'e.g. Tailbone, right shoulder blade, calf muscle' : 'Misal: Tulang ekor, belikat kanan, otot betis'}
                          className="w-full px-3 py-2 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                        />
                      </div>
                    )}

                    {/* Side & Severity & Type */}
                    <div className="grid sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-[#687386] dark:text-[#8FA2BE] mb-1">
                          {t('onboarding.sideLabel', 'Body Side:')}
                        </label>
                        <select
                          value={draftSide}
                          onChange={(e) => setDraftSide(e.target.value as BodySide)}
                          className="w-full px-2.5 py-2 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                        >
                          <option value="kedua_sisi">{t('onboarding.bothSides', 'Both Sides')}</option>
                          <option value="kiri">{t('onboarding.leftSideOnly', 'Left Side Only')}</option>
                          <option value="kanan">{t('onboarding.rightSideOnly', 'Right Side Only')}</option>
                          <option value="tengah">{t('onboarding.midAreaOnly', 'Center (Back / Neck)')}</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-[#687386] dark:text-[#8FA2BE] mb-1">
                          {t('onboarding.severityLabel', 'Severity Level:')}
                        </label>
                        <select
                          value={draftSeverity}
                          onChange={(e) => setDraftSeverity(e.target.value as ComplaintSeverity)}
                          className="w-full px-2.5 py-2 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                        >
                          <option value="ringan">{t('onboarding.severityMildOption', 'Mild (Occasional discomfort)')}</option>
                          <option value="sedang">{t('onboarding.severityModerateOption', 'Moderate (Felt under load or specific angles)')}</option>
                          <option value="berat">{t('onboarding.severitySevereOption', 'Severe (Sharp pain / significant restriction)')}</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-[#687386] dark:text-[#8FA2BE] mb-1">
                          {t('onboarding.typeLabel', 'Complaint Type:')}
                        </label>
                        <select
                          value={draftType}
                          onChange={(e) => setDraftType(e.target.value as ComplaintType)}
                          className="w-full px-2.5 py-2 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC]"
                        >
                          <option value="nyeri">{t('onboarding.typePainOption', 'Pain Under Load')}</option>
                          <option value="kaku_terbatas">{t('onboarding.typeStiffOption', 'Stiffness & Limited Range of Motion')}</option>
                          <option value="riwayat_cedera">{t('onboarding.typeInjuryOption', 'Past Injury History')}</option>
                          <option value="kondisi_lain">{t('onboarding.typeOtherOption', 'Other Condition / Recovery')}</option>
                        </select>
                      </div>
                    </div>

                    {/* Optional trigger input */}
                    <div>
                      <label className="block text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] mb-1">
                        {t('onboarding.triggerLabel', 'Trigger Movement or Position (Optional):')}
                      </label>
                      <input
                        type="text"
                        value={draftTrigger}
                        onChange={(e) => setDraftTrigger(e.target.value)}
                        placeholder={language === 'en' ? 'e.g. During push-up on palms, during deep squat' : 'Misal: Saat push-up telapak tangan di lantai, saat squat jongkok dalam'}
                        className="w-full px-3 py-2 bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                      />
                    </div>

                    {/* Medical caution banner if berat */}
                    {draftSeverity === 'berat' && (
                      <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          {language === 'en' ? (
                            <><strong>Medical Caution:</strong> For severe complaints, StartSehat will restrict movements in this area. Please consult your physician or physical therapist first.</>
                          ) : (
                            <><strong>Perhatian Medis:</strong> Untuk keluhan tingkat berat, StartSehat akan membatasi gerakan pada area ini. Harap konsultasikan terlebih dahulu dengan dokter atau fisioterapis Anda.</>
                          )}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleAddComplaint}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-xs flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t('onboarding.saveComplaintBtn', 'Save & Register This Area')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 6: DUA JALUR PENGISIAN DATA DIRI (GRATIS VS PREMIUM) */}
        {currentStep === 6 && (
          <div className="space-y-6">
            <div>
              <div className="inline-block px-2.5 py-0.5 bg-[#EAF1FB] dark:bg-[#163063]/80 text-[#315B96] dark:text-[#60A5FA] border border-[#E4E8EF] dark:border-[#3B82F6]/30 text-xs font-semibold rounded-md mb-2">
                {t('onboarding.step6Badge', 'Step 6: Body Profile')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                {t('onboarding.step6Title', 'Choose Your Body Analysis Track')}
              </h2>
              <p className="text-sm text-[#687386] dark:text-[#B0C0D8] mt-1">
                {t('onboarding.step6Subtitle', 'Choose whether you want free standard BMI or unlock Premium In-Depth Body Analysis.')}
              </p>
            </div>

            {/* Dua Pilihan Jalur Jelas (BAGIAN 1) */}
            <div className="grid sm:grid-cols-2 gap-3.5">
              {/* JALUR A: DATA DASAR — GRATIS */}
              <button
                type="button"
                onClick={() => setBodyCompTrack('standard_free')}
                className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between ${
                  bodyCompTrack === 'standard_free'
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-sm ring-1 ring-[#315B96] dark:ring-[#3B82F6]'
                    : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 dark:hover:bg-[#152340]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {t('onboarding.freeBadge', 'FREE (STANDARD)')}
                    </span>
                    {bodyCompTrack === 'standard_free' && (
                      <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-[#202938] dark:text-[#F8FAFC] mb-1">
                    {t('onboarding.freeTrackTitle', 'Basic Data Track')}
                  </h3>
                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                    {t('onboarding.freeTrackDesc', 'Quick setup without measuring tape. Enter height, weight, and age for baseline BMI calculation and workout plan matching.')}
                  </p>
                </div>
              </button>

              {/* JALUR B: ANALISIS TUBUH MENDALAM — PREMIUM */}
              <button
                type="button"
                onClick={() => {
                  if (isPremiumUnlockedState) {
                    setBodyCompTrack('premium_deep_analysis');
                  } else {
                    setUpgradeFeatureFocus('Analisis Tubuh Mendalam');
                    setIsUpgradeModalOpen(true);
                  }
                }}
                className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between relative overflow-hidden ${
                  bodyCompTrack === 'premium_deep_analysis'
                    ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border-amber-500/60 dark:border-[#F5C451] text-[#202938] dark:text-[#F8FAFC] shadow-sm ring-1 ring-amber-500 dark:ring-[#F5C451]'
                    : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-amber-500/40 dark:hover:border-[#F5C451]/45 dark:hover:bg-[#152340]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      {isPremiumUnlockedState ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          <span>PREMIUM (AKTIF)</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>PREMIUM (TERKUNCI)</span>
                        </>
                      )}
                    </span>
                    {bodyCompTrack === 'premium_deep_analysis' && (
                      <CheckCircle className="w-4 h-4 text-amber-500" />
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-[#202938] dark:text-[#F8FAFC] mb-1">
                    {t('onboarding.premiumTrackTitle', 'In-Depth Body Analysis')}
                  </h3>
                  <span className="text-xs font-medium text-[#315B96] dark:text-[#60A5FA] block mb-1">
                    {t('onboarding.premiumTrackSubtitle', 'Beyond standard BMI. Understand your actual body composition.')}
                  </span>
                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed line-clamp-2">
                    {t('onboarding.premiumTrackDesc', 'Get a comprehensive picture with body composition estimates, anthropometric measurements, and physical tracking.')}
                  </p>
                </div>
              </button>
            </div>

            {/* Tampilan Penjelasan & 7 Manfaat Premium (BAGIAN 1B) */}
            {bodyCompTrack === 'premium_deep_analysis' && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[#F5F7FA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-amber-500/30 dark:border-[#F5C451]/30 space-y-3.5 text-xs animate-fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span className="font-bold text-[#202938] dark:text-[#F8FAFC]">
                      {t('onboarding.premiumBenefitsTitle', '7 In-Depth Body Analysis Benefits (StartSehat Premium):')}
                    </span>
                  </div>
                  <span className="text-xs text-[#315B96] dark:text-[#60A5FA] font-medium">
                    {t('onboarding.openTestingMode', 'Open Testing Mode')}
                  </span>
                </div>

                <ol className="grid sm:grid-cols-2 gap-2 text-xs text-[#202938] dark:text-[#F8FAFC] list-decimal pl-4 leading-relaxed">
                  <li>{t('onboarding.benefit1', 'Estimasi persentase lemak tubuh menggunakan metode yang sesuai.')}</li>
                  <li>{t('onboarding.benefit2', 'Perkiraan massa lemak dan massa bebas lemak jika datanya memadai.')}</li>
                  <li>{t('onboarding.benefit3', 'Analisis lingkar dan proporsi tubuh.')}</li>
                  <li>{t('onboarding.benefit4', 'Pemantauan perubahan ukuran tubuh dari waktu ke waktu.')}</li>
                  <li>{t('onboarding.benefit5', 'Grafik perkembangan berat badan dan metrik komposisi tubuh yang tersedia.')}</li>
                  <li>{t('onboarding.benefit6', 'Wawasan fitness berdasarkan tujuan dan hasil pengukuran.')}</li>
                  <li className="sm:col-span-2">{t('onboarding.benefit7', 'Pilihan metode pengukuran lanjutan untuk pengguna yang memiliki peralatan yang sesuai.')}</li>
                </ol>

                <p className="text-xs text-[#687386] dark:text-[#8FA2BE] italic pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                  {t('onboarding.premiumMedicalNote', '*Note: We do not guarantee absolute clinical accuracy. Estimates are derived from validated anthropometric equations (U.S. Navy & Jackson-Pollock).')}
                </p>
              </div>
            )}

            {biometricsValidationError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{biometricsValidationError}</span>
              </div>
            )}

            {/* FORMULIR DATA BIOMETRIK DASAR (BERLAKU UNTUK KEDUA JALUR) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#315B96] dark:text-[#60A5FA] block">
                {t('onboarding.corePhysicalHeading', '1. Core Physical Data (Height, Weight, Age):')}
              </span>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    {t('onboarding.gender', 'Biological Sex')}
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setGender('male')}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition ${
                        gender === 'male'
                          ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white border-[#315B96] dark:border-[#3B82F6]'
                          : 'bg-white dark:bg-[#0B1426] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#223457] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                      }`}
                    >
                      {t('onboarding.male', 'Male')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGender('female')}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition ${
                        gender === 'female'
                          ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white border-[#315B96] dark:border-[#3B82F6]'
                          : 'bg-white dark:bg-[#0B1426] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#223457] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                      }`}
                    >
                      {t('onboarding.female', 'Female')}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    {t('onboarding.age', 'Age (Years)')} *
                  </label>
                  <input
                    type="number"
                    placeholder={t('common.agePlaceholder', 'Masukkan umur')}
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value);
                      setBiometricsValidationError(null);
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    {t('onboarding.height', 'Height (cm)')} *
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder={t('common.heightPlaceholder', 'Tinggi badan (cm)')}
                    value={heightCm}
                    onChange={(e) => {
                      setHeightCm(e.target.value);
                      setBiometricsValidationError(null);
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    {t('onboarding.weight', 'Current Weight (kg)')} *
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder={t('common.weightPlaceholder', 'Berat badan (kg)')}
                    value={weightKg}
                    onChange={(e) => {
                      setWeightKg(e.target.value);
                      setBiometricsValidationError(null);
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    {t('onboarding.targetWeight', 'Target Weight (kg)')} ({t('common.optional', 'Opsional')})
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder={t('common.targetWeightPlaceholder', 'Target berat badan (kg)')}
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                </div>
              </div>
            </div>

            {/* OPTIONAL COUNTRY OF ORIGIN & DIETARY PREFERENCES (NEVER AUTO-DETECTED) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#315B96] dark:text-[#60A5FA]">
                  <Globe className="w-4 h-4" />
                  <span>Country of Origin (for Dietary Preferences)</span>
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Halal-First Default' : 'Prioritas Halal Aktif'}</span>
                </span>
              </div>

              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                Your country of origin helps StartSehat recommend foods that match your local cuisine and dietary habits.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    Country of Origin (for Dietary Preferences) ({language === 'en' ? 'Optional' : 'Opsional'})
                  </label>
                  <CountrySelector
                    value={countryOfOrigin}
                    onChange={(code) => setCountryOfOrigin(code)}
                    language={language === 'en' ? 'en' : 'id'}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    {language === 'en' ? 'Food Budget Tier' : 'Preferensi Anggaran Pangan'}
                  </label>
                  <select
                    value={foodBudget}
                    onChange={(e) => setFoodBudget(e.target.value as FoodBudgetTier)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  >
                    <option value="economy">
                      {language === 'en' ? 'Economy (Budget Local Staples)' : 'Ekonomis (Bahan Lokal Hemat)'}
                    </option>
                    <option value="standard">
                      {language === 'en' ? 'Standard Balanced' : 'Standar Seimbang'}
                    </option>
                    <option value="flexible">
                      {language === 'en' ? 'Flexible (Wide Variety)' : 'Fleksibel (Variasi Lengkap)'}
                    </option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC] mb-1.5">
                    {language === 'en' ? 'Disliked Foods (comma-separated, optional)' : 'Makanan yang Tidak Disukai (pisahkan koma, opsional)'}
                  </label>
                  <input
                    type="text"
                    value={dislikedFoodsInput}
                    onChange={(e) => setDislikedFoodsInput(e.target.value)}
                    placeholder={language === 'en' ? 'e.g. fish, broccoli, oats' : 'Contoh: ikan, brokoli, oat'}
                    className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                  {language === 'en' ? 'Food Allergies / Intolerances (Optional)' : 'Alergi / Pantangan Bahan (Opsional)'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'dairy', labelId: 'Susu/Dairy', labelEn: 'Dairy' },
                      { id: 'egg', labelId: 'Telur', labelEn: 'Egg' },
                      { id: 'fish', labelId: 'Ikan', labelEn: 'Fish' },
                      { id: 'shellfish', labelId: 'Seafood Bercangkang', labelEn: 'Shellfish' },
                      { id: 'peanut', labelId: 'Kacang Tanah', labelEn: 'Peanut' },
                      { id: 'tree_nut', labelId: 'Kacang Pohon', labelEn: 'Tree Nuts' },
                      { id: 'soy', labelId: 'Kedelai', labelEn: 'Soy' },
                      { id: 'gluten', labelId: 'Gluten/Gandum', labelEn: 'Gluten' },
                      { id: 'sesame', labelId: 'Wijen', labelEn: 'Sesame' },
                    ] as { id: FoodAllergyType; labelId: string; labelEn: string }[]
                  ).map((alg) => {
                    const active = foodAllergies.includes(alg.id);
                    return (
                      <button
                        key={alg.id}
                        type="button"
                        onClick={() =>
                          setFoodAllergies((prev) =>
                            prev.includes(alg.id) ? prev.filter((x) => x !== alg.id) : [...prev, alg.id]
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                          active
                            ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
                            : 'bg-[#F5F7FA] dark:bg-[#081020] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] hover:border-[#315B96]/50'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {language === 'en' ? alg.labelEn : alg.labelId}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* SECTION TAMBAHAN PREMIUM: 3 METODE ANALISIS TUBUH YANG DIDUKUNG */}
            {bodyCompTrack === 'premium_deep_analysis' && (
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111D35] border border-amber-500/30 dark:border-[#F5C451]/30 space-y-4 animate-fade-in">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{language === 'en' ? '2. Select Premium Body Analysis Method:' : '2. Pilih Metode Analisis Tubuh Premium:'}</span>
                    </span>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                      {selectedBodyCompMethod === 'skinfold_caliper' ? t('onboarding.millimeterUnit', 'Milimeter (mm)') : t('onboarding.centimeterUnit', 'Sentimeter (cm)')}
                    </span>
                  </div>

                  {/* 3 Supported Methods Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {/* Method 1: US Navy */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBodyCompMethod('practical_circumference');
                        setPremiumCalcError(null);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between ${
                        selectedBodyCompMethod === 'practical_circumference'
                          ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-xs ring-1 ring-[#315B96] dark:ring-[#3B82F6]'
                          : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 dark:hover:bg-[#152340]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-[#315B96] dark:text-[#60A5FA]">1. US Navy</span>
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                            {language === 'en' ? 'Tape Measure' : 'Pita Ukur'}
                          </span>
                        </div>
                        <span className="font-semibold block text-xs mb-1">
                          {t('onboarding.methodUSNavy', 'Metode Lingkar Tubuh U.S. Navy')}
                        </span>
                        <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                          {t('onboarding.methodUSNavyDesc', 'Menghitung estimasi % lemak tubuh dengan pita ukur fleksibel pada pinggang, leher (dan pinggul untuk wanita).')}
                        </p>
                      </div>
                    </button>

                    {/* Method 2: Jackson & Pollock Caliper */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBodyCompMethod('skinfold_caliper');
                        setPremiumCalcError(null);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between ${
                        selectedBodyCompMethod === 'skinfold_caliper'
                          ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-xs ring-1 ring-[#315B96] dark:ring-[#3B82F6]'
                          : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 dark:hover:bg-[#152340]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-[#315B96] dark:text-[#60A5FA]">2. Caliper</span>
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                            Caliper (mm)
                          </span>
                        </div>
                        <span className="font-semibold block text-xs mb-1">
                          {t('onboarding.methodSkinfold', 'Jackson & Pollock (Caliper)')}
                        </span>
                        <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                          {t('onboarding.methodSkinfoldDesc', 'Mengukur ketebalan lipatan kulit subkutan (mm) dengan caliper lemak tubuh (protokol 3-titik atau 7-titik).')}
                        </p>
                      </div>
                    </button>

                    {/* Method 3: Antropometri & BIA */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBodyCompMethod('athlete_tracking');
                        setPremiumCalcError(null);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between ${
                        selectedBodyCompMethod === 'athlete_tracking'
                          ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-xs ring-1 ring-[#315B96] dark:ring-[#3B82F6]'
                          : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 dark:hover:bg-[#152340]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-[#315B96] dark:text-[#60A5FA]">3. Proporsi / BIA</span>
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                            Proporsi & BIA
                          </span>
                        </div>
                        <span className="font-semibold block text-xs mb-1">
                          {t('onboarding.methodAthleteBia', 'Antropometri & BIA')}
                        </span>
                        <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                          {t('onboarding.methodAthleteBiaDesc', 'Melacak simetri proporsi otot (dada, lengan, paha, betis) atau mencatat hasil timbangan pintar BIA.')}
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* FORM INPUTS FOR METODE 1: U.S. NAVY */}
                {selectedBodyCompMethod === 'practical_circumference' && (
                  <div className="space-y-3 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] animate-fade-in">
                    <div className="grid sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {t('onboarding.waistLabel', 'Waist Circumference (cm) *')}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder={language === 'en' ? 'e.g. 82' : 'Contoh: 82'}
                          value={premiumWaistCm}
                          onChange={(e) => setPremiumWaistCm(e.target.value)}
                          className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                          {gender === 'male' ? t('onboarding.waistMaleHint', 'At navel level horizontally') : t('onboarding.waistFemaleHint', 'At narrowest waist point')}
                        </span>
                      </div>

                      <div>
                        <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {t('onboarding.neckLabel', 'Neck Circumference (cm) *')}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder={language === 'en' ? 'e.g. 38' : 'Contoh: 38'}
                          value={premiumNeckCm}
                          onChange={(e) => setPremiumNeckCm(e.target.value)}
                          className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                          {t('onboarding.neckHint', 'Just below Adams apple / larynx')}
                        </span>
                      </div>

                      {gender === 'female' ? (
                        <div>
                          <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {t('onboarding.hipFemaleLabel', 'Hip Circumference (cm) *')}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder={language === 'en' ? 'e.g. 94' : 'Contoh: 94'}
                            value={premiumHipCm}
                            onChange={(e) => setPremiumHipCm(e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                            {t('onboarding.hipFemaleHint', 'Widest point around glutes')}
                          </span>
                        </div>
                      ) : (
                        <div>
                          <label className="font-medium text-[#687386] dark:text-[#8FA2BE] block mb-1">
                            {t('onboarding.hipMaleLabel', 'Hip Circumference (Optional)')}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder={language === 'en' ? 'Optional (male)' : 'Opsional pria'}
                            value={premiumHipCm}
                            onChange={(e) => setPremiumHipCm(e.target.value)}
                            className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                            {t('onboarding.hipMaleHint', 'For waist-to-hip proportion')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* FORM INPUTS FOR METODE 2: JACKSON & POLLOCK CALIPER */}
                {selectedBodyCompMethod === 'skinfold_caliper' && (
                  <div className="space-y-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] animate-fade-in">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                        {language === 'en' ? 'Protocol Selection:' : 'Pilih Protokol Caliper:'}
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSkinfoldProtocol('jackson_pollock_3')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                            skinfoldProtocol === 'jackson_pollock_3'
                              ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white border-[#315B96] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#0B1426] text-[#687386] dark:text-[#8FA2BE] border-[#E4E8EF] dark:border-[#223457] dark:hover:bg-[#152340]'
                          }`}
                        >
                          {language === 'en' ? '3-Site (Standard)' : '3-Titik (Standar)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSkinfoldProtocol('jackson_pollock_7')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                            skinfoldProtocol === 'jackson_pollock_7'
                              ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white border-[#315B96] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#0B1426] text-[#687386] dark:text-[#8FA2BE] border-[#E4E8EF] dark:border-[#223457] dark:hover:bg-[#152340]'
                          }`}
                        >
                          {language === 'en' ? '7-Site (Comprehensive)' : '7-Titik (Lengkap)'}
                        </button>
                      </div>
                    </div>

                    {skinfoldProtocol === 'jackson_pollock_3' ? (
                      <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        {gender === 'male' ? (
                          <>
                            <div>
                              <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                                {language === 'en' ? 'Chest / Pectoral (mm) *' : 'Lipatan Dada (mm) *'}
                              </label>
                              <input
                                type="number"
                                step={0.5}
                                placeholder="mm"
                                value={skinfoldChestMm}
                                onChange={(e) => setSkinfoldChestMm(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                              />
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                                {language === 'en' ? 'Diagonal, midpoint between armpit & nipple' : 'Diagonal tengah antara ketiak & puting'}
                              </span>
                            </div>
                            <div>
                              <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                                {language === 'en' ? 'Abdomen (mm) *' : 'Lipatan Perut (mm) *'}
                              </label>
                              <input
                                type="number"
                                step={0.5}
                                placeholder="mm"
                                value={skinfoldAbdomenMm}
                                onChange={(e) => setSkinfoldAbdomenMm(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                              />
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                                {language === 'en' ? 'Vertical, 2 cm lateral to navel' : 'Vertikal, 2 cm samping pusar'}
                              </span>
                            </div>
                            <div>
                              <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                                {language === 'en' ? 'Thigh (mm) *' : 'Lipatan Paha Anterior (mm) *'}
                              </label>
                              <input
                                type="number"
                                step={0.5}
                                placeholder="mm"
                                value={skinfoldThighMm}
                                onChange={(e) => setSkinfoldThighMm(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                              />
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                                {language === 'en' ? 'Vertical, midpoint of front thigh' : 'Vertikal, tengah paha depan'}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                                {language === 'en' ? 'Triceps (mm) *' : 'Lipatan Trisep (mm) *'}
                              </label>
                              <input
                                type="number"
                                step={0.5}
                                placeholder="mm"
                                value={skinfoldTricepsMm}
                                onChange={(e) => setSkinfoldTricepsMm(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                              />
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                                {language === 'en' ? 'Vertical, midpoint back of arm' : 'Vertikal, tengah lengan belakang'}
                              </span>
                            </div>
                            <div>
                              <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                                {language === 'en' ? 'Suprailiac (mm) *' : 'Lipatan Suprailiaka (mm) *'}
                              </label>
                              <input
                                type="number"
                                step={0.5}
                                placeholder="mm"
                                value={skinfoldSuprailiacMm}
                                onChange={(e) => setSkinfoldSuprailiacMm(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                              />
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                                {language === 'en' ? 'Diagonal, above hip bone crest' : 'Diagonal, di atas tulang pinggul'}
                              </span>
                            </div>
                            <div>
                              <label className="font-semibold text-[#202938] dark:text-[#F8FAFC] block mb-1">
                                {language === 'en' ? 'Thigh (mm) *' : 'Lipatan Paha Anterior (mm) *'}
                              </label>
                              <input
                                type="number"
                                step={0.5}
                                placeholder="mm"
                                value={skinfoldThighMm}
                                onChange={(e) => setSkinfoldThighMm(e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                              />
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-1">
                                {language === 'en' ? 'Vertical, midpoint of front thigh' : 'Vertikal, tengah paha depan'}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div>
                          <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {language === 'en' ? 'Chest (mm) *' : 'Dada (mm) *'}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder="mm"
                            value={skinfoldChestMm}
                            onChange={(e) => setSkinfoldChestMm(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                        </div>
                        <div>
                          <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {language === 'en' ? 'Midaxillary (mm) *' : 'Midaksila (mm) *'}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder="mm"
                            value={skinfoldMidaxillaryMm}
                            onChange={(e) => setSkinfoldMidaxillaryMm(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                        </div>
                        <div>
                          <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {language === 'en' ? 'Triceps (mm) *' : 'Trisep (mm) *'}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder="mm"
                            value={skinfoldTricepsMm}
                            onChange={(e) => setSkinfoldTricepsMm(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                        </div>
                        <div>
                          <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {language === 'en' ? 'Subscapular (mm) *' : 'Subskapula (mm) *'}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder="mm"
                            value={skinfoldSubscapularMm}
                            onChange={(e) => setSkinfoldSubscapularMm(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                        </div>
                        <div>
                          <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {language === 'en' ? 'Abdomen (mm) *' : 'Perut (mm) *'}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder="mm"
                            value={skinfoldAbdomenMm}
                            onChange={(e) => setSkinfoldAbdomenMm(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                        </div>
                        <div>
                          <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {language === 'en' ? 'Suprailiac (mm) *' : 'Suprailiaka (mm) *'}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder="mm"
                            value={skinfoldSuprailiacMm}
                            onChange={(e) => setSkinfoldSuprailiacMm(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                        </div>
                        <div>
                          <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                            {language === 'en' ? 'Thigh (mm) *' : 'Paha (mm) *'}
                          </label>
                          <input
                            type="number"
                            step={0.5}
                            placeholder="mm"
                            value={skinfoldThighMm}
                            onChange={(e) => setSkinfoldThighMm(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* FORM INPUTS FOR METODE 3: ANTROPOMETRI PROPORSI & BIA */}
                {selectedBodyCompMethod === 'athlete_tracking' && (
                  <div className="space-y-3.5 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] animate-fade-in">
                    <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                      {language === 'en'
                        ? 'Track muscle circumferences for symmetry and optionally integrate your smart scale BIA data.'
                        : 'Lacak lingkar otot untuk evaluasi simetri tubuh dan catat pembacaan timbangan pintar BIA (opsional).'}
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {language === 'en' ? 'Upper Arm / Biceps (cm)' : 'Lengan Atas / Bisep (cm)'}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder="cm"
                          value={athleteArmCm}
                          onChange={(e) => setAthleteArmCm(e.target.value)}
                          className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                      </div>
                      <div>
                        <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {language === 'en' ? 'Chest Circumference (cm)' : 'Lingkar Dada (cm)'}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder="cm"
                          value={athleteChestCm}
                          onChange={(e) => setAthleteChestCm(e.target.value)}
                          className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                      </div>
                      <div>
                        <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {language === 'en' ? 'Thigh Circumference (cm)' : 'Lingkar Paha (cm)'}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder="cm"
                          value={athleteThighCm}
                          onChange={(e) => setAthleteThighCm(e.target.value)}
                          className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                      </div>
                      <div>
                        <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {language === 'en' ? 'Calf Circumference (cm)' : 'Lingkar Betis (cm)'}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder="cm"
                          value={athleteCalfCm}
                          onChange={(e) => setAthleteCalfCm(e.target.value)}
                          className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                      </div>
                      <div>
                        <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {language === 'en' ? 'Waist (cm, for US Navy ref)' : 'Pinggang (cm, acuan US Navy)'}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder="cm"
                          value={premiumWaistCm}
                          onChange={(e) => setPremiumWaistCm(e.target.value)}
                          className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                      </div>
                      <div>
                        <label className="font-medium text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {language === 'en' ? 'Neck (cm, for US Navy ref)' : 'Leher (cm, acuan US Navy)'}
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          placeholder="cm"
                          value={premiumNeckCm}
                          onChange={(e) => setPremiumNeckCm(e.target.value)}
                          className="w-full px-2.5 py-2 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                        />
                      </div>
                    </div>

                    {/* Optional BIA smart scale checkbox */}
                    <div className="pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                        <input
                          type="checkbox"
                          checked={hasExternalBia}
                          onChange={(e) => setHasExternalBia(e.target.checked)}
                          className="w-4 h-4 rounded text-[#315B96] accent-[#315B96]"
                        />
                        <span>{language === 'en' ? 'Have data from a BIA smart scale? (Optional)' : 'Memiliki data dari timbangan pintar BIA? (Opsional)'}</span>
                      </label>

                      {hasExternalBia && (
                        <div className="grid sm:grid-cols-3 gap-2.5 pt-2">
                          <div>
                            <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                              {language === 'en' ? 'Body Fat % (% Body Fat)' : '% Lemak Tubuh (% Body Fat)'}
                            </label>
                            <input
                              type="number"
                              step={0.1}
                              placeholder={language === 'en' ? 'e.g. 18.5' : 'Contoh: 18.5'}
                              value={biaBodyFatPercent}
                              onChange={(e) => setBiaBodyFatPercent(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                              {language === 'en' ? 'Muscle Mass (kg, optional)' : 'Massa Otot (kg, opsional)'}
                            </label>
                            <input
                              type="number"
                              step={0.1}
                              placeholder="kg"
                              value={biaMuscleMassKg}
                              onChange={(e) => setBiaMuscleMassKg(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#687386] dark:text-[#8FA2BE] mb-1">
                              {language === 'en' ? 'Scale Brand/Model' : 'Merek/Model Timbangan'}
                            </label>
                            <input
                              type="text"
                              placeholder={language === 'en' ? 'e.g. Mi Scale / InBody' : 'Contoh: Mi Scale / InBody'}
                              value={biaBrand}
                              onChange={(e) => setBiaBrand(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs dark:text-[#F8FAFC]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Validation error for calculate */}
                {premiumCalcError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{premiumCalcError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCalculateOnboardingPremium}
                  className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#315B96] to-[#1E3A5F] hover:from-[#244778] hover:to-[#162D4A] dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-xs transition flex items-center justify-center gap-1.5 w-full sm:w-auto"
                >
                  <Activity className="w-4 h-4" />
                  <span>{t('onboarding.calcCompBtn', 'Calculate Body Composition Estimate Now')}</span>
                </button>

                {/* Live Preview if Calculated */}
                {premiumResult && (
                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t('onboarding.calcSuccess', 'Estimate Calculated Successfully:')}</span>
                      </span>
                      <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                        {premiumResult.metrics.methodLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 divide-x divide-emerald-200/70 dark:divide-emerald-800/60 text-center pt-2 border-t border-emerald-200/70 dark:border-emerald-800/60">
                      <div className="px-2">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('bodyComp.bodyFatPercent', 'Body Fat')}</span>
                        <span className="text-sm font-bold text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                          {premiumResult.metrics.bodyFatPercent !== undefined ? `${premiumResult.metrics.bodyFatPercent}%` : 'N/A'}
                        </span>
                      </div>
                      <div className="px-2">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('bodyComp.fatFreeMass', 'Fat-Free Mass')}</span>
                        <span className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                          {premiumResult.metrics.fatFreeMassKg !== undefined ? `${premiumResult.metrics.fatFreeMassKg} kg` : 'N/A'}
                        </span>
                      </div>
                      <div className="px-2">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{t('bodyComp.fatMass', 'Fat Mass')}</span>
                        <span className="text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                          {premiumResult.metrics.fatMassKg !== undefined ? `${premiumResult.metrics.fatMassKg} kg` : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="p-3.5 bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] flex items-start gap-2.5 text-xs text-[#687386] dark:text-[#B0C0D8]">
              <Info className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
              <span>
                {bodyCompTrack === 'premium_deep_analysis'
                  ? (language === 'en'
                      ? 'Your body composition and anthropometric data are saved locally. You can refine or switch between U.S. Navy, Jackson & Pollock Caliper, and Anthropometry & BIA at any time from your Dashboard.'
                      : 'Data komposisi tubuh dan antropometri Anda tersimpan lokal di browser. Anda dapat menyempurnakan atau beralih antara U.S. Navy, Jackson & Pollock Caliper, serta Antropometri & BIA kapan saja dari Dashboard.')
                  : t('onboarding.freeDataPrivacyNotice', 'Your biometric data is processed locally for Mifflin-St Jeor & BMI calculations. You can explore In-Depth Body Analysis anytime from your Dashboard.')}
              </span>
            </div>
          </div>
        )}

        {/* STEP 7: HASIL ANALISIS & REKOMENDASI PROGRAM ALGORITMA */}
        {currentStep === 7 && matchResult && (() => {
          const userAssessmentData = buildUserAssessment();
          const activeProgram =
            (selectedProgramId === matchResult.primaryProgram.id
              ? matchResult.primaryProgram
              : matchResult.alternativePrograms.find((p) => p.id === selectedProgramId) ||
                getProgramById(selectedProgramId) ||
                matchResult.primaryProgram);

          const splitOptionsList = matchResult.splitOptions || getSplitOptions(userAssessmentData, language);

          // Body Composition Data
          const currentBodyComp = premiumResult || currentUser?.latestBodyComposition;
          const fatFreeMassKg = currentBodyComp?.metrics?.fatFreeMassKg;
          const bodyFatPercent = currentBodyComp?.metrics?.bodyFatPercent;
          const fatMassKg = currentBodyComp?.metrics?.fatMassKg;
          const whtrRatio = currentBodyComp?.metrics?.waistToHeightRatio;
          const whtrCategory = currentBodyComp?.metrics?.waistToHeightCategory;

          // Build temporary user projection for unified nutrition, AI goal & AI program services
          const todayKeyForAudit = getLocalDateString();
          const tempUserForModal: UserProfile = {
            id: currentUser?.id || '',
            name: currentUser?.name || '',
            email: currentUser?.email || '',
            createdAt: currentUser?.createdAt || new Date().toISOString(),
            assessment: userAssessmentData,
            activePhysicalGoal: activeStrategy,
            latestBodyComposition: currentBodyComp,
            bodyCompositionHistory: currentBodyComp ? [currentBodyComp] : (currentUser?.bodyCompositionHistory || []),
            completedWorkouts: currentUser?.completedWorkouts || {},
            exercisePerformanceLogs: currentUser?.exercisePerformanceLogs || {},
            waterIntakeTodayMl: currentUser?.waterIntakeTodayMl || 0,
            lastWaterDate: currentUser?.lastWaterDate || todayKeyForAudit,
            streakDays: currentUser?.streakDays || 0,
            lastActiveDate: todayKeyForAudit,
          };

          const aiGoalEval = evaluateAiRecommendedPhysicalGoal(tempUserForModal, language);
          const aiStrategy = aiGoalEval.recommendedGoal;
          const currentStrategyDetails: MuscleStrategyRecommendation =
            determineMuscleGrowthStrategy(userAssessmentData, language, activeStrategy, tempUserForModal);
          const aiProgramRec = recommendWorkoutProgramForUser(tempUserForModal, activeStrategy, language);
          const unifiedNutrition = computeUserNutritionTargets(tempUserForModal, activeStrategy, language);
          const bmrResult = unifiedNutrition.bmr;
          const tdeeResult = unifiedNutrition.tdee;
          const macroTargets = unifiedNutrition.targets;
          const safetyGuard = unifiedNutrition.safetyGuard;

          // Personalized Halal-First Food Recommendations & Daily Meal Plan
          const parsedDislikes = parseDislikedFoodsInput(dislikedFoodsInput);
          const filteredFoods = getFilteredFoodRecommendations(
            foodCategoryFilter === 'all' ? undefined : foodCategoryFilter,
            foodPreferenceFilter,
            {
              countryOfOrigin,
              halalPriority,
              foodAllergies,
              dislikedFoods: parsedDislikes,
              foodBudget,
              strategy: activeStrategy,
              weightKg: userAssessmentData.weightKg,
              heightCm: userAssessmentData.heightCm,
              activityLevel,
              lang: language,
            }
          );

          const dailyMealPlanResult = buildPersonalizedDailyMealPlan({
            targetCalories: macroTargets.dailyCalories,
            targetProteinG: macroTargets.proteinGrams,
            targetCarbsG: macroTargets.carbGrams,
            targetFatG: macroTargets.fatGrams,
            strategy: activeStrategy,
            countryOfOrigin,
            halalPriority,
            dietaryPreference: foodPreferenceFilter,
            foodAllergies,
            dislikedFoods: parsedDislikes,
            foodBudget,
            weightKg: userAssessmentData.weightKg,
            heightCm: userAssessmentData.heightCm,
            activityLevel,
            isPaused: macroTargets.isPaused,
            safetyNotice: macroTargets.safetyPauseReason || safetyGuard.pauseReason,
            lang: language,
          });
          const sampleMeals = dailyMealPlanResult.meals;

          const isEn = language === 'en';

          return (
            <div className="space-y-8">
              {/* Top Header */}
              <div className="text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF1FB] dark:bg-[#163063]/80 border border-[#BFDBFE] dark:border-[#3B82F6]/35 text-[#315B96] dark:text-[#60A5FA] text-xs font-semibold mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{isEn ? 'StartSehat Consultation & Personalization Audit' : 'Hasil Konsultasi & Audit Personalisasi StartSehat'}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading tracking-tight">
                  {isEn ? 'YOUR COMPREHENSIVE FITNESS & NUTRITION AUDIT' : 'AUDIT KONSULTASI & STRATEGI LATIHAN ANDA'}
                </h2>
                <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] mt-1 max-w-xl mx-auto leading-relaxed">
                  {isEn
                    ? 'Based on your 6-step consultation, StartSehat structured your optimal training curriculum, body growth strategy, in-depth body composition, BMR/TDEE energy expenditure, and personalized daily nutrition targets:'
                    : 'Berdasarkan audit 6 langkah personalisasi, berikut susunan lengkap kurikulum latihan, strategi pertumbuhan tubuh, analisis komposisi tubuh, estimasi BMR/TDEE, dan target nutrisi terukur untuk Anda:'}
                </p>

                {/* Free vs Premium Plan Status Pill / Upgrade Button */}
                <div className="mt-3 flex items-center justify-center gap-2">
                  {isPremiumUnlockedState ? (
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border-[#E6C775]/60 dark:border-[#F5C451]/35 text-[#92600A] dark:text-[#F5C451]">
                      <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451]" />
                      <span>{isEn ? "Plan: StartSehat PREMIUM (Active)" : "Status Akses: StartSehat PREMIUM (Aktif)"}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeFeatureFocus(undefined);
                        setIsUpgradeModalOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isEn ? "StartSehat REGULER — Upgrade to Premium" : "StartSehat REGULER — Upgrade ke Premium"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 1. RINGKASAN HASIL KONSULTASI */}
              {/* ------------------------------------------------------------- */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border-2 border-[#315B96] dark:border-[#3B82F6] shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs">
                      1
                    </span>
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[#315B96] dark:text-[#60A5FA] block">
                        {isEn ? '1. Consultation Summary & Matched Program' : '1. Ringkasan Hasil Konsultasi & Program Terpilih'}
                      </span>
                      <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                        {isEn ? 'Audit parameters verified from your 6-step intake' : 'Ringkasan parameter profil nyata yang telah terverifikasi:'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                    <Award className="w-4 h-4" />
                    <span>{matchResult.matchScore}% {t('onboarding.matchRate', 'Match Rate')}</span>
                  </div>
                </div>

                {/* Primary Program Card Preview */}
                <div className="p-4 sm:p-5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] dark:border dark:border-[#1E2F50] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA]">
                      {activeProgram.badge} · {activeProgram.recommendedDaysPerWeek} {isEn ? 'Days/Week' : 'Hari/Minggu'} · {activeProgram.recommendedDuration}
                    </span>
                    <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE]">
                      {isEn ? 'Curriculum' : 'Kurikulum Terpadu'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading">
                      {activeProgram.title}
                    </h3>
                    <p className="text-xs text-[#687386] dark:text-[#8FA2BE] mt-0.5">
                      {activeProgram.subtitle}
                    </p>
                  </div>

                  <p className="text-xs text-[#202938] dark:text-[#CBD5E1] leading-relaxed">
                    {activeProgram.description}
                  </p>
                </div>

                {/* 4-Grid Key Parameter Verification Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] border-y border-[#E4E8EF] dark:border-[#1E2F50] py-3 text-xs">
                  {/* Goal & Level */}
                  <div className="py-2 sm:py-0 sm:pr-4 space-y-1">
                    <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                      {isEn ? 'Goal & Experience' : 'Target & Pengalaman'}
                    </span>
                    <span className="font-bold text-sm text-[#202938] dark:text-[#F8FAFC] block truncate">
                      {isEn ? 'Muscle Growth' : 'Membangun Otot'}
                    </span>
                    <span className="text-xs text-[#315B96] dark:text-[#60A5FA] block capitalize">
                      {level} ({trainingExperience.replace(/_/g, ' ')})
                    </span>
                  </div>

                  {/* Real Equipment Verified */}
                  <div className="py-2 sm:py-0 sm:px-4 space-y-1">
                    <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                      {isEn ? 'Verified Tools' : 'Peralatan Terverifikasi'}
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-sm text-[#202938] dark:text-[#F8FAFC]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">
                        {equipment === 'full_gym' ? (isEn ? 'Full Gym' : 'Gym Lengkap') : hasDumbbells ? `Dumbbell (${dumbbellType})` : (isEn ? 'Bodyweight' : 'Beban Tubuh')}
                      </span>
                    </div>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block truncate">
                      {hasBench ? '+ Bench ' : ''}{hasPullUpBarAccess ? '+ Pull-Up Bar ' : ''}{hasResistanceBands ? '+ Bands' : ''}
                    </span>
                  </div>

                  {/* Joint Safety & Safeguards */}
                  <div className="py-2 sm:py-0 sm:px-4 space-y-1">
                    <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                      {isEn ? 'Joint Protection' : 'Proteksi Sendi'}
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-sm">
                      {hasNoComplaints || complaints.length === 0 ? (
                        <>
                          <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-emerald-700 dark:text-emerald-400">{isEn ? 'Healthy & Prime' : 'Kondisi Prima'}</span>
                        </>
                      ) : (
                        <>
                          <Shield className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA] shrink-0" />
                          <span className="text-[#315B96] dark:text-[#60A5FA]">{complaints.length} {isEn ? 'Protected Joints' : 'Area Terproteksi'}</span>
                        </>
                      )}
                    </div>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block truncate">
                      {complaints.length > 0 ? complaints.map((c) => c.location).join(', ') : (isEn ? 'Safe standard ROM' : 'Variasi beban standar')}
                    </span>
                  </div>

                  {/* Baseline Biometrics & BMI */}
                  <div className="py-2 sm:py-0 sm:pl-4 space-y-1">
                    <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block">
                      {isEn ? 'Body Baseline' : 'Data Fisik Dasar'}
                    </span>
                    <div className="font-bold text-sm text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                      {weightKg} kg / {heightCm} cm
                    </div>
                    <span className="text-xs text-[#315B96] dark:text-[#60A5FA] block font-medium tabular-nums">
                      BMI: {matchResult.healthMetrics?.bmi || parseFloat(((parseFloat(weightKg) || 0) / Math.pow((parseFloat(heightCm) || 1) / 100, 2)).toFixed(1))} ({matchResult.healthMetrics?.bmiCategory || 'Ideal'})
                    </span>
                  </div>
                </div>

                {/* Match Reasons */}
                <div className="space-y-1.5 text-xs pt-1">
                  <p className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                    <span>{t('onboarding.whyMatched', 'Why this program fits you:')}</span>
                  </p>
                  <ul className="space-y-1 text-[#687386] dark:text-[#B0C0D8] pl-5 list-disc text-xs leading-relaxed">
                    {matchResult.matchReasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 2. REKOMENDASI STRATEGI PEMBENTUKAN TUBUH */}
              {/* ------------------------------------------------------------- */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFD] dark:bg-[#111D35] border-2 border-[#315B96] dark:border-[#3B82F6] shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs">
                      2
                    </span>
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[#315B96] dark:text-[#60A5FA] block">
                        {isEn ? '2. Body Growth Strategy Recommendation (AI)' : '2. Rekomendasi Strategi Pembentukan Tubuh (AI)'}
                      </span>
                      <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                        {isEn
                          ? 'Disesuaikan dari tujuan, data tubuh, komitmen aktivitas, pengalaman, dan riwayat pemulihan:'
                          : 'Dianalisis menyeluruh dari tujuan, data tubuh, komitmen aktivitas, pengalaman, dan riwayat pemulihan:'}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{currentStrategyDetails.badge}</span>
                  </span>
                </div>

                {/* 4 Physical Goal Options: Bulk, Lean Gain, Cut, Body Recomposition */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(['bulking', 'lean_gain', 'cutting', 'body_recomposition'] as MuscleGrowthStrategy[]).map((strat) => {
                    const isSelected = activeStrategy === strat;
                    const isAi = aiStrategy === strat;
                    const def = PHYSICAL_GOAL_DEFINITIONS[strat];
                    const stratLabel = isEn ? def.shortTitleEn : def.shortTitleId;
                    const stratBundle = computeUserNutritionTargets(tempUserForModal, strat, language);
                    const liveDelta = stratBundle.targets.caloricDelta;
                    const liveCalText = stratBundle.targets.isPaused
                      ? isEn
                        ? 'Confirm data'
                        : 'Perlu konfirmasi'
                      : liveDelta > 0
                      ? `+${liveDelta} ${isEn ? 'kcal' : 'kkal'}`
                      : liveDelta < 0
                      ? `${liveDelta} ${isEn ? 'kcal' : 'kkal'}`
                      : isEn
                      ? 'Maintenance TDEE'
                      : 'Maintenance TDEE';

                    return (
                      <button
                        key={strat}
                        type="button"
                        onClick={() => handleSelectStrategy(strat)}
                        className={`p-3 rounded-xl border text-center transition ${
                          isSelected
                            ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white border-[#315B96] dark:border-[#3B82F6] shadow-sm ring-2 ring-[#315B96]/30 dark:ring-[#3B82F6]/30'
                            : 'bg-white dark:bg-[#0B1426] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#223457] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                        }`}
                      >
                        {isAi && (
                          <span
                            className={`text-xs font-semibold block mb-0.5 ${
                              isSelected ? 'text-amber-300' : 'text-[#315B96] dark:text-[#60A5FA]'
                            }`}
                          >
                            {isEn ? 'AI Pick' : 'Pilihan AI'}
                          </span>
                        )}
                        <span className="text-sm font-bold block">{stratLabel}</span>
                        <span
                          className={`text-xs block mt-0.5 tabular-nums ${
                            isSelected ? 'text-white/85' : 'text-[#687386] dark:text-[#8FA2BE]'
                          }`}
                        >
                          {liveCalText}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Provisional / Safety Guard Notices */}
                {(aiGoalEval.isProvisional ||
                  safetyGuard.isCalculationPaused ||
                  safetyGuard.warnings.length > 0 ||
                  safetyGuard.requiresProfessionalGuidance) && (
                  <div className="p-3.5 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="font-semibold block">
                        {safetyGuard.isCalculationPaused
                          ? isEn
                            ? 'Safety Guard · Data Confirmation Required'
                            : 'Safety Guard · Konfirmasi Data Diperlukan'
                          : isEn
                          ? 'Nutrition Safety Guard & Provisional Estimate'
                          : 'Safety Guard Nutrisi & Estimasi Sementara'}
                      </span>
                      {safetyGuard.pauseReason && (
                        <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                          {safetyGuard.pauseReason}
                        </p>
                      )}
                      {aiGoalEval.isProvisional && aiGoalEval.provisionalReason && (
                        <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                          {aiGoalEval.provisionalReason}
                        </p>
                      )}
                      {safetyGuard.warnings.map((w) => (
                        <p key={w.code} className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                          • <strong>{w.title}:</strong> {w.message}
                        </p>
                      ))}
                      {safetyGuard.requiresProfessionalGuidance && safetyGuard.medicalDisclaimer && (
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed pt-0.5">
                          {safetyGuard.medicalDisclaimer}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Strategy Details Box */}
                <div className="pt-2 space-y-4">
                  <div>
                    <span className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('onboarding.strategyRationale', 'Rasional Analisis Audit AI:')}</span>
                    </span>
                    <p className="text-xs text-[#202938] dark:text-[#CBD5E1] mt-1 leading-relaxed">
                      {currentStrategyDetails.reason}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] py-3 border-y border-[#E4E8EF] dark:border-[#1E2F50]">
                    <div className="py-2 sm:py-0 sm:pr-4">
                      <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
                        {t('onboarding.strategyTimeframe', 'Estimasi Rentang Waktu Realistis:')}
                      </span>
                      <span className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC] block mt-0.5 tabular-nums">
                        {currentStrategyDetails.timeframeEstimate}
                      </span>
                    </div>

                    <div className="py-2 sm:py-0 sm:px-4">
                      <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
                        {t('onboarding.strategyCaloricGuide', 'Panduan Asupan Energi & Kalori:')}
                      </span>
                      <span className="text-sm font-bold text-[#315B96] dark:text-[#60A5FA] block mt-0.5 tabular-nums">
                        {currentStrategyDetails.caloricDelta}
                      </span>
                    </div>

                    <div className="py-2 sm:py-0 sm:pl-4">
                      <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block">
                        {t('onboarding.strategyProteinGuide', 'Target Protein Harian:')}
                      </span>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 block mt-0.5 tabular-nums">
                        {currentStrategyDetails.proteinTarget}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                      {t('onboarding.strategyAdvice', 'Panduan Nutrisi & Metabolisme:')}{' '}
                    </span>
                    {currentStrategyDetails.nutritionAdvice}
                  </p>
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 3. REKOMENDASI WORKOUT SPLIT */}
              {/* ------------------------------------------------------------- */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs">
                      3
                    </span>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-[#202938] dark:text-[#F8FAFC] font-athletic-heading tracking-wide">
                        {isEn ? '3. WORKOUT SPLIT OPTIONS (CALIBRATED)' : '3. PILIHAN WORKOUT SPLIT LATIHAN'}
                      </h3>
                      <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                        {isEn
                          ? 'Calibrated with your active Physical Goal and recovery capacity. Choose AI recommendation or pick any split freely:'
                          : 'Disesuaikan dengan Physical Goal aktif dan kapasitas pemulihan Anda. Gunakan rekomendasi AI atau pilih split sesuai preferensi:'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* AI Program Recommendation Summary */}
                <div className="p-3.5 rounded-xl bg-[#EAF1FB]/70 dark:bg-[#0B1426] border border-[#BFDBFE] dark:border-[#24385E] space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#315B96] dark:text-[#60A5FA] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isEn ? 'AI Program Recommendation:' : 'Rekomendasi Program AI:'} {aiProgramRec.programTitle}
                      </span>
                    </span>
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                      {aiProgramRec.weeklyFrequency} {isEn ? 'days/wk' : 'hr/mgg'} · {aiProgramRec.estimatedMinutesPerSession}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
                    {aiProgramRec.rationale}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                        {isEn ? 'Volume Calibration:' : 'Kalibrasi Volume:'}
                      </span>
                      <span className="text-[#687386] dark:text-[#8FA2BE]">{aiProgramRec.volumeProfile}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                        {isEn ? 'Progressive Overload Focus:' : 'Pendekatan Progressive Overload:'}
                      </span>
                      <span className="text-[#687386] dark:text-[#8FA2BE]">{aiProgramRec.progressiveOverloadApproach}</span>
                    </div>
                  </div>
                </div>

                {/* 5 SPLIT OPTIONS */}
                <div className="space-y-2.5">
                  {splitOptionsList.map((splitOpt: SplitOptionInfo) => {
                    const isSelected = selectedSplit === splitOpt.id;
                    const isAi = splitOpt.id === 'ai_recommended';

                    return (
                      <button
                        key={splitOpt.id}
                        type="button"
                        onClick={() => handleSelectSplit(splitOpt.id)}
                        className={`w-full p-4 rounded-xl border text-left transition relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] shadow-sm ring-1 ring-[#315B96] dark:ring-[#3B82F6]'
                            : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                        }`}
                      >
                        <div className="space-y-1 pr-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-[#202938] dark:text-[#F8FAFC]">
                              {splitOpt.title}
                            </span>
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                              — {splitOpt.subtitle}
                            </span>
                            {isAi && (
                              <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                                · {isEn ? 'AI Default' : 'Rekomendasi AI'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#687386] dark:text-[#8FA2BE] leading-relaxed">
                            {splitOpt.description}
                          </p>
                          <span className="inline-block text-xs font-semibold text-[#315B96] dark:text-[#60A5FA]">
                            {splitOpt.recommendedForSchedule}
                          </span>
                        </div>

                        <div className="shrink-0 flex items-center justify-end">
                          <div
                            className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? 'bg-[#315B96] dark:bg-[#60A5FA] border-[#315B96] dark:border-[#60A5FA] text-white dark:text-[#081020]'
                                : 'border-[#CBD5E1] dark:border-[#24385E]'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Schedule Days Preview for the active program */}
                <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                  <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] block mb-2.5">
                    {isEn ? 'Weekly Schedule Breakdown for Selected Split:' : 'Pembagian Sesi Mingguan untuk Split Terpilih:'}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {activeProgram.schedule.map((day) => (
                      <div
                        key={day.dayNumber}
                        className={`p-3 rounded-xl border text-xs ${
                          day.isRestDay
                            ? 'bg-[#F5F7FA] dark:bg-[#081020] border-dashed border-[#CBD5E1] dark:border-[#223457] text-[#687386] dark:text-[#8FA2BE]'
                            : 'bg-white dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#223457]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-[#315B96] dark:text-[#60A5FA] tabular-nums mb-0.5">
                          <span>{isEn ? `Day ${day.dayNumber}` : `Hari ${day.dayNumber}`}</span>
                          <span>{day.isRestDay ? (isEn ? 'Rest' : 'Istirahat') : `${day.exercises.length} Gerakan`}</span>
                        </div>
                        <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block truncate text-xs">
                          {day.focus}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 4. ANALISIS KOMPOSISI TUBUH PREMIUM */}
              {/* ------------------------------------------------------------- */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E6C775]/65 dark:border-[#F5C451]/35 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#0F172A] dark:bg-[#F5C451]/15 text-[#F5C451] border border-[#E6C775]/40 dark:border-[#F5C451]/35 flex items-center justify-center font-bold text-xs">
                      4
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                          {isEn ? '4. In-Depth Body Composition Analysis' : '4. Analisis Komposisi Tubuh Premium'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] inline-flex items-center gap-1">
                          <Crown className="w-3 h-3 text-[#B8820D] dark:text-[#F5C451]" />
                          <span>PREMIUM</span>
                        </span>
                      </div>
                      <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                        {isEn
                          ? 'Valid anthropometric formulas: US Navy, Jackson & Pollock caliper, and BIA/circumference tracking'
                          : 'Metode valid: U.S. Navy (lingkar tubuh), Jackson & Pollock Caliper (3/7-titik), dan BIA/antropometri'}
                      </span>
                    </div>
                  </div>

                  {isPremiumUnlockedState && (
                    <button
                      type="button"
                      onClick={() => setIsBodyCompModalOpen(true)}
                      className="py-1.5 px-3 rounded-lg bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition shadow-xs flex items-center gap-1.5"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Open Measurement Tool' : 'Buka / Perbarui Pengukuran'}</span>
                    </button>
                  )}
                </div>

                {!isPremiumUnlockedState ? (
                  <div className="p-4 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/30 space-y-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-[#B8820D] dark:text-[#F5C451] flex items-center justify-center shrink-0 border border-[#E6C775]/60 dark:border-[#F5C451]/30">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {isEn ? 'In-Depth Body Composition Analysis is Locked' : 'Analisis Tubuh Mendalam Terkunci'}
                        </h4>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                          {isEn
                            ? 'Upgrade to StartSehat Premium to calculate estimated Body Fat %, Fat-Free Mass (FFM), circumference tracking, and caliper skinfold protocols.'
                            : 'Tingkatkan ke StartSehat Premium untuk menghitung estimasi % lemak tubuh, massa bebas lemak (Fat-Free Mass), analisis lingkar tubuh US Navy, dan protokol skinfold caliper.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeFeatureFocus('Analisis Tubuh Mendalam');
                        setIsUpgradeModalOpen(true);
                      }}
                      className="w-full sm:w-auto py-2 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
                    </button>
                  </div>
                ) : currentBodyComp ? (
                  <div className="space-y-4">
                    {/* Method & Reference info */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                      <span className="text-[#687386] dark:text-[#B0C0D8]">
                        {isEn ? 'Method Used:' : 'Metode Digunakan:'}{' '}
                        <strong className="text-[#202938] dark:text-[#F8FAFC]">
                          {currentBodyComp.metrics.methodLabel}
                        </strong>
                      </span>
                      <span className="text-xs text-[#315B96] dark:text-[#60A5FA] font-mono tabular-nums">
                        {currentBodyComp.date}
                      </span>
                    </div>

                    {/* 4 Core Body Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] border-b border-[#E4E8EF] dark:border-[#1E2F50] pb-3 text-xs text-center">
                      {/* Body Fat % */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block font-medium">
                          {isEn ? 'Body Fat Estimate' : 'Estimasi Lemak Tubuh'}
                        </span>
                        <span className="text-xl font-bold text-[#315B96] dark:text-[#60A5FA] block mt-1 tabular-nums">
                          {bodyFatPercent !== undefined ? `${bodyFatPercent}%` : '—'}
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 block truncate mt-0.5">
                          {currentBodyComp.metrics.bodyFatCategory || (isEn ? 'Standard' : 'Normal')}
                        </span>
                      </div>

                      {/* Fat-Free Mass (FFM) */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block font-medium">
                          {isEn ? 'Fat-Free Mass (FFM)' : 'Massa Bebas Lemak (FFM)'}
                        </span>
                        <span className="text-xl font-bold text-[#202938] dark:text-[#F8FAFC] block mt-1 tabular-nums">
                          {fatFreeMassKg !== undefined ? `${fatFreeMassKg} kg` : '—'}
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block truncate mt-0.5">
                          {isEn ? 'Otot, air, tulang & organ' : 'Otot, air, tulang & organ'}
                        </span>
                      </div>

                      {/* Fat Mass */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block font-medium">
                          {isEn ? 'Total Fat Mass' : 'Total Massa Lemak'}
                        </span>
                        <span className="text-xl font-bold text-amber-600 dark:text-amber-400 block mt-1 tabular-nums">
                          {fatMassKg !== undefined ? `${fatMassKg} kg` : '—'}
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block truncate mt-0.5">
                          {isEn ? 'Subkutan & visceral' : 'Subkutan & visceral'}
                        </span>
                      </div>

                      {/* Waist-to-Height Ratio (WHtR) */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block font-medium">
                          {isEn ? 'Waist-to-Height (WHtR)' : 'Rasio Pinggang/Tinggi'}
                        </span>
                        <span className="text-xl font-bold text-[#202938] dark:text-[#F8FAFC] block mt-1 tabular-nums">
                          {whtrRatio !== undefined ? whtrRatio : '—'}
                        </span>
                        <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold block truncate mt-0.5">
                          {whtrCategory || (isEn ? 'Optimal (< 0.50)' : 'Optimal (< 0.50)')}
                        </span>
                      </div>
                    </div>

                    {/* Circumference details if available */}
                    {currentBodyComp.circumferences && (
                      <div className="space-y-2 text-xs">
                        <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block text-xs">
                          {isEn ? 'Recorded Circumference Measurements (cm):' : 'Data Ukuran Lingkar Tubuh Tercatat (cm):'}
                        </span>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-[#687386] dark:text-[#B0C0D8]">
                          {currentBodyComp.circumferences.waistCm && (
                            <span>{isEn ? 'Waist:' : 'Pinggang:'} <strong className="text-[#202938] dark:text-[#F8FAFC]">{currentBodyComp.circumferences.waistCm} cm</strong></span>
                          )}
                          {currentBodyComp.circumferences.neckCm && (
                            <span>{isEn ? 'Neck:' : 'Leher:'} <strong className="text-[#202938] dark:text-[#F8FAFC]">{currentBodyComp.circumferences.neckCm} cm</strong></span>
                          )}
                          {currentBodyComp.circumferences.hipCm && (
                            <span>{isEn ? 'Hip:' : 'Pinggul:'} <strong className="text-[#202938] dark:text-[#F8FAFC]">{currentBodyComp.circumferences.hipCm} cm</strong></span>
                          )}
                          {currentBodyComp.circumferences.chestCm && (
                            <span>{isEn ? 'Chest:' : 'Dada:'} <strong className="text-[#202938] dark:text-[#F8FAFC]">{currentBodyComp.circumferences.chestCm} cm</strong></span>
                          )}
                          {currentBodyComp.circumferences.upperArmCm && (
                            <span>{isEn ? 'Arm:' : 'Lengan:'} <strong className="text-[#202938] dark:text-[#F8FAFC]">{currentBodyComp.circumferences.upperArmCm} cm</strong></span>
                          )}
                          {currentBodyComp.circumferences.thighCm && (
                            <span>{isEn ? 'Thigh:' : 'Paha:'} <strong className="text-[#202938] dark:text-[#F8FAFC]">{currentBodyComp.circumferences.thighCm} cm</strong></span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Scientific Limitations & Transparent Guardrail */}
                    <div className="p-3 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/50 flex items-start gap-2.5 text-xs text-[#202938] dark:text-[#CBD5E1]">
                      <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <span className="font-semibold text-amber-800 dark:text-amber-300 block text-xs">
                          {isEn ? 'Scientific Accuracy Notice:' : 'Transparansi & Batasan Ilmiah:'}
                        </span>
                        <p className="text-xs leading-relaxed text-[#687386] dark:text-[#B0C0D8]">
                          {isEn
                            ? 'These body composition figures are calculated using standardized anthropometric formulas (US Navy / Jackson & Pollock). They serve as excellent trend indicators for muscle growth and fat loss tracking, but do not replace definitive clinical scans (DEXA or hydrostatic weighing).'
                            : 'Nilai komposisi tubuh di atas dihitung menggunakan formula antropometri terpublikasi (US Navy / Jackson & Pollock). Jadikan metrik ini sebagai pemantau tren pembentukan otot dan retensi jaringan aktif, bukan sebagai diagnosis medis mutlak seperti scan DEXA.'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Standard Free / Unmeasured preview state */
                  <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-bold text-sm text-[#202938] dark:text-[#F8FAFC] block mb-1">
                          {isEn ? 'Standard Biometrics Track Active (Free)' : 'Jalur Data Standar Aktif (Gratis)'}
                        </span>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                          {isEn
                            ? 'Currently using baseline height & weight for BMI. Unlock In-Depth Body Analysis to compute Body Fat %, Fat-Free Mass, and circumference tracking using the US Navy or Skinfold Caliper method.'
                            : 'Saat ini menggunakan tinggi & berat badan untuk BMI dasar. Anda dapat mengaktifkan Analisis Komposisi Tubuh Mendalam untuk menghitung estimasi % lemak tubuh, massa bebas lemak (FFM), dan lingkar tubuh menggunakan metode US Navy atau Skinfold Caliper.'}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                        FREE
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                      <button
                        type="button"
                        onClick={() => setIsBodyCompModalOpen(true)}
                        className="py-2 px-3.5 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#F5C451]" />
                        <span>{isEn ? 'Input Tape Measurements / Open Caliper Tool' : 'Ukur Sekarang (US Navy / Caliper)'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 5. ANALISIS BMR DAN TDEE PREMIUM */}
              {/* ------------------------------------------------------------- */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E6C775]/65 dark:border-[#F5C451]/35 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#0F172A] dark:bg-[#F5C451]/15 text-[#F5C451] border border-[#E6C775]/40 dark:border-[#F5C451]/35 flex items-center justify-center font-bold text-xs">
                      5
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC] block">
                          {isEn ? '5. BMR & TDEE Metabolic Expenditure' : '5. Analisis BMR dan TDEE Pengeluaran Energi'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] flex items-center gap-1">
                          <Crown className="w-3 h-3 text-[#B8820D] dark:text-[#F5C451]" />
                          <span>PREMIUM</span>
                        </span>
                      </div>
                      <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                        {isEn
                          ? 'Basal Metabolic Rate & Total Daily Energy Expenditure calibrated with daily training activity'
                          : 'Laju Metabolisme Basal (BMR) dan Pengeluaran Energi Harian Total (TDEE) terkalibrasi:'}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#315B96] dark:text-[#60A5FA]">
                    Mifflin-St Jeor & Katch-McArdle
                  </span>
                </div>

                {!isPremiumUnlockedState ? (
                  <div className="p-4 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/30 space-y-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-[#B8820D] dark:text-[#F5C451] flex items-center justify-center shrink-0 border border-[#E6C775]/60 dark:border-[#F5C451]/30">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {isEn ? 'BMR & TDEE Metabolic Expenditure is Locked' : 'Analisis BMR dan TDEE Terkunci'}
                        </h4>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                          {isEn
                            ? 'Upgrade to StartSehat Premium to unlock metabolic expenditure formulas (Mifflin-St Jeor & Katch-McArdle) and activity multipliers.'
                            : 'Tingkatkan ke StartSehat Premium untuk membuka perhitungan laju metabolisme basal (BMR) dan pengeluaran energi harian total (TDEE) terkalibrasi.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeFeatureFocus('Analisis BMR dan TDEE');
                        setIsUpgradeModalOpen(true);
                      }}
                      className="w-full sm:w-auto py-2 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* BMR & TDEE 2-Column Display */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] border-b border-[#E4E8EF] dark:border-[#1E2F50] pb-4 text-xs">
                      {/* BMR */}
                      <div className="py-2 sm:py-0 sm:pr-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                            <Flame className="w-4 h-4 text-amber-500" />
                            <span>BMR (Basal Metabolic Rate)</span>
                          </span>
                          <span className="text-xs text-[#315B96] dark:text-[#60A5FA] font-mono">
                            {bmrResult.formulaUsed === 'katch_mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor'}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-black text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                            ~{bmrResult.chosenBmr}
                          </span>
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-semibold">
                            {isEn ? 'kcal / day' : 'kkal / hari'}
                          </span>
                        </div>

                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                          {bmrResult.formulaExplanation}
                        </p>
                      </div>

                      {/* TDEE */}
                      <div className="py-2 sm:py-0 sm:pl-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                            <Zap className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                            <span>TDEE (Total Daily Energy)</span>
                          </span>
                          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                            ×{tdeeResult.activityMultiplier}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-black text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                            ~{tdeeResult.estimatedTdee}
                          </span>
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-semibold">
                            {isEn ? 'kcal / day' : 'kkal / hari'}
                          </span>
                        </div>

                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                          {tdeeResult.explanation}
                        </p>
                      </div>
                    </div>

                    {/* Interactive Activity Multiplier Selector */}
                    <div className="space-y-2.5 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                          <span>{isEn ? 'Adjust Daily Lifestyle & Activity Multiplier:' : 'Sesuaikan Tingkat Aktivitas Harian Anda:'}</span>
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                          {isEn ? 'Updates TDEE & macro calories in real-time' : 'Memperbarui TDEE dan target kalori secara seketika'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        {(Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).map((levelKey) => {
                          const isSel = activityLevel === levelKey;
                          const data = ACTIVITY_MULTIPLIERS[levelKey];
                          return (
                            <button
                              key={levelKey}
                              type="button"
                              onClick={() => setActivityLevel(levelKey)}
                              className={`p-2.5 rounded-lg border text-center transition ${
                                isSel
                                  ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white border-[#315B96] dark:border-[#3B82F6] shadow-xs font-semibold'
                                  : 'bg-[#F5F7FA] dark:bg-[#0B1426] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#223457] hover:border-[#315B96]/40 dark:hover:border-[#3B82F6]/50 dark:hover:bg-[#152340]'
                              }`}
                            >
                              <span className="block text-xs truncate">
                                {isEn ? data.labelEn.split('(')[0] : data.labelId.split('(')[0]}
                              </span>
                              <span className={`text-xs block mt-0.5 tabular-nums ${isSel ? 'text-white/80' : 'text-[#687386] dark:text-[#8FA2BE]'}`}>
                                ×{data.multiplier}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Scientific disclaimer */}
                    <p className="text-xs text-[#687386] dark:text-[#8FA2BE] italic pt-1">
                      * {tdeeResult.limitationsNote}
                    </p>
                  </>
                )}
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 6. TARGET KALORI DAN MAKRONUTRIEN PREMIUM */}
              {/* ------------------------------------------------------------- */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E6C775]/65 dark:border-[#F5C451]/35 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#0F172A] dark:bg-[#F5C451]/15 text-[#F5C451] border border-[#E6C775]/40 dark:border-[#F5C451]/35 flex items-center justify-center font-bold text-xs">
                      6
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC] block">
                          {isEn ? '6. Daily Calorie & Macronutrient Targets' : '6. Target Kalori dan Makronutrien Harian (Terverifikasi)'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] flex items-center gap-1">
                          <Crown className="w-3 h-3 text-[#B8820D] dark:text-[#F5C451]" />
                          <span>PREMIUM</span>
                        </span>
                      </div>
                      <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                        {isEn
                          ? `Connected to your active strategy (${macroTargets.strategyTitle}):`
                          : `Terhubung langsung dengan strategi pembentukan tubuh (${macroTargets.strategyTitle}):`}
                      </span>
                    </div>
                  </div>
                  {isPremiumUnlockedState && (
                    <span className="text-sm font-bold text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                      {macroTargets.isPaused
                        ? isEn
                          ? 'Paused — Confirm Data'
                          : 'Dijeda — Konfirmasi Data'
                        : `~${macroTargets.dailyCalories} ${isEn ? 'kcal / day' : 'kkal / hari'}${
                            safetyGuard.isProvisional ? (isEn ? ' (Provisional)' : ' (Sementara)') : ''
                          }`}
                    </span>
                  )}
                </div>

                {!isPremiumUnlockedState ? (
                  <div className="p-4 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/30 space-y-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-[#B8820D] dark:text-[#F5C451] flex items-center justify-center shrink-0 border border-[#E6C775]/60 dark:border-[#F5C451]/30">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {isEn ? 'Daily Calorie & Macronutrient Targets are Locked' : 'Target Kalori dan Makronutrien Harian Terkunci'}
                        </h4>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5 leading-relaxed">
                          {isEn
                            ? 'Upgrade to StartSehat Premium to unlock verified daily calorie, protein, carb, fat, and hydration targets tailored to your muscle growth strategy.'
                            : 'Tingkatkan ke StartSehat Premium untuk membuka target harian kalori, protein, karbohidrat, dan lemak terverifikasi sesuai strategi pembentukan otot Anda.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeFeatureFocus('Target Kalori dan Makronutrien Harian (Terverifikasi)');
                        setIsUpgradeModalOpen(true);
                      }}
                      className="w-full sm:w-auto py-2 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
                    </button>
                  </div>
                ) : macroTargets.isPaused ? (
                  <div className="p-4 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="font-bold block">
                        {isEn ? 'Automatic Calorie & Macro Calculation Paused' : 'Perhitungan Target Kalori & Makro Dijeda'}
                      </span>
                      <p className="leading-relaxed">
                        {macroTargets.safetyPauseReason ||
                          safetyGuard.pauseReason ||
                          (isEn
                            ? 'Please go back to Step 6 and confirm valid age, height, and weight.'
                            : 'Kembali ke Langkah 6 untuk mengonfirmasi usia, tinggi, dan berat badan yang valid.')}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* 4 Macro Metrics: Calories, Protein, Carbs, Fat */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] border-b border-[#E4E8EF] dark:border-[#1E2F50] pb-3 text-xs text-center">
                      {/* Total Calories */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block font-medium">
                          {isEn ? 'Daily Energy Target' : 'Target Energi Harian'}
                        </span>
                        <span className="text-xl font-black text-[#202938] dark:text-[#F8FAFC] block mt-1 tabular-nums">
                          {macroTargets.dailyCalories}
                        </span>
                        <span className="text-xs text-[#315B96] dark:text-[#60A5FA] font-semibold block mt-0.5 tabular-nums">
                          {macroTargets.caloricDelta > 0
                            ? `+${macroTargets.caloricDelta} kkal surplus`
                            : macroTargets.caloricDelta < 0
                            ? `${macroTargets.caloricDelta} kkal defisit`
                            : 'Maintenance TDEE'}
                        </span>
                      </div>

                      {/* Protein */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-[#315B96] dark:text-[#60A5FA] block font-medium">
                          {isEn ? 'Protein (4 kcal/g)' : 'Protein (4 kkal/g)'}
                        </span>
                        <span className="text-xl font-black text-[#315B96] dark:text-[#60A5FA] block mt-1 tabular-nums">
                          {macroTargets.proteinGrams} g
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-0.5 tabular-nums">
                          {macroTargets.proteinCalories} kkal ({macroTargets.proteinPercentage}%) · {macroTargets.proteinPerKg}g/kg
                        </span>
                      </div>

                      {/* Carbohydrates */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-emerald-700 dark:text-emerald-400 block font-medium">
                          {isEn ? 'Carbohydrates (4 kcal/g)' : 'Karbohidrat (4 kkal/g)'}
                        </span>
                        <span className="text-xl font-black text-emerald-700 dark:text-emerald-400 block mt-1 tabular-nums">
                          {macroTargets.carbGrams} g
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-0.5 tabular-nums">
                          {macroTargets.carbCalories} kkal ({macroTargets.carbPercentage}%)
                        </span>
                      </div>

                      {/* Healthy Fats */}
                      <div className="py-2 sm:py-0 sm:px-3">
                        <span className="text-xs text-amber-700 dark:text-amber-400 block font-medium">
                          {isEn ? 'Healthy Fats (9 kcal/g)' : 'Lemak Sehat (9 kkal/g)'}
                        </span>
                        <span className="text-xl font-black text-amber-700 dark:text-amber-400 block mt-1 tabular-nums">
                          {macroTargets.fatGrams} g
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-0.5 tabular-nums">
                          {macroTargets.fatCalories} kkal ({macroTargets.fatPercentage}%)
                        </span>
                      </div>
                    </div>

                    {/* Visual Macronutrient Distribution Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-[#687386] dark:text-[#B0C0D8]">
                        <span>{isEn ? 'Macronutrient Energy Ratio:' : 'Distribusi Rasio Kalori Makronutrien:'}</span>
                        <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                          Protein {macroTargets.proteinPercentage}% · Karbo {macroTargets.carbPercentage}% · Lemak {macroTargets.fatPercentage}%
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-100 dark:bg-[#081020]">
                        <div
                          className="h-full bg-[#315B96] dark:bg-[#3B82F6]"
                          style={{ width: `${macroTargets.proteinPercentage}%` }}
                          title={`Protein: ${macroTargets.proteinPercentage}%`}
                        />
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${macroTargets.carbPercentage}%` }}
                          title={`Karbohidrat: ${macroTargets.carbPercentage}%`}
                        />
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${macroTargets.fatPercentage}%` }}
                          title={`Lemak: ${macroTargets.fatPercentage}%`}
                        />
                      </div>
                    </div>

                    {/* Mathematical Consistency Note */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-[#687386] dark:text-[#CBD5E1] text-xs">
                          {macroTargets.balanceNote}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#315B96] dark:text-[#60A5FA] font-semibold tabular-nums">
                        <Droplets className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Water:' : 'Air Minum:'} {(macroTargets.recommendedWaterMl / 1000).toFixed(1)} L/{isEn ? 'day' : 'hari'}</span>
                      </div>
                    </div>

                    {(safetyGuard.isProvisional ||
                      safetyGuard.warnings.length > 0 ||
                      safetyGuard.requiresProfessionalGuidance) && (
                      <div className="p-3.5 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-1 text-xs text-amber-900 dark:text-amber-200">
                        {safetyGuard.isProvisional && safetyGuard.provisionalReason && (
                          <p className="font-medium leading-relaxed">{safetyGuard.provisionalReason}</p>
                        )}
                        {safetyGuard.warnings.map((w) => (
                          <p key={w.code} className="leading-relaxed">
                            • {w.message}
                          </p>
                        ))}
                        {safetyGuard.requiresProfessionalGuidance && safetyGuard.medicalDisclaimer && (
                          <p className="text-[#687386] dark:text-[#B0C0D8] pt-1 leading-relaxed">
                            {safetyGuard.medicalDisclaimer}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 7. REKOMENDASI MAKANAN PREMIUM */}
              {/* ------------------------------------------------------------- */}
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111D35] border border-[#E6C775]/65 dark:border-[#F5C451]/35 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#0F172A] dark:bg-[#F5C451]/15 text-[#F5C451] border border-[#E6C775]/40 dark:border-[#F5C451]/35 flex items-center justify-center font-bold text-xs">
                      7
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                          {isEn ? '7. Curated Nutrient-Dense Foods & Sample Portions' : '7. Rekomendasi Makanan & Porsi Terukur'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FEF0C7] dark:bg-[#F5C451]/15 text-xs font-semibold text-[#92600A] dark:text-[#F5C451] flex items-center gap-1">
                          <Crown className="w-3 h-3 text-[#B8820D] dark:text-[#F5C451]" />
                          <span>PREMIUM</span>
                        </span>
                      </div>
                      <span className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                        {isEn
                          ? 'Whole-food sources with realistic portion sizes to help hit your daily macro targets'
                          : 'Bahan pangan berkualitas dengan takaran porsi terukur untuk mencukupi target harian:'}
                      </span>
                    </div>
                  </div>
                </div>

                {!isPremiumUnlockedState ? (
                  <div className="p-6 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-[#E6C775]/55 dark:border-[#F5C451]/30 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#E6C775]/60 dark:border-[#F5C451]/30 flex items-center justify-center text-[#B8820D] dark:text-[#F5C451] shrink-0">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div className="space-y-0.5">
                        <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {isEn ? 'Curated Meal & Portion Recommendations Locked' : 'Saran Makanan Personal Terkunci'}
                        </h4>
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] max-w-xl">
                          {isEn
                            ? 'Upgrade to StartSehat Premium to unlock curated whole-food sources, meal portion distributions, and customized dietary filters (High-Protein, Budget, Clean, Plant-Based).'
                            : 'Tingkatkan ke StartSehat Premium untuk membuka katalog bahan makanan berkualitas, takaran porsi terukur harian, dan filter diet personal (Tinggi Protein, Ekonomis, Rendah Lemak, Nabati).'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeFeatureFocus('Saran Makanan Personal');
                        setIsUpgradeModalOpen(true);
                      }}
                      className="w-full sm:w-auto py-2 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Upgrade to Premium' : 'Upgrade ke Premium'}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Country of Origin & Halal Context Strip */}
                    <div className="p-3.5 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-[#202938] dark:text-[#F8FAFC]">
                          <Globe className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                          <span className="font-semibold">
                            {isEn ? 'Cuisine Profile:' : 'Preferensi Kuliner:'}{' '}
                            {dailyMealPlanResult.countryDisplayName || (isEn ? 'International Balanced' : 'Standar Internasional')}
                          </span>
                          <span className="text-[#687386] dark:text-[#8FA2BE]">
                            ({dailyMealPlanResult.cuisineRegionLabel})
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            {halalPriority
                              ? isEn
                                ? 'Halal Priority (Pork & Alcohol Excluded)'
                                : 'Prioritas Halal (Bebas Babi & Alkohol)'
                              : isEn
                              ? 'Standard Halal-Safe Pool'
                              : 'Kurasi Standar'}
                          </span>
                        </span>
                      </div>

                      {dailyMealPlanResult.needsCountryPrompt && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                          <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                            {isEn
                              ? 'Showing balanced international halal foods. Optionally select your Country of Origin (for Dietary Preferences) to prioritize local dishes:'
                              : 'Menampilkan makanan standar internasional halal. Anda dapat memilih Country of Origin (opsional) agar rekomendasi cocok dengan kuliner daerah Anda:'}
                          </p>
                          <div className="w-full sm:w-64 shrink-0">
                            <CountrySelector
                              value={countryOfOrigin}
                              onChange={(code) => setCountryOfOrigin(code)}
                              language={isEn ? 'en' : 'id'}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Dietary Preference Filter Switcher */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {(
                        [
                          { id: 'all', label: isEn ? 'All Foods' : 'Semua Bahan' },
                          { id: 'high_protein', label: isEn ? 'High-Protein' : 'Tinggi Protein' },
                          { id: 'budget_friendly', label: isEn ? 'Budget-Friendly' : 'Ekonomis' },
                          { id: 'clean_eating', label: isEn ? 'Clean Eating' : 'Rendah Lemak' },
                          { id: 'plant_based', label: isEn ? 'Plant-Based' : 'Nabati' },
                        ] as { id: DietaryPreference; label: string }[]
                      ).map((pref) => {
                        const isSel = foodPreferenceFilter === pref.id;
                        return (
                          <button
                            key={pref.id}
                            type="button"
                            onClick={() => setFoodPreferenceFilter(pref.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs transition font-medium ${
                              isSel
                                ? 'bg-[#315B96] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white'
                                : 'bg-[#F5F7FA] dark:bg-[#0B1426] text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] dark:hover:bg-[#152340]'
                            }`}
                          >
                            {pref.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Food Item Cards Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {(showFullFoodMenu ? filteredFoods : filteredFoods.slice(0, 6)).map((food) => (
                        <div
                          key={food.id}
                          className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-2.5 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="text-xs font-medium text-[#315B96] dark:text-[#60A5FA]">
                                {food.categoryLabel}
                              </span>
                              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                {food.caloriesKcal} kkal
                              </span>
                            </div>

                            <h4 className="font-bold text-sm text-[#202938] dark:text-[#F8FAFC] leading-snug">
                              {isEn ? food.nameEn : food.name}
                            </h4>
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mt-0.5">
                              {food.servingSize} · {food.nutritionSource || 'TKPI/USDA'}
                            </span>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                            {/* Macro stats */}
                            <div className="grid grid-cols-3 divide-x divide-[#E4E8EF] dark:divide-[#1E2F50] text-center text-xs tabular-nums">
                              <div>
                                <span className="text-[#687386] dark:text-[#8FA2BE] mr-1">P</span>
                                <span className="font-bold text-[#315B96] dark:text-[#60A5FA]">{food.proteinG}g</span>
                              </div>
                              <div>
                                <span className="text-[#687386] dark:text-[#8FA2BE] mr-1">C</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">{food.carbsG}g</span>
                              </div>
                              <div>
                                <span className="text-[#687386] dark:text-[#8FA2BE] mr-1">F</span>
                                <span className="font-bold text-amber-600 dark:text-amber-400">{food.fatG}g</span>
                              </div>
                            </div>

                            {(food.halalNoteId || food.halalNoteEn) && (
                              <p className={`text-xs leading-relaxed ${
                                food.halalStatus === 'verify_source_warning'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}>
                                {food.halalStatus === 'verify_source_warning' ? '⚠ ' : '✓ '}
                                {isEn ? food.halalNoteEn || food.halalNoteId : food.halalNoteId || food.halalNoteEn}
                              </p>
                            )}

                            <p className="text-xs text-[#687386] dark:text-[#B0C0D8] italic line-clamp-2">
                              "{food.coachingTip}"
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {filteredFoods.length > 6 && (
                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={() => setShowFullFoodMenu(!showFullFoodMenu)}
                          className="text-xs text-[#315B96] dark:text-[#60A5FA] font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <span>{showFullFoodMenu ? (isEn ? 'Show Fewer Foods' : 'Tampilkan Lebih Sedikit') : (isEn ? `View All ${filteredFoods.length} Recommended Foods` : `Lihat Semua ${filteredFoods.length} Rekomendasi Bahan Pangan`)}</span>
                          {showFullFoodMenu ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}

                    {/* Dynamic Personalized Daily Meal Plan (3-5 Meals) */}
                    <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50] space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                          <Utensils className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA]" />
                          <span>
                            {isEn
                              ? `Personalized ${sampleMeals.length}-Meal Daily Plan:`
                              : `Rencana Menu Harian Personal (${sampleMeals.length} Waktu Makan):`}
                          </span>
                        </span>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                          {macroTargets.isPaused
                            ? isEn
                              ? 'Paused until biometrics are confirmed'
                              : 'Dijeda sampai data biometrik dikonfirmasi'
                            : isEn
                            ? `Total Scaled: ${dailyMealPlanResult.totalPlannedCalories} kcal · P ${dailyMealPlanResult.totalPlannedProtein}g · C ${dailyMealPlanResult.totalPlannedCarbs}g · F ${dailyMealPlanResult.totalPlannedFat}g`
                            : `Total Porsi Harian: ${dailyMealPlanResult.totalPlannedCalories} kkal · P ${dailyMealPlanResult.totalPlannedProtein}g · K ${dailyMealPlanResult.totalPlannedCarbs}g · L ${dailyMealPlanResult.totalPlannedFat}g`}
                        </span>
                      </div>

                      {macroTargets.isPaused || sampleMeals.length === 0 ? (
                        <div className="p-3.5 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200">
                          {macroTargets.safetyPauseReason ||
                            safetyGuard.pauseReason ||
                            (isEn
                              ? 'Daily portion scaling is paused until valid age, height, and weight are confirmed.'
                              : 'Pembagian porsi makan harian dijeda sampai data usia, tinggi, dan berat badan yang valid dikonfirmasi.')}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {sampleMeals.map((meal, mIdx) => {
                            let displayedCal = 0;
                            let displayedP = 0;
                            let displayedC = 0;
                            let displayedF = 0;
                            const resolvedItems = meal.suggestedFoods.map((f, fIdx) => {
                              const slotKey = `${mIdx}_${fIdx}`;
                              const chosenAltId = selectedSlotAlternatives[slotKey];
                              const matchedAlt = chosenAltId
                                ? f.alternatives?.find((a) => a.foodId === chosenAltId)
                                : undefined;
                              const activeEntry = matchedAlt
                                ? {
                                    ...f,
                                    foodId: matchedAlt.foodId,
                                    foodName: matchedAlt.foodName,
                                    portionDescription: matchedAlt.portionDescription,
                                    proteinG: matchedAlt.proteinG,
                                    carbsG: matchedAlt.carbsG,
                                    fatG: matchedAlt.fatG,
                                    caloriesKcal: matchedAlt.caloriesKcal,
                                    halalStatus: matchedAlt.halalStatus,
                                    halalNote: matchedAlt.halalNote,
                                    nutritionSource: matchedAlt.nutritionSource,
                                  }
                                : f;
                              displayedCal += activeEntry.caloriesKcal;
                              displayedP += activeEntry.proteinG;
                              displayedC += activeEntry.carbsG;
                              displayedF += activeEntry.fatG;
                              return { activeEntry, originalFood: f, slotKey, chosenAltId };
                            });

                            return (
                              <div
                                key={mIdx}
                                className="p-3.5 bg-[#F8FAFC] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#223457] space-y-2.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#202938] dark:text-[#F8FAFC] text-xs">
                                    {isEn ? meal.mealNameEn : meal.mealName}
                                  </span>
                                  <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold tabular-nums shrink-0">
                                    {displayedCal} kkal · P {Math.round(displayedP)}g · K {Math.round(displayedC)}g · L {Math.round(displayedF)}g
                                  </span>
                                </div>

                                <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                                  {meal.timingRecommendation}
                                </p>

                                <div className="space-y-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
                                  {resolvedItems.map(({ activeEntry, originalFood, slotKey, chosenAltId }) => (
                                    <div key={slotKey} className="space-y-1 text-xs">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                                            • {activeEntry.foodName}{' '}
                                            <span className="text-[#315B96] dark:text-[#60A5FA] font-mono">
                                              ({activeEntry.portionDescription})
                                            </span>
                                          </span>
                                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block tabular-nums">
                                            P {activeEntry.proteinG}g · K {activeEntry.carbsG}g · L {activeEntry.fatG}g · {activeEntry.nutritionSource || 'TKPI/USDA'}
                                          </span>
                                        </div>
                                        <span className="text-[#202938] dark:text-[#F8FAFC] shrink-0 font-mono text-xs font-bold tabular-nums">
                                          {activeEntry.caloriesKcal} kkal
                                        </span>
                                      </div>

                                      {activeEntry.halalStatus === 'verify_source_warning' && activeEntry.halalNote && (
                                        <p className="text-xs text-amber-700 dark:text-amber-300 leading-snug">
                                          ⚠ {activeEntry.halalNote}
                                        </p>
                                      )}

                                      {originalFood.alternatives && originalFood.alternatives.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                                            {isEn ? 'Swap:' : 'Alternatif:'}
                                          </span>
                                          {chosenAltId && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setSelectedSlotAlternatives((prev) => {
                                                  const next = { ...prev };
                                                  delete next[slotKey];
                                                  return next;
                                                })
                                              }
                                              className="text-xs px-1.5 py-0.5 rounded border border-[#315B96]/40 text-[#315B96] dark:text-[#60A5FA] hover:underline cursor-pointer"
                                            >
                                              {isEn ? 'Default' : 'Utama'}
                                            </button>
                                          )}
                                          {originalFood.alternatives.map((alt) => (
                                            <button
                                              key={alt.foodId}
                                              type="button"
                                              onClick={() =>
                                                setSelectedSlotAlternatives((prev) => ({
                                                  ...prev,
                                                  [slotKey]: alt.foodId,
                                                }))
                                              }
                                              className={`text-xs px-1.5 py-0.5 rounded border transition cursor-pointer ${
                                                chosenAltId === alt.foodId
                                                  ? 'bg-[#315B96] text-white border-[#315B96]'
                                                  : 'border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] hover:border-[#315B96]/50'
                                              }`}
                                            >
                                              {alt.foodName} ({alt.portionDescription})
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Important Transparency Notice */}
                    <div className="p-3.5 bg-blue-50/60 dark:bg-[#0E1E3B]/70 rounded-xl border border-blue-200 dark:border-[#25457A] flex items-start gap-2.5 text-xs text-[#202938] dark:text-[#CBD5E1]">
                      <Info className="w-4 h-4 text-[#315B96] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <span className="font-semibold text-[#315B96] dark:text-[#60A5FA] block text-xs">
                          {isEn ? 'Food Recommendation Notice:' : 'Catatan Pedoman Konsumsi:'}
                        </span>
                        <p className="text-xs leading-relaxed text-[#687386] dark:text-[#B0C0D8]">
                          {isEn
                            ? 'This section provides curated ingredient inspirations and realistic portion benchmarks to meet your daily energy and macro targets. It is a nutritional reference guideline, distinct from tracking actual daily intake. Adjust choices to your local pantry availability and dietary preferences.'
                            : 'Bagian ini adalah kurasi inspirasi bahan makanan dan acuan porsi referensi untuk membantu Anda memenuhi target makronutrien dan kalori harian. Ini merupakan panduan referensi gizi, bukan pelacak konsumsi riil. Sesuaikan pilihan dengan ketersediaan bahan dapur, anggaran, dan kenyamanan tubuh Anda.'}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Integrated Body Composition Modal Trigger */}
              {isBodyCompModalOpen && (
                <BodyCompositionModal
                  isOpen={isBodyCompModalOpen}
                  onClose={() => setIsBodyCompModalOpen(false)}
                  user={tempUserForModal}
                  initialMethod={selectedBodyCompMethod}
                  onSaved={(updatedUser) => {
                    if (updatedUser.latestBodyComposition) {
                      setPremiumResult(updatedUser.latestBodyComposition);
                      setBodyCompTrack('premium_deep_analysis');
                    }
                    setIsBodyCompModalOpen(false);
                  }}
                />
              )}
            </div>
          );
        })()}

        {/* Bottom Navigation Buttons */}
        <div className="mt-6 sm:mt-8 pt-4 border-t border-[#E4E8EF] dark:border-[#1E2F50] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="min-h-[44px] px-3.5 sm:px-4 py-2.5 rounded-xl border border-[#E4E8EF] dark:border-[#223457] dark:bg-[#0B1426] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] hover:text-[#202938] dark:hover:text-[#F8FAFC] transition flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{currentStep === 1 ? t('common.cancel', 'Cancel') : t('common.back', 'Back')}</span>
          </button>

          {currentStep <= 6 ? (
            <button
              type="button"
              onClick={() => handleNext()}
              className="min-h-[44px] px-4 sm:px-6 py-2.5 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm dark:shadow-[0_4px_14px_rgba(37,99,235,0.35)] shrink-0"
            >
              <span className="text-center">{currentStep === 6 ? t('onboarding.analyzeProgramBtn', 'Analyze My Program') : t('common.next', 'Next')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="min-h-[44px] px-4 sm:px-6 py-2.5 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm dark:shadow-[0_4px_14px_rgba(37,99,235,0.35)] shrink-0"
            >
              <span className="text-center">{t('onboarding.startPlanBtn', 'Start StartSehat Training Plan')}</span>
              <CheckCircle className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* In-Onboarding Premium Upgrade Modal */}
      {isUpgradeModalOpen && (
        <PremiumUpgradeModal
          isOpen={isUpgradeModalOpen}
          onClose={() => setIsUpgradeModalOpen(false)}
          user={currentUser || null}
          onUpdateUser={onUpdateUser}
          onConfirmUpgrade={(_price) => {
            setIsPremiumUnlockedState(true);
            setBodyCompTrack('premium_deep_analysis');
            setIsUpgradeModalOpen(false);
            const u = StorageService.getCurrentUser();
            if (u && onUpdateUser) {
              onUpdateUser(u);
            }
          }}
          defaultFeatureFocus={upgradeFeatureFocus}
        />
      )}
    </div>
  );
};
