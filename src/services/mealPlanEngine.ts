import {
  CuisineRegion,
  DailyMealLog,
  DietaryPreference,
  FoodAllergyType,
  FoodBudgetTier,
  FoodCategory,
  FoodItemRecommendation,
  HalalStatus,
  MacronutrientTargets,
  MealPlanSlotType,
  MuscleGrowthStrategy,
  SampleMealPlan,
  SuggestedMealAlternative,
  SuggestedMealFood,
} from '../types/nutrition';
import { VETTED_FOOD_ITEMS } from '../data/vettedFoods';
import {
  findCountryByCodeOrName,
  getCountryDisplayName,
  getCuisineRegionLabel,
  resolveCuisineRegionForCountry,
} from '../data/countries';

export interface FoodPersonalizationContext {
  countryOfOrigin?: string;
  halalPriority?: boolean;
  dietaryPreference?: DietaryPreference;
  foodAllergies?: FoodAllergyType[];
  dislikedFoods?: string[];
  foodBudget?: FoodBudgetTier;
  strategy?: MuscleGrowthStrategy;
  weightKg?: number;
  heightCm?: number;
  activityLevel?: string;
  lang?: string;
}

export interface ScoredFoodCandidate {
  food: FoodItemRecommendation;
  score: number;
  regionMatched: boolean;
}

export interface PersonalizedDailyMealPlanResult {
  meals: SampleMealPlan[];
  recommendedFoods: FoodItemRecommendation[];
  needsCountryPrompt: boolean;
  countryCode?: string;
  countryDisplayName?: string;
  cuisineRegion: CuisineRegion;
  cuisineRegionLabel: string;
  halalPriorityActive: boolean;
  totalPlannedCalories: number;
  totalPlannedProtein: number;
  totalPlannedCarbs: number;
  totalPlannedFat: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  isRemainingBudgetMode: boolean;
  isRemainingBudgetMet: boolean;
  isPaused: boolean;
  safetyNotice?: string;
}

const FORBIDDEN_NON_HALAL_REGEX =
  /\b(pork|babi|bacon|ham|lard|prosciutto|pancetta|alcohol|alkohol|wine|beer|rum|brandy|angciu|char siu)\b/i;

const NON_PLANT_FOOD_IDS = new Set([
  'chicken_breast_fillet',
  'chicken_thigh_skinless',
  'whole_eggs',
  'egg_whites',
  'mackerel_tuna_fish',
  'atlantic_salmon',
  'catfish_lele',
  'cod_white_fish',
  'fresh_shrimp',
  'lean_beef',
  'middle_east_kofta_lean',
  'tandoori_chicken_breast',
  'east_asia_yakitori_halal',
  'greek_yogurt_or_skim_milk',
  'cottage_cheese_low_fat',
  'uht_low_fat_milk',
]);

export function isFoodStrictlyHalalCompliant(food: FoodItemRecommendation): boolean {
  const combined = `${food.id} ${food.name} ${food.nameEn} ${food.keyBenefits}`;
  return !FORBIDDEN_NON_HALAL_REGEX.test(combined);
}

export function isPlantBasedCompatible(food: FoodItemRecommendation): boolean {
  if (NON_PLANT_FOOD_IDS.has(food.id)) return false;
  if (food.allergens?.some((a) => a === 'egg' || a === 'dairy' || a === 'fish' || a === 'shellfish')) {
    return false;
  }
  if (food.category === 'protein') {
    return food.dietaryTags.some((t) => t.toLowerCase() === 'plant-based');
  }
  return true;
}

export function parseDislikedFoodsInput(input?: string | string[]): string[] {
  if (!input) return [];
  const rawList = Array.isArray(input) ? input : input.split(/[,;\n]+/);
  return Array.from(
    new Set(
      rawList
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.length >= 2)
    )
  );
}

function matchesDislikedFood(food: FoodItemRecommendation, dislikes: string[]): boolean {
  if (dislikes.length === 0) return false;
  const haystacks = [
    food.id.toLowerCase(),
    food.name.toLowerCase(),
    food.nameEn.toLowerCase(),
    ...(food.dislikeKeywords || []).map((k) => k.toLowerCase()),
  ];

  return dislikes.some((dislike) => {
    const token = dislike.trim().toLowerCase();
    if (!token) return false;
    return haystacks.some((h) => h.includes(token) || token === h);
  });
}

function matchesPreferenceFilter(food: FoodItemRecommendation, preference: DietaryPreference): boolean {
  if (preference === 'all') return true;
  if (preference === 'budget_friendly') {
    return Boolean(food.isBudgetFriendly || food.dietaryTags.includes('Budget-Friendly'));
  }
  if (preference === 'plant_based') {
    return food.dietaryTags.includes('Plant-Based');
  }
  if (preference === 'high_protein') {
    return food.dietaryTags.some((t) => t.toLowerCase().includes('protein'));
  }
  if (preference === 'clean_eating') {
    return food.dietaryTags.some(
      (t) => t.toLowerCase().includes('clean') || t.toLowerCase().includes('rendah lemak')
    );
  }
  return true;
}

/**
 * Filter & score all vetted halal foods against user origin, allergies, dislikes,
 * budget, dietary style, physical goal, and biometrics.
 */
