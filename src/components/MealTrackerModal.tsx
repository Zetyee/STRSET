import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  UserProfile,
  MacronutrientTargets,
  LoggedFoodItem,
  MealType,
  CookingMethod,
  WeightState,
  FoodExtraIngredient,
  FoodIdentificationResult,
  FoodAttributeProfile,
} from '../types';
import {
  calculateFoodItemNutrition,
  calculateDailyNutritionProgress,
  identifyFoodWithLocalFallback,
  searchFoodDatabaseSuggestions,
  setCachedFoodAnalysis,
  buildFoodAnalysisCacheKey,
} from '../services/nutritionEngine';
import {
  FOOD_COMPOSITION_DATABASE,
  COOKING_METHOD_MODIFIERS,
  STANDARD_EXTRAS_REGISTRY,
} from '../data/nutritionFoodRegistry';
import { VETTED_FOOD_ITEMS } from '../data/vettedFoods';
import {
  computeUserNutritionTargets,
  getRemainingMacroFoodRecommendations,
  PHYSICAL_GOAL_DEFINITIONS,
  resolveActivePhysicalGoal,
} from '../services/physicalGoalService';
import { buildPersonalizedDailyMealPlan } from '../services/mealPlanEngine';
import { StorageService } from '../services/storageService';
import { getLocalDateString, shiftLocalDate } from '../services/dateService';
import { resolveUserCountryOfOrigin } from '../data/countries';
import { useAutoDateRollover } from '../hooks/useAutoDateRollover';
import { useLanguage } from '../i18n/LanguageContext';
import { NutritionCalendarPicker } from './NutritionCalendarPicker';
import { NutritionProgressCircle } from './NutritionProgressCircle';
import {
  X,
  Sparkles,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Utensils,
  Flame,
  Info,
  Check,
  RotateCcw,
  Clock,
  Layers,
  Shield,
  Tag,
  Droplets,
  Coffee,
  Lock,
  Crown,
  Loader2,
  RefreshCw,
  Database,
  SlidersHorizontal,
  AlertTriangle,
  Globe,
  ShieldCheck,
  Camera,
} from 'lucide-react';
import { ItemKind, ServingUnit, ProductCandidateOption } from '../types/nutrition';
import { CameraFoodScannerPanel } from './CameraFoodScannerPanel';

const CLIENT_INFLIGHT_FOOD_REQUESTS = new Map<string, Promise<FoodIdentificationResult>>();

function formatFoodAttributeBadges(attrs: FoodAttributeProfile | undefined, isEn: boolean): string[] {
  if (!attrs) return [];
  const tags: string[] = [];
  if (attrs.skinState === 'with_skin') tags.push(isEn ? 'With Skin' : 'Dengan Kulit');
  else if (attrs.skinState === 'skinless') tags.push(isEn ? 'Skinless' : 'Tanpa Kulit');

  if (attrs.boneState === 'bone_in') tags.push(isEn ? 'Bone-in' : 'Bertulang');
  else if (attrs.boneState === 'boneless') tags.push(isEn ? 'Boneless' : 'Tanpa Tulang');

  if (attrs.eggPart === 'white_only') tags.push(isEn ? 'Egg Whites Only' : 'Putih Telur Saja');
  else if (attrs.eggPart === 'yolk_only') tags.push(isEn ? 'Egg Yolk Only' : 'Kuning Telur Saja');

  if (attrs.negativeModifiers && attrs.negativeModifiers.length > 0) {
    attrs.negativeModifiers.forEach((mod) => {
      tags.push(isEn ? `No ${mod}` : `Tanpa ${mod}`);
    });
  }
  return tags;
}

interface MealTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateUser: (updatedUser: UserProfile) => void;
  targets: MacronutrientTargets;
  todayDateKey?: string;
  initialTab?: 'form' | 'camera' | 'list' | 'targets';
  directCameraMode?: boolean;
  cameraLaunchNonce?: number;
  onOpenUpgradeModal?: () => void;
}

