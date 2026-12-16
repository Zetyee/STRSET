import {
  AnalyzedPlateComponent,
  AnalyzedPlateSession,
  CookingMethod,
  DietaryPreference,
  FoodAllergyType,
  FoodBudgetTier,
  FoodCategory,
  FoodExtraIngredient,
  LoggedFoodItem,
  MacronutrientTargets,
  MealType,
  NutritionSafetyGuardReport,
  PhotoComponentRole,
  PhotoFoodRecognitionRawResponse,
  PhotoNutritionSource,
  PhotoPortionScope,
  RecognizedFoodComponentRaw,
  WeightState,
} from '../types/nutrition';
import { MuscleGrowthStrategy, UserProfile } from '../types';
import {
  FOOD_COMPOSITION_DATABASE,
  FoodCompositionItem,
  STANDARD_EXTRAS_REGISTRY,
  VETTED_FOOD_ITEMS,
} from '../data/nutritionFoodRegistry';
import {
  calculateFoodItemNutrition,
  extractQueryProductAttributes,
  identifyFoodWithLocalFallback,
} from './nutritionEngine';
import {
  filterAndScoreFoods,
  isFoodStrictlyHalalCompliant,
  isPlantBasedCompatible,
  parseDislikedFoodsInput,
} from './mealPlanEngine';
import { getCountryDisplayName, resolveUserCountryOfOrigin } from '../data/countries';

export const CAMERA_PHOTO_PRIVACY_POLICY = {
  id: 'Foto diproses sementara di memori & dikirim terenkripsi ke layanan Gemini Vision AI hanya saat Anda menekan Analisis. Foto tidak pernah disimpan di server StartSehat, Firebase Storage, Firestore, localStorage, maupun IndexedDB, dan referensi gambar langsung dihapus setelah analisis selesai.',
  en: 'Photos are buffered temporarily in memory and sent over HTTPS to Gemini Vision AI only when you tap Analyze. No photo is ever saved to StartSehat servers, Firebase Storage, Firestore, localStorage, or IndexedDB, and image references are cleared immediately after analysis.',
};

const FORBIDDEN_NON_HALAL_REGEX =
  /\b(pork|babi|bacon|ham|lard|prosciutto|pancetta|char\s?siu|tonkotsu|alcohol|alkohol|wine|beer|rum|brandy|mirin|angciu|sake)\b/i;

const VERIFY_SOURCE_HALAL_REGEX =
  /\b(saus|sauce|kecap|kaldu|broth|stock|gelatin|sosis|sausage|nugget|bakso|meatball|gyudon|yakitori|soba|ramen|cheese|keju|mayo|dressing|marinade|teriyaki)\b/i;

const ANIMAL_PRODUCT_REGEX =
  /\b(chicken|ayam|beef|sapi|lamb|kambing|steak|fish|ikan|salmon|tuna|shrimp|udang|egg|telur|milk|susu|yogurt|cheese|keju|whey|kofta|yakitori|tandoori)\b/i;

const ALLERGY_KEYWORD_MAP: Record<FoodAllergyType, RegExp> = {
  dairy: /\b(milk|susu|cheese|keju|yogurt|butter|mentega|cream|krim|whey|kefir|paneer|ghee|latte)\b/i,
  egg: /\b(egg|telur|omelet|dadar|mayonnaise|mayo)\b/i,
  fish: /\b(fish|ikan|salmon|tuna|tongkol|cakalang|kembung|lele|catfish|cod|mackerel|sardine|sarden|dori)\b/i,
  shellfish: /\b(shrimp|udang|prawn|crab|kepiting|lobster|squid|cumi|clam|kerang|oyster|tiram|scallop|mussel)\b/i,
  peanut: /\b(peanut|kacang\s?tanah|bumbu\s?kacang|selai\s?kacang|satay\s?sauce|pecel|gado)\b/i,
  tree_nut: /\b(almond|walnut|cashew|mete|hazelnut|pistachio|pecan|macadamia|chestnut|kacang\s?almond|kacang\s?mete)\b/i,
  soy: /\b(soy|kedelai|tempe|tempeh|tahu|tofu|edamame|soy\s?sauce|kecap|miso|natto)\b/i,
  gluten: /\b(wheat|gandum|bread|roti|noodle|mie|mi|pasta|spaghetti|ramen|udon|soba|flour|tepung|chapati|naan|oat\s?bar|tortilla|goreng_tepung)\b/i,
  sesame: /\b(sesame|wijen|tahini|minyak\s?wijen)\b/i,
};

const FORBIDDEN_IMAGE_PERSISTENCE_KEYS = new Set([
  'imageUrl',
  'photoData',
  'imageData',
  'base64',
  'imageBase64',
  'photoUrl',
  'previewUrl',
  'blobUrl',
  'rawPhoto',
]);

/**
 * Strips any accidental photo/image references before writing to localStorage or Firestore.
 */
export function sanitizeLoggedFoodItemForPersistence(item: LoggedFoodItem): LoggedFoodItem {
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(item as unknown as Record<string, unknown>)) {
    if (FORBIDDEN_IMAGE_PERSISTENCE_KEYS.has(key)) continue;
    if (typeof val === 'string' && (val.includes('data:image/') || val.startsWith('blob:'))) continue;
    clean[key] = val;
  }
  return clean as unknown as LoggedFoodItem;
}

/**
 * Recursively audits any persisted object (UserProfile, mealLogs, JSON string) to guarantee
 * zero photos, data:image URLs, blob URLs, or base64 image payloads are stored.
 */
export function assertNoImagePayloadInStorageData(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') {
    if (value.includes('data:image/') || value.startsWith('blob:')) return false;
    return true;
  }
  if (Array.isArray(value)) {
    return value.every((entry) => assertNoImagePayloadInStorageData(entry));
  }
  if (typeof value === 'object') {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_IMAGE_PERSISTENCE_KEYS.has(key) && val !== undefined && val !== null && val !== '') {
        return false;
      }
      if (!assertNoImagePayloadInStorageData(val)) {
        return false;
      }
    }
  }
  return true;
}

export interface EphemeralPhotoPayload {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
  byteLength: number;
}

/**
 * Browser-only ephemeral photo preprocessor:
 * Resizes image to <= 1024px in memory on an offscreen canvas, outputs JPEG base64,
 * and revokes temporary object URLs immediately in `finally`. Zero storage write.
 */
export async function prepareEphemeralPhotoPayload(
  fileOrBlob: Blob,
  maxDimension: number = 1024,
  quality: number = 0.82
): Promise<EphemeralPhotoPayload> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Browser DOM unavailable for image preprocessing');
  }

  const objectUrl = URL.createObjectURL(fileOrBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image file'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width || 1;
    const srcH = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, dstW, dstH);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;

    const commaIdx = dataUrl.indexOf(',');
    const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    const byteLength = Math.floor((base64Data.length * 3) / 4);

    if (!base64Data || byteLength === 0) {
      throw new Error('Empty image payload after compression');
    }

    return {
      mimeType: 'image/jpeg',
      base64Data,
      byteLength,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function normalizeCookingMethod(method?: string): CookingMethod {
  const valid: CookingMethod[] = [
    'rebus',
    'kukus',
    'panggang',
    'bakar',
    'goreng',
    'goreng_tepung',
    'goreng_mentega',
    'tumis',
    'mentah',
    'other',
  ];
  if (method && (valid as string[]).includes(method)) {
    return method as CookingMethod;
  }
  return 'kukus';
}

function normalizeWeightState(weightState?: string, nameHint?: string, cookingMethod?: CookingMethod): WeightState {
  if (weightState === 'raw' || weightState === 'cooked') {
    return weightState;
  }
  const lower = (nameHint || '').toLowerCase();
  if (/\b(mentah|raw|uncooked|dry\s+rice|beras\s+(merah|putih|hitam)?\s*mentah)\b/i.test(lower)) {
    return 'raw';
  }
  if (cookingMethod === 'mentah' && /\b(beras|daging\s+mentah|raw|uncooked|oats?)\b/i.test(lower)) {
    return 'raw';
  }
  return 'cooked';
}

function normalizeCategory(cat?: string): FoodCategory | 'beverage' | 'mixed_food' {
  const valid = [
    'protein',
    'carbohydrate',
    'healthy_fat',
    'vegetable_fiber',
    'beverage',
    'mixed_food',
  ];
  if (cat && valid.includes(cat)) {
    return cat as FoodCategory | 'beverage' | 'mixed_food';
  }
  return 'mixed_food';
}

function normalizeReferencePer100g(ref?: Partial<RecognizedFoodComponentRaw['referencePer100g']>): {
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
} {
  const p = Number(clampFinite(ref?.proteinG, 0, 95, 5).toFixed(1));
  const c = Number(clampFinite(ref?.carbsG, 0, 98, 15).toFixed(1));
  const f = Number(clampFinite(ref?.fatG, 0, 100, 3).toFixed(1));
  const fiber = Number(clampFinite(ref?.fiberG, 0, 50, 1.5).toFixed(1));
  const macroEnergy = Math.round(p * 4 + c * 4 + f * 9);
  const rawKcal = clampFinite(ref?.caloriesKcal, 0, 920, macroEnergy);
  // Keep calorie estimate aligned with macro balance (prevent wildly fabricated calorie values)
  const caloriesKcal =
    macroEnergy > 0 && Math.abs(rawKcal - macroEnergy) > Math.max(15, Math.round(macroEnergy * 0.18))
      ? macroEnergy
      : Math.round(rawKcal);

  return {
    caloriesKcal,
    proteinG: p,
    carbsG: c,
    fatG: f,
    fiberG: fiber,
  };
}

const MATCH_STOPWORDS = new Set([
  'yang', 'dan', 'atau', 'dengan', 'tanpa', 'pakai', 'pada', 'dari', 'untuk',
  'with', 'and', 'or', 'of', 'in', 'the', 'style', 'homemade', 'indonesian', 'traditional',
  'fresh', 'segar', 'mentah', 'raw', 'uncooked', 'matang', 'cooked',
  'rebus', 'boiled', 'kukus', 'steamed', 'panggang', 'grilled', 'baked', 'roasted', 'bakar',
  'goreng', 'fried', 'tumis', 'sauteed', 'stir', 'crispy', 'krispi', 'breaded', 'tepung',
  'putih', 'white', 'merah', 'red', 'kuning', 'yellow', 'hitam', 'black', 'hijau', 'green',
  'manis', 'sweet', 'tawar', 'plain', 'unsweetened', 'original', 'es', 'ice', 'iced', 'panas', 'hot', 'dingin', 'cold',
  'kuah', 'soup', 'broth', 'kaldu', 'saus', 'saos', 'sauce', 'bumbu', 'paste', 'gravy', 'dressing',
  'bawang', 'garlic', 'onion', 'shallot', 'minyak', 'oil', 'santan', 'coconut', 'milk',
  'small', 'medium', 'large', 'kecil', 'sedang', 'besar', 'porsi', 'portion', 'serving', 'satu', 'buah',
  'iris', 'sliced', 'potong', 'diced', 'shredded', 'suwir', 'taburan', 'topping',
]);

const GENERIC_SINGLE_WORD_ALIASES = new Set([
  'nasi', 'rice', 'ayam', 'chicken', 'telur', 'egg', 'eggs', 'water',
  'daging', 'meat', 'ikan', 'fish', 'sayur', 'vegetables', 'mie', 'mi', 'noodle', 'noodles',
  'tahu', 'tofu', 'sambal', 'bakso', 'acar',
]);

function matchesWordBoundary(text: string, phrase: string): boolean {
  const cleanPhrase = phrase.toLowerCase().trim();
  if (!cleanPhrase) return false;
  const escaped = cleanPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return regex.test(text);
}

function buildQueryVariants(name: string, nameEn?: string): string[] {
  const candidates = new Set<string>();
  const rawList = [name, nameEn].filter((s): s is string => Boolean(s && s.trim()));

  for (const raw of rawList) {
    const cleaned = raw.toLowerCase().replace(/\s+/g, ' ').trim();
    if (cleaned) candidates.add(cleaned);

    const withoutParens = cleaned
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[-/,+]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (withoutParens) candidates.add(withoutParens);

    const parenMatches = cleaned.matchAll(/\(([^)]+)\)/g);
    for (const m of parenMatches) {
      const inner = m[1].replace(/[-/,+]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (inner.length >= 3) candidates.add(inner);
    }
  }

  return Array.from(candidates);
}

function extractCoreFoodTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !MATCH_STOPWORDS.has(t));
}

