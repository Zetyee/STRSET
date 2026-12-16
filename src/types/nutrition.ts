import { MuscleGrowthStrategy } from './index';
export type { MuscleGrowthStrategy };

export type ActivityLevel =
  | 'sedentary'          // Pekerjaan duduk di meja, aktivitas harian minimal di luar olahraga (< 4.000 langkah/hari)
  | 'lightly_active'     // Aktivitas harian ringan: kombinasi duduk, berdiri & jalan kaki (~4.000-7.000 langkah/hari) di luar olahraga
  | 'moderately_active'  // Aktivitas harian aktif: banyak berdiri & bergerak (~7.000-10.000 langkah/hari) di luar olahraga
  | 'very_active'        // Pekerjaan fisik berat atau aktivitas harian sangat tinggi (> 10.000-14.000 langkah/hari) di luar olahraga
  | 'extremely_active';  // Pekerjaan fisik manual sangat berat sepanjang hari (> 14.000+ langkah/hari) di luar olahraga

export type TrainingIntensity = 'light' | 'moderate' | 'vigorous';

export interface BmrCalculationResult {
  mifflinStJeorBmr: number;
  katchMcArdleBmr?: number;
  chosenBmr: number;
  formulaUsed: 'mifflin_st_jeor' | 'katch_mcardle';
  formulaExplanation: string;
  scientificReference: string;
}

export interface TdeeCalculationResult {
  bmr: number;
  activityLevel: ActivityLevel;
  activityMultiplier: number; // Pure non-exercise lifestyle/NEAT multiplier (excludes structured workouts)
  nonExerciseTdee?: number; // Math.round(bmr * activityMultiplier)
  exerciseDailyCalories?: number; // Average daily net calories from structured workouts (EAT)
  exerciseSessionCalories?: number; // Net calories burned per structured workout session
  sessionDurationMinutes?: number;
  trainingIntensity?: TrainingIntensity;
  estimatedTdee: number;
  trainingDaysPerWeek: number;
  explanation: string;
  limitationsNote: string;
}

export type NutritionSafetySeverity = 'info' | 'warning' | 'critical';
export type NutritionSafetyDataStatus = 'valid' | 'provisional' | 'paused_invalid' | 'paused_inconsistent';
export type BodyCompValidityStatus = 'valid' | 'missing' | 'expired' | 'inconsistent';
export type WeightTrendDirection = 'losing' | 'stable' | 'gaining' | 'unknown';
export type BmiScreeningCategory = 'underweight' | 'normal' | 'overweight' | 'obese' | 'unknown';

export interface NutritionSafetyWarning {
  code: string;
  severity: NutritionSafetySeverity;
  title: string;
  message: string;
}

export interface NutritionSafetyGuardReport {
  isCalculationPaused: boolean;
  isProvisional: boolean;
  dataStatus: NutritionSafetyDataStatus;
  pauseReason?: string;
  provisionalReason?: string;
  medicalDisclaimer?: string;
  requiresProfessionalGuidance: boolean;
  bodyCompStatus: BodyCompValidityStatus;
  bodyCompAgeDays?: number;
  bodyCompReason?: string;
  bmi?: number;
  bmiScreening: BmiScreeningCategory;
  isUnder18: boolean;
  isUnderweight: boolean;
  isObese: boolean;
  isMacroCalorieConsistent: boolean;
  macroCalorieMismatchKcal?: number;
  weightTrend: {
    direction: WeightTrendDirection;
    deltaKg?: number;
    daysSpan?: number;
    weeklyRateKg?: number;
    isRapidChange?: boolean;
  };
  individualizedCalorieFloor: number;
  individualizedCalorieCeiling: number;
  maxSafeDeficitKcal: number;
  maxSafeSurplusKcal: number;
  blockAiCuttingRecommendation: boolean;
  blockAiCuttingReason?: string;
  neutralizeCaloricDeficit: boolean;
  warnings: NutritionSafetyWarning[];
}

