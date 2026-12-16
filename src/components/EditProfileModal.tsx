import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  UserProfile,
  UserAssessment,
  FitnessLevel,
  AvailableEquipment,
  SpecificEquipment,
  WorkoutDuration,
  BodyComplaintLocation,
  PhysicalComplaintItem,
  ComplaintSeverity,
  MuscleGrowthStrategy,
  WorkoutSplitType,
} from '../types';
import {
  ActivityLevel,
  DietaryPreference,
  FoodAllergyType,
  FoodBudgetTier,
} from '../types/nutrition';
import { ACTIVITY_MULTIPLIERS } from '../services/nutritionEngine';
import { parseDislikedFoodsInput } from '../services/mealPlanEngine';
import { CountrySelector } from './CountrySelector';
import { getSplitOptions } from '../services/programEngine';
import {
  computeUserNutritionTargets,
  evaluateAiRecommendedPhysicalGoal,
  inferActivityLevelFromAssessment,
  PHYSICAL_GOAL_DEFINITIONS,
  PHYSICAL_GOAL_IDS,
  previewPhysicalGoalChangeImpact,
  recommendWorkoutProgramForUser,
  resolveActivePhysicalGoal,
} from '../services/physicalGoalService';
import { StorageService } from '../services/storageService';
import {
  checkUsernameAvailabilityInFirestore,
  claimOrUpdateIdentityInFirestore,
  saveUserProfileToFirestore,
} from '../services/firebase';
import {
  UsernameAvailabilityStatus,
  UsernameConflictError,
  UsernameValidationError,
  isGuestOrDemoUser,
  normalizeUsername,
  validateDisplayName,
  validateUsernameFormat,
} from '../services/usernameService';
import {
  X,
  Check,
  Save,
  User,
  AlertTriangle,
  Dumbbell,
  ChevronDown,
  AtSign,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Target,
  Calendar,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface DropdownOption<T extends string> {
  value: T;
  label: string;
}

interface ProfileDropdownProps<T extends string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
}