export function filterAndScoreFoods(
  options: FoodPersonalizationContext & { category?: FoodCategory } = {}
): ScoredFoodCandidate[] {
  const {
    category,
    countryOfOrigin,
    halalPriority = true,
    dietaryPreference = 'all',
    foodAllergies = [],
    dislikedFoods = [],
    foodBudget = 'standard',
    strategy = 'lean_gain',
    weightKg,
    activityLevel,
  } = options;

  const region = resolveCuisineRegionForCountry(countryOfOrigin);
  const countryObj = findCountryByCodeOrName(countryOfOrigin);
  const normalizedDislikes = parseDislikedFoodsInput(dislikedFoods);
  const allergySet = new Set<FoodAllergyType>(foodAllergies || []);

  const candidates: ScoredFoodCandidate[] = [];

  for (const food of VETTED_FOOD_ITEMS) {
    if (category && food.category !== category) continue;

    // 1. Mandatory Halal guard (zero pork/lard/alcohol/mirin)
    if (halalPriority && !isFoodStrictlyHalalCompliant(food)) continue;

    // 2. Allergy filter
    if (food.allergens?.some((a) => allergySet.has(a))) continue;

    // 3. Disliked foods filter
    if (matchesDislikedFood(food, normalizedDislikes)) continue;

    // 4. Dietary preference filter (note: plant_based strictly keeps non-animal foods)
    if (dietaryPreference === 'plant_based') {
      if (!isPlantBasedCompatible(food)) continue;
      if (category === 'protein' && !food.dietaryTags.includes('Plant-Based')) continue;
    } else if (!matchesPreferenceFilter(food, dietaryPreference)) {
      continue;
    }

    // 5. Multi-factor score calculation
    let score = 40;
    const foodCuisines = food.cuisines || ['international'];
    const regionMatched =
      region !== 'international' &&
      (foodCuisines.includes(region) ||
        Boolean(countryObj && food.countryCodes?.includes(countryObj.code)));

    if (region !== 'international') {
      if (regionMatched) score += 38;
      else if (foodCuisines.includes('international')) score += 10;
    } else {
      if (foodCuisines.includes('international')) score += 14;
    }

    // Halal status clarity bonus (prioritize inherently halal / certified over verify warning)
    const status: HalalStatus = food.halalStatus || 'inherently_halal';
    if (status === 'inherently_halal') score += 12;
    else if (status === 'halal_certified_source') score += 8;
    else score -= 4;

    // Physical Goal fit
    if (food.suitableGoals?.includes(strategy)) {
      score += 16;
    }
    if (strategy === 'bulking') {
      if (food.caloriesKcal >= 155) score += 12;
      if (food.category === 'healthy_fat' || food.category === 'carbohydrate') score += 6;
    } else if (strategy === 'cutting') {
      const proteinDensity = (food.proteinG * 4) / Math.max(1, food.caloriesKcal);
      if (proteinDensity >= 0.45) score += 14;
      if (food.category === 'vegetable_fiber') score += 10;
      if (food.caloriesKcal <= 185) score += 8;
    } else if (strategy === 'lean_gain' || strategy === 'body_recomposition') {
      if (food.proteinG >= 12) score += 8;
      if ((food.fiberG || 0) >= 2.5) score += 6;
    }

    // Budget preference
    const tier = food.budgetTier || (food.isBudgetFriendly ? 'economy' : 'standard');
    if (foodBudget === 'economy') {
      if (tier === 'economy' || food.isBudgetFriendly) score += 20;
      else if (tier === 'flexible') score -= 14;
    } else if (foodBudget === 'standard') {
      if (tier === 'economy' || tier === 'standard') score += 8;
    } else if (foodBudget === 'flexible') {
      if (tier === 'flexible') score += 8;
    }

    // Activity & higher weight energy support
    if ((weightKg && weightKg >= 78) || activityLevel === 'very_active' || activityLevel === 'extremely_active') {
      if (food.caloriesKcal >= 160 && food.category !== 'vegetable_fiber') score += 6;
    }

    candidates.push({ food, score, regionMatched });
  }

  return candidates.sort((a, b) => b.score - a.score);
}

function roundToStep(value: number, step: number): number {
  const safeStep = Math.max(1, step);
  return Math.max(safeStep, Math.round(value / safeStep) * safeStep);
}

export function scaleFoodToGramsOrMl(
  food: FoodItemRecommendation,
  targetGramsOrMl: number,
  isEn: boolean,
  alternatives: SuggestedMealAlternative[] = []
): SuggestedMealFood {
  const unit: 'g' | 'ml' = food.unitType === 'ml' ? 'ml' : 'g';
  const baseGrams = Math.max(1, food.servingGrams);
  const step = food.portionStepGrams || (unit === 'ml' ? 50 : 10);
  const safeGrams = roundToStep(targetGramsOrMl, step);
  const ratio = safeGrams / baseGrams;

  const proteinG = Number((food.proteinG * ratio).toFixed(1));
  const carbsG = Number((food.carbsG * ratio).toFixed(1));
  const fatG = Number((food.fatG * ratio).toFixed(1));
  const caloriesKcal = Math.round(proteinG * 4 + carbsG * 4 + fatG * 9);

  const status: HalalStatus = food.halalStatus || 'inherently_halal';
  const halalNote = isEn
    ? food.halalNoteEn || food.halalNoteId
    : food.halalNoteId || food.halalNoteEn;
  const hiddenIngredientRisk = isEn
    ? food.hiddenIngredientRiskEn || food.hiddenIngredientRiskId
    : food.hiddenIngredientRiskId || food.hiddenIngredientRiskEn;

  return {
    foodId: food.id,
    foodName: isEn ? food.nameEn : food.name,
    foodNameEn: food.nameEn,
    gramsOrMl: safeGrams,
    unit,
    portionDescription: `${safeGrams} ${unit}`,
    proteinG,
    carbsG,
    fatG,
    caloriesKcal,
    halalStatus: status,
    halalNote,
    hiddenIngredientRisk,
    nutritionSource: food.nutritionSource || 'USDA',
    alternatives,
  };
}

