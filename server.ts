import fs from 'fs';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  identifyFoodWithLocalFallback,
  getCachedFoodAnalysis,
  setCachedFoodAnalysis,
  buildFoodAnalysisCacheKey,
  extractQueryProductAttributes,
} from './src/services/nutritionEngine';
import type { FoodIdentificationResult, PhotoFoodRecognitionRawResponse } from './src/types/nutrition';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = http.createServer(app);

function resolvePort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) {
      const parsed = parseInt(args[i + 1], 10);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    } else if (args[i].startsWith('--port=')) {
      const parsed = parseInt(args[i].split('=')[1], 10);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
  }
  if (process.env.DEFAULT_APP_PORT) {
    const parsed = parseInt(process.env.DEFAULT_APP_PORT, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.PORT &&
    process.env.PORT !== process.env.NGINX_PORT
  ) {
    const parsed = parseInt(process.env.PORT, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return 3000;
}

const PORT = resolvePort();
const IS_API_ONLY = process.env.API_ONLY === 'true';

// Trust the first reverse proxy (Netlify Proxy / Cloud Run / Render / Railway) so req.ip reflects the caller
app.set('trust proxy', 1);

function parseAllowedOrigins(raw?: string): Set<string> {
  const allowed = new Set<string>();
  if (!raw) return allowed;
  for (const entry of raw.split(',')) {
    const trimmed = entry.trim().replace(/\/+$/, '');
    if (!trimmed || trimmed === '*') continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        allowed.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return allowed;
}

const ALLOWED_ORIGINS = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);

// Strict CORS whitelist (no wildcard '*' in production) + OPTIONS preflight handler
app.use((req, res, next) => {
  const rawOrigin = req.headers.origin;
  if (typeof rawOrigin !== 'string' || !rawOrigin.trim()) {
    return next();
  }

  let normalizedOrigin = '';
  try {
    normalizedOrigin = new URL(rawOrigin.trim()).origin;
  } catch {
    return res.status(403).json({ error: 'Origin not allowed' });
  }

  res.setHeader('Vary', 'Origin');

  if (!ALLOWED_ORIGINS.has(normalizedOrigin)) {
    if (req.method === 'OPTIONS') {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    return next();
  }

  res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  return next();
});

// Bounded in-memory sliding-window rate limiter to protect Gemini quota on public nutrition endpoints
interface RateLimitBucket {
  timestamps: number[];
}

function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  messageId: string;
  messageEn: string;
}) {
  const buckets = new Map<string, RateLimitBucket>();
  const MAX_BUCKETS = 10000;

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const key = req.ip || req.socket.remoteAddress || 'unknown';

    if (buckets.size >= MAX_BUCKETS && !buckets.has(key)) {
      for (const [bucketKey, bucket] of buckets) {
        const recent = bucket.timestamps.filter((ts) => ts > cutoff);
        if (recent.length === 0) buckets.delete(bucketKey);
        else bucket.timestamps = recent;
      }
      if (buckets.size >= MAX_BUCKETS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) buckets.delete(oldestKey);
      }
    }

    const existing = buckets.get(key);
    const activeTimestamps = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (activeTimestamps.length >= options.maxRequests) {
      const oldestInWindow = activeTimestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      const isEn = req.body?.language === 'en';
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: isEn ? options.messageEn : options.messageId,
      });
    }

    activeTimestamps.push(now);
    buckets.set(key, { timestamps: activeTimestamps });
    return next();
  };
}

const identifyFoodRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  messageId: 'Terlalu banyak permintaan pencarian makanan. Coba lagi sebentar lagi.',
  messageEn: 'Too many food search requests. Please try again shortly.',
});

const analyzePhotoRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
  messageId: 'Terlalu banyak permintaan analisis foto. Coba lagi dalam satu menit.',
  messageEn: 'Too many photo analysis requests. Please try again in a minute.',
});

const defaultJsonParser = express.json();
app.use((req, res, next) => {
  if (req.path === '/api/nutrition/analyze-photo') {
    return next();
  }
  return defaultJsonParser(req, res, next);
});

// Initialize server-side Gemini AI client
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
  try {
    ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    console.error('Failed to initialize GoogleGenAI client:', err);
  }
}

// In-flight request deduplication for uncached AI fallback calls
const SERVER_INFLIGHT_AI_REQUESTS = new Map<string, Promise<FoodIdentificationResult>>();

const VARIANT_SYNONYMS_FOR_EXTERNAL_CHECK: Record<string, string[]> = {
  full_cream: ['full cream', 'fullcream', 'whole milk', 'plain', 'original'],
  mocha: ['mocha', 'moka', 'mocca'],
  chocolate: ['chocolate', 'choco', 'coklat', 'cokelat', 'cocoa'],
  strawberry: ['strawberry', 'stroberi'],
  caramel: ['caramel', 'karamel'],
  taro: ['taro', 'talas', 'ubi ungu'],
  matcha: ['matcha', 'green tea', 'greentea'],
  vanilla: ['vanilla', 'vanila'],
  banana_flavor: ['banana', 'pisang'],
  almond: ['almond', 'badam'],
  low_fat: ['low fat', 'lowfat', 'skim', 'hi cal', 'high calcium'],
  original_plain: ['original', 'plain', 'pure', 'tawar'],
  unsweetened: ['unsweetened', 'tanpa gula', 'no sugar', 'less sugar'],
};

function doesExternalProductPassAttributes(
  productName: string,
  productBrands: string,
  attrs: ReturnType<typeof extractQueryProductAttributes>
): boolean {
  const haystack = `${productName} ${productBrands}`.toLowerCase();
  if (!haystack.trim()) return false;

  if (attrs.brand) {
    const brandTokens = attrs.brand.toLowerCase().split(/\s+/).filter((t) => t.length >= 2);
    const brandMatches = brandTokens.some((tok) => haystack.includes(tok));
    if (!brandMatches) return false;
  }

  for (const variant of attrs.requestedVariants) {
    const cleanVariant = variant.replace(/^custom_/, '').replace(/_/g, ' ');
    const synonyms = VARIANT_SYNONYMS_FOR_EXTERNAL_CHECK[variant] || [cleanVariant];
    const variantMatches = synonyms.some((syn) => haystack.includes(syn));
    if (!variantMatches) return false;
  }

  if (attrs.skinState === 'with_skin' && /\b(skinless|tanpa kulit)\b/i.test(haystack)) {
    return false;
  }
  if (attrs.skinState === 'skinless' && /\b(with skin|skin-on|dengan kulit)\b/i.test(haystack)) {
    return false;
  }
  if (attrs.proteinCut === 'chicken_thigh' && /\b(breast|dada)\b/i.test(haystack)) {
    return false;
  }
  if (attrs.proteinCut === 'chicken_breast' && /\b(thigh|paha|wing|sayap)\b/i.test(haystack)) {
    return false;
  }

  return true;
}