function ProfileDropdown<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: ProfileDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ left: 0, width: 220, maxHeight: 240 });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setIsOpen(false);
      return;
    }

    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const estimatedMenuHeight = Math.min(options.length * 38 + 12, 240);

    const openBelow = spaceBelow >= estimatedMenuHeight || spaceBelow >= spaceAbove;
    const clampedLeft = Math.max(8, Math.min(rect.left, viewportWidth - rect.width - 8));

    if (openBelow) {
      setMenuPos({
        top: rect.bottom + 6,
        bottom: undefined,
        left: clampedLeft,
        width: rect.width,
        maxHeight: Math.max(120, Math.min(260, spaceBelow)),
      });
    } else {
      setMenuPos({
        top: undefined,
        bottom: viewportHeight - rect.top + 6,
        left: clampedLeft,
        width: rect.width,
        maxHeight: Math.max(120, Math.min(260, spaceAbove)),
      });
    }
  }, [options.length]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
          isOpen
            ? 'border-[#315B96] dark:border-[#3B82F6] ring-2 ring-[#315B96]/15 dark:ring-[#3B82F6]/25'
            : 'border-[#E4E8EF] dark:border-[#223457] hover:border-[#C5D0E0] dark:hover:border-[#334E80]'
        } bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC]`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : ''}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[#687386] dark:text-[#8FA2BE] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#315B96] dark:text-[#60A5FA]' : ''
          }`}
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              maxHeight: `${menuPos.maxHeight}px`,
              zIndex: 80,
            }}
            className="overflow-y-auto rounded-xl border border-[#E4E8EF] dark:border-[#24385E] bg-white dark:bg-[#111D35] shadow-xl dark:shadow-[0_16px_40px_-8px_rgba(2,6,23,0.9)] p-1.5 space-y-0.5"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] font-semibold'
                      : 'text-[#202938] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#152340]'
                  }`}
                >
                  <span className="leading-snug">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#315B96] dark:text-[#60A5FA]" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onProfileUpdated: (updatedUser: UserProfile) => void;
  onRetakeFullQuestionnaire: () => void;
  onOpenEquipmentManager?: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onProfileUpdated,
  onRetakeFullQuestionnaire,
  onOpenEquipmentManager,
}) => {
  const { t, language } = useLanguage();
  const isId = language === 'id';
  const isGuestOrDemo = isGuestOrDemoUser(user);
  const assessment = user.assessment || ({} as UserAssessment);

  // Form states
  const [name, setName] = useState(user.name || '');
  const [usernameInput, setUsernameInput] = useState(
    user.usernameNormalized || user.username || ''
  );
  const [availabilityStatus, setAvailabilityStatus] = useState<UsernameAvailabilityStatus>('idle');
  const [availabilityMessage, setAvailabilityMessage] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const checkRequestIdRef = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);

  const [heightCm, setHeightCm] = useState<string>(assessment.heightCm ? String(assessment.heightCm) : '');
  const [weightKg, setWeightKg] = useState<string>(assessment.weightKg ? String(assessment.weightKg) : '');
  const [targetWeightKg, setTargetWeightKg] = useState<string>(
    assessment.targetWeightKg ? String(assessment.targetWeightKg) : ''
  );
  const [age, setAge] = useState<string>(assessment.age ? String(assessment.age) : '');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>(assessment.gender || 'male');

  const [level, setLevel] = useState<FitnessLevel>(assessment.level || 'beginner');
  const [trainingExperience, setTrainingExperience] = useState<
    'beginner_under_6m' | '6_to_12m' | '1_to_2y' | 'above_2y'
  >(assessment.trainingExperience || 'beginner_under_6m');
  const [recentConsistency, setRecentConsistency] = useState<'rare_0_1' | 'moderate_2_3' | 'consistent_4_plus'>(
    assessment.recentConsistency || 'moderate_2_3'
  );

  const [daysPerWeek, setDaysPerWeek] = useState<number>(assessment.daysPerWeek || 3);
  const [preferredDuration, setPreferredDuration] = useState<WorkoutDuration>(
    assessment.preferredDuration || '30_45_min'
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    inferActivityLevelFromAssessment(assessment)
  );

  // Country of Origin & Dietary Preferences (Optional, never auto-guessed from GPS/IP)
  const [countryOfOrigin, setCountryOfOrigin] = useState<string>(
    user.countryOfOrigin ?? assessment.countryOfOrigin ?? ''
  );
  const [halalPriority, setHalalPriority] = useState<boolean>(
    user.halalPriority ?? assessment.halalPriority ?? true
  );
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(
    user.dietaryPreference ?? assessment.dietaryPreference ?? 'all'
  );
  const [foodAllergies, setFoodAllergies] = useState<FoodAllergyType[]>(
    user.foodAllergies ?? assessment.foodAllergies ?? []
  );
  const [dislikedFoodsInput, setDislikedFoodsInput] = useState<string>(
    (user.dislikedFoods ?? assessment.dislikedFoods ?? []).join(', ')
  );
  const [foodBudget, setFoodBudget] = useState<FoodBudgetTier>(
    user.foodBudget ?? assessment.foodBudget ?? 'standard'
  );

  // Physical Goal & Custom Workout Schedule states
  const initialSavedGoal = resolveActivePhysicalGoal(user);
  const [selectedPhysicalGoal, setSelectedPhysicalGoal] = useState<MuscleGrowthStrategy>(initialSavedGoal);
  const [confirmGoalChangeChecked, setConfirmGoalChangeChecked] = useState<boolean>(false);
  const [applyRecommendedProgramOnGoalChange, setApplyRecommendedProgramOnGoalChange] = useState<boolean>(false);

  const initialSplit: WorkoutSplitType =
    user.customWorkoutSchedule?.selectedSplit || assessment.selectedSplit || 'ai_recommended';
  const [selectedSplit, setSelectedSplit] = useState<WorkoutSplitType>(initialSplit);

  const buildDefaultTrainingIndices = (count: number): number[] => {
    const clamped = Math.max(2, Math.min(6, count || 3));
    return [1, 2, 3, 4, 5, 6].slice(0, clamped);
  };
  const [trainingDayIndices, setTrainingDayIndices] = useState<number[]>(() => {
    if (user.customWorkoutSchedule?.trainingDayIndices?.length) {
      return [...user.customWorkoutSchedule.trainingDayIndices];
    }
    return buildDefaultTrainingIndices(assessment.daysPerWeek || 3);
  });

  const [equipment, setEquipment] = useState<AvailableEquipment>(assessment.equipment || 'bodyweight_only');
  const [hasPullUpBarAccess, setHasPullUpBarAccess] = useState<boolean>(
    Boolean(assessment.hasPullUpBarAccess || assessment.specificEquipment?.includes('pull_up_bar'))
  );
  const [hasBench, setHasBench] = useState<boolean>(
    Boolean(assessment.hasBench || assessment.specificEquipment?.includes('bench'))
  );
  const [hasDumbbells, setHasDumbbells] = useState<boolean>(
    Boolean(
      assessment.hasDumbbells ||
        equipment === 'home_dumbbells' ||
        equipment === 'full_gym' ||
        assessment.specificEquipment?.includes('dumbbells')
    )
  );
  const [hasBarbell, setHasBarbell] = useState<boolean>(
    Boolean(assessment.hasBarbell || equipment === 'full_gym' || assessment.specificEquipment?.includes('barbell'))
  );

  // Complaints / injuries
  const [hasNoComplaints, setHasNoComplaints] = useState<boolean>(
    Boolean(assessment.hasNoComplaints || (!assessment.complaints || assessment.complaints.length === 0))
  );
  const [complaintLocations, setComplaintLocations] = useState<BodyComplaintLocation[]>(() => {
    return (assessment.complaints || []).map((c) => c.location);
  });
  const [injuryNotes, setInjuryNotes] = useState<string>(assessment.injuryNotes || '');

  const [error, setError] = useState<string | null>(null);

  // Reset form values cleanly whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const latestAssessment = user.assessment || ({} as UserAssessment);
    setName(user.name || '');
    setUsernameInput(user.usernameNormalized || user.username || '');
    setAvailabilityStatus('idle');
    setAvailabilityMessage('');
    setIsSaving(false);
    setError(null);
    setHeightCm(latestAssessment.heightCm ? String(latestAssessment.heightCm) : '');
    setWeightKg(latestAssessment.weightKg ? String(latestAssessment.weightKg) : '');
    setTargetWeightKg(latestAssessment.targetWeightKg ? String(latestAssessment.targetWeightKg) : '');
    setAge(latestAssessment.age ? String(latestAssessment.age) : '');
    setGender(latestAssessment.gender || 'male');
    setLevel(latestAssessment.level || 'beginner');
    setTrainingExperience(latestAssessment.trainingExperience || 'beginner_under_6m');
    setRecentConsistency(latestAssessment.recentConsistency || 'moderate_2_3');
    const latestDays = latestAssessment.daysPerWeek || 3;
    setDaysPerWeek(latestDays);
    setPreferredDuration(latestAssessment.preferredDuration || '30_45_min');
    setActivityLevel(inferActivityLevelFromAssessment(latestAssessment));
    setCountryOfOrigin(user.countryOfOrigin ?? latestAssessment.countryOfOrigin ?? '');
    setHalalPriority(user.halalPriority ?? latestAssessment.halalPriority ?? true);
    setDietaryPreference(user.dietaryPreference ?? latestAssessment.dietaryPreference ?? 'all');
    setFoodAllergies(user.foodAllergies ?? latestAssessment.foodAllergies ?? []);
    setDislikedFoodsInput((user.dislikedFoods ?? latestAssessment.dislikedFoods ?? []).join(', '));
    setFoodBudget(user.foodBudget ?? latestAssessment.foodBudget ?? 'standard');
    setSelectedPhysicalGoal(resolveActivePhysicalGoal(user));
    setConfirmGoalChangeChecked(false);
    setApplyRecommendedProgramOnGoalChange(false);
    setSelectedSplit(
      user.customWorkoutSchedule?.selectedSplit || latestAssessment.selectedSplit || 'ai_recommended'
    );
    setTrainingDayIndices(
      user.customWorkoutSchedule?.trainingDayIndices?.length
        ? [...user.customWorkoutSchedule.trainingDayIndices]
        : buildDefaultTrainingIndices(latestDays)
    );
    const eq = latestAssessment.equipment || 'bodyweight_only';
    setEquipment(eq);
    setHasPullUpBarAccess(Boolean(latestAssessment.hasPullUpBarAccess || latestAssessment.specificEquipment?.includes('pull_up_bar')));
    setHasBench(Boolean(latestAssessment.hasBench || latestAssessment.specificEquipment?.includes('bench')));
    setHasDumbbells(
      Boolean(
        latestAssessment.hasDumbbells ||
          eq === 'home_dumbbells' ||
          eq === 'full_gym' ||
          latestAssessment.specificEquipment?.includes('dumbbells')
      )
    );
    setHasBarbell(Boolean(latestAssessment.hasBarbell || eq === 'full_gym' || latestAssessment.specificEquipment?.includes('barbell')));
    setHasNoComplaints(Boolean(latestAssessment.hasNoComplaints || (!latestAssessment.complaints || latestAssessment.complaints.length === 0)));
    setComplaintLocations((latestAssessment.complaints || []).map((c) => c.location));
    setInjuryNotes(latestAssessment.injuryNotes || '');
  }, [isOpen, user.id]);

  // Real-time debounced username availability check
  useEffect(() => {
    if (!isOpen || isGuestOrDemo) return;

    if (!usernameInput) {
      setAvailabilityStatus('invalid');
      setAvailabilityMessage(isId ? 'Username wajib diisi.' : 'Username is required.');
      return;
    }

    const formatVal = validateUsernameFormat(usernameInput, language);
    if (!formatVal.valid) {
      setAvailabilityStatus('invalid');
      setAvailabilityMessage(formatVal.errorMessage || '');
      return;
    }

    const currentNorm = normalizeUsername(user.usernameNormalized || user.username || '');
    if (currentNorm && formatVal.normalized === currentNorm) {
      setAvailabilityStatus('owned_by_self');
      setAvailabilityMessage(
        isId ? 'Username aktif Anda saat ini' : 'Your current active username'
      );
      return;
    }

    const requestId = ++checkRequestIdRef.current;
    setAvailabilityStatus('checking');
    setAvailabilityMessage(isId ? 'Memeriksa ketersediaan...' : 'Checking availability...');

    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailabilityInFirestore(usernameInput, user.id, language);
      if (checkRequestIdRef.current !== requestId) return;
      setAvailabilityStatus(res.status);
      setAvailabilityMessage(res.message);
    }, 380);

    return () => clearTimeout(timer);
  }, [isOpen, isGuestOrDemo, usernameInput, user.id, user.username, user.usernameNormalized, language, isId]);

  if (!isOpen) return null;

  const savedGoalForPreview = resolveActivePhysicalGoal(user);
  const goalChanged = selectedPhysicalGoal !== savedGoalForPreview;

  const parsedHeightRaw = heightCm.trim() !== '' ? parseFloat(heightCm) : NaN;
  const parsedWeightRaw = weightKg.trim() !== '' ? parseFloat(weightKg) : NaN;
  const parsedTargetWeightRaw = targetWeightKg.trim() !== '' ? parseFloat(targetWeightKg) : undefined;
  const parsedAgeRaw = age.trim() !== '' ? parseInt(age, 10) : NaN;

  const parsedHeightPreview = Number.isFinite(parsedHeightRaw) ? parsedHeightRaw : undefined;
  const parsedWeightPreview = Number.isFinite(parsedWeightRaw) ? parsedWeightRaw : undefined;
  const parsedTargetWeightPreview =
    parsedTargetWeightRaw !== undefined && Number.isFinite(parsedTargetWeightRaw)
      ? parsedTargetWeightRaw
      : undefined;
  const parsedAgePreview = Number.isFinite(parsedAgeRaw) ? parsedAgeRaw : undefined;

  const draftUserForEval: UserProfile = {
    ...user,
    activePhysicalGoal: selectedPhysicalGoal,
    assessment: {
      ...assessment,
      heightCm: parsedHeightPreview,
      weightKg: parsedWeightPreview,
      targetWeightKg: parsedTargetWeightPreview,
      age: parsedAgePreview,
      gender,
      level,
      trainingExperience,
      recentConsistency,
      daysPerWeek,
      preferredDuration,
      activityLevel,
      equipment,
      selectedSplit,
      muscleStrategy: selectedPhysicalGoal,
    },
  };

  const aiGoalRecommendation = evaluateAiRecommendedPhysicalGoal(draftUserForEval, language);
  const draftNutritionTargets = computeUserNutritionTargets(draftUserForEval, selectedPhysicalGoal, language);
  const safetyGuard = draftNutritionTargets.safetyGuard;
  const goalChangePreview = goalChanged
    ? previewPhysicalGoalChangeImpact(
        {
          ...draftUserForEval,
          activePhysicalGoal: savedGoalForPreview,
          assessment: {
            ...draftUserForEval.assessment!,
            muscleStrategy: savedGoalForPreview,
          },
        },
        selectedPhysicalGoal,
        language
      )
    : null;
  const aiProgramRec = recommendWorkoutProgramForUser(draftUserForEval, selectedPhysicalGoal, language);
  const splitOptions = getSplitOptions(draftUserForEval.assessment as UserAssessment, language);

  const handleSelectFrequencyDays = (nextDays: number) => {
    setDaysPerWeek(nextDays);
    setTrainingDayIndices(buildDefaultTrainingIndices(nextDays));
  };

  const handleToggleTrainingDayIndex = (dayIdx: number) => {
    const exists = trainingDayIndices.includes(dayIdx);
    if (exists) {
      if (trainingDayIndices.length <= 2) return;
      const next = trainingDayIndices.filter((d) => d !== dayIdx);
      setTrainingDayIndices(next);
      setDaysPerWeek(next.length);
    } else {
      if (trainingDayIndices.length >= 6) return;
      const next = [...trainingDayIndices, dayIdx].sort((a, b) => a - b);
      setTrainingDayIndices(next);
      setDaysPerWeek(next.length);
    }
  };

  const handleToggleComplaint = (loc: BodyComplaintLocation) => {
    if (complaintLocations.includes(loc)) {
      const next = complaintLocations.filter((l) => l !== loc);
      setComplaintLocations(next);
      if (next.length === 0) setHasNoComplaints(true);
    } else {
      setHasNoComplaints(false);
      setComplaintLocations([...complaintLocations, loc]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const showValidationError = (message: string) => {
      setError(message);
      formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const nameVal = validateDisplayName(name, language);
    if (!nameVal.valid) {
      showValidationError(nameVal.errorMessage || (isId ? 'Nama wajib diisi.' : 'Full name is required.'));
      return;
    }

    let nextNormalizedUsername = normalizeUsername(user.usernameNormalized || user.username || '');
    if (!isGuestOrDemo) {
      const unameVal = validateUsernameFormat(usernameInput, language);
      if (!unameVal.valid) {
        setAvailabilityStatus('invalid');
        setAvailabilityMessage(unameVal.errorMessage || '');
        showValidationError(unameVal.errorMessage || (isId ? 'Format username tidak valid.' : 'Invalid username format.'));
        return;
      }
      nextNormalizedUsername = unameVal.normalized;
    }

    const trimmedHeight = heightCm.trim();
    const trimmedWeight = weightKg.trim();
    const trimmedTargetWeight = targetWeightKg.trim();
    const trimmedAge = age.trim();

    const h = trimmedHeight === '' ? NaN : Number(trimmedHeight);
    const w = trimmedWeight === '' ? NaN : Number(trimmedWeight);
    const tw = trimmedTargetWeight !== '' ? Number(trimmedTargetWeight) : undefined;
    const a = trimmedAge === '' ? NaN : Number(trimmedAge);

    if (!Number.isFinite(a) || !Number.isInteger(a) || a < 10 || a > 95) {
      showValidationError(isId ? 'Usia harus berupa angka valid antara 10 - 95 tahun.' : 'Age must be a valid number between 10 - 95 years.');
      return;
    }
    if (!Number.isFinite(h) || h < 100 || h > 250) {
      showValidationError(t('editProfile.errorHeight', 'Height must be a valid number between 100 - 250 cm.'));
      return;
    }
    if (!Number.isFinite(w) || w < 25 || w > 300) {
      showValidationError(t('editProfile.errorWeight', 'Weight must be a valid number between 25 - 300 kg.'));
      return;
    }
    if (tw !== undefined) {
      const targetBmi = tw / Math.pow(h / 100, 2);
      if (!Number.isFinite(tw) || tw < 25 || tw > 300 || targetBmi < 14.5) {
        showValidationError(
          isId
            ? 'Target berat badan tidak realistis atau terlalu rendah untuk tinggi badan Anda. Sesuaikan target berat badan (BMI target minimal 14.5).'
            : 'Target weight is invalid or unrealistically low for your height (minimum target BMI 14.5).'
        );
        return;
      }
    }

    // Determine specific equipment list while preserving bands / machines if already owned
    const existingSpecific = assessment.specificEquipment || [];
    const hadBands = Boolean(
      user.equipmentInventory?.resistanceBands?.hasResistanceBands ||
        existingSpecific.includes('resistance_bands')
    );
    const hadCable = Boolean(
      user.equipmentInventory?.hasCableMachine ||
        existingSpecific.includes('cable_machine')
    );
    const hadGymMachines = Boolean(
      user.equipmentInventory?.hasGymMachine ||
        existingSpecific.includes('gym_machine')
    );

    let specific: SpecificEquipment[] = ['bodyweight', 'mat'];
    let effectiveHasDumbbells = hasDumbbells;
    let effectiveHasBench = hasBench;
    let effectiveHasBarbell = hasBarbell;
    let effectivePullUpBar = hasPullUpBarAccess;

    if (equipment === 'bodyweight_only') {
      effectiveHasDumbbells = false;
      effectiveHasBench = false;
      effectiveHasBarbell = false;
      specific = ['bodyweight', 'mat'];
      if (hasPullUpBarAccess) specific.push('pull_up_bar');
      if (hadBands) specific.push('resistance_bands');
    } else if (equipment === 'full_gym') {
      effectiveHasDumbbells = true;
      effectiveHasBench = true;
      effectiveHasBarbell = true;
      effectivePullUpBar = true;
      specific = [
        'bodyweight',
        'bench',
        'pull_up_bar',
        'resistance_bands',
        'mat',
        'barbell',
        'cable_machine',
        'gym_machine',
        'dumbbells',
      ];
    } else {
      if (hasPullUpBarAccess) specific.push('pull_up_bar');
      if (hasBench) specific.push('bench');
      if (hasDumbbells || equipment === 'home_dumbbells') specific.push('dumbbells');
      if (hasBarbell) specific.push('barbell');
      if (equipment === 'resistance_bands' || hadBands) specific.push('resistance_bands');
      if (hadCable) specific.push('cable_machine');
      if (hadGymMachines) specific.push('gym_machine');
    }

    const updatedComplaints: PhysicalComplaintItem[] = hasNoComplaints
      ? []
      : complaintLocations.map((loc) => ({
          location: loc,
          complaintType: 'nyeri',
          severityLevel: 'sedang' as ComplaintSeverity,
          side: 'kedua_sisi',
          recoveryStatus: 'aktif',
        }));

    if (goalChanged && !confirmGoalChangeChecked) {
      showValidationError(
        isId
          ? 'Mohon centang konfirmasi perubahan Physical Goal sebelum menyimpan perubahan.'
          : 'Please check the Physical Goal change confirmation box before saving.'
      );
      return;
    }

    const updatedData: Partial<UserAssessment> = {
      heightCm: h,
      weightKg: w,
      targetWeightKg: tw,
      age: isNaN(a) ? undefined : a,
      gender,
      goal: 'muscle_building',
      level,
      trainingExperience,
      recentConsistency,
      daysPerWeek,
      preferredDuration,
      activityLevel,
      selectedSplit,
      equipment,
      hasPullUpBarAccess: effectivePullUpBar,
      hasBench: effectiveHasBench,
      hasDumbbells: effectiveHasDumbbells,
      hasBarbell: effectiveHasBarbell,
      specificEquipment: specific,
      hasNoComplaints,
      complaints: updatedComplaints,
      injuryNotes,
      countryOfOrigin: countryOfOrigin.trim(),
      halalPriority,
      dietaryPreference,
      foodAllergies,
      dislikedFoods: parseDislikedFoodsInput(dislikedFoodsInput),
      foodBudget,
      dietaryPreferencesUpdatedAt: new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      const currentNorm = normalizeUsername(user.usernameNormalized || user.username || '');
      const identityChanged =
        !isGuestOrDemo &&
        (nameVal.cleanName !== (user.name || '').trim() ||
          nextNormalizedUsername !== currentNorm);

      if (identityChanged) {
        await claimOrUpdateIdentityInFirestore({
          uid: user.id,
          name: nameVal.cleanName,
          username: nextNormalizedUsername,
          currentUser: StorageService.getCurrentUser() || user,
          lang: language,
        });
      } else {
        const freshUser = StorageService.getCurrentUser();
        if (freshUser) {
          freshUser.name = nameVal.cleanName;
          StorageService.saveCurrentUser(freshUser);
        }
      }

      let updatedUser = StorageService.updateBasicProfile(updatedData);

      const initialDays = assessment.daysPerWeek || 3;
      const initialDuration = assessment.preferredDuration || '30_45_min';
      const initialIndices = user.customWorkoutSchedule?.trainingDayIndices || buildDefaultTrainingIndices(initialDays);
      const scheduleChanged =
        selectedSplit !== initialSplit ||
        daysPerWeek !== initialDays ||
        preferredDuration !== initialDuration ||
        JSON.stringify(trainingDayIndices) !== JSON.stringify(initialIndices);

      if (updatedUser && scheduleChanged && !(goalChanged && applyRecommendedProgramOnGoalChange)) {
        updatedUser = StorageService.applyCustomWorkoutSchedule({
          daysPerWeek,
          preferredDuration,
          selectedSplit,
          trainingDayIndices,
        }) || updatedUser;
      }

      if (updatedUser && goalChanged) {
        updatedUser = StorageService.changePhysicalGoal({
          nextGoal: selectedPhysicalGoal,
          applyRecommendedProgram: applyRecommendedProgramOnGoalChange,
          stageProgramProposalIfNeeded: !applyRecommendedProgramOnGoalChange,
          source:
            selectedPhysicalGoal === aiGoalRecommendation.recommendedGoal
              ? 'ai_accepted'
              : 'profile_edit',
        }) || updatedUser;
      }

      if (updatedUser) {
        if (!isGuestOrDemo) {
          saveUserProfileToFirestore(updatedUser).catch(() => {});
        }
        onProfileUpdated(updatedUser);
        onClose();
      } else {
        setError(t('editProfile.errorSave', 'Failed to update basic profile. Please try again.'));
      }
    } catch (err: any) {
      if (err instanceof UsernameConflictError || err?.code === 'username/already-taken') {
        const conflictMsg = isId
          ? 'Username sudah digunakan, coba username lain.'
          : 'Username is already taken, please try another one.';
        setAvailabilityStatus('taken');
        setAvailabilityMessage(conflictMsg);
        setError(conflictMsg);
      } else if (err instanceof UsernameValidationError) {
        setAvailabilityStatus('invalid');
        setAvailabilityMessage(err.message);
        setError(err.message);
      } else {
        const rawMsg = typeof err?.message === 'string' ? err.message : '';
        const isPermDenied =
          err?.code === 'permission-denied' ||
          rawMsg.toLowerCase().includes('missing or insufficient permissions');
        setError(
          isPermDenied
            ? isId
              ? 'Izin Firestore ditolak saat menyimpan username. Pastikan sesi login aktif dan aturan keamanan database sudah diterapkan.'
              : 'Firestore permission denied while saving username. Ensure your session is active and database security rules are deployed.'
            : rawMsg ||
              t('editProfile.errorSave', 'Failed to update basic profile. Please try again.')
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E8EF] dark:border-[#1E2F50] bg-[#F5F7FA] dark:bg-[#0B1426]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-athletic-heading tracking-wide text-[#202938] dark:text-[#F8FAFC]">
                {t('editProfile.title', 'Edit Profile & Fitness Preferences')}
              </h2>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                {t('editProfile.subtitle', 'Update your physical parameters, workout frequency, and equipment availability.')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#152340] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Form */}
        <form ref={formRef} noValidate onSubmit={handleSave} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Identitas Pengguna (Nama & Username) */}
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                {t('editProfile.fullName', 'Full Name / Nickname')}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                disabled={isSaving}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6] disabled:opacity-60"
                placeholder={t('editProfile.namePlaceholder', 'Your Name')}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                {isId ? 'Username Unik' : 'Unique Username'}
              </label>
              {isGuestOrDemo ? (
                <div className="px-3 py-2 text-xs rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#0B1426] text-[#687386] dark:text-[#8FA2BE]">
                  {isId
                    ? 'Masuk dengan akun permanen untuk mengatur @username.'
                    : 'Sign in with a permanent account to set @username.'}
                </div>
              ) : (
                <>
                  <div className="relative flex items-center">
                    <AtSign className="w-3.5 h-3.5 text-[#687386] dark:text-[#8FA2BE] absolute left-2.5 pointer-events-none" />
                    <input
                      type="text"
                      required
                      maxLength={20}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      disabled={isSaving}
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      className={`w-full pl-8 pr-8 py-2 text-xs rounded-lg border bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] focus:outline-hidden disabled:opacity-60 ${
                        availabilityStatus === 'taken' || availabilityStatus === 'invalid'
                          ? 'border-rose-400 dark:border-rose-600 focus:border-rose-500'
                          : availabilityStatus === 'available' || availabilityStatus === 'owned_by_self'
                          ? 'border-emerald-500/80 dark:border-emerald-500/80 focus:border-emerald-600'
                          : 'border-[#E4E8EF] dark:border-[#223457] focus:border-[#315B96] dark:focus:border-[#3B82F6]'
                      }`}
                      placeholder={isId ? 'rizky_fit' : 'alex_fit'}
                    />
                    <div className="absolute right-2.5 flex items-center">
                      {availabilityStatus === 'checking' && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB] dark:text-[#60A5FA]" />
                      )}
                      {(availabilityStatus === 'available' || availabilityStatus === 'owned_by_self') && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {(availabilityStatus === 'taken' || availabilityStatus === 'invalid') && (
                        <AlertCircle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                      )}
                    </div>
                  </div>
                  {availabilityMessage && (
                    <p
                      className={`text-xs font-medium ${
                        availabilityStatus === 'available' || availabilityStatus === 'owned_by_self'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : availabilityStatus === 'checking'
                          ? 'text-[#2563EB] dark:text-[#60A5FA]'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {availabilityMessage}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Antropometri */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] block uppercase tracking-wider">
              {t('editProfile.sectionPhysical', '1. Physical & Anthropometric Data')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.heightLabel', 'Height (cm)')}
                </label>
                <input
                  type="number"
                  step="any"
                  value={heightCm}
                  onChange={(e) => {
                    setHeightCm(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                  placeholder={t('common.heightPlaceholder', 'Tinggi badan (cm)')}
                  aria-required="true"
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.weightLabel', 'Current Weight (kg)')}
                </label>
                <input
                  type="number"
                  step="any"
                  value={weightKg}
                  onChange={(e) => {
                    setWeightKg(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                  placeholder={t('common.weightPlaceholder', 'Berat badan (kg)')}
                  aria-required="true"
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.targetWeightLabel', 'Target Weight (kg)')}
                </label>
                <input
                  type="number"
                  step="any"
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                  placeholder={t('common.targetWeightPlaceholder', 'Target berat badan (kg)')}
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.ageLabel', 'Age (Years)')}
                </label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                  placeholder={t('common.agePlaceholder', 'Masukkan umur')}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {isId ? 'Jenis Kelamin (Untuk BMR & Antropometri)' : 'Biological Sex (For BMR & Body Comp)'}
                </label>
                <ProfileDropdown<'male' | 'female' | 'other'>
                  value={gender}
                  onChange={(val) => setGender(val)}
                  ariaLabel={isId ? 'Jenis Kelamin' : 'Gender'}
                  options={[
                    { value: 'male', label: isId ? 'Laki-laki' : 'Male' },
                    { value: 'female', label: isId ? 'Perempuan' : 'Female' },
                    { value: 'other', label: isId ? 'Lainnya' : 'Other' },
                  ]}
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {isId ? 'Aktivitas Harian (Kalibrasi TDEE)' : 'Daily Activity Level (TDEE)'}
                </label>
                <ProfileDropdown<ActivityLevel>
                  value={activityLevel}
                  onChange={(val) => setActivityLevel(val)}
                  ariaLabel={isId ? 'Aktivitas Harian' : 'Activity Level'}
                  options={(Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).map((key) => ({
                    value: key,
                    label: isId ? ACTIVITY_MULTIPLIERS[key].labelId : ACTIVITY_MULTIPLIERS[key].labelEn,
                  }))}
                />
              </div>
            </div>
          </div>

          {/* Country of Origin & Dietary Preferences (Section 1B) */}
          <div className="space-y-3 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] uppercase tracking-wider flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Country of Origin (for Dietary Preferences)</span>
              </span>
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isId ? 'Halal Prioritas Aktif' : 'Halal Priority Active'}</span>
              </span>
            </div>

            <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
              Your country of origin helps StartSehat recommend foods that match your local cuisine and dietary habits.
            </p>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  Country of Origin (for Dietary Preferences) ({isId ? 'Opsional' : 'Optional'})
                </label>
                <CountrySelector
                  value={countryOfOrigin}
                  onChange={(code) => setCountryOfOrigin(code)}
                  language={language === 'en' ? 'en' : 'id'}
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {isId ? 'Preferensi Pola Makan' : 'Dietary Style'}
                </label>
                <ProfileDropdown<DietaryPreference>
                  value={dietaryPreference}
                  onChange={(val) => setDietaryPreference(val)}
                  ariaLabel={isId ? 'Preferensi Pola Makan' : 'Dietary Style'}
                  options={[
                    { value: 'all', label: isId ? 'Seimbang (Semua Halal)' : 'Balanced (All Halal)' },
                    { value: 'high_protein', label: isId ? 'Fokus Tinggi Protein' : 'High-Protein Focus' },
                    { value: 'budget_friendly', label: isId ? 'Ekonomis / Hemat' : 'Budget-Friendly' },
                    { value: 'clean_eating', label: isId ? 'Clean Eating / Rendah Lemak' : 'Clean Eating / Lean' },
                    { value: 'plant_based', label: isId ? 'Nabati (Plant-Based)' : 'Plant-Based' },
                  ]}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {isId ? 'Anggaran Pangan' : 'Food Budget'}
                </label>
                <ProfileDropdown<FoodBudgetTier>
                  value={foodBudget}
                  onChange={(val) => setFoodBudget(val)}
                  ariaLabel={isId ? 'Anggaran Pangan' : 'Food Budget'}
                  options={[
                    { value: 'economy', label: isId ? 'Ekonomis (Bahan Lokal Hemat)' : 'Economy (Budget Staples)' },
                    { value: 'standard', label: isId ? 'Standar Seimbang' : 'Standard Balanced' },
                    { value: 'flexible', label: isId ? 'Fleksibel (Premium & Variatif)' : 'Flexible (Wide Variety)' },
                  ]}
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {isId ? 'Makanan yang Tidak Disukai (pisahkan koma)' : 'Disliked Foods (comma-separated)'}
                </label>
                <input
                  type="text"
                  value={dislikedFoodsInput}
                  onChange={(e) => setDislikedFoodsInput(e.target.value)}
                  placeholder={isId ? 'Contoh: ikan, brokoli, alpukat' : 'e.g. fish, broccoli, avocado'}
                  className="w-full px-3 py-2 bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#24385E] rounded-lg text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#315B96] dark:focus:border-[#3B82F6]"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block">
                {isId ? 'Alergi atau Pantangan Bahan (Opsional)' : 'Food Allergies / Intolerances (Optional)'}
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
                          prev.includes(alg.id)
                            ? prev.filter((x) => x !== alg.id)
                            : [...prev, alg.id]
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
                          : 'bg-[#F5F7FA] dark:bg-[#0B1426] border-[#E4E8EF] dark:border-[#24385E] text-[#687386] dark:text-[#B0C0D8] hover:border-[#315B96]/50'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {isId ? alg.labelId : alg.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-[#687386] dark:text-[#B0C0D8] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={halalPriority}
                onChange={(e) => setHalalPriority(e.target.checked)}
                className="mt-0.5 rounded border-[#CBD5E1] text-[#315B96]"
              />
              <span>
                {isId
                  ? 'Prioritaskan makanan halal (menghindari babi & turunannya, alkohol/mirin, serta menampilkan peringatan verifikasi untuk produk/saus olahan).'
                  : 'Prioritize halal foods (excludes pork & alcohol/mirin, and shows source-verification notes on processed sauces/meats).'}
              </span>
            </label>
          </div>

          {/* Physical Goal & Rekomendasi AI (Section 1.5) */}
          <div className="space-y-3 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] uppercase tracking-wider flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />
                <span>{isId ? 'Physical Goal & Target Nutrisi' : 'Physical Goal & Nutrition Target'}</span>
              </span>
              <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE]">
                {isId ? 'Rekomendasi AI:' : 'AI Recommendation:'}{' '}
                <strong className="text-[#315B96] dark:text-[#60A5FA]">
                  {isId
                    ? PHYSICAL_GOAL_DEFINITIONS[aiGoalRecommendation.recommendedGoal].shortTitleId
                    : PHYSICAL_GOAL_DEFINITIONS[aiGoalRecommendation.recommendedGoal].shortTitleEn}
                </strong>
                {aiGoalRecommendation.isProvisional &&
                  (isId ? ' (Estimasi Sementara)' : ' (Provisional)')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PHYSICAL_GOAL_IDS.map((goalId) => {
                const def = PHYSICAL_GOAL_DEFINITIONS[goalId];
                const isSelected = selectedPhysicalGoal === goalId;
                const isAi = aiGoalRecommendation.recommendedGoal === goalId;
                const isCurrentlySaved = savedGoalForPreview === goalId;

                return (
                  <button
                    key={goalId}
                    type="button"
                    onClick={() => {
                      setSelectedPhysicalGoal(goalId);
                      setConfirmGoalChangeChecked(false);
                      setError(null);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#315B96] dark:bg-[#2563EB] text-white border-[#315B96] dark:border-[#3B82F6] shadow-xs'
                        : 'bg-[#F5F7FA] dark:bg-[#0B1426] text-[#202938] dark:text-[#F8FAFC] border-[#E4E8EF] dark:border-[#223457] hover:border-[#315B96]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-semibold mb-0.5">
                      <span className={isSelected ? 'text-amber-200' : 'text-[#315B96] dark:text-[#60A5FA]'}>
                        {isAi ? (isId ? 'Rekomendasi AI' : 'AI Pick') : isCurrentlySaved ? (isId ? 'Aktif' : 'Active') : ''}
                      </span>
                    </div>
                    <span className="text-xs font-bold block">
                      {isId ? def.shortTitleId : def.shortTitleEn}
                    </span>
                    <span
                      className={`text-xs block mt-0.5 leading-snug ${
                        isSelected ? 'text-white/85' : 'text-[#687386] dark:text-[#8FA2BE]'
                      }`}
                    >
                      {isId ? def.calorieFocusId : def.calorieFocusEn}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                  <span>{isId ? 'Analisis AI untuk Profil Anda' : 'AI Analysis for Your Profile'}</span>
                </span>
                {selectedPhysicalGoal !== aiGoalRecommendation.recommendedGoal && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPhysicalGoal(aiGoalRecommendation.recommendedGoal);
                      setConfirmGoalChangeChecked(false);
                    }}
                    className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    {isId ? 'Gunakan Rekomendasi AI' : 'Use AI Recommendation'}
                  </button>
                )}
              </div>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                {aiGoalRecommendation.rationale}
              </p>
              {aiGoalRecommendation.isProvisional && aiGoalRecommendation.provisionalReason && (
                <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
                  {aiGoalRecommendation.provisionalReason}
                </p>
              )}
            </div>

            {/* Nutrition Safety Guard Banner */}
            {(safetyGuard.isCalculationPaused ||
              safetyGuard.isProvisional ||
              safetyGuard.warnings.length > 0 ||
              safetyGuard.requiresProfessionalGuidance) && (
              <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-1.5 text-xs">
                <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-1 min-w-0">
                    <span className="font-bold block">
                      {safetyGuard.isCalculationPaused
                        ? isId
                          ? 'Perhitungan Nutrisi Dijeda oleh Safety Guard'
                          : 'Nutrition Calculation Paused by Safety Guard'
                        : safetyGuard.isProvisional
                        ? isId
                          ? 'Safety Guard Nutrisi · Target Sementara'
                          : 'Nutrition Safety Guard · Provisional Target'
                        : isId
                        ? 'Peringatan Safety Guard Nutrisi'
                        : 'Nutrition Safety Guard Advisory'}
                    </span>
                    {safetyGuard.pauseReason && <p className="leading-relaxed">{safetyGuard.pauseReason}</p>}
                    {!safetyGuard.isCalculationPaused && safetyGuard.provisionalReason && (
                      <p className="text-xs leading-relaxed">{safetyGuard.provisionalReason}</p>
                    )}
                    {safetyGuard.warnings.map((w) => (
                      <p key={w.code} className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                        • <strong>{w.title}:</strong> {w.message}
                      </p>
                    ))}
                    {safetyGuard.requiresProfessionalGuidance && safetyGuard.medicalDisclaimer && (
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {safetyGuard.medicalDisclaimer}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Explicit Confirmation Box when changing Physical Goal */}
            {goalChanged && goalChangePreview && (
              <div className="p-3.5 rounded-xl bg-[#EAF1FB] dark:bg-[#132549] border border-[#93C5FD] dark:border-[#3B82F6]/50 space-y-2.5 text-xs">
                <div className="font-bold text-[#1E3A8A] dark:text-[#DBEAFE]">
                  {isId
                    ? `Ringkasan Dampak Perubahan ke ${PHYSICAL_GOAL_DEFINITIONS[selectedPhysicalGoal].shortTitleId}`
                    : `Impact Summary: Switching to ${PHYSICAL_GOAL_DEFINITIONS[selectedPhysicalGoal].shortTitleEn}`}
                </div>

                {goalChangePreview.before.targets.isPaused || goalChangePreview.after.targets.isPaused ? (
                  <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                    {goalChangePreview.after.targets.safetyPauseReason ||
                      (isId
                        ? 'Target kalori dan makronutrien dijeda sementara sampai data usia, tinggi, dan berat badan valid dikonfirmasi.'
                        : 'Calorie and macronutrient targets are paused until valid age, height, and weight are confirmed.')}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                    <div className="p-2 rounded-lg bg-white/80 dark:bg-[#0B1426]">
                      <span className="text-[#687386] dark:text-[#8FA2BE] block">
                        {isId ? 'Kalori Harian' : 'Daily Calories'}
                      </span>
                      <strong className="text-[#202938] dark:text-[#F8FAFC]">
                        {goalChangePreview.before.targets.dailyCalories} → {goalChangePreview.after.targets.dailyCalories} kkal
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-white/80 dark:bg-[#0B1426]">
                      <span className="text-[#687386] dark:text-[#8FA2BE] block">Protein</span>
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {goalChangePreview.before.targets.proteinGrams}g → {goalChangePreview.after.targets.proteinGrams}g
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-white/80 dark:bg-[#0B1426]">
                      <span className="text-[#687386] dark:text-[#8FA2BE] block">
                        {isId ? 'Karbohidrat' : 'Carbs'}
                      </span>
                      <strong className="text-[#202938] dark:text-[#F8FAFC]">
                        {goalChangePreview.before.targets.carbGrams}g → {goalChangePreview.after.targets.carbGrams}g
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-white/80 dark:bg-[#0B1426]">
                      <span className="text-[#687386] dark:text-[#8FA2BE] block">
                        {isId ? 'Lemak' : 'Fat'}
                      </span>
                      <strong className="text-[#202938] dark:text-[#F8FAFC]">
                        {goalChangePreview.before.targets.fatGrams}g → {goalChangePreview.after.targets.fatGrams}g
                      </strong>
                    </div>
                  </div>
                )}

                <ul className="space-y-0.5 text-xs text-[#1E3A8A] dark:text-[#CBD5E1] list-disc pl-4">
                  {goalChangePreview.programDiffNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>

                <label className="flex items-start gap-2 pt-1 cursor-pointer text-xs text-[#1E3A8A] dark:text-[#DBEAFE]">
                  <input
                    type="checkbox"
                    checked={applyRecommendedProgramOnGoalChange}
                    onChange={(e) => setApplyRecommendedProgramOnGoalChange(e.target.checked)}
                    className="mt-0.5 rounded text-[#2563EB]"
                  />
                  <span>
                    {isId
                      ? `Sekaligus terapkan program AI disarankan (${goalChangePreview.suggestedProgram.programTitle}). Jika tidak dicentang, program latihan aktif Anda tetap aman & Anda dapat meninjau penyesuaiannya nanti.`
                      : `Also switch to the AI-recommended program (${goalChangePreview.suggestedProgram.programTitle}). Leave unchecked to keep your current workout program untouched.`}
                  </span>
                </label>

                <label className="flex items-start gap-2 pt-1 cursor-pointer text-xs font-semibold text-[#1E3A8A] dark:text-white">
                  <input
                    type="checkbox"
                    checked={confirmGoalChangeChecked}
                    onChange={(e) => {
                      setConfirmGoalChangeChecked(e.target.checked);
                      if (e.target.checked) setError(null);
                    }}
                    className="mt-0.5 rounded text-[#2563EB]"
                  />
                  <span>
                    {isId
                      ? 'Konfirmasi: Saya menyetujui perubahan Physical Goal & pembaruan target kalori/makro tanpa menghapus riwayat latihan atau catatan makan.'
                      : 'Confirm: Apply this Physical Goal & nutrition update while preserving all workout, meal, and progress logs.'}
                  </span>
                </label>
              </div>
            )}
          </div>

          {/* Pengalaman & Tingkat Latihan */}
          <div className="space-y-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] block uppercase tracking-wider">
              {t('editProfile.sectionTrainingExperience', '2. Training Experience & Level')}
            </span>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.trainingExperience', 'Training Experience')}
                </label>
                <ProfileDropdown<'beginner_under_6m' | '6_to_12m' | '1_to_2y' | 'above_2y'>
                  value={trainingExperience}
                  onChange={(val) => setTrainingExperience(val)}
                  ariaLabel={t('editProfile.trainingExperience', 'Training Experience')}
                  options={[
                    { value: 'beginner_under_6m', label: t('exp.beginner_under_6m', 'Beginner (Under 6 months)') },
                    { value: '6_to_12m', label: t('exp.6_to_12m', 'Early Intermediate (6 - 12 months)') },
                    { value: '1_to_2y', label: t('exp.1_to_2y', 'Intermediate (1 - 2 years)') },
                    { value: 'above_2y', label: t('exp.above_2y', 'Experienced (Over 2 years)') },
                  ]}
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.recentConsistency', 'Recent Consistency')}
                </label>
                <ProfileDropdown<'rare_0_1' | 'moderate_2_3' | 'consistent_4_plus'>
                  value={recentConsistency}
                  onChange={(val) => setRecentConsistency(val)}
                  ariaLabel={t('editProfile.recentConsistency', 'Recent Consistency')}
                  options={[
                    { value: 'rare_0_1', label: t('consistency.rare_0_1', 'Infrequent (0–1 sessions / week)') },
                    { value: 'moderate_2_3', label: t('consistency.moderate_2_3', 'Moderate (2–3 sessions / week)') },
                    { value: 'consistent_4_plus', label: t('consistency.consistent_4_plus', 'Consistent (4+ sessions / week)') },
                  ]}
                />
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.fitnessLevel', 'Fitness Level')}
                </label>
                <ProfileDropdown<FitnessLevel>
                  value={level}
                  onChange={(val) => setLevel(val)}
                  ariaLabel={t('editProfile.fitnessLevel', 'Fitness Level')}
                  options={[
                    { value: 'beginner', label: t('level.beginner', 'Beginner') },
                    { value: 'intermediate', label: t('level.intermediate', 'Intermediate') },
                    { value: 'advanced', label: t('level.advanced', 'Advanced') },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Jadwal, Split & Kustomisasi Program Latihan */}
          <div className="space-y-3 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>{t('editProfile.sectionSchedule', '3. Program Split, Schedule & Duration')}</span>
              </span>
              {selectedSplit !== 'ai_recommended' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSplit('ai_recommended');
                    handleSelectFrequencyDays(aiProgramRec.weeklyFrequency);
                  }}
                  className="text-xs font-semibold text-[#315B96] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  {isId ? 'Ikuti Rekomendasi Program AI' : 'Use AI Recommended Split'}
                </button>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] text-xs space-y-1">
              <div className="font-semibold text-[#202938] dark:text-[#F8FAFC]">
                {isId ? 'Rekomendasi Program AI:' : 'AI Program Pick:'}{' '}
                <span className="text-[#315B96] dark:text-[#60A5FA]">{aiProgramRec.programTitle}</span>
              </div>
              <p className="text-[#687386] dark:text-[#B0C0D8] leading-relaxed">{aiProgramRec.rationale}</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.weeklyFrequency', 'Weekly Frequency')}
                </label>
                <div className="flex gap-1.5">
                  {[2, 3, 4, 5, 6].map((d) => (
                    <button
                      type="button"
                      key={d}
                      onClick={() => handleSelectFrequencyDays(d)}
                      className={`flex-1 py-1.5 rounded-lg border text-xs font-semibold transition tabular-nums cursor-pointer ${
                        daysPerWeek === d
                          ? 'bg-[#315B96] dark:bg-[#2563EB] text-white border-[#315B96] dark:border-[#3B82F6]'
                          : 'bg-[#F5F7FA] dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {d} {isId ? 'Hr' : 'D'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block mb-1">
                  {t('editProfile.sessionDuration', 'Estimated Session Duration')}
                </label>
                <ProfileDropdown<WorkoutDuration>
                  value={preferredDuration}
                  onChange={(val) => setPreferredDuration(val)}
                  ariaLabel={t('editProfile.sessionDuration', 'Estimated Session Duration')}
                  options={[
                    { value: '20_30_min', label: t('duration.20_30_min', 'Short & Focused (20–30 Minutes)') },
                    { value: '30_45_min', label: t('duration.30_45_min', 'Standard Structured (30–45 Minutes)') },
                    { value: '45_60_min', label: t('duration.45_60_min', 'Comprehensive & Thorough (45–60 Minutes)') },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block">
                {isId ? 'Jenis Split Latihan (Kendali Penuh Pengguna):' : 'Workout Split Preference (User Full Control):'}
              </label>
              <ProfileDropdown<WorkoutSplitType>
                value={selectedSplit}
                onChange={(val) => setSelectedSplit(val)}
                ariaLabel={isId ? 'Jenis Split Latihan' : 'Workout Split'}
                options={splitOptions.map((opt) => ({
                  value: opt.id,
                  label: `${opt.title} — ${opt.subtitle}`,
                }))}
              />
            </div>

            {/* Interactive Training vs Rest Day Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#687386] dark:text-[#8FA2BE]">
                <span>
                  {isId
                    ? 'Atur Hari Latihan vs Hari Istirahat dalam Siklus 7 Hari (2–6 hari latihan):'
                    : 'Customize Training vs Rest Days in 7-Day Cycle (2–6 training days):'}
                </span>
                <span className="font-semibold text-[#315B96] dark:text-[#60A5FA] tabular-nums">
                  {trainingDayIndices.length} {isId ? 'Latihan' : 'Train'} · {7 - trainingDayIndices.length}{' '}
                  {isId ? 'Istirahat' : 'Rest'}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {[1, 2, 3, 4, 5, 6, 7].map((dayIdx) => {
                  const isTrain = trainingDayIndices.includes(dayIdx);
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      onClick={() => handleToggleTrainingDayIndex(dayIdx)}
                      className={`py-2 px-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                        isTrain
                          ? 'bg-[#315B96] dark:bg-[#2563EB] text-white border-[#315B96] dark:border-[#3B82F6]'
                          : 'bg-[#F5F7FA] dark:bg-[#0B1426] text-[#687386] dark:text-[#8FA2BE] border-dashed border-[#CBD5E1] dark:border-[#24385E]'
                      }`}
                    >
                      <span className="block tabular-nums">H{dayIdx}</span>
                      <span className="text-xs block mt-0.5">
                        {isTrain ? (isId ? 'Latih' : 'Train') : isId ? 'Rest' : 'Rest'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pilihan Peralatan */}
          <div className="space-y-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] block uppercase tracking-wider">
              {t('editProfile.sectionEquipment', '4. Available Workout Equipment')}
            </span>
            <div className="space-y-2 text-xs">
              <label className="text-xs text-[#687386] dark:text-[#B0C0D8] block">
                {t('editProfile.equipmentCategory', 'Primary Equipment Category:')}
              </label>
              <ProfileDropdown<AvailableEquipment>
                value={equipment}
                ariaLabel={t('editProfile.equipmentCategory', 'Primary Equipment Category:')}
                onChange={(eq) => {
                  setEquipment(eq);
                  if (eq === 'full_gym') {
                    setHasDumbbells(true);
                    setHasBench(true);
                    setHasBarbell(true);
                    setHasPullUpBarAccess(true);
                  } else if (eq === 'bodyweight_only') {
                    setHasDumbbells(false);
                    setHasBench(false);
                    setHasBarbell(false);
                  } else if (eq === 'home_dumbbells') {
                    setHasDumbbells(true);
                    setHasBarbell(false);
                  }
                }}
                options={[
                  { value: 'bodyweight_only', label: t('onboarding.eqBodyweight', 'No Equipment (Bodyweight Only)') },
                  { value: 'home_dumbbells', label: t('onboarding.eqDumbbells', 'Home Dumbbells') },
                  { value: 'resistance_bands', label: t('onboarding.eqBands', 'Resistance Bands') },
                  { value: 'full_gym', label: t('onboarding.eqGym', 'Full Gym Access') },
                ]}
              />

              <div className="pt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#0B1426] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasDumbbells}
                    onChange={(e) => setHasDumbbells(e.target.checked)}
                    className="rounded text-[#315B96]"
                  />
                  <span className="text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                    {t('equipment.dumbbells', 'Dumbbells')}
                  </span>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#0B1426] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasPullUpBarAccess}
                    onChange={(e) => setHasPullUpBarAccess(e.target.checked)}
                    className="rounded text-[#315B96]"
                  />
                  <span className="text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                    {t('equipment.pull_up_bar', 'Pull-Up Bar')}
                  </span>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#0B1426] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasBench}
                    onChange={(e) => setHasBench(e.target.checked)}
                    className="rounded text-[#315B96]"
                  />
                  <span className="text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                    {t('equipment.bench', 'Workout Bench')}
                  </span>
                </label>

                <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-[#F5F7FA] dark:bg-[#0B1426] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasBarbell}
                    onChange={(e) => setHasBarbell(e.target.checked)}
                    className="rounded text-[#315B96]"
                  />
                  <span className="text-xs font-medium text-[#202938] dark:text-[#F8FAFC]">
                    {t('equipment.barbell', 'Barbell & Plates')}
                  </span>
                </label>
              </div>

              {onOpenEquipmentManager && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenEquipmentManager();
                  }}
                  className="mt-2 w-full py-2.5 px-3 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] hover:bg-[#315B96] hover:text-white dark:hover:bg-[#2563EB] border border-[#BFDBFE] dark:border-[#3B82F6]/40 text-[#315B96] dark:text-[#60A5FA] dark:hover:text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>
                    {language === 'en'
                      ? 'Configure Detailed Equipment (Dumbbell Weights, Bench, Band)'
                      : 'Kelola Detail Alat (Berat Dumbbell, Bench, Band)'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Keluhan Sendi & Cedera */}
          <div className="space-y-2 pt-2 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <span className="text-xs font-bold text-[#315B96] dark:text-[#60A5FA] block uppercase tracking-wider">
              {t('editProfile.sectionComplaints', '5. Joint Sensitivities, Complaints, or Areas to Protect')}
            </span>
            <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
              {t('editProfile.complaintsHelp', 'The workout generator will automatically avoid risky movements or substitute joint-safe variations.')}
            </p>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/35 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasNoComplaints}
                  onChange={(e) => {
                    setHasNoComplaints(e.target.checked);
                    if (e.target.checked) setComplaintLocations([]);
                  }}
                  className="rounded text-emerald-600"
                />
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  {t('complaint.noneLabel', 'I do not have any joint pain or injury complaints (Complaint-Free)')}
                </span>
              </label>

              {!hasNoComplaints && (
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#223457] space-y-2">
                  <span className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                    {t('editProfile.selectJointsPrompt', 'Select sensitive / painful joints to protect:')}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: 'bahu', label: t('complaint.loc.bahu', 'Shoulder') },
                      { id: 'lutut', label: t('complaint.loc.lutut', 'Knee') },
                      { id: 'punggung_bawah', label: t('complaint.loc.punggung_bawah', 'Lower Back') },
                      { id: 'pergelangan_tangan', label: t('complaint.loc.pergelangan_tangan', 'Wrist') },
                      { id: 'leher', label: t('complaint.loc.leher', 'Neck') },
                      { id: 'siku', label: t('complaint.loc.siku', 'Elbow') },
                    ].map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => handleToggleComplaint(item.id as BodyComplaintLocation)}
                        className={`p-2 rounded-lg border text-left text-xs font-medium transition ${
                          complaintLocations.includes(item.id as BodyComplaintLocation)
                            ? 'bg-[#315B96] dark:bg-[#2563EB] text-white border-[#315B96] dark:border-[#3B82F6]'
                            : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#24385E] text-[#202938] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={injuryNotes}
                    onChange={(e) => setInjuryNotes(e.target.value)}
                    placeholder={t('editProfile.injuryNotesPlaceholder', 'Additional injury notes (e.g., pain during overhead pressing)')}
                    className="w-full px-3 py-2 rounded-lg border border-[#E4E8EF] dark:border-[#223457] bg-white dark:bg-[#081020] text-xs text-[#202938] dark:text-[#F8FAFC]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#E4E8EF] dark:border-[#1E2F50]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onRetakeFullQuestionnaire();
              }}
              className="text-xs text-[#687386] dark:text-[#B0C0D8] hover:text-[#315B96] dark:hover:text-[#60A5FA] underline"
            >
              {t('editProfile.retakeFull', 'Retake Full Questionnaire')}
            </button>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2 rounded-xl border border-[#E4E8EF] dark:border-[#24385E] dark:bg-[#152340] text-xs font-semibold text-[#687386] dark:text-[#E2EAF6] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] transition"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={
                  isSaving ||
                  (!isGuestOrDemo &&
                    (availabilityStatus === 'checking' ||
                      availabilityStatus === 'taken' ||
                      availabilityStatus === 'invalid'))
                }
                className="flex-1 sm:flex-none px-5 py-2 rounded-xl bg-[#315B96] hover:bg-[#244778] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSaving
                    ? isId
                      ? 'Menyimpan...'
                      : 'Saving...'
                    : t('editProfile.saveBtn', 'Save Profile Changes')}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