function buildAlternativesForFood(
  food: FoodItemRecommendation,
  targetCalories: number,
  safePool: FoodItemRecommendation[],
  isEn: boolean
): SuggestedMealAlternative[] {
  const poolMap = new Map(safePool.map((item) => [item.id, item]));
  const explicitIds = (food.alternativeIds || []).filter((id) => id !== food.id && poolMap.has(id));
  const sameCategoryFallbacks = safePool
    .filter((item) => item.id !== food.id && item.category === food.category && !explicitIds.includes(item.id))
    .slice(0, 3)
    .map((item) => item.id);

  const selectedIds = [...explicitIds, ...sameCategoryFallbacks].slice(0, 2);

  return selectedIds.map((altId) => {
    const alt = poolMap.get(altId)!;
    const unit: 'g' | 'ml' = alt.unitType === 'ml' ? 'ml' : 'g';
    const step = alt.portionStepGrams || (unit === 'ml' ? 50 : 10);
    const minG = alt.minPortionGrams || Math.round(alt.servingGrams * 0.6);
    const maxG = Math.round((alt.maxPortionGrams || alt.servingGrams * 2.2) * 1.4);
    const desiredGrams = (targetCalories / Math.max(1, alt.caloriesKcal)) * alt.servingGrams;
    const clampedGrams = roundToStep(Math.min(maxG, Math.max(minG, desiredGrams)), step);
    const ratio = clampedGrams / Math.max(1, alt.servingGrams);
    const proteinG = Number((alt.proteinG * ratio).toFixed(1));
    const carbsG = Number((alt.carbsG * ratio).toFixed(1));
    const fatG = Number((alt.fatG * ratio).toFixed(1));
    const caloriesKcal = Math.round(proteinG * 4 + carbsG * 4 + fatG * 9);

    return {
      foodId: alt.id,
      foodName: isEn ? alt.nameEn : alt.name,
      foodNameEn: alt.nameEn,
      gramsOrMl: clampedGrams,
      unit,
      portionDescription: `${clampedGrams} ${unit}`,
      proteinG,
      carbsG,
      fatG,
      caloriesKcal,
      halalStatus: alt.halalStatus || 'inherently_halal',
      halalNote: isEn ? alt.halalNoteEn || alt.halalNoteId : alt.halalNoteId || alt.halalNoteEn,
      nutritionSource: alt.nutritionSource || 'USDA',
    };
  });
}

interface SlotBlueprint {
  slotType: MealPlanSlotType;
  mealName: string;
  mealNameEn: string;
  timingId: string;
  timingEn: string;
  calorieShare: number;
  categories: FoodCategory[];
}

function getDynamicSlotBlueprints(
  effectiveCalories: number,
  targetProteinG: number,
  strategy: MuscleGrowthStrategy,
  isRemainingMode: boolean,
  mealLog?: DailyMealLog | null
): SlotBlueprint[] {
  let slotCount: 3 | 4 | 5 = 4;
  if (effectiveCalories < 1750) {
    slotCount = 3;
  } else if (effectiveCalories >= 2550 || strategy === 'bulking' || targetProteinG >= 155) {
    slotCount = 5;
  }

  const slots3: SlotBlueprint[] = [
    {
      slotType: 'breakfast',
      mealName: 'Waktu Makan 1: Sarapan Bernutrisi',
      mealNameEn: 'Meal 1: Balanced Breakfast',
      timingId: '1–2 jam setelah bangun tidur untuk memutus katabolisme malam',
      timingEn: '1–2 hours after waking to restore overnight muscle protein balance',
      calorieShare: 0.30,
      categories: ['protein', 'carbohydrate'],
    },
    {
      slotType: 'lunch',
      mealName: 'Waktu Makan 2: Makan Siang Utama',
      mealNameEn: 'Meal 2: Power Lunch',
      timingId: 'Tengah hari sebagai fondasi energi dan sintesis protein harian',
      timingEn: 'Mid-day meal for sustained energy and training recovery',
      calorieShare: 0.40,
      categories: ['protein', 'carbohydrate', 'vegetable_fiber'],
    },
    {
      slotType: 'dinner',
      mealName: 'Waktu Makan 3: Makan Malam Pemulihan',
      mealNameEn: 'Meal 3: Recovery Dinner',
      timingId: '2–3 jam sebelum tidur untuk pemulihan jaringan & kualitas tidur',
      timingEn: '2–3 hours before sleep for overnight tissue repair',
      calorieShare: 0.30,
      categories: ['protein', 'carbohydrate', 'healthy_fat', 'vegetable_fiber'],
    },
  ];

  const slots4: SlotBlueprint[] = [
    {
      slotType: 'breakfast',
      mealName: 'Waktu Makan 1: Sarapan Tinggi Protein',
      mealNameEn: 'Meal 1: High-Protein Breakfast',
      timingId: '1–2 jam setelah bangun tidur untuk memutus katabolisme malam',
      timingEn: 'Within 1–2 hours after waking up',
      calorieShare: 0.25,
      categories: ['protein', 'carbohydrate'],
    },
    {
      slotType: 'lunch',
      mealName: 'Waktu Makan 2: Makan Siang Utama',
      mealNameEn: 'Meal 2: Power Lunch',
      timingId: 'Tengah hari untuk fondasi energi dan pemulihan harian',
      timingEn: 'Mid-day meal for steady sustained energy',
      calorieShare: 0.35,
      categories: ['protein', 'carbohydrate', 'vegetable_fiber'],
    },
    {
      slotType: 'afternoon_snack',
      mealName: 'Waktu Makan 3: Kudapan Pra / Pasca Latihan',
      mealNameEn: 'Meal 3: Pre / Post-Workout Fuel',
      timingId: '45–60 menit sebelum sesi latihan atau segera sesudahnya',
      timingEn: '45–60 minutes before training or within 2h after',
      calorieShare: 0.15,
      categories: ['carbohydrate', 'healthy_fat'],
    },
    {
      slotType: 'dinner',
      mealName: 'Waktu Makan 4: Makan Malam Pemulihan',
      mealNameEn: 'Meal 4: Recovery Dinner',
      timingId: '2–3 jam sebelum tidur untuk regenerasi jaringan optimal',
      timingEn: '2–3 hours before bedtime for optimal recovery',
      calorieShare: 0.25,
      categories: ['protein', 'carbohydrate', 'vegetable_fiber'],
    },
  ];

  const slots5: SlotBlueprint[] = [
    {
      slotType: 'breakfast',
      mealName: 'Waktu Makan 1: Sarapan Energi & Protein',
      mealNameEn: 'Meal 1: Morning Energy & Protein',
      timingId: '1 jam setelah bangun tidur untuk mengawali surplus/energi stabil',
      timingEn: 'Within 1 hour of waking to kickstart daily protein synthesis',
      calorieShare: 0.23,
      categories: ['protein', 'carbohydrate', 'healthy_fat'],
    },
    {
      slotType: 'morning_snack',
      mealName: 'Waktu Makan 2: Kudapan Pagi Terukur',
      mealNameEn: 'Meal 2: Mid-Morning Snack',
      timingId: 'Di antara sarapan dan makan siang agar asupan kalori terdistribusi ringan',
      timingEn: 'Between breakfast and lunch to spread calorie volume comfortably',
      calorieShare: 0.12,
      categories: ['protein', 'carbohydrate'],
    },
    {
      slotType: 'lunch',
      mealName: 'Waktu Makan 3: Makan Siang Utama',
      mealNameEn: 'Meal 3: Main Power Lunch',
      timingId: 'Tengah hari untuk suplai glikogen dan asam amino lengkap',
      timingEn: 'Mid-day meal for primary glycogen and amino acid replenishment',
      calorieShare: 0.30,
      categories: ['protein', 'carbohydrate', 'vegetable_fiber'],
    },
    {
      slotType: 'afternoon_snack',
      mealName: 'Waktu Makan 4: Kudapan Pra / Pasca Latihan',
      mealNameEn: 'Meal 4: Pre / Post-Workout Fuel',
      timingId: '45–60 menit sebelum atau sesudah latihan kekuatan',
      timingEn: '45–60 min pre-workout or immediately post-workout',
      calorieShare: 0.13,
      categories: ['carbohydrate', 'healthy_fat'],
    },
    {
      slotType: 'dinner',
      mealName: 'Waktu Makan 5: Makan Malam Pemulihan',
      mealNameEn: 'Meal 5: Overnight Recovery Dinner',
      timingId: '2–3 jam sebelum tidur dengan kombinasi protein, karbohidrat & lemak sehat',
      timingEn: '2–3 hours before bed with balanced protein, carbs & healthy fats',
      calorieShare: 0.22,
      categories: ['protein', 'carbohydrate', 'healthy_fat', 'vegetable_fiber'],
    },
  ];

  let chosen = slotCount === 3 ? slots3 : slotCount === 5 ? slots5 : slots4;

  // Remaining-budget adaptation when user has already logged meals today
  if (isRemainingMode && mealLog && mealLog.items.length > 0) {
    const loggedTypes = new Set(mealLog.items.map((item) => item.mealType));
    const filtered = chosen.filter((slot) => {
      if (slot.slotType === 'breakfast' && loggedTypes.has('breakfast')) return false;
      if (slot.slotType === 'lunch' && loggedTypes.has('lunch')) return false;
      if (slot.slotType === 'dinner' && loggedTypes.has('dinner')) return false;
      if (
        (slot.slotType === 'morning_snack' || slot.slotType === 'afternoon_snack') &&
        loggedTypes.has('snack') &&
        effectiveCalories < 650
      ) {
        return false;
      }
      return true;
    });

    if (filtered.length > 0) {
      chosen = filtered;
    } else if (effectiveCalories < 500) {
      chosen = [chosen[chosen.length - 1]];
    } else {
      chosen = chosen.slice(-2);
    }

    // Re-normalize remaining shares cleanly to 1.0
    const shareSum = chosen.reduce((acc, s) => acc + s.calorieShare, 0) || 1;
    chosen = chosen.map((slot) => ({
      ...slot,
      calorieShare: slot.calorieShare / shareSum,
    }));
  }

  return chosen;
}