async function searchExternalNutritionDatabase(params: {
  query: string;
  language: 'id' | 'en';
  attrs: ReturnType<typeof extractQueryProductAttributes>;
  localFallbackInfo?: FoodIdentificationResult;
}): Promise<FoodIdentificationResult | null> {
  const { query, language, attrs, localFallbackInfo } = params;
  const isEn = language === 'en';

  // Only query Open Food Facts for packaged commercial products or barcodes
  if (!attrs.isPackagedProductQuery && !attrs.barcode) {
    return null;
  }

  try {
    const headers = {
      'User-Agent': 'STARTSET-NutritionEngine/1.0 (+https://startset.app)',
      Accept: 'application/json',
    };

    let candidates: Array<{
      product_name?: string;
      brands?: string;
      code?: string;
      serving_quantity?: number;
      nutriments?: Record<string, any>;
    }> = [];

    if (attrs.barcode) {
      const resp = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(attrs.barcode)}.json?fields=product_name,brands,nutriments,serving_size,serving_quantity,code`,
        { headers, signal: AbortSignal.timeout(2200) }
      );
      if (resp.ok) {
        const data: any = await resp.json();
        if (data?.status === 1 && data?.product) {
          candidates = [data.product];
        }
      }
    } else {
      const searchTerms = attrs.brand
        ? `${attrs.brand} ${attrs.requestedVariants.map((v) => v.replace(/^custom_/, '').replace(/_/g, ' ')).join(' ')}`.trim() || query
        : query;
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
        searchTerms
      )}&search_simple=1&action=process&json=1&page_size=6&fields=product_name,brands,nutriments,serving_size,serving_quantity,code`;
      const resp = await fetch(url, { headers, signal: AbortSignal.timeout(2200) });
      if (resp.ok) {
        const data: any = await resp.json();
        if (Array.isArray(data?.products)) {
          candidates = data.products;
        }
      }
    }

    for (const prod of candidates) {
      const prodName = String(prod.product_name || '').trim();
      const prodBrands = String(prod.brands || '').trim();
      const nut = prod.nutriments || {};

      const kcalRaw =
        nut['energy-kcal_100g'] ??
        nut['energy-kcal'] ??
        (typeof nut['energy_100g'] === 'number' ? nut['energy_100g'] / 4.184 : undefined);
      const proteinRaw = nut['proteins_100g'] ?? nut['proteins'];
      const carbsRaw = nut['carbohydrates_100g'] ?? nut['carbohydrates'];
      const fatRaw = nut['fat_100g'] ?? nut['fat'];
      const fiberRaw = nut['fiber_100g'] ?? nut['fiber'] ?? 0;

      if (
        typeof kcalRaw !== 'number' ||
        !Number.isFinite(kcalRaw) ||
        kcalRaw < 0 ||
        typeof proteinRaw !== 'number' ||
        !Number.isFinite(proteinRaw) ||
        typeof carbsRaw !== 'number' ||
        !Number.isFinite(carbsRaw) ||
        typeof fatRaw !== 'number' ||
        !Number.isFinite(fatRaw)
      ) {
        continue;
      }

      if (!doesExternalProductPassAttributes(prodName, prodBrands, attrs)) {
        continue;
      }

      const isBev = Boolean(
        attrs.isBeverageOrPackagedContext || localFallbackInfo?.itemKind === 'beverage'
      );
      const sourceLabel = isEn
        ? 'External Database (Open Food Facts)'
        : 'Database Eksternal (Open Food Facts)';

      return {
        normalizedName: prodName || query,
        originalQuery: query,
        itemKind: isBev ? 'beverage' : 'food',
        detectedBrand: prodBrands || attrs.brand || undefined,
        detectedVariant:
          localFallbackInfo?.detectedVariant ||
          attrs.requestedVariants[0]?.replace(/^custom_/, '').replace(/_/g, ' '),
        detectedBarcode: prod.code || attrs.barcode,
        detectedWeightGrams: attrs.detectedWeightGrams || Number(prod.serving_quantity) || undefined,
        detectedVolumeMl: attrs.detectedVolumeMl,
        detectedServingUnit: attrs.detectedServingUnit,
        hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
        category: isBev ? 'beverage' : 'mixed_food',
        cookingMethod: isBev ? 'mentah' : localFallbackInfo?.cookingMethod || 'kukus',
        weightState: isBev ? 'raw' : localFallbackInfo?.weightState || 'cooked',
        detectedExtras: localFallbackInfo?.detectedExtras || [],
        foodAttributes: localFallbackInfo?.foodAttributes,
        isAmbiguous: false,
        confidence: 'medium',
        matchingConfidenceScore: 84,
        matchTier: 3,
        searchStage: 'external_database',
        externalDatabaseName: 'Open Food Facts',
        dataSource: 'external_database',
        sourceLabel,
        requiresAiFallback: false,
        specificProductNotFound: false,
        exactMatchNotFound: localFallbackInfo?.exactMatchNotFound ?? true,
        differenceNotice: localFallbackInfo?.differenceNotice,
        referencePer100g: {
          caloriesKcal: Math.round(kcalRaw),
          proteinG: parseFloat(Number(proteinRaw).toFixed(1)),
          carbsG: parseFloat(Number(carbsRaw).toFixed(1)),
          fatG: parseFloat(Number(fatRaw).toFixed(1)),
          fiberG: parseFloat(Number(fiberRaw || 0).toFixed(1)),
        },
        explanation: isEn
          ? `Found verified product "${prodName}" via Open Food Facts external nutrition database.`
          : `Ditemukan data produk "${prodName}" dari database nutrisi eksternal (Open Food Facts).`,
        cacheHit: false,
      };
    }

    return null;
  } catch (err) {
    console.warn('Open Food Facts lookup skipped/failed:', (err as any)?.message || err);
    return null;
  }
}