export interface MacronutrientTargets {
  dailyCalories: number;
  caloricDelta: number; // e.g. +400, +250, -450, 0
  strategy: MuscleGrowthStrategy;
  strategyTitle: string;
  proteinGrams: number;
  proteinCalories: number;
  proteinPercentage: number;
  proteinPerKg: number;
  carbGrams: number;
  carbCalories: number;
  carbPercentage: number;
  fatGrams: number;
  fatCalories: number;
  fatPercentage: number;
  recommendedWaterMl: number;
  balanceNote: string;
  personalizationSummary?: string;
  isPaused?: boolean;
  isProvisional?: boolean;
  safetyPauseReason?: string;
  safetyWarnings?: NutritionSafetyWarning[];
}

export type FoodCategory = 'protein' | 'carbohydrate' | 'healthy_fat' | 'vegetable_fiber';

export type DietaryPreference = 'all' | 'high_protein' | 'budget_friendly' | 'plant_based' | 'clean_eating';

export type FoodAllergyType =
  | 'dairy'
  | 'egg'
  | 'shellfish'
  | 'fish'
  | 'peanut'
  | 'tree_nut'
  | 'soy'
  | 'gluten'
  | 'sesame';

export type FoodBudgetTier = 'economy' | 'standard' | 'flexible';

export type HalalStatus =
  | 'inherently_halal'
  | 'halal_certified_source'
  | 'verify_source_warning';

export type CuisineRegion =
  | 'indonesia'
  | 'southeast_asia'
  | 'east_asia'
  | 'south_asia'
  | 'middle_east'
  | 'europe_med'
  | 'americas'
  | 'africa'
  | 'oceania'
  | 'international';

export interface FoodItemRecommendation {
  id: string;
  name: string;
  nameEn: string;
  category: FoodCategory;
  categoryLabel: string;
  servingSize: string;
  servingGrams: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  caloriesKcal: number;
  dietaryTags: string[];
  keyBenefits: string;
  coachingTip: string;
  isBudgetFriendly?: boolean;
  // Personalized, regional, halal & dynamic portion metadata
  halalStatus?: HalalStatus;
  halalNoteId?: string;
  halalNoteEn?: string;
  hiddenIngredientRiskId?: string;
  hiddenIngredientRiskEn?: string;
  cuisines?: CuisineRegion[];
  countryCodes?: string[];
  allergens?: FoodAllergyType[];
  suitableGoals?: MuscleGrowthStrategy[];
  unitType?: 'g' | 'ml';
  fiberG?: number;
  nutritionSource?: 'TKPI' | 'USDA' | 'Kemenkes';
  minPortionGrams?: number;
  maxPortionGrams?: number;
  portionStepGrams?: number;
  alternativeIds?: string[];
  dislikeKeywords?: string[];
  budgetTier?: FoodBudgetTier;
}

export interface SuggestedMealAlternative {
  foodId: string;
  foodName: string;
  foodNameEn?: string;
  gramsOrMl: number;
  unit: 'g' | 'ml';
  portionDescription: string;
  proteinG: number;
  carbsG: number;
  fatG: number;
  caloriesKcal: number;
  halalStatus?: HalalStatus;
  halalNote?: string;
  nutritionSource?: 'TKPI' | 'USDA' | 'Kemenkes';
}

export type MealPlanSlotType =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'afternoon_snack'
  | 'dinner';

export interface SuggestedMealFood {
  foodId: string;
  foodName: string;
  foodNameEn?: string;
  gramsOrMl?: number;
  unit?: 'g' | 'ml';
  portionDescription: string;
  proteinG: number;
  carbsG: number;
  fatG: number;
  caloriesKcal: number;
  halalStatus?: HalalStatus;
  halalNote?: string;
  hiddenIngredientRisk?: string;
  nutritionSource?: 'TKPI' | 'USDA' | 'Kemenkes';
  alternatives?: SuggestedMealAlternative[];
}