function pickDiverseFood(
  candidates: FoodItemRecommendation[],
  usedIds: Set<string>,
  preferredPredicate?: (food: FoodItemRecommendation) => boolean,
  allowReuse = true
): FoodItemRecommendation | undefined {
  if (candidates.length === 0) return undefined;

  if (preferredPredicate) {
    const freshPreferred = candidates.find((c) => !usedIds.has(c.id) && preferredPredicate(c));
    if (freshPreferred) return freshPreferred;
  }

  const fresh = candidates.find((c) => !usedIds.has(c.id));
  if (fresh) return fresh;

  if (!allowReuse) return undefined;

  if (preferredPredicate) {
    const reusedPreferred = candidates.find((c) => preferredPredicate(c));
    if (reusedPreferred) return reusedPreferred;
  }
  return candidates[0];
}

function selectSlotIngredients(
  slot: SlotBlueprint,
  pools: Record<FoodCategory, FoodItemRecommendation[]>,
  usedPrimaryIds: Set<string>,
  strategy: MuscleGrowthStrategy
): FoodItemRecommendation[] {
  const chosen: FoodItemRecommendation[] = [];

  for (const cat of slot.categories) {
    const list = pools[cat];
    if (!list || list.length === 0) continue;

    let candidate: FoodItemRecommendation | undefined;
    if (slot.slotType === 'breakfast') {
      if (cat === 'protein') {
        candidate = pickDiverseFood(
          list,
          usedPrimaryIds,
          (f) => ['whole_eggs', 'egg_whites', 'greek_yogurt_or_skim_milk', 'cottage_cheese_low_fat', 'indonesian_tempeh', 'soy_milk_unsweetened', 'uht_low_fat_milk'].includes(f.id)
        );
      } else if (cat === 'carbohydrate') {
        candidate = pickDiverseFood(
          list,
          usedPrimaryIds,
          (f) => ['rolled_oats', 'whole_wheat_bread', 'whole_wheat_chapati', 'white_rice_cooked', 'cavendish_banana'].includes(f.id)
        );
      }
    } else if (slot.slotType === 'morning_snack' || slot.slotType === 'afternoon_snack') {
      if (cat === 'protein') {
        candidate = pickDiverseFood(
          list,
          usedPrimaryIds,
          (f) => ['edamame_steamed', 'greek_yogurt_or_skim_milk', 'uht_low_fat_milk', 'soy_milk_unsweetened', 'mung_beans_boiled', 'whole_eggs', 'chickpeas_hummus'].includes(f.id)
        );
      } else if (cat === 'carbohydrate') {
        candidate = pickDiverseFood(
          list,
          usedPrimaryIds,
          (f) => ['cavendish_banana', 'medjool_dates', 'fresh_papaya_mango', 'rolled_oats', 'boiled_sweet_potato'].includes(f.id)
        );
      } else if (cat === 'healthy_fat') {
        candidate = pickDiverseFood(
          list,
          usedPrimaryIds,
          (f) => ['pure_peanut_butter', 'roasted_almonds', 'roasted_peanuts', 'pumpkin_sunflower_seeds', 'fresh_avocado'].includes(f.id)
        );
      }
    } else {
      // Lunch or Dinner: ensure distinct main protein & carb
      if (cat === 'protein') {
        candidate = pickDiverseFood(
          list,
          usedPrimaryIds,
          (f) => f.proteinG >= 11 && f.id !== 'uht_low_fat_milk' && f.id !== 'soy_milk_unsweetened'
        );
      } else if (cat === 'carbohydrate') {
        candidate = pickDiverseFood(
          list,
          usedPrimaryIds,
          (f) =>
            strategy === 'cutting'
              ? ['brown_rice_cooked', 'boiled_potato', 'boiled_sweet_potato', 'basmati_rice_cooked', 'quinoa_cooked', 'whole_wheat_chapati'].includes(f.id)
              : !['cavendish_banana', 'medjool_dates', 'fresh_papaya_mango'].includes(f.id)
        );
      }
    }

    if (!candidate) {
      candidate = pickDiverseFood(list, usedPrimaryIds);
    }
    if (candidate && !chosen.some((x) => x.id === candidate!.id)) {
      chosen.push(candidate);
      if (cat === 'protein' || cat === 'carbohydrate') {
        usedPrimaryIds.add(candidate.id);
      }
    }
  }

  // Fallback: if filtered list was empty for a category, use any safe protein/carb available
  if (chosen.length === 0) {
    const fallback = pools.protein[0] || pools.carbohydrate[0] || pools.healthy_fat[0];
    if (fallback) chosen.push(fallback);
  }

  return chosen;
}