export const MealTrackerModal: React.FC<MealTrackerModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateUser,
  targets,
  todayDateKey,
  initialTab,
  directCameraMode = false,
  cameraLaunchNonce = 0,
  onOpenUpgradeModal,
}) => {
  const { language, t } = useLanguage();
  const { currentDateKey: rolloverDateKey } = useAutoDateRollover();
  const todayStr = todayDateKey || rolloverDateKey;
  const isEn = language === 'en';

  if (!isOpen) return null;

  const membershipStatus = StorageService.resolveMembershipStatus(user);
  const isPremiumActive = membershipStatus.isPremiumActive;
  const isPremiumPaused = membershipStatus.isPremiumPaused;

  if (!isPremiumActive) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 dark:bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
        <div className="relative w-full max-w-lg bg-white dark:bg-[#111D35] border border-[#D8B454]/70 dark:border-[#F5C451]/35 rounded-2xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden my-auto p-6 space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF0C7] dark:bg-[#F5C451]/15 border border-[#D8B454]/70 dark:border-[#F5C451]/30 text-[#B8820D] dark:text-[#F5C451] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold font-sans uppercase tracking-wider text-[#B8820D] dark:text-[#F5C451] inline-flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-[#B8820D] dark:text-[#F5C451]" />
              <span>StartSehat PREMIUM</span>
            </span>
            <h2 className="text-xl font-black font-display text-[#0F172A] dark:text-white tracking-tight">
              Pantauan Gizi & Makan
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#B0C0D8] leading-relaxed max-w-md mx-auto">
              {isPremiumPaused
                ? isEn
                  ? 'Premium access is temporarily paused while your 30-day active countdown keeps running. Turn the toggle back ON in Profile → Data & Capabilities to resume access.'
                  : 'Akses Premium dinonaktifkan sementara (countdown masa aktif tetap berjalan). Nyalakan kembali tombol akses di Profil → Data & Kemampuan untuk membuka fitur ini.'
                : isEn
                ? 'Exclusive StartSehat Premium feature. Track daily meals, hydration drinks, and exact energy and macronutrient balance.'
                : 'Fitur eksklusif StartSehat Premium. Pantau asupan makanan, minuman hidrasi, serta analisis energi dan makronutrien harian secara terukur.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FDF8EA] dark:bg-gradient-to-br dark:from-[#141E34] dark:to-[#1F2438] border border-[#D8B454]/65 dark:border-[#F5C451]/30 text-left space-y-2 text-xs">
            <span className="font-bold text-[#92600A] dark:text-[#F5C451] block">
              Keuntungan Pantauan Gizi & Makan:
            </span>
            <ul className="space-y-1 text-xs text-[#475569] dark:text-[#B0C0D8] pl-4 list-disc">
              <li>Pencatatan makanan, minuman, dan hidrasi harian dengan database gizi lengkap.</li>
              <li>Perhitungan kalori, protein, karbohidrat, dan lemak otomatis.</li>
              <li>Saran porsi dan bahan makanan sesuai target strategi pembentukan otot.</li>
              <li>Target kalori dan makronutrien harian yang terverifikasi secara ilmiah.</li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] dark:bg-[#152340] text-xs font-semibold text-slate-600 dark:text-[#E2EAF6] hover:bg-slate-100 dark:hover:bg-[#1B2D52] transition cursor-pointer"
            >
              {isEn ? 'Close' : 'Tutup'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenUpgradeModal) onOpenUpgradeModal();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#E5AD24] hover:bg-[#D49B18] dark:bg-gradient-to-r dark:from-[#F5C451] dark:to-[#E5AD24] dark:hover:from-[#F9D06B] dark:hover:to-[#F0B832] text-[#0F172A] dark:text-[#081020] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Crown className="w-4 h-4" />
              <span>
                {isPremiumPaused
                  ? isEn
                    ? 'Manage Premium Access'
                    : 'Kelola Akses Premium'
                  : isEn
                  ? 'Upgrade to Premium'
                  : 'Upgrade ke Premium'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Date selection state (defaults to today and auto-rolls forward when date changes)
  const [selectedDate, setSelectedDate] = useState<string>(() => todayStr);
  const prevTodayRef = useRef<string>(todayStr);
  useEffect(() => {
    if (prevTodayRef.current !== todayStr) {
      setSelectedDate((prev) => (prev === prevTodayRef.current ? todayStr : prev));
      prevTodayRef.current = todayStr;
    }
  }, [todayStr]);
  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'form' | 'camera' | 'list' | 'targets'>(() => initialTab || 'form');
  const [isDirectCameraView, setIsDirectCameraView] = useState<boolean>(() => Boolean(directCameraMode));
  useEffect(() => {
    if (isOpen) {
      if (initialTab) {
        setActiveTab(initialTab);
      }
      setIsDirectCameraView(Boolean(directCameraMode));
    }
  }, [isOpen, initialTab, directCameraMode, cameraLaunchNonce]);

  // Friendly date display helper (e.g. 30 Okt 2026 / 30 Oct 2026)
  const formatFriendlyDate = (dateStr: string, isEnglish: boolean) => {
    try {
      const parts = (dateStr || '').split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        const monthNames = isEnglish
          ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
          : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        return `${d} ${monthNames[m]} ${y}`;
      }
    } catch (e) {}
    return dateStr;
  };

  // Form input states
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemKind, setItemKind] = useState<ItemKind>('food');
  const [beverageUnit, setBeverageUnit] = useState<ServingUnit>('ml');
  const [beverageUnitCountStr, setBeverageUnitCountStr] = useState<string>('250');
  const [brandOrLabel, setBrandOrLabel] = useState<string>('');
  const [foodQuery, setFoodQuery] = useState<string>('');
  const [detectedKey, setDetectedKey] = useState<string | undefined>(undefined);
  // Weight starts empty on new entry with placeholder; no forced default 1 or 150
  const [weightGramsStr, setWeightGramsStr] = useState<string>('');
  const [portionCountStr, setPortionCountStr] = useState<string>('');
  const [cookingMethod, setCookingMethod] = useState<CookingMethod>('kukus');
  const [weightState, setWeightState] = useState<WeightState>('cooked');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [selectedExtras, setSelectedExtras] = useState<FoodExtraIngredient[]>([]);
  const [extraCustomGrams, setExtraCustomGrams] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // AI identification, Database-First & Manual Entry state
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [analysisStatus, setAnalysisStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analyzedQuery, setAnalyzedQuery] = useState<string>('');
  const [aiResult, setAiResult] = useState<FoodIdentificationResult | null>(null);
  const [notFoundProductInfo, setNotFoundProductInfo] = useState<FoodIdentificationResult | null>(null);
  const [showDbSuggestions, setShowDbSuggestions] = useState<boolean>(false);

  // Manual package-label nutrition entry state (used when specific variant is unlisted or AI fails)
  const [isManualEntryOpen, setIsManualEntryOpen] = useState<boolean>(false);
  const [manualBasisMode, setManualBasisMode] = useState<'per100' | 'perServing'>('perServing');
  const [manualServingSizeStr, setManualServingSizeStr] = useState<string>('200');
  const [manualCaloriesStr, setManualCaloriesStr] = useState<string>('');
  const [manualProteinStr, setManualProteinStr] = useState<string>('');
  const [manualCarbsStr, setManualCarbsStr] = useState<string>('');
  const [manualFatStr, setManualFatStr] = useState<string>('');
  const [manualFiberStr, setManualFiberStr] = useState<string>('0');
  const [manualError, setManualError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [showDailyPlanView, setShowDailyPlanView] = useState<boolean>(false);
  const [selectedMealAltMap, setSelectedMealAltMap] = useState<Record<string, string>>({});
  const isSavingRef = useRef<boolean>(false);
  const analysisRequestIdRef = useRef<number>(0);

  const resetAnalysisState = () => {
    analysisRequestIdRef.current += 1;
    setIsAiLoading(false);
    setAnalysisStatus('idle');
    setAnalysisError(null);
    setAnalyzedQuery('');
    setAiResult(null);
    setNotFoundProductInfo(null);
    setIsManualEntryOpen(false);
    setManualError(null);
    setDetectedKey(undefined);
  };

  // Load current day's meal log from user / storage
  const dayMealLog = useMemo(() => {
    return user.mealLogs?.[selectedDate] || StorageService.getDailyMealLog(selectedDate);
  }, [user.mealLogs, selectedDate]);

  // Compute daily progress
  const progress = useMemo(() => {
    return calculateDailyNutritionProgress(dayMealLog, targets);
  }, [dayMealLog, targets]);

  const safetyGuard = useMemo(() => {
    return computeUserNutritionTargets(user, resolveActivePhysicalGoal(user), isEn ? 'en' : 'id').safetyGuard;
  }, [user, isEn]);

  // Compute effective weight in grams considering beverage units or food portion multiplier
  const effectiveWeightGrams = useMemo(() => {
    if (itemKind === 'beverage') {
      const bCount = parseFloat(beverageUnitCountStr) || 0;
      if (beverageUnit === 'scoop') {
        return bCount > 0 ? parseFloat((bCount * 30).toFixed(1)) : 30;
      }
      if (beverageUnit === 'glass' || beverageUnit === 'cup') {
        return bCount > 0 ? parseFloat((bCount * 250).toFixed(1)) : 250;
      }
      if (beverageUnit === 'bottle') {
        return bCount > 0 ? parseFloat((bCount * 500).toFixed(1)) : 500;
      }
      if (beverageUnit === 'ml') {
        return bCount > 0 ? bCount : (parseFloat(weightGramsStr) || 250);
      }
      // gram
      const rawG = parseFloat(weightGramsStr) || bCount;
      return rawG > 0 ? rawG : 100;
    }

    const rawG = parseFloat(weightGramsStr) || 0;
    const portions = parseFloat(portionCountStr);
    if (!isNaN(portions) && portions > 0) {
      return rawG > 0 ? parseFloat((rawG * portions).toFixed(1)) : parseFloat((100 * portions).toFixed(1));
    }
    return rawG;
  }, [itemKind, beverageUnit, beverageUnitCountStr, weightGramsStr, portionCountStr]);

  // Effective extras with customizable quantities that can be cleared or typed
  const effectiveExtras = useMemo(() => {
    return selectedExtras.map((extra) => {
      const customStr = extraCustomGrams[extra.id];
      const customG =
        customStr !== undefined && customStr.trim() !== ''
          ? parseFloat(customStr)
          : extra.amountGrams;
      const g = isNaN(customG) || customG < 0 ? 0 : customG;
      const factor = g / 100;
      const baseOption = STANDARD_EXTRAS_REGISTRY.find(
        (e) => e.id === extra.id || e.id === extra.extraId
      );
      const per100g = baseOption
        ? baseOption.per100g
        : {
            caloriesKcal: extra.caloriesKcal / (extra.amountGrams / 100 || 1),
            proteinG: extra.proteinG / (extra.amountGrams / 100 || 1),
            carbsG: extra.carbsG / (extra.amountGrams / 100 || 1),
            fatG: extra.fatG / (extra.amountGrams / 100 || 1),
            fiberG: extra.fiberG / (extra.amountGrams / 100 || 1),
          };
      return {
        ...extra,
        amountGrams: g,
        caloriesKcal: Math.round(per100g.caloriesKcal * factor),
        proteinG: parseFloat((per100g.proteinG * factor).toFixed(1)),
        carbsG: parseFloat((per100g.carbsG * factor).toFixed(1)),
        fatG: parseFloat((per100g.fatG * factor).toFixed(1)),
        fiberG: parseFloat((per100g.fiberG * factor).toFixed(1)),
      };
    });
  }, [selectedExtras, extraCustomGrams]);

  // Real-time calculation preview of current form input (pure mathematical recalculation on weight/extras change, zero AI re-call)
  const previewNutrition = useMemo(() => {
    return calculateFoodItemNutrition({
      foodKey: detectedKey,
      foodName: foodQuery,
      weightGrams: effectiveWeightGrams,
      cookingMethod,
      weightState,
      extras: effectiveExtras,
      customNutrientsPer100g: aiResult?.referencePer100g,
      dataSource: aiResult?.dataSource,
      itemKind: aiResult?.itemKind || itemKind,
    });
  }, [detectedKey, foodQuery, effectiveWeightGrams, cookingMethod, weightState, effectiveExtras, aiResult, itemKind]);

  // Live Database Autocomplete Suggestions
  const dbSuggestions = useMemo(() => {
    if (!showDbSuggestions) return [];
    return searchFoodDatabaseSuggestions(foodQuery, itemKind, isEn ? 'en' : 'id', 6);
  }, [foodQuery, itemKind, isEn, showDbSuggestions]);

  const applyAiResult = (res: FoodIdentificationResult) => {
    setAiResult(res);
    setNotFoundProductInfo(null);
    setIsManualEntryOpen(false);
    setManualError(null);

    if (res.detectedFoodKey) {
      setDetectedKey(res.detectedFoodKey);
    } else {
      setDetectedKey(undefined);
    }
    if (res.itemKind) {
      setItemKind(res.itemKind);
    }
    if (res.detectedServingUnit) {
      setBeverageUnit(res.detectedServingUnit);
    }
    if (res.detectedBrand) {
      setBrandOrLabel(res.detectedBrand);
    }
    if (res.detectedWeightGrams && res.detectedWeightGrams > 0) {
      const userAlreadyTypedFoodWeight = itemKind === 'food' && weightGramsStr.trim() !== '';
      const shouldUpdateWeight =
        Boolean(res.hasExplicitWeightInQuery) || !userAlreadyTypedFoodWeight;
      if (shouldUpdateWeight) {
        setWeightGramsStr(String(res.detectedWeightGrams));
        if (res.detectedServingUnit === 'scoop') {
          setBeverageUnitCountStr(String(Math.max(0.5, res.detectedWeightGrams / 30)));
        } else if (res.detectedServingUnit === 'glass' || res.detectedServingUnit === 'cup') {
          setBeverageUnitCountStr(String(Math.max(0.5, (res.detectedVolumeMl || res.detectedWeightGrams) / 250)));
        } else if (res.detectedServingUnit === 'bottle') {
          setBeverageUnitCountStr(String(Math.max(0.5, (res.detectedVolumeMl || res.detectedWeightGrams) / 500)));
        } else {
          setBeverageUnitCountStr(String(res.detectedVolumeMl || res.detectedWeightGrams));
        }
      }
    }
    if (res.cookingMethod) {
      setCookingMethod(res.cookingMethod);
    }
    if (res.weightState) {
      setWeightState(res.weightState);
    }
    if (res.detectedExtras && res.detectedExtras.length > 0) {
      const negList = res.foodAttributes?.negativeModifiers || [];
      const safeDetected = res.detectedExtras.filter((ext) => {
        const hay = `${ext.id || ''} ${ext.extraId || ''} ${ext.name || ''}`.toLowerCase();
        return !negList.some((neg) => hay.includes(neg.toLowerCase()) || (neg.toLowerCase().includes('kecap') && hay.includes('soy')));
      });
      if (safeDetected.length > 0) {
        setSelectedExtras((prev) => {
          const existingIds = new Set(prev.map((e) => e.extraId || e.id));
          const newOnes = safeDetected.filter((e) => !existingIds.has(e.extraId || e.id));
          return [...prev, ...newOnes];
        });
      }
    }
  };

  // 5-Stage Smart Nutrition Search: Exact DB -> Semantic DB -> External DB (Open Food Facts) -> Attribute-Aware AI -> Clarification
  const handleAnalyzeFoodQuery = async (
    queryToAnalyze: string,
    options?: { forceAi?: boolean; brandHint?: string }
  ) => {
    const trimmed = queryToAnalyze.trim();
    if (!trimmed) return;

    const lang: 'id' | 'en' = isEn ? 'en' : 'id';
    const forceAi = Boolean(options?.forceAi);
    const activeBrandHint = (options?.brandHint ?? brandOrLabel).trim() || undefined;
    const reqId = ++analysisRequestIdRef.current;

    setShowDbSuggestions(false);
    setAnalysisError(null);
    setFormError(null);

    let localFallbackCandidate: FoodIdentificationResult | null = null;

    // Stage 1 & Stage 2: Database-First + Semantic Lookup (preserving all attributes)
    if (!forceAi) {
      const localRes = identifyFoodWithLocalFallback(trimmed, lang, {
        brandOrLabel: activeBrandHint,
        itemKindHint: itemKind,
      });

      if (!localRes.requiresAiFallback) {
        applyAiResult(localRes);
        setAnalyzedQuery(trimmed);
        setAnalysisStatus('success');
        setIsAiLoading(false);
        return;
      }

      // Preserve differenceNotice & brand candidates if Stage 3/4 is needed
      localFallbackCandidate = localRes;
    }

    // Stage 3, 4 & 5: Smart Fallback (External Nutrition DB -> Attribute-Aware AI Estimation -> Clarification)
    setIsAiLoading(true);
    setAnalysisStatus('loading');
    setNotFoundProductInfo(null);
    setAiResult(null);
    setDetectedKey(undefined);
    setAnalyzedQuery('');

    const dedupKey =
      buildFoodAnalysisCacheKey({
        query: trimmed,
        brandOrLabel: activeBrandHint,
        itemKind,
        language: lang,
      }) + `|${weightState}|${cookingMethod}` + (forceAi ? '|forceAi' : '');

    try {
      let inflightPromise = CLIENT_INFLIGHT_FOOD_REQUESTS.get(dedupKey);
      if (!inflightPromise) {
        inflightPromise = (async () => {
          const response = await fetch('/api/nutrition/identify-food', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: trimmed,
              language: lang,
              weightGrams: effectiveWeightGrams > 0 ? effectiveWeightGrams : undefined,
              weightState,
              cookingMethod,
              extras: selectedExtras,
              brandOrLabel: activeBrandHint,
              itemKind,
              forceAi,
            }),
          });

          if (!response.ok) {
            let errorMessage = isEn
              ? 'Failed to analyze nutritional content. Please try again or use manual input.'
              : 'Gagal menganalisis kandungan gizi. Coba analisis kembali atau gunakan Input Manual.';
            try {
              const errData = await response.json();
              if (errData?.error) errorMessage = String(errData.error);
            } catch (_) {}
            throw new Error(errorMessage);
          }

          const data = await response.json();
          const result = data?.result as FoodIdentificationResult | undefined;
          if (!result) {
            throw new Error(
              isEn
                ? 'Nutrition analysis returned empty data. Please retry.'
                : 'Analisis gizi mengembalikan data kosong. Silakan coba analisis kembali.'
            );
          }
          return result;
        })().finally(() => {
          CLIENT_INFLIGHT_FOOD_REQUESTS.delete(dedupKey);
        });

        CLIENT_INFLIGHT_FOOD_REQUESTS.set(dedupKey, inflightPromise);
      }

      const result = await inflightPromise;
      if (reqId !== analysisRequestIdRef.current) return;

      // Stage 5: Unclear/vague input requires a single focused clarification before computing macros
      if (result.isAmbiguous && !result.referencePer100g && !result.detectedFoodKey) {
        setAiResult(result);
        setAnalyzedQuery(trimmed);
        setAnalysisStatus('success');
        setAnalysisError(null);
        return;
      }

      const isWaterResult = Boolean(
        result.isWaterHydration || result.detectedFoodKey === 'air_putih'
      );
      const hasDatabaseMatch = Boolean(
        result.detectedFoodKey && FOOD_COMPOSITION_DATABASE[result.detectedFoodKey]
      );
      const hasValidMacrosPer100g = Boolean(
        result.referencePer100g &&
          typeof result.referencePer100g.caloriesKcal === 'number' &&
          Number.isFinite(result.referencePer100g.caloriesKcal) &&
          typeof result.referencePer100g.proteinG === 'number' &&
          Number.isFinite(result.referencePer100g.proteinG) &&
          typeof result.referencePer100g.carbsG === 'number' &&
          Number.isFinite(result.referencePer100g.carbsG) &&
          typeof result.referencePer100g.fatG === 'number' &&
          Number.isFinite(result.referencePer100g.fatG)
      );

      if (!isWaterResult && !hasDatabaseMatch && !hasValidMacrosPer100g) {
        if (localFallbackCandidate?.candidateOptions?.length) {
          setNotFoundProductInfo(localFallbackCandidate);
        }
        setAnalysisStatus('error');
        setAnalysisError(
          isEn
            ? 'Unable to identify complete nutritional data for this item. Try manual entry or clarify the name.'
            : 'Kandungan gizi lengkap untuk item ini belum berhasil dianalisis. Perjelas nama atau gunakan Input Manual.'
        );
        return;
      }

      setCachedFoodAnalysis(
        {
          query: trimmed,
          brandOrLabel: activeBrandHint,
          itemKind: itemKind || result.itemKind,
          language: lang,
        },
        result
      );

      applyAiResult(result);
      setAnalyzedQuery(trimmed);
      setAnalysisStatus('success');
      setAnalysisError(null);
    } catch (err: any) {
      if (reqId !== analysisRequestIdRef.current) return;
      console.warn('Nutrition identification fallback error:', err);
      if (localFallbackCandidate?.candidateOptions?.length || localFallbackCandidate?.specificProductNotFound) {
        setNotFoundProductInfo(localFallbackCandidate);
      }
      setAnalysisStatus('error');
      setAnalysisError(
        err?.message ||
          (isEn
            ? 'Could not estimate nutrition right now. Try again or use Manual Label Entry.'
            : 'Terjadi gangguan saat menganalisis kandungan gizi. Coba lagi atau gunakan Input Manual Label.')
      );
    } finally {
      if (reqId === analysisRequestIdRef.current) {
        setIsAiLoading(false);
      }
    }
  };

  const handleSelectCandidateSuggestion = (option: ProductCandidateOption) => {
    setFoodQuery(option.displayName);
    if (option.brand) {
      setBrandOrLabel(option.brand);
    }
    setShowDbSuggestions(false);
    setFormError(null);
    handleAnalyzeFoodQuery(option.displayName, { brandHint: option.brand });
  };

  const handleApplyManualNutrition = () => {
    setManualError(null);
    const trimmedName = foodQuery.trim();
    if (!trimmedName) {
      setManualError(isEn ? 'Enter the product/food name first.' : 'Isi nama produk/makanan terlebih dahulu.');
      return;
    }

    const cal = parseFloat(manualCaloriesStr);
    const prot = parseFloat(manualProteinStr || '0');
    const carb = parseFloat(manualCarbsStr || '0');
    const fat = parseFloat(manualFatStr || '0');
    const fib = parseFloat(manualFiberStr || '0');
    const basisSize = manualBasisMode === 'per100' ? 100 : parseFloat(manualServingSizeStr);

    if ([cal, prot, carb, fat, fib].some((n) => isNaN(n) || n < 0)) {
      setManualError(
        isEn
          ? 'Please enter valid non-negative numbers for calories and macros.'
          : 'Harap masukkan angka valid (≥ 0) untuk kalori dan makronutrien.'
      );
      return;
    }

    if (isNaN(basisSize) || basisSize <= 0) {
      setManualError(
        isEn
          ? 'Please enter a valid serving size (> 0 ml/g).'
          : 'Harap masukkan ukuran sajian label yang valid (> 0 ml/g).'
      );
      return;
    }

    const scale = 100 / basisSize;
    const referencePer100g = {
      caloriesKcal: parseFloat((cal * scale).toFixed(1)),
      proteinG: parseFloat((prot * scale).toFixed(1)),
      carbsG: parseFloat((carb * scale).toFixed(1)),
      fatG: parseFloat((fat * scale).toFixed(1)),
      fiberG: parseFloat((fib * scale).toFixed(1)),
    };

    const manualResult: FoodIdentificationResult = {
      normalizedName: trimmedName,
      itemKind,
      detectedBrand: brandOrLabel.trim() || undefined,
      detectedWeightGrams:
        manualBasisMode === 'perServing'
          ? basisSize
          : effectiveWeightGrams > 0
          ? effectiveWeightGrams
          : itemKind === 'beverage'
          ? 200
          : 100,
      hasExplicitWeightInQuery: manualBasisMode === 'perServing',
      category: itemKind === 'beverage' ? 'beverage' : 'mixed_food',
      cookingMethod: itemKind === 'beverage' ? 'mentah' : cookingMethod,
      weightState: itemKind === 'beverage' ? 'raw' : weightState,
      detectedExtras: [],
      isAmbiguous: false,
      confidence: 'high',
      matchingConfidenceScore: 100,
      matchTier: 4,
      dataSource: 'manual_entry',
      sourceLabel: isEn ? 'Manual Label Input' : 'Input Manual Label',
      requiresAiFallback: false,
      specificProductNotFound: false,
      referencePer100g,
      explanation: isEn
        ? `Manual nutrition label entered (${cal} kcal per ${basisSize}${itemKind === 'beverage' ? 'ml' : 'g'}).`
        : `Input manual label kemasan (${cal} kkal per ${basisSize}${itemKind === 'beverage' ? 'ml' : 'g'}).`,
    };

    applyAiResult(manualResult);
    setAnalyzedQuery(trimmedName);
    setAnalysisStatus('success');
    setIsManualEntryOpen(false);
  };

  const handleSelectClarification = (optionText: string) => {
    setFoodQuery(optionText);
    handleAnalyzeFoodQuery(optionText);
  };

  const isExtraSelected = (extraId: string) => {
    return selectedExtras.some(
      (e) => e.id === extraId || e.extraId === extraId || e.id.endsWith(extraId)
    );
  };

  const handleToggleExtra = (extraOption: (typeof STANDARD_EXTRAS_REGISTRY)[0]) => {
    const existingIdx = selectedExtras.findIndex(
      (e) => e.id === extraOption.id || e.extraId === extraOption.id || e.id.endsWith(extraOption.id)
    );
    if (existingIdx >= 0) {
      setSelectedExtras(selectedExtras.filter((_, idx) => idx !== existingIdx));
    } else {
      const grams = extraOption.defaultGrams;
      const factor = grams / 100;
      setSelectedExtras([
        ...selectedExtras,
        {
          id: extraOption.id,
          extraId: extraOption.id,
          name: isEn ? extraOption.nameEn : extraOption.nameId,
          nameEn: extraOption.nameEn,
          type: extraOption.type,
          amountGrams: grams,
          caloriesKcal: Math.round(extraOption.per100g.caloriesKcal * factor),
          proteinG: parseFloat((extraOption.per100g.proteinG * factor).toFixed(1)),
          carbsG: parseFloat((extraOption.per100g.carbsG * factor).toFixed(1)),
          fatG: parseFloat((extraOption.per100g.fatG * factor).toFixed(1)),
          fiberG: parseFloat((extraOption.per100g.fiberG * factor).toFixed(1)),
        },
      ]);
    }
  };

  const isWaterItem = useMemo(() => {
    return (
      detectedKey === 'air_putih' ||
      Boolean(aiResult?.isWaterHydration)
    );
  }, [detectedKey, aiResult]);

  const hasValidWeightInput = useMemo(() => {
    if (itemKind === 'beverage') {
      const bCount = parseFloat(beverageUnitCountStr);
      const rawG = parseFloat(weightGramsStr);
      return (
        effectiveWeightGrams > 0 &&
        ((!isNaN(bCount) && bCount > 0) || (!isNaN(rawG) && rawG > 0))
      );
    }
    const parsedW = parseFloat(weightGramsStr);
    const parsedP = parseFloat(portionCountStr);
    return (
      effectiveWeightGrams > 0 &&
      ((!isNaN(parsedW) && parsedW > 0) || (!isNaN(parsedP) && parsedP > 0))
    );
  }, [itemKind, beverageUnitCountStr, weightGramsStr, portionCountStr, effectiveWeightGrams]);

  const isQueryAnalyzed = useMemo(() => {
    return (
      Boolean(foodQuery.trim()) &&
      foodQuery.trim().toLowerCase() === analyzedQuery.trim().toLowerCase() &&
      analysisStatus === 'success' &&
      aiResult !== null
    );
  }, [foodQuery, analyzedQuery, analysisStatus, aiResult]);

  const hasCompleteNutritionResult = useMemo(() => {
    if (!aiResult) return false;
    if (isWaterItem) return true;
    const hasDatabaseOrRef =
      Boolean(aiResult.detectedFoodKey && FOOD_COMPOSITION_DATABASE[aiResult.detectedFoodKey]) ||
      Boolean(aiResult.referencePer100g);
    if (aiResult.isAmbiguous && !hasDatabaseOrRef) return false;
    return (
      hasDatabaseOrRef &&
      Number.isFinite(previewNutrition.caloriesKcal) &&
      Number.isFinite(previewNutrition.proteinG) &&
      Number.isFinite(previewNutrition.carbsG) &&
      Number.isFinite(previewNutrition.fatG)
    );
  }, [aiResult, isWaterItem, previewNutrition]);

  const canSaveFood =
    !isAiLoading &&
    !isSaving &&
    isQueryAnalyzed &&
    hasValidWeightInput &&
    hasCompleteNutritionResult;

  const handleSaveFood = () => {
    if (isSavingRef.current || isSaving) return;

    setFormError(null);
    if (!foodQuery.trim()) {
      setFormError(isEn ? 'Please enter a food or drink name.' : 'Harap masukkan nama makanan atau minuman.');
      return;
    }

    if (isAiLoading || analysisStatus === 'loading') {
      setFormError(
        isEn
          ? 'Please wait until AI finishes analyzing the nutritional content.'
          : 'Harap tunggu hingga analisis gizi oleh AI selesai sebelum menyimpan.'
      );
      return;
    }

    if (analysisStatus === 'error') {
      setFormError(
        isEn
          ? 'Nutrition analysis failed. Please retry analysis before saving.'
          : 'Analisis gizi gagal. Silakan coba analisis kembali sebelum menyimpan.'
      );
      return;
    }

    if (!isQueryAnalyzed || !hasCompleteNutritionResult) {
      setFormError(
        isEn
          ? 'Please run nutrition analysis first so all nutrition values are verified.'
          : 'Harap lakukan analisis gizi terlebih dahulu sebelum menyimpan ke catatan makanan.'
      );
      return;
    }

    const isWater =
      detectedKey === 'air_putih' ||
      aiResult?.isWaterHydration ||
      foodQuery.toLowerCase().includes('air putih') ||
      foodQuery.toLowerCase().includes('air mineral');
    const isBeverage =
      itemKind === 'beverage' ||
      isWater ||
      aiResult?.itemKind === 'beverage' ||
      Boolean(detectedKey && FOOD_COMPOSITION_DATABASE[detectedKey]?.isBeverage) ||
      detectedKey?.startsWith('susu_') ||
      detectedKey?.startsWith('ultra_milk_') ||
      detectedKey === 'whey_protein' ||
      detectedKey === 'kopi_susu' ||
      detectedKey === 'jus_jeruk';

    const parsedWeight = parseFloat(weightGramsStr);

    if (!hasValidWeightInput) {
      setFormError(
        isEn
          ? 'Please enter weight or portion / drink measure (> 0).'
          : 'Harap masukkan berat, takaran minuman, atau porsi yang valid (> 0).'
      );
      return;
    }

    const calculated = isWater
      ? {
          caloriesKcal: 0,
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
          fiberG: 0,
          isEstimated: false,
          confidence: 'high' as const,
          estimationNote: 'Air putih murni (0 kalori, terintegrasi ke hidrasi harian).',
        }
      : previewNutrition;
    const finalItemName = aiResult?.normalizedName || foodQuery.trim();
    const finalWeightGrams = effectiveWeightGrams > 0 ? effectiveWeightGrams : (parsedWeight || (isBeverage ? 250 : 100));

    const loggedItem: LoggedFoodItem = {
      id: editingItemId || 'food_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      name: finalItemName,
      originalQuery: aiResult?.originalQuery || foodQuery.trim(),
      foodKey: detectedKey,
      category: isBeverage ? 'beverage' : (aiResult?.category || 'mixed_food'),
      itemKind: isBeverage ? 'beverage' : 'food',
      volumeMl: isBeverage ? finalWeightGrams : undefined,
      servingUnit: isBeverage ? beverageUnit : 'gram',
      brandOrLabel: brandOrLabel.trim() || aiResult?.detectedBrand || undefined,
      productVariant: aiResult?.detectedVariant || undefined,
      foodAttributes: aiResult?.foodAttributes,
      dataSource: aiResult?.dataSource || (detectedKey ? 'database_reference' : 'ai_estimation'),
      sourceLabel: aiResult?.sourceLabel,
      exactMatchNotFound: aiResult?.exactMatchNotFound,
      isWaterHydration: isWater,
      weightGrams: finalWeightGrams,
      cookingMethod: isBeverage ? 'mentah' : cookingMethod,
      weightState,
      extras: effectiveExtras,
      mealType,
      caloriesKcal: isWater ? 0 : calculated.caloriesKcal,
      proteinG: isWater ? 0 : calculated.proteinG,
      carbsG: isWater ? 0 : calculated.carbsG,
      fatG: isWater ? 0 : calculated.fatG,
      fiberG: isWater ? 0 : calculated.fiberG,
      isEstimated: calculated.isEstimated,
      confidence: calculated.confidence,
      estimationNote: isWater
        ? isEn
          ? 'Pure hydration water: 0 kcal, added to daily water intake target.'
          : 'Air putih hidrasi murni: 0 kkal, langsung ditambahkan ke target hidrasi air minum harian.'
        : calculated.estimationNote,
      loggedAt: new Date().toISOString(),
    };

    isSavingRef.current = true;
    setIsSaving(true);
    try {
      let updatedUser: UserProfile | null = null;
      if (editingItemId) {
        updatedUser = StorageService.updateFoodItem(editingItemId, loggedItem, selectedDate);
      } else {
        updatedUser = StorageService.saveFoodItem(loggedItem, selectedDate);
      }

      if (updatedUser) {
        onUpdateUser(updatedUser);
        setSaveSuccessMsg(
          editingItemId
            ? isEn
              ? 'Item updated successfully'
              : 'Catatan berhasil diperbarui'
            : isEn
            ? `${isBeverage ? 'Drink' : 'Food'} logged successfully`
            : `${isBeverage ? 'Minuman' : 'Makanan'} berhasil dicatat`
        );
        setTimeout(() => setSaveSuccessMsg(null), 3000);

        // Reset form
        setEditingItemId(null);
        setItemKind('food');
        setBeverageUnit('ml');
        setBeverageUnitCountStr('250');
        setBrandOrLabel('');
        setFoodQuery('');
        resetAnalysisState();
        setSelectedExtras([]);
        setExtraCustomGrams({});
        setWeightGramsStr('');
        setPortionCountStr('');
        setFormError(null);
        setActiveTab('list');
      }
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleEditItem = (item: LoggedFoodItem) => {
    analysisRequestIdRef.current += 1;
    setIsAiLoading(false);
    setEditingItemId(item.id);
    setFoodQuery(item.name);
    setDetectedKey(item.foodKey);
    setWeightGramsStr(String(item.weightGrams));
    setPortionCountStr('');
    setCookingMethod(item.cookingMethod);
    setWeightState(item.weightState);
    setMealType(item.mealType);
    setSelectedExtras(item.extras || []);
    const initialExtraGrams: Record<string, string> = {};
    (item.extras || []).forEach((e) => {
      initialExtraGrams[e.id] = String(e.amountGrams);
    });
    setExtraCustomGrams(initialExtraGrams);
    if (item.itemKind === 'beverage' || item.category === 'beverage' || item.isWaterHydration) {
      setItemKind('beverage');
      setBeverageUnit(item.servingUnit || 'ml');
      setBeverageUnitCountStr(String(item.volumeMl || item.weightGrams));
    } else {
      setItemKind('food');
    }
    setBrandOrLabel(item.brandOrLabel || '');

    const factor = item.weightGrams > 0 ? item.weightGrams / 100 : 1;
    const extrasCal = (item.extras || []).reduce((sum, e) => sum + (e.caloriesKcal || 0), 0);
    const extrasP = (item.extras || []).reduce((sum, e) => sum + (e.proteinG || 0), 0);
    const extrasC = (item.extras || []).reduce((sum, e) => sum + (e.carbsG || 0), 0);
    const extrasF = (item.extras || []).reduce((sum, e) => sum + (e.fatG || 0), 0);
    const extrasFiber = (item.extras || []).reduce((sum, e) => sum + (e.fiberG || 0), 0);

    setNotFoundProductInfo(null);
    setIsManualEntryOpen(false);
    setManualError(null);
    setAiResult({
      normalizedName: item.name,
      originalQuery: item.originalQuery || item.name,
      detectedFoodKey: item.foodKey,
      detectedWeightGrams: item.weightGrams,
      category: item.category || 'mixed_food',
      itemKind: item.itemKind,
      detectedServingUnit: item.servingUnit,
      detectedBrand: item.brandOrLabel,
      detectedVariant: item.productVariant,
      foodAttributes: item.foodAttributes,
      dataSource: item.dataSource || (item.foodKey ? 'database_reference' : 'ai_estimation'),
      sourceLabel: item.sourceLabel,
      exactMatchNotFound: item.exactMatchNotFound,
      isWaterHydration: item.isWaterHydration,
      cookingMethod: item.cookingMethod,
      weightState: item.weightState,
      detectedExtras: item.extras || [],
      isAmbiguous: false,
      confidence: item.confidence || 'medium',
      referencePer100g:
        item.foodKey && FOOD_COMPOSITION_DATABASE[item.foodKey]
          ? undefined
          : {
              caloriesKcal: Math.max(0, Math.round((item.caloriesKcal - extrasCal) / factor)),
              proteinG: Math.max(0, parseFloat(((item.proteinG - extrasP) / factor).toFixed(1))),
              carbsG: Math.max(0, parseFloat(((item.carbsG - extrasC) / factor).toFixed(1))),
              fatG: Math.max(0, parseFloat(((item.fatG - extrasF) / factor).toFixed(1))),
              fiberG: Math.max(0, parseFloat(((item.fiberG - extrasFiber) / factor).toFixed(1))),
            },
      explanation: item.estimationNote,
    });
    setAnalyzedQuery(item.name);
    setAnalysisStatus('success');
    setAnalysisError(null);
    setFormError(null);
    setActiveTab('form');
  };

  const handleDeleteItem = (itemId: string) => {
    const updated = StorageService.deleteFoodItem(itemId, selectedDate);
    if (updated) {
      onUpdateUser(updated);
    }
  };

  const handleChangeDate = (offsetDays: number) => {
    const baseDate = selectedDate || todayStr || getLocalDateString();
    setSelectedDate(shiftLocalDate(baseDate, offsetDays));
  };

  if (!isOpen) return null;

  const quickFoodSuggestions = [
    { labelId: 'Nasi Putih Matang', labelEn: 'Cooked White Rice', query: isEn ? 'Cooked white rice' : 'Nasi putih matang', defaultWeight: 150 },
    { labelId: 'Nasi Merah Matang', labelEn: 'Cooked Brown Rice', query: isEn ? 'Cooked brown rice' : 'Nasi merah matang', defaultWeight: 150 },
    { labelId: 'Dada Ayam Fillet Panggang', labelEn: 'Grilled Chicken Breast', query: isEn ? 'Grilled skinless chicken breast' : 'Dada ayam fillet panggang', defaultWeight: 120 },
    { labelId: 'Dada Ayam Goreng Tepung', labelEn: 'Breaded Fried Chicken Breast', query: isEn ? 'Breaded fried chicken breast' : 'Dada ayam goreng tepung', defaultWeight: 130 },
    { labelId: 'Telur Ayam Rebus (2 btr)', labelEn: 'Boiled Eggs (2 pcs)', query: isEn ? 'Boiled whole eggs' : 'Telur ayam rebus utuh', defaultWeight: 100 },
    { labelId: 'Tempe Goreng Biasa', labelEn: 'Fried Tempeh', query: isEn ? 'Fried tempeh' : 'Tempe goreng biasa', defaultWeight: 80 },
    { labelId: 'Kangkung Tumis', labelEn: 'Stir-Fried Water Spinach', query: isEn ? 'Stir-fried water spinach' : 'Kangkung tumis', defaultWeight: 100 },
    { labelId: 'Kentang Rebus', labelEn: 'Boiled Potatoes', query: isEn ? 'Boiled potatoes' : 'Kentang rebus matang', defaultWeight: 150 },
    { labelId: 'Oatmeal Matang', labelEn: 'Rolled Oats Porridge', query: isEn ? 'Rolled oats porridge' : 'Oatmeal matang', defaultWeight: 150 },
    { labelId: 'Pisang Cavendish', labelEn: 'Fresh Banana', query: isEn ? 'Fresh banana' : 'Pisang cavendish segar', defaultWeight: 120 },
  ];

  const quickBeverageSuggestions = [
    { labelId: 'Whey Protein (1 Scoop / 30g)', labelEn: 'Whey Protein (1 Scoop / 30g)', query: 'Whey protein 1 scoop', defaultUnit: 'scoop' as ServingUnit, defaultCount: 1, key: 'whey_protein' },
    { labelId: 'Susu Sapi Murni (250 ml)', labelEn: 'Fresh Cow Milk (250 ml)', query: 'Susu sapi murni 250 ml', defaultUnit: 'glass' as ServingUnit, defaultCount: 1, key: 'susu_sapi_murni' },
    { labelId: 'Susu UHT Plain (200 ml)', labelEn: 'UHT Milk (200 ml)', query: 'Susu UHT 200 ml', defaultUnit: 'ml' as ServingUnit, defaultCount: 200, key: 'susu_uht' },
    { labelId: 'Susu Tinggi Protein (250 ml)', labelEn: 'High-Protein Milk (250 ml)', query: 'Susu tinggi protein 250 ml', defaultUnit: 'bottle' as ServingUnit, defaultCount: 1, key: 'susu_tinggi_protein' },
    { labelId: 'Susu Kedelai Murni (250 ml)', labelEn: 'Soy Milk (250 ml)', query: 'Susu kedelai 250 ml', defaultUnit: 'glass' as ServingUnit, defaultCount: 1, key: 'susu_kedelai' },
    { labelId: 'Kopi Susu / Latte (250 ml)', labelEn: 'Milk Coffee / Latte (250 ml)', query: 'Kopi susu 250 ml', defaultUnit: 'glass' as ServingUnit, defaultCount: 1, key: 'kopi_susu' },
    { labelId: 'Jus Jeruk Segar (200 ml)', labelEn: 'Fresh Orange Juice (200 ml)', query: 'Jus jeruk segar 200 ml', defaultUnit: 'glass' as ServingUnit, defaultCount: 1, key: 'jus_jeruk' },
    { labelId: '💧 Air Putih Mineral (500 ml)', labelEn: '💧 Mineral Water (500 ml)', query: 'Air putih 500 ml', defaultUnit: 'bottle' as ServingUnit, defaultCount: 1, key: 'air_putih' },
  ];

  const mealTypeLabels: Record<MealType, { id: string; en: string }> = {
    breakfast: { id: 'Sarapan Pagi', en: 'Breakfast' },
    lunch: { id: 'Makan Siang', en: 'Lunch' },
    dinner: { id: 'Makan Malam', en: 'Dinner' },
    snack: { id: 'Camilan / Kudapan', en: 'Snack' },
  };

  if (isDirectCameraView) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs">
        <div
          data-testid="direct-camera-modal"
          className="relative w-full max-w-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-3xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden flex flex-col max-h-[92vh]"
        >
          <div
            data-testid="direct-camera-header"
            className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-[#C8D3E2] dark:border-[#243B61] flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#0B1426]/90"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/30 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold font-display tracking-tight text-[#202938] dark:text-[#F8FAFC] leading-snug truncate">
                  {isEn ? 'AI Camera Meal Scan' : 'Kamera Scan Gizi AI'}
                </h2>
                <p className="text-xs text-[#687386] dark:text-[#8FA2BE] truncate">
                  {isEn
                    ? 'Take a food photo to analyze nutrition and log to Meal Tracker'
                    : 'Ambil foto makanan untuk analisis gizi AI ke Meal Tracker'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-[#F8FAFC] dark:bg-[#152340] dark:border dark:border-[#2B436B] hover:bg-[#E4E8EF] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#8FA2BE] flex items-center justify-center transition cursor-pointer shrink-0"
              aria-label={isEn ? 'Close modal' : 'Tutup modal'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
            <CameraFoodScannerPanel
              user={user}
              selectedDate={selectedDate}
              defaultMealType={mealType}
              targets={targets}
              safetyGuard={safetyGuard}
              isEn={isEn}
              autoStartCamera={true}
              launchKey={cameraLaunchNonce}
              onSavedSuccess={(updatedUser, count, totalCalories) => {
                onUpdateUser(updatedUser);
                setSaveSuccessMsg(
                  isEn
                    ? `Confirmed & saved ${count} item(s) (${totalCalories} kcal) to Meal Tracker`
                    : `${count} komponen (${totalCalories} kkal) berhasil dikonfirmasi & disimpan ke Meal Tracker`
                );
                setTimeout(() => setSaveSuccessMsg(null), 4000);
                setIsDirectCameraView(false);
                setActiveTab('list');
              }}
              onCancelToManual={() => {
                setIsDirectCameraView(false);
                setActiveTab('form');
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-3xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Compact Sticky Modal Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-[#C8D3E2] dark:border-[#243B61] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 bg-white dark:bg-[#0B1426]/90">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/30 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold font-display tracking-tight text-[#202938] dark:text-[#F8FAFC] leading-snug truncate">
                {isEn ? 'Nutrition & Meal Tracking' : 'Pantauan Gizi & Makan'}
              </h2>
              <p className="text-xs text-[#687386] dark:text-[#8FA2BE] truncate">
                {isEn ? 'Calories & macros' : 'Kalori & makro harian'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {/* Date Navigator & Interactive Calendar Picker Trigger */}
            <div className="flex items-center bg-[#F8FAFC] dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#243B61] rounded-xl p-1 text-xs">
              <button
                type="button"
                onClick={() => handleChangeDate(-1)}
                className="p-1.5 hover:bg-white dark:hover:bg-[#152340] rounded-lg text-[#687386] dark:text-[#8FA2BE] transition cursor-pointer"
                title={isEn ? 'Previous Day' : 'Hari Sebelumnya'}
                aria-label={isEn ? 'Previous Day' : 'Hari Sebelumnya'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsCalendarOpen(true)}
                className="px-2.5 py-1 font-semibold text-[#202938] dark:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#152340] rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                title={isEn ? 'Click to open full calendar date picker' : 'Klik untuk membuka kalender lengkap'}
                aria-label={isEn ? 'Open calendar date picker' : 'Buka kalender tanggal'}
              >
                <Calendar className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                <span className="text-xs tabular-nums">
                  {selectedDate === todayStr
                    ? isEn
                      ? `Today (${formatFriendlyDate(selectedDate, true)})`
                      : `Hari Ini (${formatFriendlyDate(selectedDate, false)})`
                    : formatFriendlyDate(selectedDate, isEn)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeDate(1)}
                className="p-1.5 hover:bg-white dark:hover:bg-[#152340] rounded-lg text-[#687386] dark:text-[#8FA2BE] transition cursor-pointer"
                title={isEn ? 'Next Day' : 'Hari Berikutnya'}
                aria-label={isEn ? 'Next Day' : 'Hari Berikutnya'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {selectedDate !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="flex items-center gap-1 py-2 px-2.5 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] dark:border dark:border-[#3B82F6]/30 hover:bg-[#2563EB] hover:text-white dark:hover:bg-[#2563EB] dark:hover:text-white text-[#2563EB] dark:text-[#60A5FA] text-xs font-semibold transition cursor-pointer"
                title={isEn ? 'Return to Today' : 'Kembali ke Hari Ini'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isEn ? 'Today' : 'Hari Ini'}</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-[#F8FAFC] dark:bg-[#152340] dark:border dark:border-[#2B436B] hover:bg-[#E4E8EF] dark:hover:bg-[#1B2D52] text-[#687386] dark:text-[#8FA2BE] flex items-center justify-center transition cursor-pointer shrink-0"
              aria-label={isEn ? 'Close modal' : 'Tutup modal'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Single Unified Scrollable Body (Summary + Tabs + Content) */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {/* Non-Today Date Notification Banner */}
          {selectedDate !== todayStr && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate text-xs">
                  {isEn
                    ? `Viewing log for: ${formatFriendlyDate(selectedDate, true)}`
                    : `Melihat data catatan untuk tanggal: ${formatFriendlyDate(selectedDate, false)}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="py-1.5 px-3 rounded-lg bg-amber-200 dark:bg-amber-900/60 hover:bg-amber-300 dark:hover:bg-amber-800 text-amber-900 dark:text-amber-100 font-semibold text-xs transition flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isEn ? 'Back to Today' : 'Kembali ke Hari Ini'}</span>
              </button>
            </div>
          )}

          {/* Success toast notification */}
          {saveSuccessMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-medium">{saveSuccessMsg}</span>
            </div>
          )}

          {/* Unified Calorie & Macro Circular Progress Summary */}
          <div className="pb-5 border-b border-[#C8D3E2] dark:border-[#243B61] space-y-4">
            <NutritionProgressCircle
              progress={progress}
              variant="modal"
              language={isEn ? 'en' : 'id'}
              showFiber
            />

            {(targets.isPaused ||
              targets.isProvisional ||
              safetyGuard.warnings.length > 0 ||
              safetyGuard.requiresProfessionalGuidance) && (
              <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs space-y-1.5">
                <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-1 min-w-0">
                    <span className="font-bold block">
                      {targets.isPaused
                        ? isEn
                          ? 'Calorie & Macro Targets Paused by Safety Guard'
                          : 'Target Kalori & Makro Dijeda oleh Safety Guard'
                        : targets.isProvisional
                        ? isEn
                          ? 'Provisional Safety Guard Targets'
                          : 'Target Nutrisi Bersifat Sementara (Safety Guard)'
                        : isEn
                        ? 'Nutrition Safety Guard Advisory'
                        : 'Catatan Keamanan Nutrisi (Safety Guard)'}
                    </span>
                    {targets.isPaused && (targets.safetyPauseReason || safetyGuard.pauseReason) && (
                      <p className="leading-relaxed">{targets.safetyPauseReason || safetyGuard.pauseReason}</p>
                    )}
                    {!targets.isPaused && targets.isProvisional && safetyGuard.provisionalReason && (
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

            {(() => {
              const activeGoal = resolveActivePhysicalGoal(user);
              const goalDef = PHYSICAL_GOAL_DEFINITIONS[activeGoal];
              const goalFoodRec = getRemainingMacroFoodRecommendations({
                goal: activeGoal,
                targets,
                mealLog: dayMealLog,
                user,
                lang: isEn ? 'en' : 'id',
                limit: 3,
              });
              const dailyPlan = buildPersonalizedDailyMealPlan({
                targetCalories: targets.dailyCalories,
                targetProteinG: targets.proteinGrams,
                targetCarbsG: targets.carbGrams,
                targetFatG: targets.fatGrams,
                strategy: activeGoal,
                countryOfOrigin: resolveUserCountryOfOrigin(user),
                halalPriority: user.halalPriority ?? user.assessment?.halalPriority ?? true,
                dietaryPreference: user.dietaryPreference ?? user.assessment?.dietaryPreference ?? 'all',
                foodAllergies: user.foodAllergies ?? user.assessment?.foodAllergies ?? [],
                dislikedFoods: user.dislikedFoods ?? user.assessment?.dislikedFoods ?? [],
                foodBudget: user.foodBudget ?? user.assessment?.foodBudget ?? 'standard',
                weightKg: user.assessment?.weightKg,
                heightCm: user.assessment?.heightCm,
                activityLevel: user.assessment?.activityLevel,
                mealLog: dayMealLog,
                isPaused: targets.isPaused,
                safetyNotice: targets.safetyPauseReason || safetyGuard.pauseReason,
                lang: isEn ? 'en' : 'id',
              });

              const handleQuickLogRecommendedEntry = (entry: {
                foodId: string;
                foodName: string;
                gramsOrMl: number;
                unit: 'g' | 'ml';
                caloriesKcal: number;
                proteinG: number;
                carbsG: number;
                fatG: number;
                fiberG?: number;
                nutritionSource?: string;
                slotMealType?: MealType;
              }) => {
                if (isSavingRef.current) return;
                isSavingRef.current = true;
                setIsSaving(true);
                try {
                  const isBeverageItem = entry.unit === 'ml';
                  const vettedMatch = VETTED_FOOD_ITEMS.find((f) => f.id === entry.foodId);
                  const resolvedFiber =
                    typeof entry.fiberG === 'number'
                      ? Number(entry.fiberG.toFixed(1))
                      : vettedMatch && vettedMatch.servingGrams > 0 && typeof vettedMatch.fiberG === 'number'
                      ? Number(((vettedMatch.fiberG * entry.gramsOrMl) / vettedMatch.servingGrams).toFixed(1))
                      : 0;
                  const resolvedCategory = isBeverageItem
                    ? 'beverage'
                    : vettedMatch?.category === 'vegetable_fiber'
                    ? 'vegetable'
                    : vettedMatch?.category || 'protein';

                  const loggedItem: LoggedFoodItem = {
                    id: 'food_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
                    name: entry.foodName,
                    originalQuery: entry.foodName,
                    foodKey: entry.foodId,
                    category: resolvedCategory,
                    itemKind: isBeverageItem ? 'beverage' : 'food',
                    volumeMl: isBeverageItem ? entry.gramsOrMl : undefined,
                    servingUnit: isBeverageItem ? 'ml' : 'gram',
                    dataSource: 'database_reference',
                    sourceLabel: entry.nutritionSource ? `${entry.nutritionSource} Reference` : 'StartSehat Vetted DB',
                    weightGrams: entry.gramsOrMl,
                    cookingMethod: isBeverageItem ? 'mentah' : 'kukus',
                    weightState: 'cooked',
                    extras: [],
                    mealType: entry.slotMealType || mealType,
                    caloriesKcal: Math.round(entry.caloriesKcal),
                    proteinG: Number(entry.proteinG.toFixed(1)),
                    carbsG: Number(entry.carbsG.toFixed(1)),
                    fatG: Number(entry.fatG.toFixed(1)),
                    fiberG: resolvedFiber,
                    isEstimated: false,
                    confidence: 'high',
                    loggedAt: new Date().toISOString(),
                  };
                  const updated = StorageService.saveFoodItem(loggedItem, selectedDate);
                  if (updated) {
                    onUpdateUser(updated);
                    setSaveSuccessMsg(
                      isEn
                        ? `Logged ${entry.foodName} (${entry.gramsOrMl}${entry.unit})`
                        : `${entry.foodName} (${entry.gramsOrMl}${entry.unit}) dicatat`
                    );
                    setTimeout(() => setSaveSuccessMsg(null), 2800);
                  }
                } finally {
                  isSavingRef.current = false;
                  setIsSaving(false);
                }
              };

              return (
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <span className="font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                        <span>
                          {isEn ? 'Personalized Halal Food & Meal Plan' : 'Rekomendasi Makanan Halal & Menu Harian'} ·{' '}
                          <span className="text-[#2563EB] dark:text-[#60A5FA]">
                            {isEn ? goalDef.shortTitleEn : goalDef.shortTitleId}
                          </span>
                        </span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#687386] dark:text-[#8FA2BE]">
                        <span className="inline-flex items-center gap-1">
                          <Globe className="w-3 h-3" />
                          <span>
                            {dailyPlan.countryDisplayName || (isEn ? 'International Balanced' : 'Standar Internasional')}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{dailyPlan.halalPriorityActive ? (isEn ? 'Halal Priority' : 'Prioritas Halal') : 'Standard'}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!goalFoodRec.isPaused && !targets.isPaused && (
                        <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                          {goalFoodRec.remainingCalories >= 0
                            ? `${isEn ? 'Remaining:' : 'Sisa Target:'} ${goalFoodRec.remainingCalories} kkal · P ${goalFoodRec.remainingProtein}g · C ${goalFoodRec.remainingCarbs}g · F ${goalFoodRec.remainingFat}g`
                            : `${isEn ? 'Daily Target Reached (+' : 'Target Terpenuhi (+'}${Math.abs(goalFoodRec.remainingCalories)} kkal)`}
                        </span>
                      )}
                      {!goalFoodRec.isPaused && !targets.isPaused && (
                        <div className="inline-flex rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setShowDailyPlanView(false)}
                            className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              !showDailyPlanView
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-white dark:bg-[#111D35] text-[#687386] dark:text-[#B0C0D8]'
                            }`}
                          >
                            {isEn ? 'Quick Picks' : 'Saran Cepat'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDailyPlanView(true)}
                            className={`px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              showDailyPlanView
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-white dark:bg-[#111D35] text-[#687386] dark:text-[#B0C0D8]'
                            }`}
                          >
                            {isEn
                              ? `Meal Plan (${dailyPlan.meals.length})`
                              : `Menu (${dailyPlan.meals.length})`}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {goalFoodRec.isPaused || targets.isPaused ? (
                    <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                      {goalFoodRec.safetyNotice ||
                        targets.safetyPauseReason ||
                        (isEn
                          ? 'Automatic food target recommendations are paused until profile biometrics are confirmed.'
                          : 'Rekomendasi makanan berbasis target dijeda sampai data biometrik profil lengkap dan valid.')}
                    </p>
                  ) : dailyPlan.isRemainingBudgetMet || goalFoodRec.remainingCalories <= 40 ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      {isEn ? 'Daily calorie target met.' : 'Target kalori hari ini terpenuhi.'}
                    </p>
                  ) : !showDailyPlanView ? (
                    <div className="grid sm:grid-cols-3 gap-2">
                      {goalFoodRec.suggestions.map((item) => {
                        const foodLabel = isEn ? item.food.nameEn : item.food.name;
                        const gramsOrMl = item.recommendedGramsOrMl || item.food.servingGrams;
                        const unit = item.unit || (item.food.unitType === 'ml' ? 'ml' : 'g');
                        const kcal = item.scaledCalories ?? item.food.caloriesKcal;
                        const p = item.scaledProteinG ?? item.food.proteinG;
                        const c = item.scaledCarbsG ?? item.food.carbsG;
                        const f = item.scaledFatG ?? item.food.fatG;

                        return (
                          <div
                            key={item.food.id}
                            className="p-2.5 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#111D35] flex flex-col justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('form');
                                setItemKind(unit === 'ml' ? 'beverage' : 'food');
                                setFoodQuery(foodLabel);
                                setWeightGramsStr(String(gramsOrMl));
                                setPortionCountStr('');
                                setFormError(null);
                                handleAnalyzeFoodQuery(foodLabel);
                              }}
                              className="text-left cursor-pointer space-y-0.5"
                            >
                              <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block truncate">
                                {foodLabel}
                              </span>
                              <span className="text-xs text-[#2563EB] dark:text-[#60A5FA] font-semibold block tabular-nums">
                                {gramsOrMl}{unit} · {kcal} kkal · P {p}g · K {c}g · L {f}g
                              </span>
                              {item.halalStatus === 'verify_source_warning' && item.halalNote && (
                                <span className="text-xs text-amber-700 dark:text-amber-300 block leading-snug">
                                  ⚠ {item.halalNote}
                                </span>
                              )}
                            </button>
                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#DCE3ED] dark:border-[#243B61]">
                              <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                                {item.nutritionSource || item.food.nutritionSource || 'TKPI/USDA'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickLogRecommendedEntry({
                                    foodId: item.food.id,
                                    foodName: foodLabel,
                                    gramsOrMl,
                                    unit,
                                    caloriesKcal: kcal,
                                    proteinG: p,
                                    carbsG: c,
                                    fatG: f,
                                    nutritionSource: item.nutritionSource || item.food.nutritionSource,
                                  })
                                }
                                className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                              >
                                + {isEn ? 'Log' : 'Catat'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {dailyPlan.needsCountryPrompt && (
                        <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                          {isEn
                            ? 'Showing international halal menu. Set Country of Origin in Edit Profile to prioritize local cuisine.'
                            : 'Menampilkan menu internasional halal. Anda bisa mengisi Country of Origin di Edit Profil untuk menyesuaikan kuliner lokal.'}
                        </p>
                      )}
                      <div className="grid sm:grid-cols-2 gap-2">
                        {dailyPlan.meals.map((meal, mIdx) => {
                          const slotMealType: MealType =
                            meal.slotType === 'breakfast'
                              ? 'breakfast'
                              : meal.slotType === 'lunch'
                              ? 'lunch'
                              : meal.slotType === 'dinner'
                              ? 'dinner'
                              : 'snack';
                          return (
                            <div
                              key={mIdx}
                              className="p-2.5 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#111D35] space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#202938] dark:text-[#F8FAFC] text-xs">
                                  {isEn ? meal.mealNameEn : meal.mealName}
                                </span>
                                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                  {meal.totalMealCalories} kkal
                                </span>
                              </div>
                              <div className="space-y-1.5 pt-1 border-t border-[#DCE3ED] dark:border-[#243B61]">
                                {meal.suggestedFoods.map((f, fIdx) => {
                                  const altKey = `${mIdx}_${fIdx}`;
                                  const selectedAlt = selectedMealAltMap[altKey]
                                    ? f.alternatives?.find((a) => a.foodId === selectedMealAltMap[altKey])
                                    : undefined;
                                  const activeFood = selectedAlt
                                    ? {
                                        ...f,
                                        foodId: selectedAlt.foodId,
                                        foodName: selectedAlt.foodName,
                                        gramsOrMl: selectedAlt.gramsOrMl,
                                        unit: selectedAlt.unit,
                                        portionDescription: selectedAlt.portionDescription,
                                        proteinG: selectedAlt.proteinG,
                                        carbsG: selectedAlt.carbsG,
                                        fatG: selectedAlt.fatG,
                                        caloriesKcal: selectedAlt.caloriesKcal,
                                        halalStatus: selectedAlt.halalStatus,
                                        halalNote: selectedAlt.halalNote,
                                        nutritionSource: selectedAlt.nutritionSource,
                                      }
                                    : f;
                                  const gramsOrMl = activeFood.gramsOrMl || 100;
                                  const unit = activeFood.unit || 'g';

                                  return (
                                    <div key={altKey} className="space-y-1">
                                      <div className="flex items-center justify-between gap-1.5 text-xs">
                                        <span className="text-[#202938] dark:text-[#F8FAFC] truncate">
                                          • {activeFood.foodName}{' '}
                                          <strong className="text-[#2563EB] dark:text-[#60A5FA]">
                                            ({gramsOrMl}{unit})
                                          </strong>
                                        </span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <span className="text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                                            {activeFood.caloriesKcal} kkal
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleQuickLogRecommendedEntry({
                                                foodId: activeFood.foodId,
                                                foodName: activeFood.foodName,
                                                gramsOrMl,
                                                unit,
                                                caloriesKcal: activeFood.caloriesKcal,
                                                proteinG: activeFood.proteinG,
                                                carbsG: activeFood.carbsG,
                                                fatG: activeFood.fatG,
                                                nutritionSource: activeFood.nutritionSource,
                                                slotMealType,
                                              })
                                            }
                                            className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                          >
                                            + {isEn ? 'Log' : 'Catat'}
                                          </button>
                                        </div>
                                      </div>
                                      {activeFood.halalStatus === 'verify_source_warning' && activeFood.halalNote && (
                                        <p className="text-xs text-amber-700 dark:text-amber-300 leading-snug">
                                          ⚠ {activeFood.halalNote}
                                        </p>
                                      )}
                                      {f.alternatives && f.alternatives.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1">
                                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                                            {isEn ? 'Swap:' : 'Ganti:'}
                                          </span>
                                          {f.alternatives.map((alt) => (
                                            <button
                                              key={alt.foodId}
                                              type="button"
                                              onClick={() =>
                                                setSelectedMealAltMap((prev) => ({
                                                  ...prev,
                                                  [altKey]:
                                                    prev[altKey] === alt.foodId ? '' : alt.foodId,
                                                }))
                                              }
                                              className={`text-xs px-1.5 py-0.5 rounded border cursor-pointer ${
                                                selectedMealAltMap[altKey] === alt.foodId
                                                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                                  : 'border-[#C8D3E2] dark:border-[#2E4873] text-[#687386] dark:text-[#B0C0D8]'
                                              }`}
                                            >
                                              {alt.foodName} ({alt.portionDescription})
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* View Mode Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-[#C8D3E2] dark:border-[#243B61] overflow-x-auto">
            <button
              onClick={() => setActiveTab('form')}
              className={`min-h-[44px] pb-2.5 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'form'
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingItemId ? (isEn ? 'Edit Food' : 'Edit Makanan') : isEn ? 'Log Food Form' : 'Form Catat Makanan'}</span>
            </button>

            <button
              onClick={() => setActiveTab('camera')}
              className={`min-h-[44px] pb-2.5 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'camera'
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isEn ? 'Camera AI' : 'Scan Foto (AI)'}</span>
            </button>

            <button
              onClick={() => setActiveTab('list')}
              className={`min-h-[44px] pb-2.5 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'list'
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>
                {selectedDate === todayStr
                  ? isEn ? "Today's Meals" : 'Daftar Makanan Hari Ini'
                  : isEn ? `Meals (${formatFriendlyDate(selectedDate, true)})` : `Makanan (${formatFriendlyDate(selectedDate, false)})`
                } ({dayMealLog.items.length})
              </span>
            </button>

            <button
              onClick={() => setActiveTab('targets')}
              className={`min-h-[44px] pb-2.5 px-3 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'targets'
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{isEn ? 'TDEE Strategy & Goals' : 'Target & Strategi Gizi'}</span>
            </button>
          </div>


          {activeTab === 'form' && (
            <div className="space-y-5">
              {!editingItemId && (
                <div className="p-3 rounded-2xl bg-[#EAF1FB]/70 dark:bg-[#163063]/35 border border-[#BFDBFE] dark:border-[#3B82F6]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Camera className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                    <span className="text-[#202938] dark:text-[#E2EAF6] font-medium truncate">
                      {isEn ? 'Quick log via camera' : 'Catat cepat dengan foto'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('camera')}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Scan Meal Photo (AI)' : 'Scan Foto (AI)'}</span>
                  </button>
                </div>
              )}

              {/* Category Selector: Makanan vs Minuman */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#315B96] dark:text-[#60A5FA]" />
                    <span>{isEn ? 'Consumption Category' : 'Kategori Asupan'}</span>
                  </span>
                  <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                    {itemKind === 'beverage' ? (isEn ? 'Beverage Mode' : 'Mode Minuman & Hidrasi') : (isEn ? 'Solid Food Mode' : 'Mode Makanan Padat')}
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (itemKind !== 'food') {
                        setItemKind('food');
                        setBeverageUnit('gram');
                        resetAnalysisState();
                      }
                    }}
                    className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                      itemKind === 'food'
                        ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                        : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE] hover:border-[#2563EB]/40'
                    }`}
                  >
                    <Utensils className="w-4 h-4" />
                    <span>{isEn ? 'Food (Solid)' : 'Makanan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (itemKind !== 'beverage') {
                        setItemKind('beverage');
                        setBeverageUnit('ml');
                        if (!beverageUnitCountStr) setBeverageUnitCountStr('250');
                        resetAnalysisState();
                      }
                    }}
                    className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                      itemKind === 'beverage'
                        ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                        : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE] hover:border-[#2563EB]/40'
                    }`}
                  >
                    <Droplets className="w-4 h-4 text-sky-500" />
                    <span>{isEn ? 'Beverage (Drinks & Water)' : 'Minuman'}</span>
                  </button>
                </div>
              </div>

              {/* Meal Time Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span>{isEn ? 'Meal Time' : 'Waktu Konsumsi'}</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMealType(m)}
                      className={`min-h-[40px] p-2.5 rounded-xl border text-xs font-semibold text-center transition cursor-pointer ${
                        mealType === m
                          ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                          : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE] hover:border-[#2563EB]/40'
                      }`}
                    >
                      {isEn ? mealTypeLabels[m].en : mealTypeLabels[m].id}
                    </button>
                  ))}
                </div>
              </div>

              {/* Food/Drink Name Input & AI Parser Trigger */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    {itemKind === 'beverage'
                      ? isEn
                        ? '1. Drink Name (e.g. Whey Protein, Milk, Coffee, Water)'
                        : '1. Nama Minuman (Contoh: Whey protein, Susu sapi, Kopi susu, Air putih)'
                      : isEn
                      ? '1. Food Name (Free text in ID / EN)'
                      : '1. Nama Makanan (Ketik Bebas Bahasa Indonesia / Inggris)'}
                  </label>
                  <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                    {itemKind === 'beverage'
                      ? isEn
                        ? 'Detects scoops, ml & hydration'
                        : 'Mendeteksi scoop, ml & hidrasi'
                      : isEn
                      ? 'Detects category, method & extras'
                      : 'Mendeteksi metode & bahan tambahan'}
                  </span>
                </div>

                <div className="relative">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={foodQuery}
                      onFocus={() => setShowDbSuggestions(true)}
                      onBlur={() => {
                        setTimeout(() => setShowDbSuggestions(false), 180);
                      }}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setFoodQuery(nextVal);
                        setShowDbSuggestions(true);
                        resetAnalysisState();
                        setFormError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setShowDbSuggestions(false);
                          handleAnalyzeFoodQuery(foodQuery);
                        }
                      }}
                      placeholder={
                        itemKind === 'beverage'
                          ? isEn
                            ? 'e.g., Ultra Milk Mocha 200ml, Whey protein 1 scoop, Mineral water...'
                            : 'Contoh: Ultra Milk Mocha 200ml, Whey protein 1 scoop, Air putih...'
                          : isEn
                          ? 'e.g., cooked white rice, fried chicken breast, stir-fried greens...'
                          : 'Contoh: nasi putih matang, dada ayam goreng tepung, kangkung tumis...'
                      }
                      className="flex-1 min-h-[44px] py-2.5 px-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#2B436B] text-sm text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#2563EB] transition"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setShowDbSuggestions(false);
                        handleAnalyzeFoodQuery(foodQuery);
                      }}
                      disabled={!foodQuery.trim() || isAiLoading}
                      className="min-h-[44px] py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {isAiLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      <span>{isAiLoading ? (isEn ? 'Analyzing...' : 'Menganalisis...') : isEn ? 'Identify' : 'Analisis'}</span>
                    </button>
                  </div>

                  {/* Live Database Variant Autocomplete Dropdown */}
                  {dbSuggestions.length > 0 && showDbSuggestions && !isQueryAnalyzed && (
                    <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-2xl bg-white dark:bg-[#0F1B33] border border-[#C8D3E2] dark:border-[#2E4873] shadow-xl overflow-hidden divide-y divide-[#D2DCE9] dark:divide-[#243B61] max-h-64 overflow-y-auto">
                      {dbSuggestions.map((opt) => (
                        <button
                          key={opt.foodKey}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCandidateSuggestion(opt);
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-[#EAF1FB] dark:hover:bg-[#163063]/70 transition flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] truncate">
                              {opt.displayName}
                            </div>
                            <div className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                              {opt.caloriesPer100} kkal · P {opt.proteinPer100}g · C {opt.carbsPer100}g · F {opt.fatPer100}g / {opt.unitLabel}
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                            {opt.sourceLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Non-Blocking AI Estimation Status Banner directly under input */}
                {analysisStatus === 'loading' && (
                  <div className="p-3 rounded-xl bg-[#EAF1FB] dark:bg-[#163063]/75 border border-[#BFDBFE] dark:border-[#3B82F6]/40 text-xs text-[#1E3A8A] dark:text-[#DBEAFE] flex items-center gap-2.5">
                    <Loader2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] animate-spin shrink-0" />
                    <span className="font-medium">
                      {isEn
                        ? 'Estimating nutrition with AI (you can still adjust weight & extras below)...'
                        : 'Sedang menganalisis dengan AI (Anda tetap dapat mengatur berat & bahan tambahan)...'}
                    </span>
                  </div>
                )}

                {/* Strict Unlisted Variant / Specific Product Not Found Banner (Never silently substitutes another variant) */}
                {notFoundProductInfo && analysisStatus !== 'loading' && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2.5 text-xs">
                    <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <span className="font-bold block">
                          {isEn ? 'Specific Product / Variant Not Found' : 'Produk / Varian Spesifik Tidak Ditemukan'}
                        </span>
                        <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                          {notFoundProductInfo.notFoundReason}
                        </p>
                      </div>
                    </div>

                    {notFoundProductInfo.candidateOptions && notFoundProductInfo.candidateOptions.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-amber-900 dark:text-amber-200 block">
                          {isEn ? 'Verified variants available for this brand:' : 'Varian terverifikasi yang tersedia untuk merek ini:'}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {notFoundProductInfo.candidateOptions.map((opt) => (
                            <button
                              key={opt.foodKey}
                              type="button"
                              onClick={() => handleSelectCandidateSuggestion(opt)}
                              className="py-1 px-2.5 rounded-lg bg-white dark:bg-[#152340] hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] transition cursor-pointer"
                            >
                              {opt.displayName} ({opt.caloriesPer100} kkal/{opt.unitLabel})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleAnalyzeFoodQuery(foodQuery, { forceAi: true })}
                        className="py-1.5 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Estimate with AI' : 'Estimasi dengan AI (Estimasi AI)'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsManualEntryOpen(true);
                          setManualError(null);
                        }}
                        className="py-1.5 px-3 rounded-lg bg-white dark:bg-[#152340] hover:bg-slate-100 dark:hover:bg-[#1B2D52] border border-amber-300 dark:border-amber-700 text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Manual Label Entry' : 'Input Manual Label Kemasan'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {analysisStatus === 'error' && analysisError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-xs text-rose-700 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{analysisError}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAnalyzeFoodQuery(foodQuery, { forceAi: Boolean(notFoundProductInfo) })}
                        disabled={!foodQuery.trim() || isAiLoading}
                        className="py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Retry Analysis' : 'Coba Analisis Kembali'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsManualEntryOpen(true);
                          setManualError(null);
                        }}
                        className="py-1.5 px-3 rounded-lg bg-white dark:bg-[#152340] border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-xs font-semibold transition cursor-pointer"
                      >
                        {isEn ? 'Manual Entry' : 'Input Manual'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Package Label Manual Nutrition Form */}
                {isManualEntryOpen && (
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#2563EB]/40 dark:border-[#3B82F6]/40 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                        <span>{isEn ? 'Manual Nutrition Label Input' : 'Input Manual Nilai Gizi Label Kemasan'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsManualEntryOpen(false)}
                        className="text-xs text-[#687386] hover:text-[#202938] dark:text-[#8FA2BE] dark:hover:text-white cursor-pointer"
                      >
                        {isEn ? 'Close' : 'Tutup'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setManualBasisMode('perServing')}
                        className={`py-1 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          manualBasisMode === 'perServing'
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white dark:bg-[#152340] border-[#C8D3E2] dark:border-[#2B436B] text-[#687386] dark:text-[#8FA2BE]'
                        }`}
                      >
                        {isEn ? 'Per Serving Label' : 'Per Takaran Saji Kemasan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualBasisMode('per100')}
                        className={`py-1 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          manualBasisMode === 'per100'
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white dark:bg-[#152340] border-[#C8D3E2] dark:border-[#2B436B] text-[#687386] dark:text-[#8FA2BE]'
                        }`}
                      >
                        {isEn ? `Per 100${itemKind === 'beverage' ? 'ml' : 'g'}` : `Per 100${itemKind === 'beverage' ? 'ml' : 'g'}`}
                      </button>
                      {manualBasisMode === 'perServing' && (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                            {isEn ? 'Serving size:' : 'Takaran saji:'}
                          </span>
                          <input
                            type="number"
                            step="any"
                            value={manualServingSizeStr}
                            onChange={(e) => setManualServingSizeStr(e.target.value)}
                            className="w-20 px-2 py-1 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] text-right tabular-nums"
                          />
                          <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                            {itemKind === 'beverage' ? 'ml' : 'g'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <div>
                        <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">Kalori (kkal)</label>
                        <input
                          type="number"
                          step="any"
                          value={manualCaloriesStr}
                          onChange={(e) => setManualCaloriesStr(e.target.value)}
                          placeholder="150"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">Protein (g)</label>
                        <input
                          type="number"
                          step="any"
                          value={manualProteinStr}
                          onChange={(e) => setManualProteinStr(e.target.value)}
                          placeholder="7"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">Karbo (g)</label>
                        <input
                          type="number"
                          step="any"
                          value={manualCarbsStr}
                          onChange={(e) => setManualCarbsStr(e.target.value)}
                          placeholder="22"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">Lemak (g)</label>
                        <input
                          type="number"
                          step="any"
                          value={manualFatStr}
                          onChange={(e) => setManualFatStr(e.target.value)}
                          placeholder="3.5"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <label className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1">Serat (g)</label>
                        <input
                          type="number"
                          step="any"
                          value={manualFiberStr}
                          onChange={(e) => setManualFiberStr(e.target.value)}
                          placeholder="0"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-white dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                        />
                      </div>
                    </div>

                    {manualError && <p className="text-xs text-rose-600 dark:text-rose-400">{manualError}</p>}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleApplyManualNutrition}
                        className="py-1.5 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
                      >
                        {isEn ? 'Apply Manual Label' : 'Terapkan Label Manual'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Pure Hydration Water Banner if detected */}
                {(detectedKey === 'air_putih' ||
                  aiResult?.isWaterHydration ||
                  foodQuery.toLowerCase().includes('air putih') ||
                  foodQuery.toLowerCase().includes('air mineral')) && (
                  <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-xs flex items-center gap-2.5">
                    <Droplets className="w-5 h-5 text-sky-500 shrink-0" />
                    <div>
                      <span className="font-semibold block">Hidrasi Murni (0 Kalori)</span>
                      <span className="text-xs text-sky-700 dark:text-sky-300">
                        Air putih tidak menambah kalori dan otomatis masuk ke target minum harian Anda.
                      </span>
                    </div>
                  </div>
                )}

                {/* Quick Suggestion Chips */}
                <div className="pt-1">
                  <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block mb-1.5">
                    {itemKind === 'beverage'
                      ? isEn
                        ? 'Quick beverage presets:'
                        : 'Pilihan cepat minuman harian:'
                      : isEn
                      ? 'Quick food staples:'
                      : 'Pilihan cepat makanan sehari-hari:'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {itemKind === 'beverage'
                      ? quickBeverageSuggestions.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setFoodQuery(s.query);
                              setBeverageUnit(s.defaultUnit);
                              setBeverageUnitCountStr(String(s.defaultCount));
                              setFormError(null);
                              handleAnalyzeFoodQuery(s.query);
                            }}
                            className="py-1.5 px-3 rounded-lg bg-[#F8FAFC] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#163063] border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#202938] dark:text-[#F8FAFC] transition flex items-center gap-1 cursor-pointer"
                          >
                            <span>{isEn ? s.labelEn : s.labelId}</span>
                          </button>
                        ))
                      : quickFoodSuggestions.map((s, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setFoodQuery(s.query);
                              setWeightGramsStr(String(s.defaultWeight));
                              setPortionCountStr('');
                              setFormError(null);
                              handleAnalyzeFoodQuery(s.query);
                            }}
                            className="py-1.5 px-3 rounded-lg bg-[#F8FAFC] dark:bg-[#152340] hover:bg-[#EAF1FB] dark:hover:bg-[#163063] border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#202938] dark:text-[#F8FAFC] transition cursor-pointer"
                          >
                            {isEn ? s.labelEn : s.labelId}
                          </button>
                        ))}
                  </div>
                </div>
              </div>

              {/* Form Validation Error Banner */}
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Ambiguity / Clarification Banner (Stage 5) */}
              {aiResult && aiResult.isAmbiguous && (aiResult.candidateOptions?.length || aiResult.clarificationOptions?.length) && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                    <HelpCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{aiResult.ambiguityQuestion || (isEn ? 'Clarify variant/preparation:' : 'Perjelas varian/jenis makanan:')}</span>
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    {isEn
                      ? 'Select the exact option below for precise nutrition, or continue analyzing your exact text with AI:'
                      : 'Pilih opsi yang paling tepat di bawah ini agar nilai gizinya akurat, atau lanjutkan estimasi AI sesuai teks Anda:'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {aiResult.candidateOptions && aiResult.candidateOptions.length > 0
                      ? aiResult.candidateOptions.map((opt) => (
                          <button
                            key={opt.foodKey}
                            type="button"
                            onClick={() => handleSelectCandidateSuggestion(opt)}
                            className="py-1.5 px-3 rounded-xl bg-white dark:bg-[#152340] hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] transition cursor-pointer"
                          >
                            {opt.displayName} ({opt.caloriesPer100} kkal/{opt.unitLabel})
                          </button>
                        ))
                      : aiResult.clarificationOptions?.map((opt, oIdx) => (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => handleSelectClarification(opt)}
                            className="py-1.5 px-3 rounded-xl bg-white dark:bg-[#152340] hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] transition cursor-pointer"
                          >
                            {opt}
                          </button>
                        ))}
                    <button
                      type="button"
                      onClick={() => handleAnalyzeFoodQuery(foodQuery, { forceAi: true })}
                      className="py-1.5 px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isEn ? 'Estimate exact input with AI' : 'Tetap Analisis Teks Ini dengan AI'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Row 2: Either Beverage Measurement Units OR Solid Food Weight/State */}
              {itemKind === 'beverage' ? (
                <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-sky-500/5 border border-sky-500/20">
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-sky-500" />
                          <span>{isEn ? '2. Beverage Unit & Serving' : '2. Satuan Takaran Minuman'}</span>
                        </label>
                        <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                          {effectiveWeightGrams} {beverageUnit === 'scoop' ? 'g (1 scoop = 30g)' : 'ml'}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { id: 'ml', label: 'ml', desc: 'Mililiter' },
                          { id: 'scoop', label: 'scoop', desc: '30 gram' },
                          { id: 'glass', label: 'gelas', desc: '250 ml' },
                          { id: 'bottle', label: 'botol', desc: '500 ml' },
                        ].map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setBeverageUnit(u.id as ServingUnit);
                              if (u.id === 'scoop' && (beverageUnitCountStr === '250' || beverageUnitCountStr === '500')) {
                                setBeverageUnitCountStr('1');
                              } else if (u.id === 'glass' && (beverageUnitCountStr === '250' || beverageUnitCountStr === '30')) {
                                setBeverageUnitCountStr('1');
                              } else if (u.id === 'bottle' && (beverageUnitCountStr === '250' || beverageUnitCountStr === '30')) {
                                setBeverageUnitCountStr('1');
                              } else if (u.id === 'ml' && (beverageUnitCountStr === '1' || beverageUnitCountStr === '2')) {
                                setBeverageUnitCountStr('250');
                              }
                            }}
                            className={`p-2 rounded-xl text-center border transition cursor-pointer ${
                              beverageUnit === u.id
                                ? 'bg-sky-600 text-white border-sky-600'
                                : 'bg-white dark:bg-[#152340] border-[#C8D3E2] dark:border-[#2B436B] text-[#687386] dark:text-[#8FA2BE]'
                            }`}
                          >
                            <div className="text-xs font-bold uppercase">{u.label}</div>
                            <div className="text-xs opacity-80 truncate">{u.desc}</div>
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          step="any"
                          value={beverageUnitCountStr}
                          onChange={(e) => {
                            setBeverageUnitCountStr(e.target.value);
                            setFormError(null);
                          }}
                          placeholder={beverageUnit === 'ml' ? 'Volume (ml)' : `Jumlah ${beverageUnit}`}
                          className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-white dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#2B436B] text-sm text-[#202938] dark:text-[#F8FAFC] font-semibold tabular-nums"
                        />
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] font-medium">
                          {beverageUnit === 'scoop'
                            ? 'scoop (× 30g)'
                            : beverageUnit === 'glass'
                            ? 'gelas (× 250ml)'
                            : beverageUnit === 'bottle'
                            ? 'botol (× 500ml)'
                            : 'ml'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                        {isEn ? '3. Brand / Product Label (Optional)' : '3. Merk / Label Minuman (Opsional)'}
                      </label>
                      <input
                        type="text"
                        value={brandOrLabel}
                        onChange={(e) => setBrandOrLabel(e.target.value)}
                        placeholder={isEn ? "e.g. Optimum Nutrition, Muscle First, Ultra Milk" : "Contoh: Evolene, Optimum Nutrition, Ultra Milk"}
                        className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-white dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#202938] dark:text-[#F8FAFC]"
                      />
                      <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {isEn
                          ? 'Supports branded whey proteins and commercial milks.'
                          : 'Mendukung kalkulasi whey protein bermerk dan susu komersial.'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                          {isEn ? '2. Weight in Grams (g)' : '2. Berat Makanan (Gram)'}
                        </label>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] tabular-nums">
                          {effectiveWeightGrams > 0 ? `${effectiveWeightGrams}g` : isEn ? 'Not filled' : 'Belum diisi'}
                        </span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={weightGramsStr}
                        onChange={(e) => {
                          setWeightGramsStr(e.target.value);
                          setFormError(null);
                        }}
                        placeholder={isEn ? 'Enter weight in grams (e.g. 150)' : 'Berat makanan (misal: 150 gram)'}
                        className="w-full min-h-[42px] py-2.5 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#2B436B] text-sm text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#2563EB] transition font-medium tabular-nums"
                      />
                      <div className="flex gap-1.5 pt-0.5">
                        {[50, 100, 150, 200, 250].map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => {
                              setWeightGramsStr(String(w));
                              setFormError(null);
                            }}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer tabular-nums ${
                              weightGramsStr === String(w)
                                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE]'
                            }`}
                          >
                            {w}g
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                          {isEn ? 'Portion Count (Optional)' : 'Jumlah Porsi (Opsional)'}
                        </label>
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                          {portionCountStr ? `${portionCountStr}x` : isEn ? 'Default: 1 portion' : 'Bawaan: 1 porsi'}
                        </span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={portionCountStr}
                        onChange={(e) => {
                          setPortionCountStr(e.target.value);
                          setFormError(null);
                        }}
                        placeholder={isEn ? 'e.g. 1 or 1.5' : 'Misal: 1 atau 1.5 porsi'}
                        className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#2563EB] transition"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                      {isEn ? '3. Weight State (Raw vs Cooked)' : '3. Kondisi Berat Saat Ditimbang'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setWeightState('cooked')}
                        className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          weightState === 'cooked'
                            ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                            : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE]'
                        }`}
                      >
                        <Check className={`w-3.5 h-3.5 ${weightState === 'cooked' ? 'opacity-100' : 'opacity-0'}`} />
                        <span>{isEn ? 'Weighed Cooked' : 'Ditimbang Matang'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setWeightState('raw')}
                        className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          weightState === 'raw'
                            ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                            : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE]'
                        }`}
                      >
                        <Check className={`w-3.5 h-3.5 ${weightState === 'raw' ? 'opacity-100' : 'opacity-0'}`} />
                        <span>{isEn ? 'Weighed Raw' : 'Ditimbang Mentah'}</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#687386] dark:text-[#B0C0D8]">
                      {weightState === 'raw'
                        ? isEn ? 'Raw weight basis' : 'Basis berat bahan mentah'
                        : isEn ? 'Cooked weight basis' : 'Basis berat siap santap'}
                    </p>
                  </div>
                </div>
              )}

              {/* 4. Cooking Method Selector */}
              {itemKind === 'food' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC] flex items-center justify-between">
                    <span>{isEn ? '4. Cooking Method' : '4. Metode Memasak'}</span>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                      {COOKING_METHOD_MODIFIERS[cookingMethod]?.labelId}
                    </span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        'rebus',
                        'kukus',
                        'panggang',
                        'bakar',
                        'goreng',
                        'goreng_tepung',
                        'goreng_mentega',
                        'tumis',
                      ] as CookingMethod[]
                    ).map((m) => {
                      const rule = COOKING_METHOD_MODIFIERS[m];
                      const isSelected = cookingMethod === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCookingMethod(m)}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                            isSelected
                              ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                              : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE] hover:border-[#2563EB]/40'
                          }`}
                        >
                          <span className="text-xs font-semibold block truncate">
                            {isEn ? rule.labelEn : rule.labelId.split('(')[0]}
                          </span>
                          <span className="text-xs block truncate opacity-80 mt-0.5">
                            {m === 'rebus' || m === 'kukus'
                              ? isEn ? 'No added fat' : 'Bebas minyak'
                              : m === 'goreng'
                              ? isEn ? '+8g oil/100g' : '+8g minyak'
                              : m === 'goreng_tepung'
                              ? isEn ? '+oil & batter' : '+minyak & tepung'
                              : m === 'tumis'
                              ? isEn ? 'Light oil' : 'Sedikit minyak'
                              : isEn ? '+butter fat' : '+mentega'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5. Additional Ingredients */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <label className="text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    {isEn ? '5. Additional Ingredients (Extras)' : '5. Bahan Tambahan (Minyak, Mentega, Tepung, Saus, Gula)'}
                  </label>
                  <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                    {isEn ? 'Click to toggle; customize grams below' : 'Klik untuk memilih; sesuaikan gram di bawah'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STANDARD_EXTRAS_REGISTRY.map((extra) => {
                    const isChecked = isExtraSelected(extra.id);
                    return (
                      <button
                        key={extra.id}
                        type="button"
                        onClick={() => handleToggleExtra(extra)}
                        className={`p-2.5 rounded-xl border text-left transition flex items-start gap-2 cursor-pointer ${
                          isChecked
                            ? 'bg-[#EAF1FB] dark:bg-[#163063] border-[#2563EB] dark:border-[#3B82F6] text-[#2563EB] dark:text-[#60A5FA]'
                            : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#243B61] text-[#687386] dark:text-[#8FA2BE] hover:border-[#2563EB]/40'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                            isChecked
                              ? 'bg-[#2563EB] dark:bg-[#3B82F6] border-transparent text-white'
                              : 'border-[#C8D3E2] dark:border-[#2E4873]'
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block truncate">
                            {isEn ? extra.nameEn : extra.nameId.split('(')[0]}
                          </span>
                          <span className="text-xs opacity-80 block tabular-nums">
                            +{extra.defaultGrams}g ({Math.round(extra.per100g.caloriesKcal * (extra.defaultGrams / 100))} kkal)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedExtras.length > 0 && (
                  <div className="pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-2 mt-2">
                    <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] block">
                      {isEn ? 'Customize Quantity for Selected Extras:' : 'Sesuaikan Takaran Bahan Tambahan Terpilih:'}
                    </span>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {selectedExtras.map((extra) => {
                        const currentGramsVal =
                          extraCustomGrams[extra.id] !== undefined
                            ? extraCustomGrams[extra.id]
                            : String(extra.amountGrams);
                        return (
                          <div
                            key={extra.id}
                            className="flex items-center justify-between py-2 border-b border-[#C8D3E2] dark:border-[#243B61] gap-2"
                          >
                            <span className="text-xs font-medium truncate text-[#202938] dark:text-[#F8FAFC]">
                              {extra.name}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                step="any"
                                value={currentGramsVal}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setExtraCustomGrams((prev) => ({ ...prev, [extra.id]: val }));
                                }}
                                placeholder={isEn ? "Grams" : "Gram"}
                                className="w-16 px-2 py-1 text-xs text-right rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] bg-[#F8FAFC] dark:bg-[#081020] text-[#202938] dark:text-[#F8FAFC] focus:outline-none focus:border-[#2563EB] tabular-nums"
                              />
                              <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE]">g</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Unified Verified Calculation Preview */}
              <div className="pt-4 border-t border-[#C8D3E2] dark:border-[#243B61] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                    <h4 className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                      {isEn ? 'Verified Calculation Preview' : 'Hasil Analisis Gizi Sebelum Simpan'}
                    </h4>
                  </div>
                  {isQueryAnalyzed && aiResult && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {aiResult.dataSource === 'ai_estimation' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300">
                          <Sparkles className="w-3 h-3" />
                          <span>{isEn ? 'AI Estimation' : 'Estimasi AI'}</span>
                        </span>
                      ) : aiResult.dataSource === 'external_database' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300">
                          <Database className="w-3 h-3" />
                          <span>{aiResult.sourceLabel || (isEn ? 'External Database' : 'Database Eksternal')}</span>
                        </span>
                      ) : aiResult.dataSource === 'manual_entry' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300">
                          <SlidersHorizontal className="w-3 h-3" />
                          <span>{isEn ? 'Manual Label' : 'Input Manual Label'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                          <Database className="w-3 h-3" />
                          <span>
                            {aiResult.sourceLabel || (isEn ? 'Verified Database' : 'Terverifikasi Database')}
                            {typeof aiResult.matchingConfidenceScore === 'number' && aiResult.matchingConfidenceScore > 0
                              ? ` · ${aiResult.matchingConfidenceScore}%`
                              : ''}
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {analysisStatus === 'loading' ? (
                  <div className="p-4 rounded-xl bg-[#EAF1FB]/70 dark:bg-[#0B1426] border border-[#BFDBFE] dark:border-[#2E4873] flex items-center justify-center gap-2.5 text-xs text-[#1E3A8A] dark:text-[#CBD5E1]">
                    <Loader2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] animate-spin shrink-0" />
                    <span className="font-semibold">
                      {isEn ? 'Searching external database & estimating nutrition with AI...' : 'Mencari di database eksternal & menganalisis estimasi nutrisi AI...'}
                    </span>
                  </div>
                ) : analysisStatus === 'error' ? (
                  <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2 text-rose-700 dark:text-rose-200">
                      <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span>
                        {analysisError ||
                          (isEn
                            ? 'Nutrition analysis failed. Please try again.'
                            : 'Analisis kandungan gizi gagal. Silakan coba lagi.')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAnalyzeFoodQuery(foodQuery, { forceAi: true })}
                      disabled={!foodQuery.trim() || isAiLoading}
                      className="self-start sm:self-center shrink-0 py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Retry Analysis' : 'Coba Analisis Kembali'}</span>
                    </button>
                  </div>
                ) : !isQueryAnalyzed ? (
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-dashed border-[#D5DCE6] dark:border-[#2E4873] flex items-center justify-between gap-3 text-xs text-[#687386] dark:text-[#B0C0D8]">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                      <span>
                        {foodQuery.trim()
                          ? isEn
                            ? 'Click "Identify" above to analyze nutrition before saving.'
                            : 'Klik tombol "Analisis" di atas untuk mencocokkan database atau AI sebelum menyimpan.'
                          : isEn
                          ? 'Enter any food/drink name and click Identify to calculate nutrition.'
                          : 'Masukkan nama makanan atau minuman secara bebas lalu klik Analisis untuk melihat rincian gizi.'}
                      </span>
                    </div>
                    {foodQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => handleAnalyzeFoodQuery(foodQuery)}
                        disabled={isAiLoading}
                        className="shrink-0 py-1.5 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
                      >
                        {isEn ? 'Identify Now' : 'Analisis Sekarang'}
                      </button>
                    )}
                  </div>
                ) : !hasCompleteNutritionResult ? (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
                    <div className="flex items-start gap-2">
                      <HelpCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        {aiResult?.ambiguityQuestion ||
                          (isEn
                            ? 'Please clarify your food/drink details above or use Manual Entry.'
                            : 'Harap perjelas detail makanan/minuman di atas terlebih dahulu atau gunakan Input Manual.')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualEntryOpen(true);
                        setManualError(null);
                      }}
                      className="shrink-0 py-1.5 px-3 rounded-lg bg-white dark:bg-[#152340] border border-amber-300 dark:border-amber-700 text-xs font-semibold cursor-pointer"
                    >
                      {isEn ? 'Manual Input' : 'Input Manual'}
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Transparent Difference Notice & Preserved Attributes */}
                    {(aiResult?.exactMatchNotFound || formatFoodAttributeBadges(aiResult?.foodAttributes, isEn).length > 0) && (
                      <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#2B436B] space-y-2 text-xs">
                        {aiResult?.exactMatchNotFound && aiResult?.differenceNotice && (
                          <div className="flex items-start gap-2 text-[#475569] dark:text-[#CBD5E1]">
                            <Info className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                            <div className="space-y-1 flex-1">
                              <span className="leading-relaxed block">{aiResult.differenceNotice}</span>
                              {aiResult.dataSource !== 'manual_entry' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsManualEntryOpen(true);
                                    setManualError(null);
                                  }}
                                  className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                                >
                                  {isEn ? 'Have packaging label? Enter manually' : 'Punya label kemasan? Gunakan Input Manual'}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        {formatFoodAttributeBadges(aiResult?.foodAttributes, isEn).length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE]">
                              {isEn ? 'Detected attributes:' : 'Atribut dipertahankan:'}
                            </span>
                            {formatFoodAttributeBadges(aiResult?.foodAttributes, isEn).map((badge, idx) => (
                              <span
                                key={idx}
                                className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA]"
                              >
                                {badge}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="border-y border-[#C8D3E2] dark:border-[#243B61] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#D2DCE9] dark:divide-[#243B61] text-center">
                      <div className="p-3">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{isEn ? 'Calories' : 'Kalori'}</span>
                        <span className="text-base font-bold font-display text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                          {isWaterItem ? 0 : previewNutrition.caloriesKcal} <span className="text-xs font-normal">kkal</span>
                        </span>
                      </div>

                      <div className="p-3">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">Protein</span>
                        <span className="text-base font-bold font-display text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {isWaterItem ? 0 : previewNutrition.proteinG} <span className="text-xs font-normal">g</span>
                        </span>
                      </div>

                      <div className="p-3">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{isEn ? 'Carbs' : 'Karbohidrat'}</span>
                        <span className="text-base font-bold font-display text-amber-600 dark:text-amber-400 tabular-nums">
                          {isWaterItem ? 0 : previewNutrition.carbsG} <span className="text-xs font-normal">g</span>
                        </span>
                      </div>

                      <div className="p-3">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{isEn ? 'Fat' : 'Lemak'}</span>
                        <span className="text-base font-bold font-display text-indigo-600 dark:text-indigo-400 tabular-nums">
                          {isWaterItem ? 0 : previewNutrition.fatG} <span className="text-xs font-normal">g</span>
                        </span>
                      </div>

                      <div className="col-span-2 sm:col-span-1 p-3">
                        <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">{isEn ? 'Fiber' : 'Serat'}</span>
                        <span className="text-base font-bold font-display text-teal-600 dark:text-teal-400 tabular-nums">
                          {isWaterItem ? 0 : previewNutrition.fiberG} <span className="text-xs font-normal">g</span>
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                      {isWaterItem
                        ? isEn
                          ? 'Pure mineral hydration (0 kcal). Ready to log to daily water intake.'
                          : 'Air putih murni (0 kalori, terintegrasi ke target hidrasi harian).'
                        : `${aiResult?.normalizedName ? `${aiResult.normalizedName}: ` : ''}${previewNutrition.estimationNote}`}
                    </p>
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                {!canSaveFood && foodQuery.trim() && (
                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                    {isAiLoading || analysisStatus === 'loading'
                      ? isEn
                        ? 'Analyzing nutritional content... The save button will unlock once complete.'
                        : 'Sedang menganalisis kandungan gizi... Tombol simpan akan aktif setelah analisis selesai.'
                      : analysisStatus === 'error'
                      ? isEn
                        ? 'Analysis failed. Please retry nutrition analysis before saving.'
                        : 'Analisis gizi gagal. Silakan coba analisis kembali sebelum menyimpan.'
                      : !isQueryAnalyzed
                      ? isEn
                        ? 'Run AI nutrition analysis first before saving this food.'
                        : 'Jalankan analisis gizi terlebih dahulu sebelum menyimpan makanan ini.'
                      : !hasValidWeightInput
                      ? isEn
                        ? 'Enter a valid weight or serving amount (> 0) to save.'
                        : 'Masukkan berat (gram) atau takaran yang valid (> 0) untuk menyimpan.'
                      : null}
                  </p>
                )}

                <div className="flex items-center gap-2">
                  {editingItemId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItemId(null);
                        setFoodQuery('');
                        resetAnalysisState();
                        setSelectedExtras([]);
                      }}
                      className="min-h-[44px] py-3 px-4 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F8FAFC] dark:hover:bg-[#152340] transition cursor-pointer"
                    >
                      {isEn ? 'Cancel Edit' : 'Batal Edit'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSaveFood}
                    disabled={!canSaveFood}
                    aria-disabled={!canSaveFood}
                    className="flex-1 min-h-[44px] py-3 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] dark:shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#2563EB] dark:disabled:shadow-none text-white text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSaving || isAiLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>
                      {isSaving
                        ? isEn ? 'Saving...' : 'Menyimpan...'
                        : editingItemId
                        ? isEn ? 'Save Changes' : 'Simpan Perubahan'
                        : isEn
                        ? `Add Food to ${selectedDate === todayStr ? 'Today’s Log' : `Log (${formatFriendlyDate(selectedDate, true)})`}`
                        : `Simpan ke Catatan ${selectedDate === todayStr ? 'Makanan Hari Ini' : `Tanggal ${formatFriendlyDate(selectedDate, false)}`}`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'list' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold font-sans uppercase tracking-wider text-[#687386] dark:text-[#8FA2BE]">
                  {isEn
                    ? `Logged Meals for ${selectedDate === todayStr ? 'Today' : ''} (${formatFriendlyDate(selectedDate, true)})`
                    : `Catatan Makanan untuk ${selectedDate === todayStr ? 'Hari Ini' : ''} (${formatFriendlyDate(selectedDate, false)})`}
                </h3>
                <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {isEn
                    ? `Total: ${dayMealLog.totalCalories} kcal (${dayMealLog.items.length} items)`
                    : `Total: ${dayMealLog.totalCalories} kkal (${dayMealLog.items.length} item)`}
                </span>
              </div>

              {dayMealLog.items.length === 0 ? (
                <div className="py-10 px-4 text-center border-t border-[#C8D3E2] dark:border-[#243B61] space-y-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] mx-auto flex items-center justify-center">
                    <Utensils className="w-5 h-5" />
                  </div>
                  <h4 className="text-base font-semibold text-[#202938] dark:text-[#F8FAFC]">
                    {isEn
                      ? `No meals logged (${formatFriendlyDate(selectedDate, true)})`
                      : `Belum ada catatan (${formatFriendlyDate(selectedDate, false)})`}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setActiveTab('form')}
                    className="mt-2 min-h-[42px] py-2 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] dark:hover:from-[#3B82F6] dark:hover:to-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                  >
                    {isEn ? 'Log Food for This Date' : 'Catat Makanan untuk Tanggal Ini'}
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((mType) => {
                    const itemsInMeal = (dayMealLog?.items || []).filter((item: LoggedFoodItem) => item.mealType === mType);
                    if (itemsInMeal.length === 0) return null;

                    const mealCal = itemsInMeal.reduce((acc: number, curr: LoggedFoodItem) => acc + curr.caloriesKcal, 0);
                    const mealProt = itemsInMeal.reduce((acc: number, curr: LoggedFoodItem) => acc + curr.proteinG, 0);

                    return (
                      <div
                        key={mType}
                        className="pt-4 border-t border-[#C8D3E2] dark:border-[#243B61]"
                      >
                        <div className="pb-2 flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#202938] dark:text-[#F8FAFC]">
                            {isEn ? mealTypeLabels[mType].en : mealTypeLabels[mType].id}
                          </span>
                          <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                            {mealCal} kkal · {mealProt.toFixed(1)}g protein
                          </span>
                        </div>

                        <div className="divide-y divide-[#D2DCE9] dark:divide-[#243B61]">
                          {itemsInMeal.map((item: LoggedFoodItem) => {
                            const isBev = item.itemKind === 'beverage' || item.category === 'beverage' || item.isWaterHydration;
                            const measureLabel = isBev
                              ? `${item.volumeMl || item.weightGrams} ${item.servingUnit === 'scoop' ? 'g (scoop)' : 'ml'}`
                              : `${item.weightGrams}g (${item.weightState === 'raw' ? (isEn ? 'raw' : 'mentah') : isEn ? 'cooked' : 'matang'})`;
                            const methodLabel = !isBev
                              ? COOKING_METHOD_MODIFIERS[item.cookingMethod as CookingMethod]?.labelId.split('(')[0] || item.cookingMethod
                              : undefined;

                            return (
                              <div
                                key={item.id}
                                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-semibold text-[#202938] dark:text-[#F8FAFC]">
                                      {item.name}
                                    </span>
                                    {item.isWaterHydration && (
                                      <span className="text-xs font-medium text-sky-600 dark:text-sky-400">
                                        Hidrasi Murni
                                      </span>
                                    )}
                                    {!item.isWaterHydration && item.dataSource === 'ai_estimation' && (
                                      <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300">
                                        {isEn ? 'AI Estimate' : 'Estimasi AI'}
                                      </span>
                                    )}
                                    {!item.isWaterHydration && item.dataSource === 'external_database' && (
                                      <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300">
                                        {isEn ? 'External DB' : 'Database Eksternal'}
                                      </span>
                                    )}
                                    {!item.isWaterHydration && item.dataSource === 'manual_entry' && (
                                      <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300">
                                        {isEn ? 'Manual' : 'Input Manual'}
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
                                    {isBev ? (isEn ? 'Beverage' : 'Minuman') : (isEn ? 'Food' : 'Makanan')}
                                    {item.brandOrLabel ? ` · ${item.brandOrLabel}` : ''}
                                    {item.productVariant ? ` (${item.productVariant})` : ''}
                                    {formatFoodAttributeBadges(item.foodAttributes, isEn).length > 0
                                      ? ` · ${formatFoodAttributeBadges(item.foodAttributes, isEn).join(', ')}`
                                      : ''}
                                    {` · ${measureLabel}`}
                                    {methodLabel ? ` · ${methodLabel}` : ''}
                                  </p>

                                  <div className="text-xs text-[#687386] dark:text-[#B0C0D8] flex flex-wrap items-center gap-2 tabular-nums">
                                    <strong className="text-[#2563EB] dark:text-[#60A5FA] font-semibold">
                                      {item.caloriesKcal} kkal
                                    </strong>
                                    <span>·</span>
                                    <span>P {item.proteinG}g</span>
                                    <span>·</span>
                                    <span>C {item.carbsG}g</span>
                                    <span>·</span>
                                    <span>F {item.fatG}g</span>
                                    {item.fiberG > 0 && (
                                      <>
                                        <span>·</span>
                                        <span>Serat {item.fiberG}g</span>
                                      </>
                                    )}
                                  </div>

                                  {item.extras && item.extras.length > 0 && (
                                    <p className="text-xs text-amber-700 dark:text-amber-300">
                                      {item.extras.map((ext: FoodExtraIngredient) => `+${ext.name}`).join(' · ')}
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleEditItem(item)}
                                    className="min-h-[38px] min-w-[38px] p-2 rounded-lg border border-[#C8D3E2] dark:border-[#2E4873] text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F8FAFC] dark:hover:bg-[#152340] transition flex items-center justify-center cursor-pointer"
                                    title={isEn ? 'Edit Item' : 'Edit Makanan'}
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteItem(item.id)}
                                    className="min-h-[38px] min-w-[38px] p-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition flex items-center justify-center cursor-pointer"
                                    title={isEn ? 'Delete Item' : 'Hapus Makanan'}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'camera' && (
            <CameraFoodScannerPanel
              user={user}
              selectedDate={selectedDate}
              defaultMealType={mealType}
              targets={targets}
              safetyGuard={safetyGuard}
              isEn={isEn}
              onSavedSuccess={(updatedUser, count, totalCalories) => {
                onUpdateUser(updatedUser);
                setSaveSuccessMsg(
                  isEn
                    ? `Confirmed & saved ${count} item(s) (${totalCalories} kcal) to Meal Tracker`
                    : `${count} komponen (${totalCalories} kkal) berhasil dikonfirmasi & disimpan ke Meal Tracker`
                );
                setTimeout(() => setSaveSuccessMsg(null), 4000);
                setActiveTab('list');
              }}
              onCancelToManual={() => setActiveTab('form')}
            />
          )}

          {activeTab === 'targets' && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] block">
                  {isEn ? 'Calibrated Metabolic Strategy' : 'Strategi Metabolisme & Pembentukan Otot'}
                </span>
                <h4 className="text-base font-bold text-[#202938] dark:text-[#F8FAFC]">
                  {targets.strategyTitle}
                </h4>
                <p className="text-xs sm:text-sm text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                  {targets.balanceNote}
                </p>
              </div>

              {targets.isPaused ? (
                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-1">
                    <span className="font-bold block">
                      {isEn ? 'Targets Paused Pending Profile Confirmation' : 'Target Dijeda Menunggu Konfirmasi Profil'}
                    </span>
                    <p className="leading-relaxed">
                      {targets.safetyPauseReason ||
                        safetyGuard.pauseReason ||
                        (isEn
                          ? 'Please confirm valid age, height, and weight in Edit Profile before calorie targets are generated.'
                          : 'Mohon konfirmasi usia, tinggi, dan berat badan yang valid di Edit Profil sebelum target kalori dihitung.')}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border-y border-[#C8D3E2] dark:border-[#243B61] grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#D2DCE9] dark:divide-[#243B61]">
                  <div className="py-4 sm:pr-4 space-y-1">
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                      {isEn ? 'Target Daily Calories' : 'Target Kalori Harian (TDEE)'}
                      {targets.isProvisional && (
                        <span className="ml-1.5 text-amber-700 dark:text-amber-400 font-semibold">
                          ({isEn ? 'Provisional' : 'Sementara'})
                        </span>
                      )}
                    </span>
                    <span className="text-xl font-bold font-display text-[#202938] dark:text-[#F8FAFC] tabular-nums block">
                      {targets.dailyCalories} kkal / hari
                    </span>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                      {targets.caloricDelta > 0
                        ? `Surplus +${targets.caloricDelta} kkal`
                        : targets.caloricDelta < 0
                        ? `Defisit ${targets.caloricDelta} kkal`
                        : 'Keseimbangan Maintenance'}
                    </span>
                  </div>

                  <div className="py-4 sm:pl-5 space-y-1">
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                      {isEn ? 'Protein Target Ratio' : 'Rasio Protein Per Kg BB'}
                    </span>
                    <span className="text-xl font-bold font-display text-emerald-600 dark:text-emerald-400 tabular-nums block">
                      {targets.proteinGrams}g ({targets.proteinPerKg}g / kg)
                    </span>
                    <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block tabular-nums">
                      {targets.proteinCalories} kkal ({targets.proteinPercentage}% dari total energi)
                    </span>
                  </div>
                </div>
              )}

              {safetyGuard.warnings.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-1 text-xs text-amber-900 dark:text-amber-200">
                  {safetyGuard.warnings.map((w) => (
                    <p key={w.code} className="leading-relaxed">
                      • <strong>{w.title}:</strong> {w.message}
                    </p>
                  ))}
                  {safetyGuard.requiresProfessionalGuidance && safetyGuard.medicalDisclaimer && (
                    <p className="text-xs text-[#687386] dark:text-[#B0C0D8] pt-1 leading-relaxed">
                      {safetyGuard.medicalDisclaimer}
                    </p>
                  )}
                </div>
              )}

              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>
                  {isEn
                    ? 'Meals are saved on your device & synced to your account.'
                    : 'Catatan makanan tersimpan aman & dapat di-backup lewat JSON.'}
                </span>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Full Interactive Calendar Modal Picker */}
      <NutritionCalendarPicker
        isOpen={isCalendarOpen}
        onClose={() => setIsCalendarOpen(false)}
        selectedDate={selectedDate}
        onSelectDate={(newDate) => {
          setSelectedDate(newDate);
          setEditingItemId(null);
        }}
        mealLogs={user.mealLogs || {}}
        language={isEn ? 'en' : 'id'}
        todayDateKey={todayStr}
      />
    </div>
  );
};