export interface SampleMealPlan {
  mealName: string;
  mealNameEn: string;
  slotType?: MealPlanSlotType;
  targetSlotCalories?: number;
  timingRecommendation: string;
  suggestedFoods: SuggestedMealFood[];
  totalMealCalories: number;
  totalMealProtein: number;
  totalMealCarbs: number;
  totalMealFat: number;
  isRemainingBudgetAdjusted?: boolean;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type CookingMethod =
  | 'rebus'          // boiled
  | 'kukus'          // steamed
  | 'panggang'       // grilled / baked
  | 'bakar'          // direct char-grilled
  | 'goreng'         // pan / deep fried
  | 'goreng_tepung'  // breaded / battered fried
  | 'goreng_mentega' // butter fried / sauteed in butter
  | 'tumis'          // stir-fried
  | 'mentah'         // raw / fresh
  | 'other';         // other methods

export type WeightState = 'cooked' | 'raw';

export interface FoodExtraIngredient {
  id: string;
  extraId?: string;
  name: string;
  nameEn?: string;
  type: 'oil' | 'butter' | 'flour' | 'sauce' | 'seasoning' | 'other';
  amountGrams: number;
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export type ItemKind = 'food' | 'beverage';
export type ServingUnit = 'gram' | 'ml' | 'scoop' | 'cup' | 'glass' | 'bottle' | 'portion';

export type NutritionDataSource =
  | 'database_product'
  | 'brand_label'
  | 'database_reference'
  | 'external_database'
  | 'ai_estimation'
  | 'manual_entry';

export interface FoodAttributeProfile {
  cut?: string;
  skinState?: 'with_skin' | 'skinless' | 'unspecified';
  boneState?: 'bone_in' | 'boneless' | 'unspecified';
  eggPart?: 'whole' | 'white_only' | 'yolk_only' | 'unspecified';
  brand?: string;
  variant?: string;
  cookingMethod?: CookingMethod;
  weightState?: WeightState;
  negativeModifiers?: string[];
}

export interface ProductCandidateOption {
  foodKey: string;
  displayName: string;
  brand?: string;
  variant?: string;
  packSizeLabel?: string;
  caloriesPer100: number;
  proteinPer100: number;
  carbsPer100: number;
  fatPer100: number;
  unitLabel: '100ml' | '100g';
  confidenceScore: number;
  sourceLabel: string;
}

export interface LoggedFoodItem {
  id: string;
  name: string;
  originalQuery?: string;
  itemKind?: ItemKind; // 'food' or 'beverage'
  foodKey?: string;
  category?: FoodCategory | string;
  weightGrams: number;
  volumeMl?: number;
  servingUnit?: ServingUnit;
  cookingMethod: CookingMethod;
  weightState: WeightState;
  extras: FoodExtraIngredient[];
  mealType: MealType;
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  isEstimated?: boolean;
  confidence?: 'high' | 'medium' | 'low';
  estimationNote?: string;
  loggedAt: string; // ISO string
  updatedAt?: string; // ISO string updated on edit
  brandOrLabel?: string;
  productVariant?: string;
  dataSource?: NutritionDataSource;
  sourceLabel?: string;
  foodAttributes?: FoodAttributeProfile;
  exactMatchNotFound?: boolean;
  isWaterHydration?: boolean; // Plain water adds to daily hydration volume without calories
  confirmationGroupId?: string; // Deterministic idempotency token for multi-component camera meal logging
  nutritionBasisNote?: string;
}

export type PhotoRecognitionStatus =
  | 'recognized'
  | 'uncertain_portion'
  | 'blurry'
  | 'poor_lighting'
  | 'unrecognized'
  | 'non_food';

export type PhotoComponentRole = 'main' | 'side' | 'sauce_topping' | 'beverage';

export type PhotoNutritionSource = 'startset_db' | 'ai_visual_estimate' | 'user_custom';

export type PhotoPortionScope = 'single_serving' | 'communal_platter' | 'buffet_container';

export interface RecognizedFoodComponentRaw {
  name: string;
  nameEn?: string;
  role: PhotoComponentRole;
  category: FoodCategory | 'beverage' | 'mixed_food';
  estimatedAmount: number;
  unit: 'g' | 'ml';
  cookingMethod: CookingMethod;
  weightState?: WeightState;
  isPreparedNutritionIncluded?: boolean;
  portionConfidence: 'high' | 'medium' | 'low';
  portionNote?: string;
  referencePer100g: {
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG?: number;
  };
  suspectedAllergens?: FoodAllergyType[];
  halalAlert?: 'clear' | 'verify_source' | 'non_halal_warning';
  halalReason?: string;
}

export interface PhotoFoodRecognitionRawResponse {
  recognitionStatus: PhotoRecognitionStatus;
  dishSummary: string;
  dishSummaryEn?: string;
  isMultiComponent: boolean;
  portionScope?: PhotoPortionScope;
  estimatedFrameCoveragePct?: number;
  imageQualityIssues: string[];
  overallConfidence: 'high' | 'medium' | 'low';
  portionUncertaintyReason?: string;
  components: RecognizedFoodComponentRaw[];
  coachingFeedback?: string;
}

export interface AnalyzedPlateComponent {
  id: string;
  name: string;
  nameEn?: string;
  role: PhotoComponentRole;
  category: FoodCategory | 'beverage' | 'mixed_food';
  itemKind: ItemKind;
  amount: number;
  aiEstimatedAmount?: number;
  isUserAdjusted?: boolean;
  unit: 'g' | 'ml';
  cookingMethod: CookingMethod;
  weightState?: WeightState;
  isPreparedNutritionIncluded?: boolean;
  portionConfidence: 'high' | 'medium' | 'low';
  portionNote?: string;
  detectedFoodKey?: string;
  matchedDbItemName?: string;
  hiddenIngredientStatus?: 'included_in_estimate' | 'needs_confirmation' | 'not_applicable';
  hiddenIngredientSummary?: string;
  extras?: FoodExtraIngredient[];
  referencePer100g: {
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  nutritionSource: PhotoNutritionSource;
  sourceLabel: string;
  allergyConflicts: FoodAllergyType[];
  dislikeConflicts: string[];
  plantBasedConflict: boolean;
  halalAlert: 'clear' | 'verify_source' | 'non_halal_warning';
  halalReason?: string;
  safeAlternative?: {
    foodId: string;
    foodName: string;
    portionGrams: number;
    unit: 'g' | 'ml';
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    sourceLabel: string;
  };
}

export interface AnalyzedPlateSession {
  confirmationId: string;
  recognitionStatus: PhotoRecognitionStatus;
  dishSummary: string;
  isMultiComponent: boolean;
  portionScope?: PhotoPortionScope;
  estimatedFrameCoveragePct?: number;
  requiresPortionConfirmation?: boolean;
  portionWarnings?: string[];
  imageQualityIssues: string[];
  overallConfidence: 'high' | 'medium' | 'low';
  portionUncertaintyReason?: string;
  hasUncertainPortion: boolean;
  components: AnalyzedPlateComponent[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  coachingFeedback?: string;
  safetyGuardNotice?: string;
  countryMatchedLabel?: string;
}

export interface DailyMealLog {
  date: string; // YYYY-MM-DD
  items: LoggedFoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  totalWaterFromDrinksMl?: number; // Total volume of water/drinks consumed on this day
}

export interface FoodIdentificationResult {
  normalizedName: string;
  originalQuery?: string;
  itemKind?: ItemKind;
  detectedFoodKey?: string;
  detectedWeightGrams?: number;
  detectedVolumeMl?: number;
  detectedServingUnit?: ServingUnit;
  detectedBrand?: string;
  detectedVariant?: string;
  detectedPackSizeLabel?: string;
  detectedBarcode?: string;
  hasExplicitWeightInQuery?: boolean;
  isWaterHydration?: boolean;
  category: FoodCategory | string;
  cookingMethod: CookingMethod;
  weightState: WeightState;
  detectedExtras: FoodExtraIngredient[];
  foodAttributes?: FoodAttributeProfile;
  isAmbiguous: boolean;
  ambiguityQuestion?: string;
  clarificationOptions?: string[];
  candidateOptions?: ProductCandidateOption[];
  confidence: 'high' | 'medium' | 'low';
  matchingConfidenceScore?: number; // 0-100
  matchTier?: 1 | 2 | 3 | 4;
  searchStage?: 'exact_match' | 'semantic_search' | 'external_database' | 'ai_estimation' | 'user_clarification';
  dataSource?: NutritionDataSource;
  sourceLabel?: string;
  externalDatabaseName?: string;
  requiresAiFallback?: boolean;
  exactMatchNotFound?: boolean;
  differenceNotice?: string;
  specificProductNotFound?: boolean;
  notFoundReason?: string;
  cacheHit?: boolean;
  referencePer100g?: {
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  explanation?: string;
  individualAttributions?: Array<{
    name: string;
    itemKind: ItemKind;
    gramsOrMl: number;
    unit: ServingUnit;
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    isWaterHydration?: boolean;
    brand?: string;
  }>;
}