/**
 * Core Personalized Daily Meal Plan & Dynamic Portion Engine
 */
export function buildPersonalizedDailyMealPlan(params: {
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  strategy: MuscleGrowthStrategy;
  countryOfOrigin?: string;
  halalPriority?: boolean;
  dietaryPreference?: DietaryPreference;
  foodAllergies?: FoodAllergyType[];
  dislikedFoods?: string[];
  foodBudget?: FoodBudgetTier;
  weightKg?: number;
  heightCm?: number;
  activityLevel?: string;
  mealLog?: DailyMealLog | null;
  isPaused?: boolean;
  safetyNotice?: string;
  lang?: string;
}): PersonalizedDailyMealPlanResult {
  const {
    targetCalories,
    targetProteinG,
    targetCarbsG,
    targetFatG,
    strategy,
    countryOfOrigin,
    halalPriority = true,
    dietaryPreference = 'all',
    foodAllergies = [],
    dislikedFoods = [],
    foodBudget = 'standard',
    weightKg,
    heightCm,
    activityLevel,
    mealLog,
    isPaused = false,
    safetyNotice,
    lang = 'id',
  } = params;

  const isEn = lang === 'en';
  const region = resolveCuisineRegionForCountry(countryOfOrigin);
  const countryObj = findCountryByCodeOrName(countryOfOrigin);
  const countryDisplayName = getCountryDisplayName(countryOfOrigin, isEn ? 'en' : 'id');
  const cuisineRegionLabel = getCuisineRegionLabel(region, isEn ? 'en' : 'id');
  const needsCountryPrompt = !countryObj;

  if (isPaused || !Number.isFinite(targetCalories) || targetCalories <= 0) {
    return {
      meals: [],
      recommendedFoods: [],
      needsCountryPrompt,
      countryCode: countryObj?.code,
      countryDisplayName,
      cuisineRegion: region,
      cuisineRegionLabel,
      halalPriorityActive: halalPriority,
      totalPlannedCalories: 0,
      totalPlannedProtein: 0,
      totalPlannedCarbs: 0,
      totalPlannedFat: 0,
      targetCalories: 0,
      targetProteinG: 0,
      targetCarbsG: 0,
      targetFatG: 0,
      isRemainingBudgetMode: false,
      isRemainingBudgetMet: false,
      isPaused: true,
      safetyNotice:
        safetyNotice ||
        (isEn
          ? 'Meal plan generation is paused until biometric data is valid and confirmed.'
          : 'Penyusunan menu harian ditahan sementara hingga data biometrik valid dan terkonfirmasi.'),
    };
  }

  // Remaining-budget check when user has logged food today
  const hasLoggedToday = Boolean(mealLog && mealLog.items.length > 0);
  const consumedCal = hasLoggedToday ? mealLog!.totalCalories : 0;
  const consumedP = hasLoggedToday ? mealLog!.totalProtein : 0;
  const consumedC = hasLoggedToday ? mealLog!.totalCarbs : 0;
  const consumedF = hasLoggedToday ? mealLog!.totalFat : 0;

  const effectiveTargetCalories = hasLoggedToday
    ? Math.max(0, Math.round(targetCalories - consumedCal))
    : Math.round(targetCalories);
  const effectiveTargetProtein = hasLoggedToday
    ? Math.max(0, Math.round(targetProteinG - consumedP))
    : Math.round(targetProteinG);
  const effectiveTargetCarbs = hasLoggedToday
    ? Math.max(0, Math.round(targetCarbsG - consumedC))
    : Math.round(targetCarbsG);
  const effectiveTargetFat = hasLoggedToday
    ? Math.max(0, Math.round(targetFatG - consumedF))
    : Math.round(targetFatG);

  const scoredAll = filterAndScoreFoods({
    countryOfOrigin,
    halalPriority,
    dietaryPreference,
    foodAllergies,
    dislikedFoods,
    foodBudget,
    strategy,
    weightKg,
    activityLevel,
    lang,
  });

  // Fallback safe pool if user's dietary filter (e.g., high_protein) narrowed carbs/veggies out
  const safeBroadPool = filterAndScoreFoods({
    countryOfOrigin,
    halalPriority,
    dietaryPreference: dietaryPreference === 'plant_based' ? 'plant_based' : 'all',
    foodAllergies,
    dislikedFoods,
    foodBudget,
    strategy,
    weightKg,
    activityLevel,
    lang,
  }).map((s) => s.food);

  const allFoodsPool = scoredAll.length > 0 ? scoredAll.map((s) => s.food) : safeBroadPool;

  const byCategory = (cat: FoodCategory): FoodItemRecommendation[] => {
    const strictCat = scoredAll.filter((s) => s.food.category === cat).map((s) => s.food);
    if (strictCat.length > 0) return strictCat;
    return safeBroadPool.filter((f) => f.category === cat);
  };

  const pools: Record<FoodCategory, FoodItemRecommendation[]> = {
    protein: byCategory('protein'),
    carbohydrate: byCategory('carbohydrate'),
    healthy_fat: byCategory('healthy_fat'),
    vegetable_fiber: byCategory('vegetable_fiber'),
  };

  if (hasLoggedToday && effectiveTargetCalories < 80) {
    return {
      meals: [],
      recommendedFoods: allFoodsPool,
      needsCountryPrompt,
      countryCode: countryObj?.code,
      countryDisplayName,
      cuisineRegion: region,
      cuisineRegionLabel,
      halalPriorityActive: halalPriority,
      totalPlannedCalories: 0,
      totalPlannedProtein: 0,
      totalPlannedCarbs: 0,
      totalPlannedFat: 0,
      targetCalories: effectiveTargetCalories,
      targetProteinG: effectiveTargetProtein,
      targetCarbsG: effectiveTargetCarbs,
      targetFatG: effectiveTargetFat,
      isRemainingBudgetMode: true,
      isRemainingBudgetMet: true,
      isPaused: false,
      safetyNotice,
    };
  }

  const blueprints = getDynamicSlotBlueprints(
    effectiveTargetCalories,
    effectiveTargetProtein,
    strategy,
    hasLoggedToday,
    mealLog
  );

  const usedPrimaryIds = new Set<string>();
  const scaleAllowanceFactor = effectiveTargetCalories >= 2600 ? 2.4 : effectiveTargetCalories >= 2100 ? 1.85 : 1.5;

  const builtMeals: SampleMealPlan[] = blueprints.map((slot) => {
    const slotTargetCal = Math.max(120, Math.round(effectiveTargetCalories * slot.calorieShare));
    const slotIngredients = selectSlotIngredients(slot, pools, usedPrimaryIds, strategy);

    // Assign energy share across slot categories dynamically
    const categoryCalWeight: Record<FoodCategory, number> = {
      protein: strategy === 'cutting' ? 0.48 : 0.36,
      carbohydrate: strategy === 'bulking' ? 0.46 : 0.40,
      healthy_fat: strategy === 'bulking' ? 0.24 : 0.20,
      vegetable_fiber: 0.08,
    };

    const totalWeight =
      slotIngredients.reduce((acc, item) => acc + categoryCalWeight[item.category], 0) || 1;

    // Initial pass scaling each ingredient proportionally
    let scaledItems = slotIngredients.map((item) => {
      const desiredCal = slotTargetCal * (categoryCalWeight[item.category] / totalWeight);
      const baseCal = Math.max(1, item.caloriesKcal);
      const minG =
        item.category === 'vegetable_fiber'
          ? item.minPortionGrams || 80
          : hasLoggedToday && effectiveTargetCalories < 350
          ? Math.max(15, Math.round((item.minPortionGrams || item.servingGrams * 0.5) * 0.5))
          : item.minPortionGrams || Math.round(item.servingGrams * 0.5);
      const maxG = Math.round((item.maxPortionGrams || item.servingGrams * 2) * scaleAllowanceFactor);
      const rawGrams = (desiredCal / baseCal) * item.servingGrams;
      const clampedGrams = Math.min(maxG, Math.max(minG, rawGrams));
      const alternatives = buildAlternativesForFood(item, desiredCal, safeBroadPool, isEn);
      return {
        food: item,
        maxG,
        minG,
        scaled: scaleFoodToGramsOrMl(item, clampedGrams, isEn, alternatives),
      };
    });

    // Precision calibration pass so slot actual sum matches slotTargetCal tightly
    const currentSum = scaledItems.reduce((sum, x) => sum + x.scaled.caloriesKcal, 0);
    const diffRatio = currentSum > 0 ? slotTargetCal / currentSum : 1;
    if (Math.abs(1 - diffRatio) > 0.04) {
      scaledItems = scaledItems.map((entry) => {
        if (entry.food.category === 'vegetable_fiber' && diffRatio > 1.1) {
          return entry; // Keep veggies realistic rather than inflating to 500g broccoli
        }
        const adjustedGrams = Math.min(
          entry.maxG,
          Math.max(entry.minG, (entry.scaled.gramsOrMl || entry.food.servingGrams) * diffRatio)
        );
        const reScaled = scaleFoodToGramsOrMl(
          entry.food,
          adjustedGrams,
          isEn,
          entry.scaled.alternatives || []
        );
        return { ...entry, scaled: reScaled };
      });
    }

    const suggestedFoods: SuggestedMealFood[] = scaledItems.map((x) => x.scaled);
    const totalMealProtein = Number(
      suggestedFoods.reduce((acc, f) => acc + f.proteinG, 0).toFixed(1)
    );
    const totalMealCarbs = Number(
      suggestedFoods.reduce((acc, f) => acc + f.carbsG, 0).toFixed(1)
    );
    const totalMealFat = Number(
      suggestedFoods.reduce((acc, f) => acc + f.fatG, 0).toFixed(1)
    );
    const totalMealCalories = suggestedFoods.reduce((acc, f) => acc + f.caloriesKcal, 0);

    return {
      mealName: slot.mealName,
      mealNameEn: slot.mealNameEn,
      slotType: slot.slotType,
      targetSlotCalories: slotTargetCal,
      timingRecommendation: isEn ? slot.timingEn : slot.timingId,
      suggestedFoods,
      totalMealCalories,
      totalMealProtein,
      totalMealCarbs,
      totalMealFat,
      isRemainingBudgetAdjusted: hasLoggedToday,
    };
  });

  // Global calibration pass if full-day sum deviates > 5% from effectiveTargetCalories
  let totalPlannedCalories = builtMeals.reduce((acc, m) => acc + m.totalMealCalories, 0);
  if (effectiveTargetCalories >= 300 && Math.abs(totalPlannedCalories - effectiveTargetCalories) / effectiveTargetCalories > 0.05) {
    const globalRatio = effectiveTargetCalories / Math.max(1, totalPlannedCalories);
    const foodMap = new Map(VETTED_FOOD_ITEMS.map((f) => [f.id, f]));
    for (const meal of builtMeals) {
      meal.suggestedFoods = meal.suggestedFoods.map((sf) => {
        const meta = foodMap.get(sf.foodId);
        if (!meta || (meta.category === 'vegetable_fiber' && globalRatio > 1)) {
          return sf;
        }
        const minG = Math.round((meta.minPortionGrams || meta.servingGrams * 0.4) * 0.7);
        const maxG = Math.round((meta.maxPortionGrams || meta.servingGrams * 2) * scaleAllowanceFactor * 1.15);
        const targetG = Math.min(maxG, Math.max(minG, (sf.gramsOrMl || meta.servingGrams) * globalRatio));
        const rescaled = scaleFoodToGramsOrMl(meta, targetG, isEn, sf.alternatives || []);
        return rescaled;
      });
      meal.totalMealProtein = Number(
        meal.suggestedFoods.reduce((a, f) => a + f.proteinG, 0).toFixed(1)
      );
      meal.totalMealCarbs = Number(
        meal.suggestedFoods.reduce((a, f) => a + f.carbsG, 0).toFixed(1)
      );
      meal.totalMealFat = Number(
        meal.suggestedFoods.reduce((a, f) => a + f.fatG, 0).toFixed(1)
      );
      meal.totalMealCalories = meal.suggestedFoods.reduce((a, f) => a + f.caloriesKcal, 0);
    }
    totalPlannedCalories = builtMeals.reduce((acc, m) => acc + m.totalMealCalories, 0);
  }

  const totalPlannedProtein = Math.round(
    builtMeals.reduce((acc, m) => acc + m.totalMealProtein, 0)
  );
  const totalPlannedCarbs = Math.round(
    builtMeals.reduce((acc, m) => acc + m.totalMealCarbs, 0)
  );
  const totalPlannedFat = Math.round(
    builtMeals.reduce((acc, m) => acc + m.totalMealFat, 0)
  );

  return {
    meals: builtMeals,
    recommendedFoods: allFoodsPool,
    needsCountryPrompt,
    countryCode: countryObj?.code,
    countryDisplayName,
    cuisineRegion: region,
    cuisineRegionLabel,
    halalPriorityActive: halalPriority,
    totalPlannedCalories,
    totalPlannedProtein,
    totalPlannedCarbs,
    totalPlannedFat,
    targetCalories: effectiveTargetCalories,
    targetProteinG: effectiveTargetProtein,
    targetCarbsG: effectiveTargetCarbs,
    targetFatG: effectiveTargetFat,
    isRemainingBudgetMode: hasLoggedToday,
    isRemainingBudgetMet: false,
    isPaused: false,
    safetyNotice,
  };
}