async function runGeminiFoodIdentification(params: {
  query: string;
  language: 'id' | 'en';
  weightGrams?: number;
  weightState?: string;
  cookingMethod?: string;
  extras?: Array<{ id?: string; name?: string; amountGrams?: number }>;
  brandOrLabel?: string;
  itemKind?: 'food' | 'beverage';
  localFallbackInfo?: FoodIdentificationResult;
}): Promise<FoodIdentificationResult> {
  if (!ai) {
    throw new Error(
      params.language === 'en'
        ? 'AI nutrition estimator is currently unavailable. Please use manual nutrition input.'
        : 'Layanan estimasi AI sedang tidak tersedia. Gunakan Input Manual label kemasan.'
    );
  }

  const {
    query,
    language,
    weightGrams,
    weightState,
    cookingMethod,
    extras,
    brandOrLabel,
    itemKind,
    localFallbackInfo,
  } = params;
  const isEn = language === 'en';
  const attrs = extractQueryProductAttributes(query, brandOrLabel, itemKind);

  const structuredAttributeContext = [
    `Original query: "${query}"`,
    attrs.proteinCut ? `Cut/part: ${attrs.proteinCut}` : null,
    attrs.skinState !== 'unspecified' ? `Skin state: ${attrs.skinState}` : null,
    attrs.boneState !== 'unspecified' ? `Bone state: ${attrs.boneState}` : null,
    attrs.eggPart !== 'unspecified' ? `Egg part: ${attrs.eggPart}` : null,
    attrs.brand || brandOrLabel ? `Brand: ${attrs.brand || brandOrLabel}` : null,
    attrs.requestedVariants.length > 0 ? `Requested variants: ${attrs.requestedVariants.join(', ')}` : null,
    attrs.negativeModifiers.length > 0
      ? `NEGATIVE MODIFIERS (MUST EXCLUDE): ${attrs.negativeModifiers.join(', ')}`
      : null,
    weightGrams ? `User target weight: ${weightGrams}g` : null,
    weightState ? `Weight state preference: ${weightState}` : null,
    cookingMethod ? `Cooking method preference: ${cookingMethod}` : null,
    extras && extras.length > 0
      ? `Already selected extras in form (do NOT bake these again into base referencePer100g): ${extras
          .map((e) => `${e.name || e.id} (${e.amountGrams || 0}g)`)
          .join(', ')}`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const systemInstruction = `You are a certified sports nutritionist and packaged-product nutrition parser for STARTSET.
User input (${isEn ? 'English' : 'Indonesian'}):
${structuredAttributeContext}

CRITICAL ACCURACY & IDENTITY PRESERVATION RULES:
1. NEVER strip, alter, or downgrade the user's food identity or attributes!
   - If the user asks for "Dada ayam dengan kulit", normalizedName MUST preserve "dengan kulit" / "with skin" and referencePer100g MUST reflect chicken breast WITH SKIN (not skinless).
   - If the user asks for "Paha ayam dengan kulit", NEVER estimate or name it as chicken breast.
   - If the user asks for "Telur putih saja", NEVER include egg yolk calories or fat.
   - If the user asks for "Ultra Milk rasa Taro" or another flavored drink, NEVER return "Ultra Milk Full Cream" numbers.
2. Composite / accompaniment foods (e.g., "Roti gandum dengan selai kacang", "Nasi goreng telur"):
   - Estimate realistic composite nutrition per 100g for the whole dish combining all stated components.
3. Negative modifiers ("tanpa kecap", "tanpa minyak", "without sugar"):
   - Strictly exclude excluded ingredients from carbs/fat/calories and DO NOT put them inside detectedExtras.
4. Weight state & cooking method:
   - Estimate referencePer100g consistent with the specified weightState (${weightState || 'cooked'}) and cookingMethod (${cookingMethod || 'kukus'}) for the base food (do NOT double-count form extras already selected by the user).
5. Stage 5 Clarification:
   - ONLY if the query is genuinely meaningless/impossible to estimate even approximately (e.g., "makanan", "lauk", "minuman", "asdf"), set isAmbiguous = true, provide ONE short most-important ambiguityQuestion and 2-4 clarificationOptions, and leave referencePer100g omitted.
   - For any recognizable dish, cut + modifier, or product (even unlisted in local DB), set isAmbiguous = false and provide complete finite referencePer100g (caloriesKcal, proteinG, carbsG, fatG, fiberG).`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze & estimate exact nutrition per 100g/100ml preserving all attributes for: "${query}"`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          normalizedName: { type: Type.STRING },
          itemKind: { type: Type.STRING },
          detectedFoodKey: { type: Type.STRING },
          detectedBrand: { type: Type.STRING },
          detectedVariant: { type: Type.STRING },
          detectedServingUnit: { type: Type.STRING },
          detectedWeightGrams: { type: Type.NUMBER },
          category: { type: Type.STRING },
          cookingMethod: { type: Type.STRING },
          weightState: { type: Type.STRING },
          detectedExtras: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                extraId: { type: Type.STRING },
                name: { type: Type.STRING },
                type: { type: Type.STRING },
                amountGrams: { type: Type.NUMBER },
                caloriesKcal: { type: Type.NUMBER },
                proteinG: { type: Type.NUMBER },
                carbsG: { type: Type.NUMBER },
                fatG: { type: Type.NUMBER },
                fiberG: { type: Type.NUMBER },
              },
              required: ['id', 'name', 'type', 'amountGrams', 'caloriesKcal', 'proteinG', 'carbsG', 'fatG'],
            },
          },
          isAmbiguous: { type: Type.BOOLEAN },
          ambiguityQuestion: { type: Type.STRING },
          clarificationOptions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          confidence: { type: Type.STRING },
          referencePer100g: {
            type: Type.OBJECT,
            properties: {
              caloriesKcal: { type: Type.NUMBER },
              proteinG: { type: Type.NUMBER },
              carbsG: { type: Type.NUMBER },
              fatG: { type: Type.NUMBER },
              fiberG: { type: Type.NUMBER },
            },
            required: ['caloriesKcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'],
          },
          explanation: { type: Type.STRING },
        },
        required: [
          'normalizedName',
          'itemKind',
          'cookingMethod',
          'weightState',
          'detectedExtras',
          'isAmbiguous',
          'confidence',
          'explanation',
        ],
      },
    },
  });

  if (!response.text) {
    throw new Error('Empty AI nutrition response');
  }

  const parsed = JSON.parse(response.text.trim()) as FoodIdentificationResult;
  const confScore =
    parsed.confidence === 'high' ? 78 : parsed.confidence === 'medium' ? 62 : 45;

  // Enforce negative modifiers on detectedExtras returned by Gemini
  const negList = attrs.negativeModifiers;
  const filteredExtras = (Array.isArray(parsed.detectedExtras) ? parsed.detectedExtras : []).filter((ext) => {
    const extHay = `${ext.id || ''} ${ext.extraId || ''} ${ext.name || ''}`.toLowerCase();
    return !negList.some((neg) => extHay.includes(neg) || (neg.includes('kecap') && extHay.includes('soy')));
  });

  // Ensure normalizedName never accidentally drops "dengan kulit" / skinless if user explicitly asked for it
  let safeNormalizedName = parsed.normalizedName?.trim() || query;
  if (
    attrs.skinState === 'with_skin' &&
    !/\b(dengan kulit|berkulit|kulit|with skin|skin[\s-]on)\b/i.test(safeNormalizedName)
  ) {
    safeNormalizedName = isEn ? `${safeNormalizedName} (With Skin)` : `${safeNormalizedName} (dengan Kulit)`;
  }

  // Never allow Gemini to overwrite detectedFoodKey to a wrong primary DB entry when attributes conflicted
  const safeDetectedFoodKey = localFallbackInfo?.exactMatchNotFound
    ? undefined
    : parsed.detectedFoodKey || undefined;

  const isStage5Clarification = Boolean(parsed.isAmbiguous && !parsed.referencePer100g);

  const normalizedResult: FoodIdentificationResult = {
    ...parsed,
    normalizedName: safeNormalizedName,
    originalQuery: query,
    detectedFoodKey: safeDetectedFoodKey,
    itemKind:
      parsed.itemKind === 'beverage'
        ? 'beverage'
        : itemKind || (attrs.isBeverageOrPackagedContext ? 'beverage' : 'food'),
    detectedBrand: parsed.detectedBrand || attrs.brand || brandOrLabel || undefined,
    detectedVariant:
      parsed.detectedVariant ||
      attrs.requestedVariants[0]?.replace(/^custom_/, '').replace(/_/g, ' '),
    detectedWeightGrams: attrs.hasExplicitWeightInQuery
      ? attrs.detectedWeightGrams
      : parsed.detectedWeightGrams || weightGrams,
    detectedVolumeMl: attrs.hasExplicitWeightInQuery ? attrs.detectedVolumeMl : undefined,
    hasExplicitWeightInQuery: attrs.hasExplicitWeightInQuery,
    detectedExtras: filteredExtras,
    foodAttributes: localFallbackInfo?.foodAttributes || {
      cut: attrs.proteinCut,
      skinState: attrs.skinState,
      boneState: attrs.boneState,
      eggPart: attrs.eggPart,
      brand: attrs.brand || brandOrLabel,
      variant: attrs.requestedVariants[0],
      cookingMethod: parsed.cookingMethod,
      weightState: parsed.weightState,
      negativeModifiers: negList.length > 0 ? negList : undefined,
    },
    isAmbiguous: Boolean(parsed.isAmbiguous),
    dataSource: 'ai_estimation',
    matchTier: 4,
    searchStage: isStage5Clarification ? 'user_clarification' : 'ai_estimation',
    matchingConfidenceScore: isStage5Clarification ? 25 : confScore,
    sourceLabel: isEn ? 'AI Estimation' : 'Estimasi AI',
    requiresAiFallback: false,
    specificProductNotFound: false,
    exactMatchNotFound: localFallbackInfo?.exactMatchNotFound ?? true,
    differenceNotice: localFallbackInfo?.differenceNotice,
    candidateOptions: localFallbackInfo?.candidateOptions,
    cacheHit: false,
  };

  return normalizedResult;
}

app.get('/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.status(200).json({
    status: 'ok',
    mode: IS_API_ONLY ? 'api_only' : 'fullstack',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/server-time', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const nowMs = Date.now();
  res.json({
    serverNowMs: nowMs,
    serverNowIso: new Date(nowMs).toISOString(),
  });
});

/**
 * POST /api/nutrition/identify-food
 * 5-Stage Smart Nutrition Search:
 * Stage 1: Exact Match -> Stage 2: Semantic Search -> Stage 3: External DB (Open Food Facts) -> Stage 4: AI Estimation -> Stage 5: Clarification
 */
app.post('/api/nutrition/identify-food', identifyFoodRateLimiter, async (req, res) => {
  try {
    const {
      query,
      language = 'id',
      weightGrams,
      weightState,
      cookingMethod,
      extras,
      brandOrLabel,
      itemKind,
      forceAi = false,
    } = req.body;

    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Query makanan tidak boleh kosong' });
    }

    const trimmedQuery = query.trim();
    const lang: 'id' | 'en' = language === 'en' ? 'en' : 'id';
    const attrs = extractQueryProductAttributes(trimmedQuery, brandOrLabel, itemKind);

    const serverCacheKeyExtra = `${weightState || ''}|${cookingMethod || ''}`;
    const cached = getCachedFoodAnalysis({
      query: trimmedQuery,
      brandOrLabel,
      itemKind,
      language: lang,
    });
    if (cached && (!forceAi || cached.dataSource === 'ai_estimation')) {
      return res.json({
        success: true,
        source: 'cache',
        result: cached,
      });
    }

    // Stage 1 & Stage 2: Database-First + Semantic Search (with strict attribute separation)
    const localResult = identifyFoodWithLocalFallback(trimmedQuery, lang, {
      brandOrLabel,
      itemKindHint: itemKind,
    });

    if (!forceAi && !localResult.requiresAiFallback) {
      return res.json({
        success: true,
        source: localResult.cacheHit ? 'cache' : 'verified_database',
        result: localResult,
      });
    }

    // Stage 3: External Nutrition Database Search (Open Food Facts for packaged/commercial items)
    if (!forceAi && (attrs.isPackagedProductQuery || attrs.barcode)) {
      const externalResult = await searchExternalNutritionDatabase({
        query: trimmedQuery,
        language: lang,
        attrs,
        localFallbackInfo: localResult,
      });

      if (externalResult) {
        setCachedFoodAnalysis(
          {
            query: trimmedQuery,
            brandOrLabel,
            itemKind: itemKind || externalResult.itemKind,
            language: lang,
          },
          externalResult
        );
        return res.json({
          success: true,
          source: 'external_database',
          result: externalResult,
        });
      }
    }

    // Stage 4 & Stage 5: Attribute-Aware Gemini AI Estimation (or Clarification) with in-flight deduplication
    const inflightKey =
      buildFoodAnalysisCacheKey({
        query: trimmedQuery,
        brandOrLabel,
        itemKind,
        language: lang,
      }) + `|${serverCacheKeyExtra}` + (forceAi ? '|forceAi' : '');

    let aiPromise = SERVER_INFLIGHT_AI_REQUESTS.get(inflightKey);
    if (!aiPromise) {
      aiPromise = runGeminiFoodIdentification({
        query: trimmedQuery,
        language: lang,
        weightGrams: typeof weightGrams === 'number' ? weightGrams : undefined,
        weightState: typeof weightState === 'string' ? weightState : undefined,
        cookingMethod: typeof cookingMethod === 'string' ? cookingMethod : undefined,
        extras: Array.isArray(extras) ? extras : undefined,
        brandOrLabel,
        itemKind,
        localFallbackInfo: localResult,
      }).finally(() => {
        SERVER_INFLIGHT_AI_REQUESTS.delete(inflightKey);
      });
      SERVER_INFLIGHT_AI_REQUESTS.set(inflightKey, aiPromise);
    }

    const aiResult = await aiPromise;
    if (!aiResult.isAmbiguous && aiResult.referencePer100g) {
      setCachedFoodAnalysis(
        {
          query: trimmedQuery,
          brandOrLabel,
          itemKind: itemKind || aiResult.itemKind,
          language: lang,
        },
        aiResult
      );
    }

    return res.json({
      success: true,
      source: aiResult.isAmbiguous ? 'clarification' : 'gemini_ai',
      result: aiResult,
    });
  } catch (error: any) {
    console.error('Error in /api/nutrition/identify-food:', error);
    const isEn = req.body?.language === 'en';
    res.status(503).json({
      success: false,
      code: 'AI_UNAVAILABLE',
      error:
        error?.message ||
        (isEn
          ? 'Could not estimate nutrition with AI right now. Try again or use Manual Label Entry.'
          : 'Estimasi AI sedang gagal atau tidak tersedia. Coba lagi atau gunakan Input Manual Label Kemasan.'),
    });
  }
});

const ALLOWED_PHOTO_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTO_BINARY_BYTES = 4 * 1024 * 1024; // 4 MB strict limit

const DEFAULT_VISION_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_VISION_FALLBACK_MODELS = ['gemini-3.1-flash-lite-preview', 'gemini-4-hydrogen'];
const DEFAULT_VISION_TIMEOUT_MS = 25000;

function getVisionModelChain(): {
  primaryModel: string;
  models: string[];
  timeoutMs: number;
} {
  const primaryModel =
    (process.env.GEMINI_VISION_PRIMARY_MODEL || '').trim() || DEFAULT_VISION_PRIMARY_MODEL;
  const fallbackRaw = (process.env.GEMINI_VISION_FALLBACK_MODELS || '').trim();
  const fallbacks = fallbackRaw
    ? fallbackRaw
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
    : DEFAULT_VISION_FALLBACK_MODELS;
  const models = Array.from(new Set([primaryModel, ...fallbacks]));
  const parsedTimeout = parseInt(process.env.GEMINI_VISION_TIMEOUT_MS || '', 10);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 3000 && parsedTimeout <= 120000
      ? parsedTimeout
      : DEFAULT_VISION_TIMEOUT_MS;
  return { primaryModel, models, timeoutMs };
}

function classifyVisionUpstreamError(err: any): {
  httpStatus: number;
  code: 'INVALID_REQUEST' | 'QUOTA_EXCEEDED' | 'VISION_TIMEOUT' | 'VISION_UPSTREAM_ERROR';
  recoverableWithFallback: boolean;
  summary: string;
} {
  const msg = String(err?.message || err || '');
  const status = Number(err?.status || err?.code || 0);
  const lower = msg.toLowerCase();

  if (
    status === 400 ||
    lower.includes('invalid_argument') ||
    lower.includes('unable to process input image')
  ) {
    return {
      httpStatus: 400,
      code: 'INVALID_REQUEST',
      recoverableWithFallback: false,
      summary: msg || 'Invalid image payload or request arguments',
    };
  }

  if (
    status === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota')
  ) {
    return {
      httpStatus: 429,
      code: 'QUOTA_EXCEEDED',
      recoverableWithFallback: true,
      summary: msg || 'Gemini Vision quota exhausted',
    };
  }

  if (
    status === 504 ||
    lower.includes('vision_timeout') ||
    lower.includes('deadline_exceeded') ||
    lower.includes('timed out')
  ) {
    return {
      httpStatus: 504,
      code: 'VISION_TIMEOUT',
      recoverableWithFallback: true,
      summary: msg || 'Gemini Vision request timed out',
    };
  }

  return {
    httpStatus: 503,
    code: 'VISION_UPSTREAM_ERROR',
    recoverableWithFallback: true,
    summary: msg || 'Upstream Vision error',
  };
}

/**
 * POST /api/nutrition/analyze-photo
 * Ephemeral meal photo recognition via server-side Gemini Vision.
 * STRICT PRIVACY POLICY:
 * - Zero disk writes, zero Firebase/cloud image storage, zero in-memory caching of photos.
 * - Image buffer/base64 is dereferenced immediately once the AI text response returns.
 */
app.post('/api/nutrition/analyze-photo', express.json({ limit: '6mb' }), analyzePhotoRateLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  let cleanBase64 = '';

  try {
    const body = req.body || {};
    const lang: 'id' | 'en' = body.language === 'en' ? 'en' : 'id';
    const isEn = lang === 'en';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const rawImageInput = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';

    if (!ALLOWED_PHOTO_MIME_TYPES.has(rawMime)) {
      return res.status(400).json({
        success: false,
        code: 'UNSUPPORTED_IMAGE_TYPE',
        error: isEn
          ? 'Unsupported image format. Please use JPEG, PNG, or WEBP.'
          : 'Format gambar tidak didukung. Gunakan foto JPEG, PNG, atau WEBP.',
      });
    }

    if (!rawImageInput) {
      return res.status(400).json({
        success: false,
        code: 'EMPTY_IMAGE',
        error: isEn
          ? 'No photo data received. Please capture or upload a meal photo.'
          : 'Data foto kosong. Silakan ambil atau unggah foto makanan terlebih dahulu.',
      });
    }

    const base64Match = rawImageInput.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/s);
    cleanBase64 = (base64Match ? base64Match[1] : rawImageInput).replace(/\s+/g, '');

    if (!/^[A-Za-z0-9+/]+=*$/.test(cleanBase64) || cleanBase64.length < 32) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_IMAGE_ENCODING',
        error: isEn
          ? 'Invalid image payload encoding.'
          : 'Format encoding gambar tidak valid.',
      });
    }

    const estimatedBinaryBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (estimatedBinaryBytes > MAX_PHOTO_BINARY_BYTES) {
      return res.status(413).json({
        success: false,
        code: 'IMAGE_TOO_LARGE',
        error: isEn
          ? 'Photo size exceeds the 4 MB limit after compression. Please retake or select a smaller photo.'
          : 'Ukuran foto melebihi batas maksimum 4 MB. Ambil ulang atau pilih foto dengan ukuran lebih kecil.',
      });
    }

    if (!ai) {
      return res.status(503).json({
        success: false,
        code: 'AI_VISION_UNAVAILABLE',
        error: isEn
          ? 'AI Vision service is currently unavailable. You can still log food manually.'
          : 'Layanan AI Vision sedang tidak tersedia. Anda tetap dapat mencatat makanan secara manual.',
      });
    }

    const ctx = typeof body.dietaryContext === 'object' && body.dietaryContext !== null ? body.dietaryContext : {};
    const countryNameRaw =
      typeof body.countryOfOrigin === 'string' && body.countryOfOrigin.trim()
        ? body.countryOfOrigin.trim()
        : typeof ctx.countryName === 'string' && ctx.countryName.trim()
        ? ctx.countryName.trim()
        : '';
    const countryName = countryNameRaw || 'International / General';
    const halalPriority = body.halalPriority !== undefined ? body.halalPriority !== false : ctx.halalPriority !== false;
    const dietaryPreference =
      typeof body.dietaryPreference === 'string'
        ? body.dietaryPreference
        : typeof ctx.dietaryPreference === 'string'
        ? ctx.dietaryPreference
        : 'all';
    const rawAllergies = Array.isArray(body.foodAllergies) ? body.foodAllergies : ctx.foodAllergies;
    const foodAllergies = Array.isArray(rawAllergies)
      ? rawAllergies.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 12)
      : [];
    const rawDislikes = Array.isArray(body.dislikedFoods) ? body.dislikedFoods : ctx.dislikedFoods;
    const dislikedFoods = Array.isArray(rawDislikes)
      ? rawDislikes.filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 12)
      : [];

    const systemInstruction = `You are a clinical sports nutritionist & visual plate analyzer for STARTSET.
Your job is to inspect a meal photo and return structured, honest, multi-component nutritional identification in ${isEn ? 'English' : 'Indonesian'}.

CRITICAL ACCURACY & MULTI-COMPONENT RULES:
1. MULTI-COMPONENT DECOMPOSITION: If the plate or frame contains multiple distinct items (e.g., white rice + grilled chicken + sauteed water spinach + sambal + iced tea), you MUST list EACH visible component separately in the "components" array! NEVER merge a full plate or two distinct foods into one vague entry:
   - Separate Tahu (e.g., "Tahu Goreng") and Tempe (e.g., "Tempe Goreng") into two separate components whenever both appear on the plate — NEVER combine them into "Tahu dan Tempe Goreng".
   - Separate distinct side vegetables/pickles (e.g., "Selada / Lalapan" vs "Acar Timun") when visually distinct.
   - Specify exact preparation for eggs ("Telur Rebus", "Telur Dadar", "Telur Mata Sapi"), tofu ("Tahu Putih Kukus" vs "Tahu Goreng" vs "Tahu Bakso Goreng"), and sambal ("Sambal Ulek" condiment vs "Sambal Goreng Ati Ampela" / "Sambal Goreng Kentang" dish).
   - Even for mixed dishes like fried rice or ramen, list key visible toppings/proteins separately.
2. BE HONEST ABOUT IMAGE QUALITY & UNCERTAINTY:
   - If the photo is very blurry / out of focus -> set recognitionStatus = "blurry" and include a clear explanation in imageQualityIssues.
   - If lighting is too dark or heavily overexposed to see components clearly -> set recognitionStatus = "poor_lighting" and include a clear explanation in imageQualityIssues.
   - If the photo shows non-food objects (furniture, document, face, blank wall, scenery) -> set recognitionStatus = "non_food" and return components = [].
   - If food is too obscured/unrecognizable -> set recognitionStatus = "unrecognized" and return components = [].
   - If components are visible but portion depth, bowl size, or hidden cooking oils make gram/ml estimation uncertain -> set recognitionStatus = "uncertain_portion" (or "recognized" with portionConfidence = "low" on uncertain items) and explain clearly in portionUncertaintyReason so users verify/adjust grams.
3. PORTION SCOPE & FRAME COVERAGE:
   - Set portionScope = "communal_platter" if the photo shows a large shared platter, rice cooker pot, catering tray, or family-style feast rather than 1 individual plate.
   - Set portionScope = "buffet_container" if showing a buffet/warteg/Padang display tray.
   - Set portionScope = "single_serving" for standard individual plates, bowls, or drinks.
   - Estimate estimatedFrameCoveragePct (integer 1-100) representing how much of the photo area the food occupies.
4. WEIGHT STATE & HIDDEN OILS (ANTI DOUBLE-COUNTING):
   - Set weightState = "raw" if visually uncooked/dry ingredients (e.g. raw meat, dry uncooked rice/oats, raw sprouts/fresh salad greens), else "cooked".
   - Set isPreparedNutritionIncluded = true whenever your referencePer100g ALREADY reflects cooking oil, coconut milk (santan), batter, glaze, or sauces absorbed in preparation (e.g. nasi goreng, kerupuk, rendang, bawang goreng, kremesan, tumis sayur, bumbu kacang, ayam goreng, opor). Set isPreparedNutritionIncluded = false ONLY when referencePer100g reflects plain un-oiled raw/steamed base food!
5. NEVER CLAIM VISUAL ESTIMATES ARE EXACT: Portion weights (grams/ml) from a 2D photo are always visual estimates based on standard plates (~24-26cm), bowls, spoons, cups.
6. NUTRITION REFERENCING: Provide realistic nutrition per 100g (or 100ml for beverages) matching standard TKPI / Kemenkes / USDA values (calories, protein, carbs, fat, fiber). Ensure caloriesKcal is physically consistent with (proteinG*4 + carbsG*4 + fatG*9).
7. DIETARY & CULTURAL CONTEXT:
   - User country/cuisine background: ${countryName} (recognize local dishes & cooking styles appropriately without assuming everything is Western).
   - Halal priority: ${halalPriority ? 'ENABLED (flag pork/lard/ham/bacon/mirin/wine/alcohol as non_halal_warning; flag unclear meat sauces/broths/sausages as verify_source)' : 'Standard'}.
   - Dietary preference: ${dietaryPreference}.
   - Known allergies to flag in suspectedAllergens if present/likely (allowed enum values only: dairy, egg, fish, shellfish, peanut, tree_nut, soy, gluten, sesame): ${foodAllergies.length > 0 ? foodAllergies.join(', ') : 'None specified'}.
   - Disliked foods (note in coachingFeedback if visible, do not pretend they are absent): ${dislikedFoods.length > 0 ? dislikedFoods.join(', ') : 'None specified'}.
8. Do NOT invent unsupported medical claims.`;

    const userPrompt = isEn
      ? 'Analyze this meal photo carefully. Check image quality, portionScope (single_serving vs communal_platter/buffet_container), estimatedFrameCoveragePct, separate every distinct plate component (main protein, carbs/staple, vegetables, sauces/toppings, beverages), specify weightState and isPreparedNutritionIncluded accurately, estimate grams/ml and confidence, and flag hidden oils, allergens, or halal notes.'
      : 'Analisis foto makanan ini dengan teliti. Periksa kualitas gambar, tentukan portionScope (single_serving vs communal_platter/buffet_container) dan estimatedFrameCoveragePct, pisahkan setiap komponen piring (karbohidrat, protein utama, sayur, saus/topping, minuman), tentukan weightState (raw/cooked) serta isPreparedNutritionIncluded dengan tepat, estimasikan porsi gram/ml beserta confidence, dan tandai minyak tersembunyi, alergen, atau catatan verifikasi halal.';

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        recognitionStatus: {
          type: Type.STRING,
          enum: ['recognized', 'uncertain_portion', 'blurry', 'poor_lighting', 'unrecognized', 'non_food'],
        },
        dishSummary: { type: Type.STRING },
        dishSummaryEn: { type: Type.STRING },
        isMultiComponent: { type: Type.BOOLEAN },
        portionScope: {
          type: Type.STRING,
          enum: ['single_serving', 'communal_platter', 'buffet_container'],
        },
        estimatedFrameCoveragePct: { type: Type.NUMBER },
        imageQualityIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
        overallConfidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
        portionUncertaintyReason: { type: Type.STRING },
        coachingFeedback: { type: Type.STRING },
        components: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              nameEn: { type: Type.STRING },
              role: {
                type: Type.STRING,
                enum: ['main', 'side', 'sauce_topping', 'beverage'],
              },
              category: {
                type: Type.STRING,
                enum: ['protein', 'carbohydrate', 'healthy_fat', 'vegetable_fiber', 'beverage', 'mixed_food'],
              },
              cookingMethod: {
                type: Type.STRING,
                enum: ['rebus', 'kukus', 'panggang', 'bakar', 'goreng', 'goreng_tepung', 'goreng_mentega', 'tumis', 'mentah', 'other'],
              },
              weightState: {
                type: Type.STRING,
                enum: ['cooked', 'raw'],
              },
              isPreparedNutritionIncluded: { type: Type.BOOLEAN },
              estimatedAmount: { type: Type.NUMBER },
              unit: { type: Type.STRING, enum: ['g', 'ml'] },
              portionNote: { type: Type.STRING },
              portionConfidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              suspectedAllergens: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                  enum: ['dairy', 'egg', 'fish', 'shellfish', 'peanut', 'tree_nut', 'soy', 'gluten', 'sesame'],
                },
              },
              halalAlert: { type: Type.STRING, enum: ['clear', 'verify_source', 'non_halal_warning'] },
              halalReason: { type: Type.STRING },
              referencePer100g: {
                type: Type.OBJECT,
                properties: {
                  caloriesKcal: { type: Type.NUMBER },
                  proteinG: { type: Type.NUMBER },
                  carbsG: { type: Type.NUMBER },
                  fatG: { type: Type.NUMBER },
                  fiberG: { type: Type.NUMBER },
                },
                required: ['caloriesKcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'],
              },
            },
            required: [
              'name',
              'role',
              'category',
              'estimatedAmount',
              'unit',
              'cookingMethod',
              'weightState',
              'isPreparedNutritionIncluded',
              'portionConfidence',
              'halalAlert',
              'referencePer100g',
            ],
          },
        },
      },
      required: [
        'recognitionStatus',
        'dishSummary',
        'isMultiComponent',
        'portionScope',
        'imageQualityIssues',
        'overallConfidence',
        'components',
      ],
    };

    const { models, timeoutMs } = getVisionModelChain();
    let usedModel = '';
    let rawText = '';
    const attemptLogs: Array<{
      model: string;
      status: number;
      code: string;
      message: string;
    }> = [];

    for (const modelName of models) {
      try {
        const configPayload: Record<string, any> = {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        };
        if (modelName.startsWith('gemini-4-')) {
          configPayload.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }

        const apiCall = ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType: rawMime, data: cleanBase64 } },
                { text: userPrompt },
              ],
            },
          ],
          config: configPayload,
        });

        let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          timeoutHandle = setTimeout(() => {
            reject(new Error(`VISION_TIMEOUT after ${timeoutMs}ms on ${modelName}`));
          }, timeoutMs);
        });

        const response = await Promise.race([apiCall, timeoutPromise]).finally(() => {
          if (timeoutHandle) clearTimeout(timeoutHandle);
        });

        const candidateText = (response.text || '').trim();
        if (!candidateText) {
          throw new Error(`Empty Vision AI response from ${modelName}`);
        }

        // Validate JSON early so malformed output can trigger fallback safely
        JSON.parse(candidateText);
        rawText = candidateText;
        usedModel = modelName;
        break;
      } catch (attemptErr: any) {
        const classified = classifyVisionUpstreamError(attemptErr);
        attemptLogs.push({
          model: modelName,
          status: classified.httpStatus,
          code: classified.code,
          message: classified.summary,
        });
        console.warn(
          `[Vision Analyze] model=${modelName} status=${classified.httpStatus} code=${classified.code}: ${classified.summary}`
        );
        if (!classified.recoverableWithFallback) {
          return res.status(400).json({
            success: false,
            code: classified.code,
            error: isEn
              ? 'Could not process the submitted image format. Please choose a valid meal photo.'
              : 'Gambar yang dikirim tidak dapat diproses. Silakan pilih foto makanan yang valid.',
          });
        }
      }
    }

    // Drop base64 buffer reference immediately once Vision API attempts conclude
    cleanBase64 = '';

    if (!rawText || !usedModel) {
      const hasQuota = attemptLogs.some((a) => a.code === 'QUOTA_EXCEEDED');
      const allTimeout = attemptLogs.length > 0 && attemptLogs.every((a) => a.code === 'VISION_TIMEOUT');
      const finalStatus = hasQuota ? 429 : allTimeout ? 504 : 503;
      const finalCode = hasQuota ? 'QUOTA_EXCEEDED' : allTimeout ? 'VISION_TIMEOUT' : 'VISION_UPSTREAM_ERROR';

      return res.status(finalStatus).json({
        success: false,
        code: finalCode,
        attemptedModels: attemptLogs.map((a) => ({ model: a.model, status: a.status, code: a.code })),
        error: hasQuota
          ? isEn
            ? 'AI Vision quota has been exhausted across available models. Check your Gemini API billing/quota in Settings > Secrets, or log food manually.'
            : 'Kuota AI Vision sedang habis pada model yang tersedia. Periksa kuota/billing Gemini API di Settings > Secrets, atau catat makanan secara manual.'
          : allTimeout
          ? isEn
            ? 'AI Vision analysis timed out. Please try again with a clearer photo or log food manually.'
            : 'Waktu analisis foto AI habis (timeout). Silakan coba lagi atau catat makanan secara manual.'
          : isEn
          ? 'Could not analyze the meal photo right now. Please retake a clearer photo or add components manually.'
          : 'Analisis foto makanan gagal diproses saat ini. Coba ambil foto lebih jelas atau catat komponen secara manual.',
      });
    }

    const parsed = JSON.parse(rawText) as Partial<PhotoFoodRecognitionRawResponse>;
    const validStatuses = new Set(['recognized', 'uncertain_portion', 'blurry', 'poor_lighting', 'unrecognized', 'non_food']);
    const normalizedStatus = validStatuses.has(String(parsed.recognitionStatus))
      ? (parsed.recognitionStatus as PhotoFoodRecognitionRawResponse['recognitionStatus'])
      : 'uncertain_portion';

    const validPortionScopes = new Set(['single_serving', 'communal_platter', 'buffet_container']);
    const normalizedPortionScope = validPortionScopes.has(String(parsed.portionScope))
      ? (parsed.portionScope as PhotoFoodRecognitionRawResponse['portionScope'])
      : 'single_serving';

    const rawCoverage = Number(parsed.estimatedFrameCoveragePct);
    const estimatedFrameCoveragePct =
      Number.isFinite(rawCoverage) && rawCoverage > 0
        ? Math.max(1, Math.min(100, Math.round(rawCoverage)))
        : undefined;

    const validAllergens = new Set(['dairy', 'egg', 'fish', 'shellfish', 'peanut', 'tree_nut', 'soy', 'gluten', 'sesame']);
    const validCooking = new Set(['rebus', 'kukus', 'panggang', 'bakar', 'goreng', 'goreng_tepung', 'goreng_mentega', 'tumis', 'mentah', 'other']);
    const validCategories = new Set(['protein', 'carbohydrate', 'healthy_fat', 'vegetable_fiber', 'beverage', 'mixed_food']);
    const validRoles = new Set(['main', 'side', 'sauce_topping', 'beverage']);

    const rawComponents = Array.isArray(parsed.components) ? parsed.components : [];
    const sanitizedComponents = rawComponents
      .filter((c) => c && typeof c.name === 'string' && c.name.trim().length > 0)
      .slice(0, 15)
      .map((c) => {
        const unit = c.unit === 'ml' || c.category === 'beverage' ? 'ml' : 'g';
        const amount = Math.max(5, Math.min(3000, Math.round(Number(c.estimatedAmount) || 100)));
        const p100 = c.referencePer100g || { caloriesKcal: 120, proteinG: 5, carbsG: 15, fatG: 4, fiberG: 1 };
        const proteinG = Math.max(0, Number((Number(p100.proteinG) || 0).toFixed(1)));
        const carbsG = Math.max(0, Number((Number(p100.carbsG) || 0).toFixed(1)));
        const fatG = Math.max(0, Number((Number(p100.fatG) || 0).toFixed(1)));
        const fiberG = Math.max(0, Number((Number(p100.fiberG) || 0).toFixed(1)));
        const macroCal = Math.round(proteinG * 4 + carbsG * 4 + fatG * 9);
        const reportedCal = Math.max(0, Math.round(Number(p100.caloriesKcal) || macroCal));
        const caloriesKcal =
          macroCal > 0 && Math.abs(reportedCal - macroCal) > Math.max(10, Math.round(macroCal * 0.15))
            ? macroCal
            : reportedCal;

        return {
          name: String(c.name).trim(),
          nameEn: typeof c.nameEn === 'string' ? c.nameEn.trim() : undefined,
          role: (validRoles.has(String(c.role)) ? c.role : unit === 'ml' ? 'beverage' : 'main') as PhotoFoodRecognitionRawResponse['components'][number]['role'],
          category: (validCategories.has(String(c.category)) ? c.category : unit === 'ml' ? 'beverage' : 'mixed_food') as PhotoFoodRecognitionRawResponse['components'][number]['category'],
          cookingMethod: (validCooking.has(String(c.cookingMethod))
            ? c.cookingMethod
            : unit === 'ml'
            ? 'mentah'
            : 'kukus') as PhotoFoodRecognitionRawResponse['components'][number]['cookingMethod'],
          weightState: (c.weightState === 'raw' ? 'raw' : 'cooked') as 'raw' | 'cooked',
          isPreparedNutritionIncluded: Boolean(c.isPreparedNutritionIncluded),
          estimatedAmount: amount,
          unit: unit as 'g' | 'ml',
          portionNote: typeof c.portionNote === 'string' ? c.portionNote.trim() : undefined,
          portionConfidence: (['high', 'medium', 'low'].includes(String(c.portionConfidence))
            ? c.portionConfidence
            : 'medium') as 'high' | 'medium' | 'low',
          suspectedAllergens: Array.isArray(c.suspectedAllergens)
            ? c.suspectedAllergens.filter((a): a is any => validAllergens.has(String(a)))
            : [],
          halalAlert: (['clear', 'verify_source', 'non_halal_warning'].includes(String(c.halalAlert))
            ? c.halalAlert
            : 'clear') as 'clear' | 'verify_source' | 'non_halal_warning',
          halalReason: typeof c.halalReason === 'string' ? c.halalReason.trim() : undefined,
          referencePer100g: {
            caloriesKcal,
            proteinG,
            carbsG,
            fatG,
            fiberG,
          },
        };
      });

    const finalComponents =
      normalizedStatus === 'non_food' || normalizedStatus === 'unrecognized'
        ? []
        : sanitizedComponents;

    const normalizedPayload: PhotoFoodRecognitionRawResponse = {
      recognitionStatus: normalizedStatus,
      dishSummary:
        typeof parsed.dishSummary === 'string' && parsed.dishSummary.trim()
          ? parsed.dishSummary.trim()
          : isEn
          ? 'Meal photo analysis'
          : 'Hasil analisis foto makanan',
      dishSummaryEn: typeof parsed.dishSummaryEn === 'string' ? parsed.dishSummaryEn.trim() : undefined,
      isMultiComponent: finalComponents.length > 1 || Boolean(parsed.isMultiComponent),
      portionScope: normalizedPortionScope,
      estimatedFrameCoveragePct,
      imageQualityIssues: Array.isArray(parsed.imageQualityIssues)
        ? parsed.imageQualityIssues.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [],
      overallConfidence: (['high', 'medium', 'low'].includes(String(parsed.overallConfidence))
        ? parsed.overallConfidence
        : finalComponents.length > 0
        ? 'medium'
        : 'low') as 'high' | 'medium' | 'low',
      portionUncertaintyReason:
        typeof parsed.portionUncertaintyReason === 'string' ? parsed.portionUncertaintyReason.trim() : undefined,
      coachingFeedback:
        typeof parsed.coachingFeedback === 'string' ? parsed.coachingFeedback.trim() : undefined,
      components: finalComponents,
    };

    return res.json({
      success: true,
      model: usedModel,
      fallbackUsed: usedModel !== models[0],
      retentionPolicy: 'ephemeral_ram_only_zero_storage',
      result: normalizedPayload,
    });
  } catch (error: any) {
    const isEn = req.body?.language === 'en';
    console.error('Error in /api/nutrition/analyze-photo:', error?.message || 'Vision error');
    return res.status(503).json({
      success: false,
      code: 'PHOTO_ANALYSIS_FAILED',
      error: isEn
        ? 'Could not analyze the meal photo right now. Please retake a clearer photo or add components manually.'
        : 'Analisis foto makanan gagal diproses saat ini. Coba ambil foto lebih jelas atau catat komponen secara manual.',
    });
  } finally {
    cleanBase64 = '';
  }
});

// Setup API-only mode, static dist files in full-stack production, or Vite middleware in dev
async function startServer() {
  if (IS_API_ONLY) {
    app.use((_req, res) => {
      res.status(404).json({ error: 'Not found' });
    });

    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`STARTSET API-Only Server running on http://0.0.0.0:${PORT}`);
    });
    return;
  }

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.resolve(distDir, 'index.html');
  const useStaticDist = process.env.NODE_ENV === 'production' && fs.existsSync(distIndexHtml);

  if (useStaticDist) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexHtml);
    });
  } else {
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: isHmrDisabled ? false : { server: httpServer },
          ws: isHmrDisabled ? false : undefined,
        },
        appType: 'spa',
      })
    );

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
      process.exit(1);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        if (isHmrDisabled && req.method === 'GET' && req.path === '/@vite/client') {
          const transformed = await vite.transformRequest('/@vite/client');
          if (transformed?.code) {
            const safeClientCode = transformed.code.replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled via DISABLE_HMR=true */'
            );
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            return res.status(200).send(safeClientCode);
          }
        }
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`STARTSET Fullstack Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