function isCalorieDensityPlausible(
  aiCaloriesPer100?: number,
  candidateCaloriesPer100?: number,
  maxRatio: number = 2.1,
  minAbsDiffToTrigger: number = 90
): boolean {
  if (
    aiCaloriesPer100 === undefined ||
    !Number.isFinite(aiCaloriesPer100) ||
    aiCaloriesPer100 <= 0 ||
    candidateCaloriesPer100 === undefined ||
    !Number.isFinite(candidateCaloriesPer100) ||
    candidateCaloriesPer100 <= 0
  ) {
    return true;
  }
  const absDiff = Math.abs(aiCaloriesPer100 - candidateCaloriesPer100);
  if (absDiff <= minAbsDiffToTrigger) return true;
  const ratio = Math.max(aiCaloriesPer100, candidateCaloriesPer100) / Math.max(1, Math.min(aiCaloriesPer100, candidateCaloriesPer100));
  return ratio <= maxRatio;
}

export interface StartsetFoodMatchResult {
  detectedFoodKey?: string;
  matchedDbItemName?: string;
  referencePer100g?: {
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  sourceLabel?: string;
  itemKind?: 'food' | 'beverage';
  isPreparedNutritionIncluded?: boolean;
  vettedAllergens?: FoodAllergyType[];
}

/**
 * Strict, domain-safe STARTSET food matcher for Vision AI components and manual plate edits.
 * Prevents substring hijacking (e.g., tea -> steamed, taoge mentah -> olive oil, kerupuk -> egg whites, kuah soto -> chicken breast).
 */
export function findBestStartsetFoodMatch(
  componentNameOrInput:
    | string
    | {
        name: string;
        nameEn?: string;
        category?: FoodCategory | 'beverage' | 'mixed_food';
        itemKind?: 'food' | 'beverage';
        role?: PhotoComponentRole;
        cookingMethod?: CookingMethod;
        weightState?: WeightState;
        referencePer100g?: Partial<RecognizedFoodComponentRaw['referencePer100g']>;
        lang?: 'id' | 'en';
      },
  componentNameEnLegacy?: string,
  langLegacy: 'id' | 'en' = 'id'
): StartsetFoodMatchResult {
  const opts =
    typeof componentNameOrInput === 'string'
      ? {
          name: componentNameOrInput,
          nameEn: componentNameEnLegacy,
          lang: langLegacy,
        }
      : componentNameOrInput;

  const lang = opts.lang || 'id';
  const isEn = lang === 'en';
  const queryVariants = buildQueryVariants(opts.name, opts.nameEn);
  if (queryVariants.length === 0) return {};

  const combinedText = queryVariants.join(' ');
  const aiCalories = opts.referencePer100g?.caloriesKcal;
  const targetWeightState: WeightState = opts.weightState === 'raw' ? 'raw' : 'cooked';

  // Semantic domain classification to enforce hard cross-category boundaries
  const isExplicitSolidCategory =
    opts.category === 'vegetable_fiber' ||
    opts.category === 'protein' ||
    opts.category === 'carbohydrate' ||
    opts.category === 'healthy_fat';
  const beverageTextProbe = combinedText.replace(
    /\b(water\s+spinach|watercress|water\s+chestnut|watermelon|milkfish|coconut\s+milk)\b/gi,
    ' '
  );
  const isBeverageComponent = Boolean(
    opts.itemKind === 'beverage' ||
      opts.category === 'beverage' ||
      opts.role === 'beverage' ||
      (!isExplicitSolidCategory &&
        /\b(teh|tea|kopi|coffee|latte|espresso|americano|jus|juice|susu|milk|air\s*putih|air\s*mineral|water|smoothie|boba|soda|sirup|syrup|minuman|drink|milkshake|cappuccino)\b/i.test(
          beverageTextProbe
        ))
  );
  const isSoupOrBrothComponent = /\b(soto|rawon|sop|sup|kuah|kaldu|sayur\s+asem|sayur\s+lodeh|soup|broth|laksa)\b/i.test(
    combinedText
  );
  const isCrackerComponent = /\b(kerupuk|krupuk|emping|rempeyek|peyek|keripik|kripik|crackers?|chips?)\b/i.test(
    combinedText
  );
  const isSambalGorengOrProteinDish =
    /\bsambal\s+goreng\b/i.test(combinedText) ||
    (/\bsambal\b/i.test(combinedText) &&
      /\b(ati|ampela|hati|kentang|krecek|udang|petai|pete|daging|kikil|ceker|telur|teri|tongkol|cumi|tempe|tahu)\b/i.test(
        combinedText
      ));
  const isTahuBaksoDish =
    (/\b(tahu|tofu)\b/i.test(combinedText) && /\bbakso\b/i.test(combinedText)) ||
    /\btahu\s*bakso\b/i.test(combinedText);
  const isCompoundTahuTempe =
    /\b(tahu|tofu)\b/i.test(combinedText) && /\b(tempe|tempeh)\b/i.test(combinedText);
  const isFriedTofuDish =
    /\b(tahu|tofu)\b/i.test(combinedText) &&
    (/\b(goreng|fried|sumedang|pong|krispi|crispy|isi|gejrot|telur|telor|aci|bakso)\b/i.test(
      combinedText
    ) ||
      opts.cookingMethod === 'goreng' ||
      opts.cookingMethod === 'goreng_tepung');
  const isEggOmelet = /\b(telur\s+dadar|dadar\s+telur|omelet|omelette)\b/i.test(combinedText);
  const isFriedSunnyEgg =
    /\b(telur\s+mata\s+sapi|telur\s+ceplok|sunny[\s-]+side[\s-]+up|telur\s+goreng|fried\s+egg)\b/i.test(
      combinedText
    );
  const isBoiledEgg = /\b(telur\s+rebus|boiled\s+egg|poached\s+egg|telur\s+kukus)\b/i.test(
    combinedText
  );
  const isAcarComponent = /\bacar\b/i.test(combinedText);
  const hasOtherSaladVegWithAcar =
    isAcarComponent &&
    /\b(selada|lettuce|kol|kubis|cabbage|tomat|tomato|lalapan|bayam|kangkung|taoge|tauge)\b/i.test(
      combinedText
    );
  const vegProbe = combinedText.replace(/\bwater\s+spinach\b/gi, ' ');
  const distinctVegTokens = [
    /\b(timun|mentimun|cucumber)\b/i,
    /\b(wortel|carrot|carrots)\b/i,
    /\b(selada|lettuce)\b/i,
    /\b(kol|kubis|cabbage)\b/i,
    /\b(tomat|tomato)\b/i,
    /\b(buncis|green\s+beans)\b/i,
    /\b(kangkung|water\s+spinach)\b/i,
    /\b(bayam|spinach)\b/i,
    /\b(taoge|tauge|sprouts)\b/i,
  ].filter((rx, idx) => rx.test(idx === 7 ? vegProbe : combinedText)).length;
  const isMixedMultiVeg =
    hasOtherSaladVegWithAcar ||
    /\b(lalapan|mixed\s+veg|mixed\s+vegetables|sayur\s+campur|salad\s+sayur)\b/i.test(combinedText) ||
    (!isAcarComponent && distinctVegTokens >= 2 && !/\bcapcay\b/i.test(combinedText));

  const isSauceOrCondimentComponent = Boolean(
    !isSambalGorengOrProteinDish &&
      ((opts.role === 'sauce_topping' &&
        !/\b(telur|egg|ayam|chicken|daging|beef|udang|shrimp|tempe|tahu|tofu)\b/i.test(combinedText)) ||
        /^(saus|saos|bumbu|sambal|santan|kecap|mayo|mayonnaise|dressing|coconut\s+milk|peanut\s+sauce|chili\s+paste|chili\s+sauce)\b/i.test(
          queryVariants[0] || ''
        ) ||
        /\b(bumbu\s+kacang|saus\s+kacang|sambal\s+kacang|peanut\s+sauce|kuah\s+santan|santan\s+kelapa|sambal\s+terasi|sambal\s+bawang|sambal\s+ulek|kecap\s+manis|saus\s+tiram|saus\s+pecel)\b/i.test(
          combinedText
        ))
  );
  const isNoodleOrTofuComponent = /\b(mie|mi|bihun|kwetiau|spaghetti|pasta|ramen|udon|soba|noodles?|vermicelli|tahu|tofu|tempe|tempeh)\b/i.test(
    combinedText
  );
  const isVegetableOrSproutComponent = Boolean(
    (opts.category === 'vegetable_fiber' ||
      /\b(taoge|tauge|kecambah|sprouts?|sayur|sayuran|kangkung|bayam|sawi|kubis|kol|timun|mentimun|tomat|wortel|brokoli|buncis|selada|lettuce|cucumber|spinach|cabbage|caisim|lalapan|acar|cabai|cabe|terong|pare|capcay)\b/i.test(
        combinedText
      )) &&
      !/\b(minyak|oil|butter|mentega|margarin|margarine)\b/i.test(combinedText)
  );
  const isPreparedOrFlavoredRice =
    /\bnasi\b|\brice\b/i.test(combinedText) &&
    /\b(goreng|uduk|kuning|kunyit|santan|kebuli|biryani|bakar|liwet|padang|campur|hainam|merah|hitam|coklat|cokelat|fried|coconut|turmeric|yellow|brown|black|red)\b/i.test(
      combinedText
    );
  const isPreparedChickenDish =
    /\b(ayam|chicken)\b/i.test(combinedText) &&
    /\b(goreng|bakar|panggang|krispi|tepung|opor|gulai|soto|sate|geprek|penyet|rica|rendang|semur|kulit|paha|sayap|ceker|ati|ampela|nugget|fried|grilled|crispy|breaded|curry|satay|skin|thigh|wing|drumstick)\b/i.test(
      combinedText
    );

  // Extract explicit food attributes on primary query (checks skinState, eggPart, cut, brand, variant)
  const primaryAttrs = extractQueryProductAttributes(
    opts.name,
    undefined,
    isBeverageComponent ? 'beverage' : 'food'
  );

  // ------------------------------------------------------------------
  // PHASE A: Strict FOOD_COMPOSITION_DATABASE Matching (curated TKPI/USDA/BrandLabel)
  // ------------------------------------------------------------------
  let bestPhaseA:
    | {
        key: string;
        item: FoodCompositionItem;
        score: number;
        exactFullMatch: boolean;
      }
    | undefined;

  for (const [key, item] of Object.entries(FOOD_COMPOSITION_DATABASE)) {
    const entryIsBeverage = Boolean(
      item.isBeverage || item.category === 'beverage' || item.category === 'hydration'
    );

    // Hard Domain Guard 1: Beverage vs Solid separation
    if (isBeverageComponent && !entryIsBeverage) continue;
    if (!isBeverageComponent && entryIsBeverage) continue;

    // Hard Domain Guard 2: Soup / Broth vs plain meat
    if (
      isSoupOrBrothComponent &&
      (key === 'dada_ayam' ||
        key === 'paha_ayam' ||
        key === 'daging_sapi' ||
        key === 'ikan_salmon' ||
        key === 'ikan_tuna')
    ) {
      continue;
    }

    // Hard Domain Guard 3: Crackers vs Egg / Protein
    if (isCrackerComponent && key !== 'kerupuk_putih' && item.category !== 'carbohydrate') {
      continue;
    }

    // Hard Domain Guard 4: Sauces / Condiments vs whole dry nuts / meats / seafood; Sambal Goreng meat/potato dishes != chili sambal
    if (isSambalGorengOrProteinDish && key === 'sambal_ulek') {
      continue;
    }
    if (
      isSauceOrCondimentComponent &&
      (key === 'kacang_tanah' ||
        key === 'almond' ||
        key === 'dada_ayam' ||
        key === 'paha_ayam' ||
        key === 'daging_sapi' ||
        key === 'udang')
    ) {
      continue;
    }

    // Hard Domain Guard 5: Noodles / Tofu / Tempeh cannot hijack white rice, plain eggs, or chicken breast
    if (
      isNoodleOrTofuComponent &&
      (key === 'nasi_putih' || key === 'telur_ayam' || key === 'telur_dadar' || key === 'telur_mata_sapi' || key === 'putih_telur' || key === 'dada_ayam')
    ) {
      continue;
    }

    // Hard Domain Guard 5b: Tahu Bakso, Fried Tofu vs Fresh Tofu, Compound Tahu + Tempe
    if (
      isTahuBaksoDish &&
      (key === 'bakso_sapi' ||
        key === 'tahu_putih' ||
        key === 'tahu_goreng' ||
        key === 'tahu_kuning' ||
        key === 'tahu_telur')
    ) {
      continue;
    }
    if (
      isCompoundTahuTempe &&
      (key === 'tempe' ||
        key === 'tahu_putih' ||
        key === 'tahu_goreng' ||
        key === 'tahu_kuning' ||
        key === 'gado_gado')
    ) {
      continue;
    }
    if (isFriedTofuDish && (key === 'tahu_putih' || key === 'tahu_kuning')) {
      continue;
    }
    if (!isFriedTofuDish && key === 'tahu_goreng') {
      continue;
    }

    // Hard Domain Guard 5c: Distinct Egg Preparations (Boiled vs Dadar/Omelet vs Mata Sapi/Ceplok)
    if (key === 'telur_ayam' && (isEggOmelet || isFriedSunnyEgg || isPreparedChickenDish)) {
      continue;
    }
    if (key === 'telur_dadar' && !isEggOmelet) {
      continue;
    }
    if (key === 'telur_mata_sapi' && (!isFriedSunnyEgg || isEggOmelet)) {
      continue;
    }
    if (isBoiledEgg && (key === 'telur_dadar' || key === 'telur_mata_sapi')) {
      continue;
    }

    // Hard Domain Guard 6: Vegetables / Sprouts / Acar / Multi-Veg Salads
    if (
      isVegetableOrSproutComponent &&
      (item.category === 'healthy_fat' ||
        key === 'air_putih' ||
        key === 'minyak_goreng' ||
        key === 'minyak_zaitun' ||
        key === 'kacang_tanah' ||
        key === 'tahu_putih' ||
        key === 'tahu_goreng' ||
        key === 'udang')
    ) {
      continue;
    }
    if (key === 'wortel' && (isAcarComponent || isMixedMultiVeg || distinctVegTokens >= 2)) {
      continue;
    }
    if (key === 'acar_timun' && hasOtherSaladVegWithAcar) {
      continue;
    }
    if (
      isMixedMultiVeg &&
      (key === 'kangkung' ||
        key === 'bayam' ||
        key === 'brokoli' ||
        key === 'buncis' ||
        key === 'wortel' ||
        key === 'taoge')
    ) {
      continue;
    }

    // Hard Domain Guard 7: Prepared rice (uduk/kuning/goreng/merah) vs plain white rice; prepared chicken vs plain skinless dada_ayam; prepared potato dishes vs boiled kentang
    if (key === 'nasi_putih' && isPreparedOrFlavoredRice) continue;
    if (key === 'dada_ayam' && (isPreparedChickenDish || primaryAttrs.proteinCut)) continue;
    if (
      key === 'kentang' &&
      (isSambalGorengOrProteinDish ||
        /\b(goreng|sambal|balado|perkedel|rendang|gulai|kari|curry|french\s+fries|chips)\b/i.test(
          combinedText
        ))
    ) {
      continue;
    }

    // Hard Domain Guard 8: Skin, bone, cut, eggPart & brand consistency
    if (primaryAttrs.skinState === 'with_skin' && item.skinState === 'skinless') continue;
    if (primaryAttrs.skinState === 'skinless' && item.skinState === 'with_skin') continue;
    if (primaryAttrs.eggPart === 'white_only' && item.eggPart !== 'white_only') continue;
    if (primaryAttrs.eggPart === 'yolk_only' && item.eggPart !== 'yolk_only') continue;
    if (primaryAttrs.eggPart === 'whole' && item.eggPart === 'white_only') continue;
    if (primaryAttrs.brand && item.brand && item.brand.toLowerCase() !== primaryAttrs.brand.toLowerCase()) {
      continue;
    }

    const aliases = [
      item.nameId.toLowerCase(),
      item.nameEn.toLowerCase(),
      ...item.aliasesId.map((a) => a.toLowerCase()),
      ...item.aliasesEn.map((a) => a.toLowerCase()),
    ];

    let bestEntryScore = 0;
    let exactFullMatch = false;

    for (const qv of queryVariants) {
      for (const alias of aliases) {
        const cleanAlias = alias.trim();
        if (!cleanAlias) continue;
        // Reject generic 1-word aliases unless the entire query equals that exact single word
        if (GENERIC_SINGLE_WORD_ALIASES.has(cleanAlias) && qv !== cleanAlias) {
          continue;
        }
        if (qv === cleanAlias) {
          exactFullMatch = true;
          bestEntryScore = Math.max(bestEntryScore, 120 + cleanAlias.length);
        } else if (matchesWordBoundary(qv, cleanAlias)) {
          // Ensure short single-token alias covers most of query or multi-word phrase matched
          const aliasWords = cleanAlias.split(/\s+/).length;
          const qWords = qv.split(/\s+/).length;
          if (aliasWords >= 2 || qWords <= 2) {
            bestEntryScore = Math.max(bestEntryScore, 60 + cleanAlias.length * 2 + (aliasWords / Math.max(1, qWords)) * 20);
          } else {
            bestEntryScore = Math.max(bestEntryScore, 40 + cleanAlias.length);
          }
        }
      }
    }

    if (bestEntryScore <= 0) continue;

    // Calorie density plausibility check (using requested raw/cooked profile)
    const profile =
      targetWeightState === 'raw' && !entryIsBeverage ? item.raw : item.cooked;
    if (
      !exactFullMatch &&
      !isCalorieDensityPlausible(aiCalories, profile.caloriesKcal, 2.3, 100)
    ) {
      continue;
    }

    if (!bestPhaseA || bestEntryScore > bestPhaseA.score) {
      bestPhaseA = { key, item, score: bestEntryScore, exactFullMatch };
    }
  }

  // Fallback check to packaged/branded local fallback for simple non-complex ingredients (e.g. Ultra Milk, Whey, Oatmeal)
  const skipLocalFallbackForSpecificVariants =
    isSambalGorengOrProteinDish ||
    isTahuBaksoDish ||
    isCompoundTahuTempe ||
    isFriedTofuDish ||
    isEggOmelet ||
    isFriedSunnyEgg ||
    isMixedMultiVeg ||
    isAcarComponent;

  if (!bestPhaseA && !skipLocalFallbackForSpecificVariants) {
    for (const qv of queryVariants) {
      const local = identifyFoodWithLocalFallback(qv, lang);
      if (
        !local.requiresAiFallback &&
        local.detectedFoodKey &&
        FOOD_COMPOSITION_DATABASE[local.detectedFoodKey]
      ) {
        const entry = FOOD_COMPOSITION_DATABASE[local.detectedFoodKey];
        const entryIsBev = Boolean(entry.isBeverage || entry.category === 'beverage' || entry.category === 'hydration');
        if (isBeverageComponent !== entryIsBev) continue;
        if (isCrackerComponent && local.detectedFoodKey !== 'kerupuk_putih') continue;
        if (isVegetableOrSproutComponent && entry.category === 'healthy_fat') continue;
        const prof = targetWeightState === 'raw' && !entryIsBev ? entry.raw : entry.cooked;
        if (!isCalorieDensityPlausible(aiCalories, prof.caloriesKcal, 2.3, 100)) continue;
        bestPhaseA = { key: local.detectedFoodKey, item: entry, score: 75, exactFullMatch: false };
        break;
      }
    }
  }

  if (bestPhaseA) {
    const entry = bestPhaseA.item;
    const per100 = targetWeightState === 'raw' && !entry.isBeverage ? entry.raw : entry.cooked;
    return {
      detectedFoodKey: bestPhaseA.key,
      matchedDbItemName: isEn ? entry.nameEn : entry.nameId,
      referencePer100g: {
        caloriesKcal: per100.caloriesKcal,
        proteinG: per100.proteinG,
        carbsG: per100.carbsG,
        fatG: per100.fatG,
        fiberG: per100.fiberG || 0,
      },
      sourceLabel: `${entry.source} · StartSehat DB`,
      itemKind: entry.isBeverage || entry.category === 'beverage' || entry.category === 'hydration' ? 'beverage' : 'food',
      isPreparedNutritionIncluded: entry.isPreparedNutritionIncluded,
    };
  }

  // ------------------------------------------------------------------
  // PHASE B: Strict Word-Boundary & Calorie-Plausible VETTED_FOOD_ITEMS Check
  // ------------------------------------------------------------------
  const queryCoreTokens = Array.from(
    new Set(queryVariants.flatMap((qv) => extractCoreFoodTokens(qv)))
  );
  if (queryCoreTokens.length === 0) return {};

  let bestVetted:
    | {
        item: (typeof VETTED_FOOD_ITEMS)[number];
        score: number;
      }
    | undefined;

  for (const v of VETTED_FOOD_ITEMS) {
    if (v.servingGrams <= 0) continue;

    // Stage 3A P0/P1 hard exclusions on Phase B vetted matches
    if (isTahuBaksoDish) continue;
    if (isSambalGorengOrProteinDish && /\bsambal\b/i.test(`${v.name} ${v.nameEn}`)) continue;
    if (isCompoundTahuTempe && (v.id === 'indonesian_tempeh' || v.id === 'white_firm_tofu')) continue;
    if (isFriedTofuDish && v.id === 'white_firm_tofu') continue;
    if ((isEggOmelet || isFriedSunnyEgg) && v.id === 'whole_eggs') continue;

    // 1. Unit / beverage compatibility
    const vettedIsBeverage = v.unitType === 'ml';
    if (isBeverageComponent && !vettedIsBeverage) continue;
    if (!isBeverageComponent && vettedIsBeverage) continue;

    // 2. Domain boundaries
    if (isSauceOrCondimentComponent && (v.category === 'healthy_fat' || v.category === 'protein')) {
      // Allow ONLY explicit sauce/condiment vetted items, never dry nuts or plain meats
      if (!/\b(sauce|saus|sambal|santan|dressing)\b/i.test(`${v.name} ${v.nameEn}`)) continue;
    }
    if (isCrackerComponent && !/\b(kerupuk|krupuk|cracker|chip|emping)\b/i.test(`${v.name} ${v.nameEn}`)) {
      continue;
    }
    if (isVegetableOrSproutComponent && v.category !== 'vegetable_fiber') {
      continue;
    }
    if (isMixedMultiVeg && v.category === 'vegetable_fiber') {
      continue;
    }
    if (isSoupOrBrothComponent && (v.id.includes('chicken_breast') || v.id.includes('beef'))) {
      continue;
    }

    const vNameLower = v.name.toLowerCase();
    const vNameEnLower = v.nameEn.toLowerCase();
    const vCombined = `${vNameLower} ${vNameEnLower}`;

    // Exact phrase match check on name/nameEn (stripped parentheticals too)
    const vCleanForms = buildQueryVariants(v.name, v.nameEn);
    const hasExactPhrase = queryVariants.some((qv) =>
      vCleanForms.some((vf) => qv === vf)
    );

    const itemCoreTokens = Array.from(
      new Set(vCleanForms.flatMap((vf) => extractCoreFoodTokens(vf)))
    );
    if (itemCoreTokens.length === 0 && !hasExactPhrase) continue;

    let matchedQueryCore = 0;
    for (const qTok of queryCoreTokens) {
      if (matchesWordBoundary(vCombined, qTok)) {
        matchedQueryCore += 1;
      }
    }

    let matchedItemCore = 0;
    for (const iTok of itemCoreTokens) {
      if (queryVariants.some((qv) => matchesWordBoundary(qv, iTok))) {
        matchedItemCore += 1;
      }
    }

    const qCoverage = matchedQueryCore / Math.max(1, queryCoreTokens.length);
    const itemCoverage = matchedItemCore / Math.max(1, itemCoreTokens.length);

    if (!hasExactPhrase && (matchedQueryCore === 0 || qCoverage < 0.7 || itemCoverage < 0.5)) {
      continue;
    }

    const scale = 100 / v.servingGrams;
    const per100Cal = Math.round(v.caloriesKcal * scale);
    if (!hasExactPhrase && !isCalorieDensityPlausible(aiCalories, per100Cal, 1.85, 85)) {
      continue;
    }

    const score = (hasExactPhrase ? 100 : 0) + Math.round((qCoverage + itemCoverage) * 40) + matchedQueryCore * 10;
    if (!bestVetted || score > bestVetted.score) {
      bestVetted = { item: v, score };
    }
  }

  if (bestVetted) {
    const v = bestVetted.item;
    const scale = 100 / v.servingGrams;
    const isPreparedDish = /\b(goreng|bakar|tumis|soto|rawon|rendang|opor|pecel|gado|sate|mie\s+ayam)\b/i.test(
      `${v.name} ${v.nameEn}`
    );
    return {
      matchedDbItemName: isEn ? v.nameEn : v.name,
      referencePer100g: {
        caloriesKcal: Math.round(v.caloriesKcal * scale),
        proteinG: Number((v.proteinG * scale).toFixed(1)),
        carbsG: Number((v.carbsG * scale).toFixed(1)),
        fatG: Number((v.fatG * scale).toFixed(1)),
        fiberG: Number(((v.fiberG || 0) * scale).toFixed(1)),
      },
      sourceLabel: `${v.nutritionSource || 'TKPI/USDA'} · StartSehat DB`,
      itemKind: v.unitType === 'ml' ? 'beverage' : 'food',
      isPreparedNutritionIncluded: isPreparedDish,
      vettedAllergens: v.allergens,
    };
  }

  return {};
}

function evaluateComponentPreferenceConflicts(params: {
  name: string;
  nameEn?: string;
  cookingMethod: CookingMethod;
  suspectedAllergens?: FoodAllergyType[];
  vettedAllergens?: FoodAllergyType[];
  halalAlertRaw?: 'clear' | 'verify_source' | 'non_halal_warning';
  halalReasonRaw?: string;
  user?: UserProfile | null;
  lang: 'id' | 'en';
}): {
  allergyConflicts: FoodAllergyType[];
  dislikeConflicts: string[];
  plantBasedConflict: boolean;
  halalAlert: 'clear' | 'verify_source' | 'non_halal_warning';
  halalReason?: string;
} {
  const {
    name,
    nameEn,
    cookingMethod,
    suspectedAllergens,
    vettedAllergens,
    halalAlertRaw,
    halalReasonRaw,
    user,
    lang,
  } = params;
  const isEn = lang === 'en';
  const combinedText = `${name} ${nameEn || ''} ${cookingMethod}`.toLowerCase();

  const userAllergies = user?.foodAllergies ?? user?.assessment?.foodAllergies ?? [];
  const detectedAllergens = new Set<FoodAllergyType>([
    ...(suspectedAllergens || []),
    ...(vettedAllergens || []),
  ]);
  for (const [alg, regex] of Object.entries(ALLERGY_KEYWORD_MAP) as Array<[FoodAllergyType, RegExp]>) {
    if (regex.test(combinedText)) {
      detectedAllergens.add(alg);
    }
  }
  const allergyConflicts = userAllergies.filter((alg) => detectedAllergens.has(alg));

  const userDislikes = parseDislikedFoodsInput(
    user?.dislikedFoods ?? user?.assessment?.dislikedFoods ?? []
  );
  const dislikeConflicts = userDislikes.filter((d) => combinedText.includes(d));

  const dietPref: DietaryPreference =
    user?.dietaryPreference ?? user?.assessment?.dietaryPreference ?? 'all';
  const plantBasedConflict =
    dietPref === 'plant_based' && ANIMAL_PRODUCT_REGEX.test(combinedText);

  const halalPriority = user?.halalPriority ?? user?.assessment?.halalPriority ?? true;
  let halalAlert: 'clear' | 'verify_source' | 'non_halal_warning' = halalAlertRaw || 'clear';
  let halalReason = halalReasonRaw;

  if (FORBIDDEN_NON_HALAL_REGEX.test(combinedText)) {
    halalAlert = 'non_halal_warning';
    halalReason =
      halalReason ||
      (isEn
        ? 'Contains or indicates pork/alcohol derivatives (non-halal).'
        : 'Mengandung atau terindikasi bahan babi/alkohol/mirin (non-halal).');
  } else if (
    halalPriority &&
    halalAlert === 'clear' &&
    VERIFY_SOURCE_HALAL_REGEX.test(combinedText)
  ) {
    halalAlert = 'verify_source';
    halalReason =
      halalReason ||
      (isEn
        ? 'Verify halal certification and hidden ingredients (sauces, broths, gelatin, or processing).'
        : 'Pastikan sertifikasi halal & periksa bahan tersembunyi (saus, kaldu, gelatin, atau pengolahan).');
  }

  return {
    allergyConflicts,
    dislikeConflicts,
    plantBasedConflict,
    halalAlert,
    halalReason,
  };
}

function findSafeAlternativeForComponent(params: {
  category: FoodCategory | 'beverage' | 'mixed_food';
  targetCalories: number;
  user?: UserProfile | null;
  lang: 'id' | 'en';
}): AnalyzedPlateComponent['safeAlternative'] {
  const { category, targetCalories, user, lang } = params;
  const isEn = lang === 'en';
  const userAllergies = user?.foodAllergies ?? user?.assessment?.foodAllergies ?? [];
  const userDislikes = user?.dislikedFoods ?? user?.assessment?.dislikedFoods ?? [];
  const halalPriority = user?.halalPriority ?? user?.assessment?.halalPriority ?? true;
  const dietaryPreference = user?.dietaryPreference ?? user?.assessment?.dietaryPreference ?? 'all';
  const foodBudget: FoodBudgetTier = user?.foodBudget ?? user?.assessment?.foodBudget ?? 'standard';
  const strategy: MuscleGrowthStrategy =
    user?.activePhysicalGoal ?? user?.assessment?.muscleStrategy ?? 'lean_gain';
  const countryOfOrigin = resolveUserCountryOfOrigin(user);

  const targetCat: FoodCategory =
    category === 'protein' ||
    category === 'carbohydrate' ||
    category === 'healthy_fat' ||
    category === 'vegetable_fiber'
      ? category
      : 'protein';

  const candidates = filterAndScoreFoods({
    category: targetCat,
    countryOfOrigin,
    halalPriority,
    dietaryPreference,
    foodAllergies: userAllergies,
    dislikedFoods: userDislikes,
    foodBudget,
    strategy,
    lang,
  }).filter((c) => {
    if (halalPriority && !isFoodStrictlyHalalCompliant(c.food)) return false;
    if (dietaryPreference === 'plant_based' && !isPlantBasedCompatible(c.food)) return false;
    if (c.food.halalStatus === 'verify_source_warning') return false;
    return true;
  });

  const best = candidates[0]?.food;
  if (!best || best.caloriesKcal <= 0) return undefined;

  const desiredKcal = Math.max(80, Math.min(700, targetCalories || best.caloriesKcal));
  const rawGrams = (desiredKcal / best.caloriesKcal) * best.servingGrams;
  const step = best.portionStepGrams || 10;
  const roundedGrams = Math.max(
    best.minPortionGrams || 30,
    Math.min(best.maxPortionGrams || 400, Math.round(rawGrams / step) * step)
  );
  const scale = roundedGrams / best.servingGrams;

  return {
    foodId: best.id,
    foodName: isEn ? best.nameEn : best.name,
    portionGrams: roundedGrams,
    unit: best.unitType || 'g',
    caloriesKcal: Math.round(best.caloriesKcal * scale),
    proteinG: Number((best.proteinG * scale).toFixed(1)),
    carbsG: Number((best.carbsG * scale).toFixed(1)),
    fatG: Number((best.fatG * scale).toFixed(1)),
    fiberG: Number(((best.fiberG || 0) * scale).toFixed(1)),
    sourceLabel: `${best.nutritionSource || 'TKPI/USDA'} · StartSehat DB`,
  };
}

function deriveHiddenIngredientMeta(params: {
  name: string;
  itemKind: 'food' | 'beverage';
  cookingMethod: CookingMethod;
  isPreparedNutritionIncluded: boolean;
  extras: FoodExtraIngredient[];
  detectedFoodKey?: string;
  lang: 'id' | 'en';
}): {
  status: 'included_in_estimate' | 'needs_confirmation' | 'not_applicable';
  summary: string;
} {
  const { name, itemKind, cookingMethod, isPreparedNutritionIncluded, extras, detectedFoodKey, lang } = params;
  const isEn = lang === 'en';
  const lower = name.toLowerCase();

  if (extras.length > 0) {
    const extraNames = extras.map((e) => (isEn ? e.nameEn || e.name : e.name)).join(', ');
    return {
      status: 'included_in_estimate',
      summary: isEn
        ? `Includes your added extras (${extraNames})`
        : `Sudah termasuk bahan tambahan pilihan Anda (${extraNames})`,
    };
  }

  if (itemKind === 'beverage') {
    if (
      detectedFoodKey === 'air_putih' ||
      detectedFoodKey === 'teh_tawar' ||
      detectedFoodKey === 'kopi_hitam' ||
      /\b(air\s*putih|water|tawar|unsweetened|black\s+coffee|americano)\b/i.test(lower)
    ) {
      return {
        status: 'not_applicable',
        summary: isEn ? 'Unsweetened / no added sugar' : 'Tanpa tambahan gula/krimer',
      };
    }
    return {
      status: isPreparedNutritionIncluded ? 'included_in_estimate' : 'needs_confirmation',
      summary: isPreparedNutritionIncluded
        ? isEn
          ? 'Includes estimated sugar/milk in drink'
          : 'Sudah termasuk perkiraan gula/susu minuman'
        : isEn
        ? 'Confirm if sugar, syrup, or milk was added'
        : 'Konfirmasi apakah memakai gula, susu, atau sirup',
    };
  }

  if (isPreparedNutritionIncluded) {
    return {
      status: 'included_in_estimate',
      summary: isEn
        ? 'Cooking oil/coconut milk/sauce already included (no double-counting)'
        : 'Minyak, santan, atau bumbu masak sudah masuk estimasi (anti hitung ganda)',
    };
  }

  if (
    cookingMethod === 'goreng' ||
    cookingMethod === 'goreng_tepung' ||
    cookingMethod === 'goreng_mentega' ||
    cookingMethod === 'tumis'
  ) {
    return {
      status: 'included_in_estimate',
      summary: isEn
        ? 'Includes standard cooking oil/fat absorption estimate'
        : 'Sudah mencakup estimasi serapan minyak/lemak metode masak',
    };
  }

  if (
    /\b(salad|sayur|gulai|kuah|saus|dressing|curry|rendang|opor|lodeh|pecel|gado)\b/i.test(lower)
  ) {
    return {
      status: 'needs_confirmation',
      summary: isEn
        ? 'Confirm hidden oil, coconut milk, or dressing if added'
        : 'Konfirmasi jika ada minyak goreng, santan, atau saus tambahan',
    };
  }

  return {
    status: 'not_applicable',
    summary: isEn ? 'Minimal or no hidden cooking fat' : 'Minim atau tanpa minyak/gula tersembunyi',
  };
}

export const READY_TO_EAT_SAUCE_DB_KEYS = new Set([
  'bumbu_kacang',
  'sambal_ulek',
  'santan_kelapa',
  'bawang_goreng',
]);

/**
 * Hides Raw/Cooked portion state controls for beverages, ready-to-eat sauces/condiments
 * (e.g. bumbu kacang, sambal ulek, santan), and fresh raw lalapan/acar/salads,
 * while preserving them for foods that genuinely need raw/cooked conversion (rice, meats, tofu, tempeh, cooked veg).
 */
export function shouldHideRawCookedControl(
  comp: Pick<AnalyzedPlateComponent, 'itemKind' | 'role' | 'detectedFoodKey' | 'name' | 'nameEn' | 'cookingMethod'>
): boolean {
  if (comp.itemKind === 'beverage') return true;
  if (comp.detectedFoodKey && READY_TO_EAT_SAUCE_DB_KEYS.has(comp.detectedFoodKey)) {
    return true;
  }
  const text = `${comp.name || ''} ${comp.nameEn || ''}`.trim().toLowerCase();
  const isSambalGorengDish =
    /\bsambal\s+goreng\b/i.test(text) ||
    (/\bsambal\b/i.test(text) &&
      /\b(ati|ampela|hati|kentang|krecek|udang|petai|pete|daging|kikil|ceker|telur|teri|tongkol|cumi|tempe|tahu)\b/i.test(
        text
      ));
  if (isSambalGorengDish) return false;
  if (comp.role === 'sauce_topping') return true;
  if (
    /^(bumbu\s+kacang|saus\s+kacang|sambal(\s+ulek|\s+terasi|\s+bawang|\s+merah|\s+ijo|\s+matah)?|saus\s+|saos\s+|kecap\s+|santan\b|mayo|mayonnaise|peanut\s+sauce|chili\s+sauce|dressing\b)/i.test(
      text
    )
  ) {
    return true;
  }

  // Hide for fresh lalapan, pickles (acar), and fresh raw green salads (but keep for stir-fried/boiled/steamed veg)
  const isCookedMethodOrName =
    comp.cookingMethod === 'goreng' ||
    comp.cookingMethod === 'goreng_tepung' ||
    comp.cookingMethod === 'goreng_mentega' ||
    comp.cookingMethod === 'tumis' ||
    comp.cookingMethod === 'rebus' ||
    comp.cookingMethod === 'kukus' ||
    comp.cookingMethod === 'bakar' ||
    comp.cookingMethod === 'panggang' ||
    /\b(tumis|cah|oseng|goreng|rebus|kukus|capcay|sop|sup|sayur\s+asem|sayur\s+lodeh|stir[\s-]*fried|boiled|steamed)\b/i.test(
      text
    );
  if (
    !isCookedMethodOrName &&
    (comp.detectedFoodKey === 'acar_timun' ||
      /\b(lalapan|lalap|acar|salad\s+sayur|fresh\s+salad|garden\s+salad|selada|lettuce|kemangi|daun\s+kemangi|timun|ketimun|mentimun|cucumber|tomat\s+segar|fresh\s+tomato)\b/i.test(
        text
      ))
  ) {
    return true;
  }

  return false;
}

export interface ContextualAddOnOption {
  extraId: string;
  chipLabelId: string;
  chipLabelEn: string;
  fullLabelId: string;
  fullLabelEn: string;
  defaultGrams: number;
}

export interface ContextualAddOnsPlan {
  recommendedQuickAddOns: ContextualAddOnOption[];
  manualAddOnOptions: ContextualAddOnOption[];
  hasIncludedPreparationExtras: boolean;
  includedExtraIds: string[];
  includedNoticeId?: string;
  includedNoticeEn?: string;
}

const EXTRA_CHIP_SHORT_LABELS: Record<string, { id: string; en: string }> = {
  minyak_goreng: { id: '+ Minyak 10g', en: '+ Oil 10g' },
  minyak_zaitun: { id: '+ Zaitun 10g', en: '+ Olive Oil 10g' },
  mentega_margarin: { id: '+ Mentega 10g', en: '+ Butter 10g' },
  tepung_bumbu: { id: '+ Tepung 15g', en: '+ Batter 15g' },
  kecap_manis: { id: '+ Kecap 15g', en: '+ Sweet Soy 15g' },
  saus_tiram: { id: '+ Saus Tiram 15g', en: '+ Oyster Sauce 15g' },
  sambal_goreng: { id: '+ Sambal 15g', en: '+ Sambal 15g' },
  gula_pasir: { id: '+ Gula 10g', en: '+ Sugar 10g' },
  santan_kelapa_extra: { id: '+ Santan 30g', en: '+ Coconut Milk 30g' },
  bumbu_kacang_extra: { id: '+ Bumbu Kacang 30g', en: '+ Peanut Sauce 30g' },
  susu_krimer_extra: { id: '+ Susu/Krimer 30g', en: '+ Milk/Creamer 30g' },
  dressing_salad: { id: '+ Dressing 15g', en: '+ Dressing 15g' },
};

function toContextualOption(extraId: string): ContextualAddOnOption | null {
  const reg = STANDARD_EXTRAS_REGISTRY.find((r) => r.id === extraId);
  if (!reg) return null;
  const short = EXTRA_CHIP_SHORT_LABELS[extraId];
  return {
    extraId: reg.id,
    chipLabelId: short ? short.id : `+ ${reg.nameId} ${reg.defaultGrams}g`,
    chipLabelEn: short ? short.en : `+ ${reg.nameEn} ${reg.defaultGrams}g`,
    fullLabelId: `${reg.nameId} (${reg.defaultGrams}g)`,
    fullLabelEn: `${reg.nameEn} (${reg.defaultGrams}g)`,
    defaultGrams: reg.defaultGrams,
  };
}

/**
 * Recommends up to 3 relevant add-ons tailored to food type & preparation state,
 * filtering out fats, coconut milk, peanut sauce, or sugar already included in the initial estimate
 * so users never experience accidental double-counting while retaining manual add-on access.
 */
export function getContextualAddOnsForComponent(
  comp: Pick<
    AnalyzedPlateComponent,
    | 'name'
    | 'nameEn'
    | 'itemKind'
    | 'role'
    | 'category'
    | 'detectedFoodKey'
    | 'cookingMethod'
    | 'isPreparedNutritionIncluded'
  >
): ContextualAddOnsPlan {
  const text = `${comp.name || ''} ${comp.nameEn || ''}`.trim().toLowerCase();
  const key = comp.detectedFoodKey || '';

  const isPureWater =
    key === 'air_putih' ||
    /\b(air\s*putih|air\s*mineral|plain\s+water|mineral\s+water)\b/i.test(text);
  if (isPureWater) {
    return {
      recommendedQuickAddOns: [],
      manualAddOnOptions: [],
      hasIncludedPreparationExtras: false,
      includedExtraIds: [],
    };
  }

  const isPrepared = Boolean(comp.isPreparedNutritionIncluded);
  const methodIsOiled =
    comp.cookingMethod === 'goreng' ||
    comp.cookingMethod === 'goreng_tepung' ||
    comp.cookingMethod === 'goreng_mentega' ||
    comp.cookingMethod === 'tumis';

  const includedExtraIds = new Set<string>();

  // 1. Detect already-included preparation ingredients (anti double-counting)
  const oilAlreadyIncluded =
    comp.itemKind !== 'beverage' &&
    (methodIsOiled ||
      (isPrepared &&
        (/\b(goreng|tumis|cah|oseng|rendang|opor|gulai|soto|rawon|sambal|bumbu\s+kacang|gado|pecel|dadar|mata\s+sapi|ceplok|kerupuk|capcay|mie|bihun|sate|bakar)\b/i.test(
          text
        ) ||
          ['tahu_goreng', 'telur_dadar', 'telur_mata_sapi', 'ayam_goreng', 'nasi_goreng', 'bihun_goreng', 'sambal_ulek', 'bumbu_kacang', 'rendang_sapi', 'opor_ayam', 'capcay_sayur', 'kerupuk_putih', 'bawang_goreng'].includes(
            key
          ))));

  if (oilAlreadyIncluded) {
    includedExtraIds.add('minyak_goreng');
    includedExtraIds.add('minyak_zaitun');
  }
  if (comp.cookingMethod === 'goreng_mentega' || (isPrepared && /\b(mentega|butter|margarin)\b/i.test(text))) {
    includedExtraIds.add('mentega_margarin');
  }

  const santanAlreadyIncluded =
    isPrepared &&
    (['rendang_sapi', 'opor_ayam', 'nasi_uduk', 'santan_kelapa', 'soto_ayam'].includes(key) ||
      /\b(rendang|opor|gulai|lodeh|santan|uduk|lemak|curry|kari)\b/i.test(text));
  if (santanAlreadyIncluded) {
    includedExtraIds.add('santan_kelapa_extra');
  }

  const peanutAlreadyIncluded =
    isPrepared &&
    (['bumbu_kacang', 'gado_gado'].includes(key) ||
      /\b(bumbu\s+kacang|saus\s+kacang|sambal\s+kacang|gado[\s-]*gado|pecel|karedok|ketoprak|peanut\s+sauce)\b/i.test(
        text
      ));
  if (peanutAlreadyIncluded) {
    includedExtraIds.add('bumbu_kacang_extra');
  }

  const sugarAlreadyIncluded =
    isPrepared &&
    (comp.itemKind === 'beverage' ||
      ['sambal_ulek', 'bumbu_kacang', 'acar_timun', 'ayam_bakar'].includes(key) ||
      /\b(manis|sweet|sambal|bumbu\s+kacang|acar)\b/i.test(text)) &&
    !/\b(tawar|unsweetened|black\s+coffee|americano|hitam)\b/i.test(text);
  if (sugarAlreadyIncluded) {
    includedExtraIds.add('gula_pasir');
  }

  const milkAlreadyIncluded =
    isPrepared &&
    comp.itemKind === 'beverage' &&
    (['kopi_susu', 'susu_sapi_murni', 'susu_uht', 'whey_protein'].includes(key) ||
      key.startsWith('ultra_milk') ||
      /\b(susu|milk|latte|cappuccino|creamer|krimer|mocha|yogurt|smoothie)\b/i.test(text));
  if (milkAlreadyIncluded) {
    includedExtraIds.add('susu_krimer_extra');
  }

  // 2. Choose contextual candidate pool based on food category/type
  let primaryCandidateIds: string[] = [];
  let manualCandidatePoolIds: string[] = [];

  if (comp.itemKind === 'beverage') {
    const isCoffeeOrUnsweetenedTea =
      /\b(kopi|coffee|espresso|americano|teh\s+tawar|black\s+tea|green\s+tea|matcha)\b/i.test(text) &&
      key !== 'es_teh_manis';
    primaryCandidateIds = isCoffeeOrUnsweetenedTea
      ? ['gula_pasir', 'susu_krimer_extra']
      : ['gula_pasir'];
    manualCandidatePoolIds = ['gula_pasir', 'susu_krimer_extra'];
  } else if (/\bsambal\b/i.test(text) && !/\bsambal\s+goreng\b/i.test(text)) {
    // Sambal: minyak atau gula jika belum termasuk estimasi awal
    primaryCandidateIds = ['minyak_goreng', 'gula_pasir'];
    manualCandidatePoolIds = ['minyak_goreng', 'gula_pasir', 'kecap_manis'];
  } else if (
    READY_TO_EAT_SAUCE_DB_KEYS.has(key) ||
    comp.role === 'sauce_topping' ||
    /^(bumbu\s+kacang|saus\s+|saos\s+|santan\b|dressing\b)/i.test(text)
  ) {
    // Ready-to-eat sauces/condiments (bumbu kacang, santan, dressing, topping)
    primaryCandidateIds = [];
    manualCandidatePoolIds = ['kecap_manis', 'gula_pasir', 'minyak_goreng'];
  } else if (
    key === 'acar_timun' ||
    /\b(lalapan|lalap|acar|salad|selada|lettuce|kemangi|timun|ketimun|mentimun|cucumber)\b/i.test(text)
  ) {
    if (key === 'acar_timun' || /\bacar\b/i.test(text)) {
      primaryCandidateIds = [];
      manualCandidatePoolIds = ['gula_pasir', 'dressing_salad'];
    } else if (/\b(salad|selada|lettuce)\b/i.test(text) && !/\blalapan\b/i.test(text)) {
      primaryCandidateIds = ['dressing_salad', 'minyak_zaitun'];
      manualCandidatePoolIds = ['dressing_salad', 'minyak_zaitun', 'bumbu_kacang_extra', 'sambal_goreng'];
    } else {
      // Lalapan
      primaryCandidateIds = ['sambal_goreng', 'bumbu_kacang_extra'];
      manualCandidatePoolIds = ['sambal_goreng', 'bumbu_kacang_extra', 'dressing_salad', 'kecap_manis'];
    }
  } else if (
    comp.category === 'vegetable_fiber' ||
    /\b(tumis|cah|oseng|capcay|sayur|kangkung|buncis|bayam|brokoli|wortel|taoge|tauge)\b/i.test(text)
  ) {
    const isStirFry =
      comp.cookingMethod === 'tumis' || /\b(tumis|cah|oseng|capcay|stir[\s-]*fry)\b/i.test(text);
    primaryCandidateIds = isStirFry
      ? ['minyak_goreng', 'saus_tiram', 'kecap_manis']
      : ['minyak_goreng', 'saus_tiram', 'bumbu_kacang_extra'];
    manualCandidatePoolIds = [
      'minyak_goreng',
      'minyak_zaitun',
      'saus_tiram',
      'kecap_manis',
      'bumbu_kacang_extra',
      'sambal_goreng',
    ];
  } else if (
    comp.category === 'carbohydrate' ||
    /\b(nasi|beras|rice|mie|mi\b|bihun|kwetiau|pasta|kentang|ubi|oat|roti)\b/i.test(text)
  ) {
    if (/\b(roti|bread|toast|oat|oatmeal)\b/i.test(text)) {
      primaryCandidateIds = ['mentega_margarin', 'gula_pasir'];
      manualCandidatePoolIds = ['mentega_margarin', 'gula_pasir', 'susu_krimer_extra'];
    } else if (/\b(nasi\s+goreng|nasi\s+uduk|nasi\s+kuning|mie|bihun|fried\s+rice)\b/i.test(text)) {
      primaryCandidateIds = ['minyak_goreng', 'kecap_manis', 'sambal_goreng'];
      manualCandidatePoolIds = ['minyak_goreng', 'mentega_margarin', 'kecap_manis', 'sambal_goreng'];
    } else {
      // Plain rice / potato / staple carbs: oil & butter
      primaryCandidateIds = ['minyak_goreng', 'mentega_margarin'];
      manualCandidatePoolIds = ['minyak_goreng', 'mentega_margarin', 'kecap_manis', 'sambal_goreng', 'santan_kelapa_extra'];
    }
  } else if (/\b(telur|egg|omelet|dadar|ceplok|tahu|tofu|tempe|tempeh)\b/i.test(text)) {
    primaryCandidateIds = ['minyak_goreng', 'kecap_manis', 'sambal_goreng'];
    manualCandidatePoolIds = [
      'minyak_goreng',
      'mentega_margarin',
      'kecap_manis',
      'sambal_goreng',
      'saus_tiram',
      'bumbu_kacang_extra',
    ];
  } else {
    // Meat / chicken / fish / mixed dishes
    const coconutContext = /\b(rendang|opor|gulai|lodeh|kari|curry|soto|santan)\b/i.test(text);
    const satayContext = /\bsate\b|\bsatay\b/i.test(text);
    if (satayContext) {
      primaryCandidateIds = ['bumbu_kacang_extra', 'kecap_manis', 'sambal_goreng'];
    } else if (coconutContext) {
      primaryCandidateIds = ['minyak_goreng', 'santan_kelapa_extra', 'sambal_goreng'];
    } else {
      primaryCandidateIds = ['minyak_goreng', 'kecap_manis', 'sambal_goreng'];
    }
    manualCandidatePoolIds = [
      'minyak_goreng',
      'mentega_margarin',
      'kecap_manis',
      'sambal_goreng',
      'saus_tiram',
      'santan_kelapa_extra',
      'bumbu_kacang_extra',
    ];
  }

  // Filter out anything already included in the initial estimate from quick recommendations
  const recommendedQuickAddOns = primaryCandidateIds
    .filter((id) => !includedExtraIds.has(id))
    .slice(0, 3)
    .map(toContextualOption)
    .filter((x): x is ContextualAddOnOption => x !== null);

  const quickIdSet = new Set(recommendedQuickAddOns.map((q) => q.extraId));
  const manualAddOnOptions = manualCandidatePoolIds
    .filter((id) => !quickIdSet.has(id))
    .map(toContextualOption)
    .filter((x): x is ContextualAddOnOption => x !== null);

  const hasIncludedPreparationExtras = includedExtraIds.size > 0;
  let includedNoticeId: string | undefined;
  let includedNoticeEn: string | undefined;
  if (hasIncludedPreparationExtras) {
    if (comp.itemKind === 'beverage') {
      includedNoticeId = 'Gula/susu sudah masuk estimasi awal minuman';
      includedNoticeEn = 'Sugar/milk already included in beverage estimate';
    } else if (santanAlreadyIncluded) {
      includedNoticeId = 'Minyak & santan sudah masuk estimasi awal';
      includedNoticeEn = 'Cooking oil & coconut milk already included';
    } else if (peanutAlreadyIncluded) {
      includedNoticeId = 'Minyak & bumbu kacang sudah masuk estimasi awal';
      includedNoticeEn = 'Oil & peanut sauce already included';
    } else {
      includedNoticeId = 'Minyak/bumbu masak sudah masuk estimasi awal';
      includedNoticeEn = 'Cooking oil/seasoning already included';
    }
  }

  return {
    recommendedQuickAddOns,
    manualAddOnOptions,
    hasIncludedPreparationExtras,
    includedExtraIds: Array.from(includedExtraIds),
    includedNoticeId,
    includedNoticeEn,
  };
}

/**
 * Recomputes calories and macros for an editable component when amount, weightState, cookingMethod, or extras change.
 */
export function recomputePlateComponentNutrition(
  component: AnalyzedPlateComponent,
  lang: 'id' | 'en' = 'id'
): AnalyzedPlateComponent {
  const safeAmount = clampFinite(component.amount, 1, 3000, 100);
  const weightState: WeightState = component.weightState === 'raw' ? 'raw' : 'cooked';
  const extras = Array.isArray(component.extras) ? component.extras : [];

  // Re-read raw vs cooked profile when backed by FOOD_COMPOSITION_DATABASE
  let dbPer100 = component.referencePer100g;
  let dbPreparedFlag = component.isPreparedNutritionIncluded;
  if (component.detectedFoodKey && FOOD_COMPOSITION_DATABASE[component.detectedFoodKey]) {
    const dbEntry = FOOD_COMPOSITION_DATABASE[component.detectedFoodKey];
    const profile = weightState === 'raw' && !dbEntry.isBeverage ? dbEntry.raw : dbEntry.cooked;
    dbPer100 = {
      caloriesKcal: profile.caloriesKcal,
      proteinG: profile.proteinG,
      carbsG: profile.carbsG,
      fatG: profile.fatG,
      fiberG: profile.fiberG || 0,
    };
    if (dbPreparedFlag === undefined) {
      dbPreparedFlag = dbEntry.isPreparedNutritionIncluded;
    }
  }

  const isPreparedNutritionIncluded = Boolean(dbPreparedFlag);

  const calc = calculateFoodItemNutrition({
    foodKey: component.detectedFoodKey,
    foodName: component.name,
    weightGrams: safeAmount,
    cookingMethod: component.cookingMethod,
    weightState,
    extras,
    customNutrientsPer100g: component.detectedFoodKey ? undefined : dbPer100,
    dataSource: component.nutritionSource === 'startset_db' ? 'database_reference' : 'ai_estimation',
    itemKind: component.itemKind,
    isPreparedNutritionIncluded,
  });

  const isStartsetDb =
    component.nutritionSource === 'startset_db' || Boolean(component.detectedFoodKey);

  const hiddenMeta = deriveHiddenIngredientMeta({
    name: component.name,
    itemKind: component.itemKind,
    cookingMethod: component.cookingMethod,
    isPreparedNutritionIncluded,
    extras,
    detectedFoodKey: component.detectedFoodKey,
    lang,
  });

  return {
    ...component,
    amount: Math.round(safeAmount),
    weightState,
    isPreparedNutritionIncluded,
    extras,
    referencePer100g: dbPer100,
    hiddenIngredientStatus: hiddenMeta.status,
    hiddenIngredientSummary: hiddenMeta.summary,
    caloriesKcal: Math.round(calc.caloriesKcal),
    proteinG: Number(calc.proteinG.toFixed(1)),
    carbsG: Number(calc.carbsG.toFixed(1)),
    fatG: Number(calc.fatG.toFixed(1)),
    fiberG: Number(calc.fiberG.toFixed(1)),
    sourceLabel:
      component.sourceLabel ||
      (isStartsetDb
        ? 'StartSehat DB'
        : lang === 'en'
        ? 'AI Visual Estimate (Verify portion)'
        : 'Estimasi Visual AI (Periksa porsi)'),
  };
}

/**
 * Recomputes overall meal totals and generates communal platter, distance, and extreme calorie/weight sanity warnings.
 */
export function recalculatePlateSessionTotals(
  session: AnalyzedPlateSession,
  lang: 'id' | 'en' = 'id'
): AnalyzedPlateSession {
  const isEn = lang === 'en';
  let totalCalories = 0;
  let totalProteinG = 0;
  let totalCarbsG = 0;
  let totalFatG = 0;
  let totalFiberG = 0;
  let hasUncertainPortion =
    session.recognitionStatus === 'uncertain_portion' ||
    session.recognitionStatus === 'blurry' ||
    session.recognitionStatus === 'poor_lighting';

  const portionWarnings: string[] = [];

  if (session.portionScope === 'communal_platter') {
    hasUncertainPortion = true;
    portionWarnings.push(
      isEn
        ? 'Photo looks like a communal/shared platter. Reduce grams to only the serving you ate before saving.'
        : 'Foto tampak seperti piring saji bersama. Kurangi gramasi hanya untuk porsi yang benar-benar Anda makan sebelum disimpan.'
    );
  } else if (session.portionScope === 'buffet_container') {
    hasUncertainPortion = true;
    portionWarnings.push(
      isEn
        ? 'Photo shows a buffet/serving tray. Verify and adjust grams to your individual serving.'
        : 'Foto menunjukkan wadah prasmanan/display. Pastikan gramasi disesuaikan ke porsi pribadi Anda.'
    );
  }

  if (
    typeof session.estimatedFrameCoveragePct === 'number' &&
    session.estimatedFrameCoveragePct > 0 &&
    session.estimatedFrameCoveragePct < 10 &&
    (session.overallConfidence !== 'high' || session.components.length > 0)
  ) {
    hasUncertainPortion = true;
    portionWarnings.push(
      isEn
        ? `Food fills only ~${Math.round(session.estimatedFrameCoveragePct)}% of the photo frame (distant angle). Double-check estimated grams.`
        : `Objek makanan hanya mengisi ~${Math.round(session.estimatedFrameCoveragePct)}% area foto (terlalu jauh). Periksa kembali perkiraan gramasi.`
    );
  }

  for (const c of session.components) {
    totalCalories += c.caloriesKcal || 0;
    totalProteinG += c.proteinG || 0;
    totalCarbsG += c.carbsG || 0;
    totalFatG += c.fatG || 0;
    totalFiberG += c.fiberG || 0;
    if (c.portionConfidence === 'low') {
      hasUncertainPortion = true;
    }
    if (c.itemKind === 'food' && c.amount > 800) {
      portionWarnings.push(
        isEn
          ? `Portion for "${c.name}" (${c.amount}g) is very large for one serving — verify if this reflects a single portion.`
          : `Porsi "${c.name}" (${c.amount}g) sangat besar untuk 1 porsi — pastikan ini bukan total wadah.`
      );
    } else if (c.itemKind === 'beverage' && c.amount > 1500) {
      portionWarnings.push(
        isEn
          ? `Volume for "${c.name}" (${c.amount}ml) exceeds 1.5L — verify your actual intake.`
          : `Volume "${c.name}" (${c.amount}ml) melebihi 1.5L — pastikan sesuai yang diminum.`
      );
    }
  }

  const roundedCalories = Math.round(totalCalories);
  if (roundedCalories > 1500) {
    portionWarnings.push(
      isEn
        ? `Total estimated meal (${roundedCalories} kcal) exceeds 1,500 kcal. Double-check component weights before confirming.`
        : `Total estimasi hidangan (${roundedCalories} kkal) melebihi 1.500 kkal. Periksa ulang berat tiap komponen sebelum simpan.`
    );
  }

  const requiresPortionConfirmation = Boolean(
    hasUncertainPortion ||
      portionWarnings.length > 0 ||
      session.portionScope === 'communal_platter' ||
      session.portionScope === 'buffet_container'
  );

  return {
    ...session,
    hasUncertainPortion,
    requiresPortionConfirmation,
    portionWarnings,
    totalCalories: roundedCalories,
    totalProteinG: Number(totalProteinG.toFixed(1)),
    totalCarbsG: Number(totalCarbsG.toFixed(1)),
    totalFatG: Number(totalFatG.toFixed(1)),
    totalFiberG: Number(totalFiberG.toFixed(1)),
  };
}

/**
 * Updates a component's name after user edit, re-matching STARTSET DB & preference conflicts.
 */
export function updateComponentNameAndRematch(
  component: AnalyzedPlateComponent,
  newName: string,
  user?: UserProfile | null,
  lang: 'id' | 'en' = 'id'
): AnalyzedPlateComponent {
  const cleanName = newName;
  const weightState = component.weightState || normalizeWeightState(undefined, cleanName, component.cookingMethod);
  const dbMatch = cleanName.trim().length >= 2
    ? findBestStartsetFoodMatch({
        name: cleanName.trim(),
        category: component.category,
        itemKind: component.itemKind,
        role: component.role,
        cookingMethod: component.cookingMethod,
        weightState,
        lang,
      })
    : {};

  const conflicts = evaluateComponentPreferenceConflicts({
    name: cleanName,
    cookingMethod: component.cookingMethod,
    vettedAllergens: dbMatch.vettedAllergens,
    user,
    lang,
  });

  const nextSource: PhotoNutritionSource =
    dbMatch.referencePer100g ? 'startset_db' : 'ai_visual_estimate';
  const nextPer100 = dbMatch.referencePer100g || component.referencePer100g;
  const nextSourceLabel =
    dbMatch.sourceLabel ||
    (lang === 'en'
      ? 'AI Visual Estimate (User Edited)'
      : 'Estimasi Visual AI (Diedit Pengguna)');

  const nextKind = dbMatch.itemKind || component.itemKind;

  const updated = recomputePlateComponentNutrition(
    {
      ...component,
      name: cleanName,
      isUserAdjusted: true,
      weightState,
      detectedFoodKey: dbMatch.detectedFoodKey,
      matchedDbItemName: dbMatch.matchedDbItemName,
      isPreparedNutritionIncluded: dbMatch.isPreparedNutritionIncluded ?? false,
      referencePer100g: nextPer100,
      nutritionSource: nextSource,
      sourceLabel: nextSourceLabel,
      itemKind: nextKind,
      unit: nextKind === 'beverage' ? 'ml' : 'g',
      ...conflicts,
    },
    lang
  );

  if (
    updated.allergyConflicts.length > 0 ||
    updated.plantBasedConflict ||
    updated.halalAlert === 'non_halal_warning'
  ) {
    updated.safeAlternative = findSafeAlternativeForComponent({
      category: updated.category,
      targetCalories: updated.caloriesKcal,
      user,
      lang,
    });
  } else {
    updated.safeAlternative = undefined;
  }

  return updated;
}

/**
 * Adds a missed food component entered manually by the user, grounded in STARTSET DB when available.
 */
export function addManualPlateComponent(params: {
  query: string;
  amount: number;
  unit?: 'g' | 'ml';
  cookingMethod?: CookingMethod;
  weightState?: WeightState;
  user?: UserProfile | null;
  lang?: 'id' | 'en';
}): AnalyzedPlateComponent {
  const {
    query,
    amount,
    unit = 'g',
    cookingMethod = 'kukus',
    user,
    lang = 'id',
  } = params;
  const isEn = lang === 'en';
  const trimmed = query.trim();
  const weightState = params.weightState || normalizeWeightState(undefined, trimmed, cookingMethod);
  const dbMatch = findBestStartsetFoodMatch({
    name: trimmed,
    itemKind: unit === 'ml' ? 'beverage' : 'food',
    cookingMethod,
    weightState,
    lang,
  });
  const itemKind = dbMatch.itemKind || (unit === 'ml' ? 'beverage' : 'food');

  const referencePer100g = dbMatch.referencePer100g || {
    caloriesKcal: itemKind === 'beverage' ? 45 : 140,
    proteinG: itemKind === 'beverage' ? 2 : 7,
    carbsG: itemKind === 'beverage' ? 7 : 18,
    fatG: itemKind === 'beverage' ? 1 : 4.5,
    fiberG: 1.5,
  };

  const conflicts = evaluateComponentPreferenceConflicts({
    name: trimmed,
    cookingMethod,
    vettedAllergens: dbMatch.vettedAllergens,
    user,
    lang,
  });

  const isManualSauce =
    itemKind !== 'beverage' &&
    ((dbMatch.detectedFoodKey ? READY_TO_EAT_SAUCE_DB_KEYS.has(dbMatch.detectedFoodKey) : false) ||
      /^(bumbu\s+kacang|saus\s+kacang|sambal(\s+ulek|\s+terasi|\s+bawang|\s+merah|\s+ijo)?|saus\s+|saos\s+|kecap\s+|santan\b|peanut\s+sauce|chili\s+sauce)/i.test(
        trimmed
      ));

  const baseComp: AnalyzedPlateComponent = {
    id: `comp_manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: trimmed,
    role: itemKind === 'beverage' ? 'beverage' : isManualSauce ? 'sauce_topping' : 'side',
    category: itemKind === 'beverage' ? 'beverage' : 'mixed_food',
    itemKind,
    amount: Math.max(1, Math.round(amount || 100)),
    aiEstimatedAmount: undefined,
    isUserAdjusted: true,
    unit: itemKind === 'beverage' ? 'ml' : unit,
    cookingMethod: itemKind === 'beverage' ? 'mentah' : cookingMethod,
    weightState,
    isPreparedNutritionIncluded: dbMatch.isPreparedNutritionIncluded ?? false,
    portionConfidence: dbMatch.referencePer100g ? 'medium' : 'low',
    detectedFoodKey: dbMatch.detectedFoodKey,
    matchedDbItemName: dbMatch.matchedDbItemName,
    referencePer100g,
    extras: [],
    caloriesKcal: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    nutritionSource: dbMatch.referencePer100g ? 'startset_db' : 'user_custom',
    sourceLabel:
      dbMatch.sourceLabel ||
      (isEn ? 'Estimated Mixed Staple (Verify)' : 'Estimasi Bahan Tambahan (Periksa)'),
    ...conflicts,
  };

  const computed = recomputePlateComponentNutrition(baseComp, lang);
  if (
    computed.allergyConflicts.length > 0 ||
    computed.plantBasedConflict ||
    computed.halalAlert === 'non_halal_warning'
  ) {
    computed.safeAlternative = findSafeAlternativeForComponent({
      category: computed.category,
      targetCalories: computed.caloriesKcal,
      user,
      lang,
    });
  }
  return computed;
}

/**
 * Reconciles raw Gemini Vision recognition output with STARTSET's vetted food databases,
 * user Country of Origin, allergies, dislikes, halal priority, and Nutrition Safety Guard.
 */
export function reconcilePhotoAnalysisWithStartsetDB(
  raw: PhotoFoodRecognitionRawResponse,
  context: {
    user?: UserProfile | null;
    lang?: 'id' | 'en';
    targets?: MacronutrientTargets;
    safetyGuard?: NutritionSafetyGuardReport;
    confirmationId?: string;
  } = {}
): AnalyzedPlateSession {
  const { user, lang = 'id', targets, safetyGuard } = context;
  const isEn = lang === 'en';
  const confirmationId =
    context.confirmationId ||
    `cam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const countryCode = resolveUserCountryOfOrigin(user);
  const countryMatchedLabel = getCountryDisplayName(countryCode, isEn ? 'en' : 'id');

  let safetyGuardNotice: string | undefined;
  if (targets?.isPaused || safetyGuard?.isCalculationPaused) {
    safetyGuardNotice = isEn
      ? 'Nutrition Safety Guard has paused automated daily targets until profile biometrics are valid. You can still log actual intake accurately.'
      : 'Nutrition Safety Guard sedang menjeda target otomatis karena data profil belum lengkap. Anda tetap dapat mencatat makanan aktual dengan akurat.';
  } else if (safetyGuard?.isUnder18) {
    safetyGuardNotice = isEn
      ? 'Under-18 protection active: prioritize balanced nutrient density and avoid restrictive eating.'
      : 'Proteksi usia < 18 tahun aktif: fokus pada kecukupan gizi seimbang untuk pertumbuhan.';
  } else if (safetyGuard?.isUnderweight) {
    safetyGuardNotice = isEn
      ? 'Underweight protection active: ensure adequate energy & protein intake.'
      : 'Proteksi berat badan rendah aktif: pastikan asupan energi dan protein harian tercukupi.';
  }

  const shouldEmptyComponents =
    raw.recognitionStatus === 'unrecognized' || raw.recognitionStatus === 'non_food';

  const rawComponents = shouldEmptyComponents ? [] : Array.isArray(raw.components) ? raw.components : [];

  const components: AnalyzedPlateComponent[] = rawComponents.map((comp, idx) => {
    const cleanName = (isEn && comp.nameEn ? comp.nameEn : comp.name || comp.nameEn || 'Makanan').trim();
    const cookingMethod = normalizeCookingMethod(comp.cookingMethod);
    const category = normalizeCategory(comp.category);
    const weightState = normalizeWeightState(
      comp.weightState,
      `${comp.name} ${comp.nameEn || ''}`,
      cookingMethod
    );
    const aiReferencePer100g = normalizeReferencePer100g(comp.referencePer100g);

    const dbMatch = findBestStartsetFoodMatch({
      name: comp.name,
      nameEn: comp.nameEn,
      category,
      itemKind: category === 'beverage' || comp.unit === 'ml' ? 'beverage' : 'food',
      role: (comp.role || 'main') as PhotoComponentRole,
      cookingMethod,
      weightState,
      referencePer100g: aiReferencePer100g,
      lang,
    });

    const itemKind =
      dbMatch.itemKind ||
      (category === 'beverage' || comp.unit === 'ml' ? 'beverage' : 'food');
    const unit: 'g' | 'ml' = itemKind === 'beverage' ? 'ml' : 'g';
    const amount = Math.round(clampFinite(comp.estimatedAmount, 5, 2500, 120));

    const referencePer100g = dbMatch.referencePer100g || aiReferencePer100g;
    const nutritionSource: PhotoNutritionSource = dbMatch.referencePer100g
      ? 'startset_db'
      : 'ai_visual_estimate';
    const sourceLabel =
      dbMatch.sourceLabel ||
      (isEn ? 'AI Visual Estimate (Verify portion)' : 'Estimasi Visual AI (Periksa porsi)');

    // Prevent oil double-counting: for Phase A FOOD_COMPOSITION_DATABASE entries, strictly honor the DB item's
    // own isPreparedNutritionIncluded flag (so plain tempe/buncis still receives frying/stir-fry oil modifiers,
    // while prepared DB items like ayam_goreng/tahu_goreng/rendang/es_teh_manis never double-count).
    const isPreparedNutritionIncluded = Boolean(
      dbMatch.detectedFoodKey
        ? dbMatch.isPreparedNutritionIncluded ?? false
        : dbMatch.referencePer100g
        ? dbMatch.isPreparedNutritionIncluded ?? comp.isPreparedNutritionIncluded
        : comp.isPreparedNutritionIncluded
    );

    const conflicts = evaluateComponentPreferenceConflicts({
      name: comp.name,
      nameEn: comp.nameEn,
      cookingMethod,
      suspectedAllergens: comp.suspectedAllergens,
      vettedAllergens: dbMatch.vettedAllergens,
      halalAlertRaw: comp.halalAlert,
      halalReasonRaw: comp.halalReason,
      user,
      lang,
    });

    const baseComponent: AnalyzedPlateComponent = {
      id: `${confirmationId}_c${idx}`,
      name: cleanName,
      nameEn: comp.nameEn,
      role: (comp.role || 'main') as PhotoComponentRole,
      category,
      itemKind,
      amount,
      aiEstimatedAmount: amount,
      isUserAdjusted: false,
      unit,
      cookingMethod: itemKind === 'beverage' ? 'mentah' : cookingMethod,
      weightState,
      isPreparedNutritionIncluded,
      portionConfidence: comp.portionConfidence || raw.overallConfidence || 'medium',
      portionNote: comp.portionNote,
      detectedFoodKey: dbMatch.detectedFoodKey,
      matchedDbItemName: dbMatch.matchedDbItemName,
      extras: [],
      referencePer100g,
      caloriesKcal: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      fiberG: 0,
      nutritionSource,
      sourceLabel,
      ...conflicts,
    };

    const computed = recomputePlateComponentNutrition(baseComponent, lang);
    if (
      computed.allergyConflicts.length > 0 ||
      computed.plantBasedConflict ||
      computed.halalAlert === 'non_halal_warning'
    ) {
      computed.safeAlternative = findSafeAlternativeForComponent({
        category: computed.category,
        targetCalories: computed.caloriesKcal,
        user,
        lang,
      });
    }

    return computed;
  });

  const validPortionScopes = new Set<PhotoPortionScope>([
    'single_serving',
    'communal_platter',
    'buffet_container',
  ]);
  const portionScope: PhotoPortionScope =
    raw.portionScope && validPortionScopes.has(raw.portionScope)
      ? raw.portionScope
      : 'single_serving';

  const estimatedFrameCoveragePct =
    typeof raw.estimatedFrameCoveragePct === 'number' &&
    Number.isFinite(raw.estimatedFrameCoveragePct)
      ? Math.max(1, Math.min(100, Math.round(raw.estimatedFrameCoveragePct)))
      : undefined;

  return recalculatePlateSessionTotals(
    {
      confirmationId,
      recognitionStatus:
        raw.recognitionStatus || (components.length === 0 ? 'unrecognized' : 'recognized'),
      dishSummary:
        (isEn && raw.dishSummaryEn ? raw.dishSummaryEn : raw.dishSummary) ||
        (components.map((c) => c.name).join(' + ') ||
          (isEn ? 'Unrecognized Food' : 'Makanan Belum Teridentifikasi')),
      isMultiComponent: components.length > 1 || Boolean(raw.isMultiComponent),
      portionScope,
      estimatedFrameCoveragePct,
      imageQualityIssues: Array.isArray(raw.imageQualityIssues) ? raw.imageQualityIssues : [],
      overallConfidence: raw.overallConfidence || (components.length > 0 ? 'medium' : 'low'),
      portionUncertaintyReason: raw.portionUncertaintyReason,
      hasUncertainPortion: false,
      components,
      totalCalories: 0,
      totalProteinG: 0,
      totalCarbsG: 0,
      totalFatG: 0,
      totalFiberG: 0,
      coachingFeedback: raw.coachingFeedback,
      safetyGuardNotice,
      countryMatchedLabel,
    },
    lang
  );
}

/**
 * Converts confirmed editable components into sanitized LoggedFoodItems (zero image data)
 * and persists idempotently via batch saver so rapid double-clicks cannot duplicate entries.
 */
export function buildConfirmedPhotoLoggedItems(params: {
  session: AnalyzedPlateSession;
  mealType: MealType;
  lang?: 'id' | 'en';
  loggedAtIso?: string;
}): LoggedFoodItem[] {
  const { session, mealType, lang = 'id', loggedAtIso = new Date().toISOString() } = params;
  const isEn = lang === 'en';

  return session.components
    .filter((c) => c.name.trim().length > 0 && c.amount > 0)
    .map((c, idx) => {
      const isWater =
        c.detectedFoodKey === 'air_putih' ||
        c.name.toLowerCase().includes('air putih') ||
        c.name.toLowerCase().includes('plain water');

      const safeExtras = Array.isArray(c.extras)
        ? c.extras.map((ex) => ({
            id: ex.id,
            extraId: ex.extraId,
            name: ex.name,
            nameEn: ex.nameEn,
            type: ex.type,
            amountGrams: ex.amountGrams,
            caloriesKcal: ex.caloriesKcal,
            proteinG: ex.proteinG,
            carbsG: ex.carbsG,
            fatG: ex.fatG,
            fiberG: ex.fiberG,
          }))
        : [];

      const rawItem: LoggedFoodItem = {
        id: `food_cam_${session.confirmationId}_${idx}`,
        confirmationGroupId: session.confirmationId,
        name: c.name.trim(),
        originalQuery: c.name.trim(),
        itemKind: c.itemKind,
        foodKey: c.detectedFoodKey,
        category: c.category,
        weightGrams: Math.round(c.amount),
        volumeMl: c.itemKind === 'beverage' ? Math.round(c.amount) : undefined,
        servingUnit: c.itemKind === 'beverage' ? 'ml' : 'gram',
        cookingMethod: c.itemKind === 'beverage' ? 'mentah' : c.cookingMethod,
        weightState: c.weightState === 'raw' ? 'raw' : 'cooked',
        extras: safeExtras,
        mealType,
        caloriesKcal: isWater ? 0 : Math.round(c.caloriesKcal),
        proteinG: isWater ? 0 : Number(c.proteinG.toFixed(1)),
        carbsG: isWater ? 0 : Number(c.carbsG.toFixed(1)),
        fatG: isWater ? 0 : Number(c.fatG.toFixed(1)),
        fiberG: isWater ? 0 : Number(c.fiberG.toFixed(1)),
        isEstimated: c.nutritionSource !== 'startset_db',
        confidence: c.portionConfidence,
        dataSource: c.nutritionSource === 'startset_db' ? 'database_reference' : 'ai_estimation',
        sourceLabel: c.sourceLabel,
        estimationNote: isEn
          ? `Logged from Camera AI analysis (${c.sourceLabel}) and confirmed by user.`
          : `Dicatat dari analisis Foto Kamera (${c.sourceLabel}) dan telah dikonfirmasi pengguna.`,
        nutritionBasisNote: c.portionNote,
        isWaterHydration: isWater,
        loggedAt: loggedAtIso,
      };

      return sanitizeLoggedFoodItemForPersistence(rawItem);
    });
}

/**
 * Calls server-side ephemeral /api/nutrition/analyze-photo endpoint.
 * Caller must revoke/null image references immediately when promise settles.
 */
export async function requestEphemeralPhotoAnalysis(params: {
  payload: EphemeralPhotoPayload;
  language: 'id' | 'en';
  mealType: MealType;
  user?: UserProfile | null;
  signal?: AbortSignal;
}): Promise<PhotoFoodRecognitionRawResponse> {
  const { payload, language, mealType, user, signal } = params;

  const response = await fetch('/api/nutrition/analyze-photo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      mimeType: payload.mimeType,
      imageBase64: payload.base64Data,
      language,
      mealType,
      countryOfOrigin: resolveUserCountryOfOrigin(user) || '',
      halalPriority: user?.halalPriority ?? user?.assessment?.halalPriority ?? true,
      dietaryPreference: user?.dietaryPreference ?? user?.assessment?.dietaryPreference ?? 'all',
      foodAllergies: user?.foodAllergies ?? user?.assessment?.foodAllergies ?? [],
      dislikedFoods: user?.dislikedFoods ?? user?.assessment?.dislikedFoods ?? [],
    }),
  });

  const data: any = await response.json().catch(() => null);
  if (!response.ok || !data?.success || !data?.result) {
    throw new Error(
      data?.error ||
        (language === 'en'
          ? 'Could not analyze food photo right now. Please try again or use text/manual input.'
          : 'Gagal menganalisis foto makanan saat ini. Coba ulangi atau gunakan input teks/manual.')
    );
  }

  return data.result as PhotoFoodRecognitionRawResponse;
}