/**
 * Backward-compatible daily meal structure generator returning SampleMealPlan[]
 */
export function generateSampleMealStructure(params: {
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  strategy: MuscleGrowthStrategy;
  countryOfOrigin?: string;
  halalPriority?: boolean;
  dietaryPreference?: DietaryPreference;
  foodAllergies?: FoodAllergyType[];
  dislikedFoods?: string[];
  foodBudget?: FoodBudgetTier;
  weightKg?: number;
  heightCm?: number;
  activityLevel?: string;
  mealLog?: DailyMealLog | null;
  lang?: string;
}): SampleMealPlan[] {
  return buildPersonalizedDailyMealPlan(params).meals;
}

export interface GoalAwareFoodSuggestionExtended {
  food: FoodItemRecommendation;
  matchReason: string;
  fitScore: number;
  recommendedGramsOrMl: number;
  unit: 'g' | 'ml';
  portionDescription: string;
  scaledCalories: number;
  scaledProteinG: number;
  scaledCarbsG: number;
  scaledFatG: number;
  halalStatus: HalalStatus;
  halalNote?: string;
  hiddenIngredientRisk?: string;
  nutritionSource: 'TKPI' | 'USDA' | 'Kemenkes';
  alternatives: SuggestedMealAlternative[];
}

export function buildRemainingMacroFoodSuggestions(params: {
  goal: MuscleGrowthStrategy;
  targets: MacronutrientTargets;
  mealLog?: Pick<DailyMealLog, 'totalCalories' | 'totalProtein' | 'totalCarbs' | 'totalFat'> | null;
  countryOfOrigin?: string;
  halalPriority?: boolean;
  dietaryPreference?: DietaryPreference;
  foodAllergies?: FoodAllergyType[];
  dislikedFoods?: string[];
  foodBudget?: FoodBudgetTier;
  weightKg?: number;
  heightCm?: number;
  activityLevel?: string;
  lang?: string;
  limit?: number;
}): {
  remainingCalories: number;
  remainingProtein: number;
  remainingCarbs: number;
  remainingFat: number;
  suggestions: GoalAwareFoodSuggestionExtended[];
  isPaused?: boolean;
  safetyNotice?: string;
  needsCountryPrompt?: boolean;
} {
  const {
    goal,
    targets,
    mealLog,
    countryOfOrigin,
    halalPriority = true,
    dietaryPreference = 'all',
    foodAllergies = [],
    dislikedFoods = [],
    foodBudget = 'standard',
    weightKg,
    heightCm,
    activityLevel,
    lang = 'id',
    limit = 4,
  } = params;
  const isEn = lang === 'en';
  const needsCountryPrompt = !findCountryByCodeOrName(countryOfOrigin);

  if (targets.isPaused || !Number.isFinite(targets.dailyCalories) || targets.dailyCalories <= 0) {
    return {
      remainingCalories: 0,
      remainingProtein: 0,
      remainingCarbs: 0,
      remainingFat: 0,
      suggestions: [],
      isPaused: true,
      needsCountryPrompt,
      safetyNotice:
        targets.safetyPauseReason ||
        (isEn
          ? 'Food recommendations are paused until your profile biometrics are confirmed.'
          : 'Rekomendasi makanan ditahan sementara hingga data profil Anda dikonfirmasi.'),
    };
  }

  const consumedCal = mealLog?.totalCalories || 0;
  const consumedProt = mealLog?.totalProtein || 0;
  const consumedCarbs = mealLog?.totalCarbs || 0;
  const consumedFat = mealLog?.totalFat || 0;

  const remainingCalories = Math.round(targets.dailyCalories - consumedCal);
  const remainingProtein = Math.max(0, Math.round(targets.proteinGrams - consumedProt));
  const remainingCarbs = Math.max(0, Math.round(targets.carbGrams - consumedCarbs));
  const remainingFat = Math.max(0, Math.round(targets.fatGrams - consumedFat));

  if (remainingCalories <= 40) {
    return {
      remainingCalories,
      remainingProtein,
      remainingCarbs,
      remainingFat,
      suggestions: [],
      isPaused: false,
      needsCountryPrompt,
    };
  }

  const scoredPool = filterAndScoreFoods({
    countryOfOrigin,
    halalPriority,
    dietaryPreference,
    foodAllergies,
    dislikedFoods,
    foodBudget,
    strategy: goal,
    weightKg,
    activityLevel,
    lang,
  });

  const safeFoodList = scoredPool.map((s) => s.food);

  const ranked = scoredPool
    .map(({ food, score: baseScore }): GoalAwareFoodSuggestionExtended => {
      let score = baseScore;
      const reasons: string[] = [];

      // Determine appropriate portion scale for remaining budget without overshooting
      const capCaloriesForSuggestion =
        remainingCalories <= 380
          ? Math.max(50, remainingCalories)
          : Math.min(remainingCalories, goal === 'bulking' ? 520 : 400);

      let desiredGrams = food.servingGrams;
      if (remainingProtein >= 20 && food.proteinG >= 12) {
        const targetProtPortion = Math.min(remainingProtein, 42);
        desiredGrams = (targetProtPortion / Math.max(1, food.proteinG)) * food.servingGrams;
      } else if (remainingCarbs >= 35 && food.carbsG >= 20) {
        const targetCarbPortion = Math.min(remainingCarbs, 55);
        desiredGrams = (targetCarbPortion / Math.max(1, food.carbsG)) * food.servingGrams;
      }

      const maxGramsByBudget = (capCaloriesForSuggestion / Math.max(1, food.caloriesKcal)) * food.servingGrams;
      const minG = Math.min(
        food.minPortionGrams || Math.round(food.servingGrams * 0.5),
        maxGramsByBudget
      );
      const maxG = Math.min(
        Math.round((food.maxPortionGrams || food.servingGrams * 2) * (goal === 'bulking' ? 1.8 : 1.35)),
        Math.max(20, maxGramsByBudget)
      );

      const clampedGrams = Math.max(15, Math.min(maxG, Math.max(minG, desiredGrams)));
      const scaled = scaleFoodToGramsOrMl(
        food,
        clampedGrams,
        isEn,
        buildAlternativesForFood(food, capCaloriesForSuggestion, safeFoodList, isEn)
      );

      if (remainingProtein > 15 && scaled.proteinG >= 10) {
        const protWeight = goal === 'cutting' || goal === 'body_recomposition' ? 2.4 : 1.6;
        score += scaled.proteinG * protWeight;
        reasons.push(isEn ? `+${scaled.proteinG}g protein` : `+${scaled.proteinG}g protein`);
      }

      if (remainingCarbs > 25 && scaled.carbsG >= 15) {
        const carbWeight = goal === 'bulking' ? 1.5 : goal === 'lean_gain' ? 1.2 : 0.7;
        score += scaled.carbsG * carbWeight;
        reasons.push(isEn ? `+${scaled.carbsG}g energy carbs` : `+${scaled.carbsG}g karbohidrat energi`);
      }

      if (remainingCalories <= 300 || goal === 'cutting') {
        if (scaled.caloriesKcal <= Math.max(220, remainingCalories)) score += 22;
        if (food.category === 'vegetable_fiber') score += goal === 'cutting' ? 20 : 10;
        if (scaled.caloriesKcal > remainingCalories + 60) score -= 35;
      } else if (goal === 'bulking' && remainingCalories >= 500) {
        if (scaled.caloriesKcal >= 150) score += 16;
        if (food.category === 'healthy_fat' && remainingFat > 10) score += 12;
      }

      const reasonText =
        reasons.length > 0
          ? `${scaled.portionDescription} · ${reasons.join(' · ')}`
          : isEn
          ? `${scaled.portionDescription} · ${scaled.caloriesKcal} kcal balanced`
          : `${scaled.portionDescription} · ${scaled.caloriesKcal} kkal seimbang`;

      return {
        food,
        matchReason: reasonText,
        fitScore: Number(score.toFixed(1)),
        recommendedGramsOrMl: scaled.gramsOrMl || food.servingGrams,
        unit: scaled.unit || 'g',
        portionDescription: scaled.portionDescription,
        scaledCalories: scaled.caloriesKcal,
        scaledProteinG: scaled.proteinG,
        scaledCarbsG: scaled.carbsG,
        scaledFatG: scaled.fatG,
        halalStatus: scaled.halalStatus || 'inherently_halal',
        halalNote: scaled.halalNote,
        hiddenIngredientRisk: scaled.hiddenIngredientRisk,
        nutritionSource: scaled.nutritionSource || 'USDA',
        alternatives: scaled.alternatives || [],
      };
    })
    .sort((a, b) => b.fitScore - a.fitScore);

  return {
    remainingCalories,
    remainingProtein,
    remainingCarbs,
    remainingFat,
    suggestions: ranked.slice(0, limit),
    isPaused: false,
    needsCountryPrompt,
  };
}
