import { useSyncExternalStore } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { CAPABILITY_BY_ID, WARMUP_MOBILITY_BY_ID } from '../data/capabilitiesRegistry';
import {
  ExerciseVisualImageReference,
  ExerciseVisualLookupInput,
  getExerciseImageReference,
} from '../data/exerciseVisualRegistry';
import {
  resolveCapabilityMapping,
  resolveWarmupMobilityMapping,
} from './capabilitySyncService';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  saveUserProfileToFirestoreStrict,
  storage,
} from './firebase';
import { StorageService } from './storageService';

export type ExerciseIllustrationMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
export type ExerciseIllustrationStatus = 'active' | 'hidden';
export type ExerciseIllustrationUploadStage =
  | 'idle'
  | 'optimizing'
  | 'uploading'
  | 'saving_metadata';

export interface ExerciseIllustrationRecord {
  exerciseId: string;
  exerciseName: string;
  status: ExerciseIllustrationStatus;
  imageUrl?: string;
  storagePath?: string;
  mimeType?: ExerciseIllustrationMimeType;
  fileSizeBytes?: number;
  updatedAt: string;
  updatedByUid: string;
}

export const MAX_EXERCISE_ILLUSTRATION_BYTES = 5 * 1024 * 1024; // 5 MB (matches firebase-blueprint.json & firestore.rules)
export const MAX_ILLUSTRATION_DIMENSION_PX = 1280;
export const OPTIMIZE_SKIP_SIZE_THRESHOLD_BYTES = 220 * 1024; // Skip re-encoding crisp files already <= 220 KB and within max dimensions
export const UPLOAD_STALL_TIMEOUT_MS = 18000;
export const FIRESTORE_OP_TIMEOUT_MS = 10000;

export const ALLOWED_EXERCISE_ILLUSTRATION_MIME_TYPES: readonly ExerciseIllustrationMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];
export const ALLOWED_EXERCISE_ILLUSTRATION_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

const EXERCISE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const HTTPS_URL_PATTERN = /^https:\/\/.*$/;
const LOCAL_CACHE_PREFIX = 'startset_custom_illustrations_v1_';

export interface FileLikeInput {
  name: string;
  type: string;
  size: number;
  arrayBuffer?: () => Promise<ArrayBufferLike>;
}

export interface FileValidationResult {
  valid: boolean;
  mimeType?: ExerciseIllustrationMimeType;
  extension?: string;
  error?: string;
}

export interface OptimizedIllustrationResult {
  file: FileLikeInput;
  originalSizeBytes: number;
  optimizedSizeBytes: number;
  width?: number;
  height?: number;
  wasCompressed: boolean;
  mimeType: ExerciseIllustrationMimeType;
  extension: string;
}

export function formatIllustrationFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

export function normalizeImageMimeType(rawType?: string, fileName?: string): ExerciseIllustrationMimeType | null {
  const loweredType = (rawType || '').trim().toLowerCase();
  if (loweredType === 'image/jpeg' || loweredType === 'image/jpg') return 'image/jpeg';
  if (loweredType === 'image/png') return 'image/png';
  if (loweredType === 'image/webp') return 'image/webp';

  const ext = (fileName || '').split('.').pop()?.trim().toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return null;
}

export function extensionForMimeType(mimeType: ExerciseIllustrationMimeType): 'jpg' | 'png' | 'webp' {
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'image/webp') return 'webp';
  return 'png';
}

export function verifyImageMagicBytes(bytes: Uint8Array, expectedMime: ExerciseIllustrationMimeType): boolean {
  if (bytes.length < 12) return false;
  if (expectedMime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (expectedMime === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (expectedMime === 'image/webp') {
    // RIFF....WEBP
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export function validateExerciseImageFileSync(
  file: FileLikeInput | null | undefined,
  lang: 'id' | 'en' = 'id'
): FileValidationResult {
  if (!file) {
    return {
      valid: false,
      error: lang === 'en' ? 'Please choose an image file first.' : 'Silakan pilih file gambar terlebih dahulu.',
    };
  }

  const ext = (file.name || '').split('.').pop()?.trim().toLowerCase() || '';
  const hasAllowedExtension = ALLOWED_EXERCISE_ILLUSTRATION_EXTENSIONS.includes(ext as any);
  const normalizedMime = normalizeImageMimeType(file.type, file.name);

  if (!hasAllowedExtension || !normalizedMime) {
    return {
      valid: false,
      error:
        lang === 'en'
          ? 'Unsupported file format. Please upload JPG, JPEG, PNG, or WEBP.'
          : 'Format gambar tidak didukung. Gunakan format JPG, JPEG, PNG, atau WEBP.',
    };
  }

  if (file.type && file.type.trim().toLowerCase() !== '' && normalizeImageMimeType(file.type) === null) {
    return {
      valid: false,
      error:
        lang === 'en'
          ? 'Invalid image MIME type. Please upload JPG, JPEG, PNG, or WEBP.'
          : 'Tipe file gambar tidak valid. Gunakan format JPG, JPEG, PNG, atau WEBP.',
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: lang === 'en' ? 'Selected image file is empty.' : 'File gambar kosong atau rusak.',
    };
  }

  if (file.size > MAX_EXERCISE_ILLUSTRATION_BYTES) {
    return {
      valid: false,
      error:
        lang === 'en'
          ? 'Image size exceeds the 5 MB limit. Please pick a file up to 5 MB.'
          : 'Ukuran gambar melebihi batas maksimal 5 MB. Pilih gambar maksimal 5 MB.',
    };
  }

  return {
    valid: true,
    mimeType: normalizedMime,
    extension: ext === 'jpg' ? 'jpg' : normalizedMime === 'image/jpeg' ? 'jpg' : ext,
  };
}

export async function validateExerciseImageFile(
  file: FileLikeInput | null | undefined,
  lang: 'id' | 'en' = 'id'
): Promise<FileValidationResult> {
  const syncResult = validateExerciseImageFileSync(file, lang);
  if (!syncResult.valid || !syncResult.mimeType || !file) {
    return syncResult;
  }

  if (typeof file.arrayBuffer === 'function') {
    try {
      const buffer = await file.arrayBuffer();
      const header = new Uint8Array(buffer.slice(0, 16));
      if (!verifyImageMagicBytes(header, syncResult.mimeType)) {
        return {
          valid: false,
          error:
            lang === 'en'
              ? 'File content does not match a valid JPG, PNG, or WEBP image.'
              : 'Isi file bukan gambar JPG, PNG, atau WEBP yang valid.',
        };
      }
    } catch {
      return {
        valid: false,
        error:
          lang === 'en'
            ? 'Could not read the selected image file.'
            : 'Gagal membaca file gambar yang dipilih.',
      };
    }
  }

  return syncResult;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_ILLUSTRATION_DIMENSION_PX
): { width: number; height: number; wasResized: boolean } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: maxDimension, height: maxDimension, wasResized: false };
  }
  const longestSide = Math.max(width, height);
  if (longestSide <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height), wasResized: false };
  }
  const scale = maxDimension / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    wasResized: true,
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: ExerciseIllustrationMimeType,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function detectCanvasAlphaTransparency(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): boolean {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    // Sample every 12th pixel for near-instant check without sacrificing transparency detection
    for (let i = 3; i < data.length; i += 48) {
      if (data[i] < 250) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

async function decodeBrowserImageSource(
  blob: Blob
): Promise<{
  width: number;
  height: number;
  drawTo: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      width: bitmap.width,
      height: bitmap.height,
      drawTo: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => {
        try {
          bitmap.close();
        } catch {
          // ignore
        }
      },
    };
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        drawTo: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image in browser'));
    };
    img.src = objectUrl;
  });
}

/**
 * Optimizes an exercise illustration client-side prior to Firebase Storage upload:
 * - Preserves aspect ratio (caps longest side at 1280px with high-quality resampling)
 * - Keeps anatomical line/muscle detail sharp (0.88–0.90 quality)
 * - Preserves PNG alpha transparency via crisp WebP/PNG encoding
 * - Never enlarges already small, crisp images
 */
export async function optimizeExerciseIllustrationImage(
  file: FileLikeInput,
  lang: 'id' | 'en' = 'id',
  options?: {
    maxDimensionPx?: number;
    skipThresholdBytes?: number;
  }
): Promise<OptimizedIllustrationResult> {
  const validation = await validateExerciseImageFile(file, lang);
  if (!validation.valid || !validation.mimeType || !validation.extension) {
    throw new Error(validation.error || 'File gambar tidak valid.');
  }

  const maxDim = options?.maxDimensionPx ?? MAX_ILLUSTRATION_DIMENSION_PX;
  const skipThreshold = options?.skipThresholdBytes ?? OPTIMIZE_SKIP_SIZE_THRESHOLD_BYTES;

  const passthrough: OptimizedIllustrationResult = {
    file,
    originalSizeBytes: file.size,
    optimizedSizeBytes: file.size,
    wasCompressed: false,
    mimeType: validation.mimeType,
    extension: validation.extension,
  };

  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof Blob === 'undefined' ||
    !(file instanceof Blob)
  ) {
    return passthrough;
  }

  let decoded: Awaited<ReturnType<typeof decodeBrowserImageSource>> | null = null;
  try {
    decoded = await decodeBrowserImageSource(file);
    const scaled = computeScaledDimensions(decoded.width, decoded.height, maxDim);

    if (!scaled.wasResized && file.size <= skipThreshold) {
      return {
        ...passthrough,
        width: decoded.width,
        height: decoded.height,
      };
    }

    const canvas = document.createElement('canvas');
    canvas.width = scaled.width;
    canvas.height = scaled.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        ...passthrough,
        width: decoded.width,
        height: decoded.height,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    decoded.drawTo(ctx, scaled.width, scaled.height);

    const hasAlpha =
      validation.mimeType !== 'image/jpeg' &&
      detectCanvasAlphaTransparency(ctx, scaled.width, scaled.height);

    // Choose optimal output encoding preserving clarity and transparency
    const candidateFormats: Array<{ mime: ExerciseIllustrationMimeType; quality?: number }> = [];
    if (hasAlpha) {
      candidateFormats.push({ mime: 'image/webp', quality: 0.9 });
      candidateFormats.push({ mime: 'image/png' });
    } else if (validation.mimeType === 'image/jpeg') {
      candidateFormats.push({ mime: 'image/jpeg', quality: 0.87 });
    } else {
      candidateFormats.push({ mime: 'image/webp', quality: 0.88 });
      candidateFormats.push({ mime: 'image/jpeg', quality: 0.88 });
    }

    let bestBlob: Blob | null = null;
    let bestMime: ExerciseIllustrationMimeType = validation.mimeType;

    for (const candidate of candidateFormats) {
      if (candidate.mime === 'image/jpeg' && !hasAlpha && validation.mimeType !== 'image/jpeg') {
        // Fill crisp white canvas behind opaque non-JPEG images before JPEG encoding
        const whiteCanvas = document.createElement('canvas');
        whiteCanvas.width = scaled.width;
        whiteCanvas.height = scaled.height;
        const wctx = whiteCanvas.getContext('2d');
        if (wctx) {
          wctx.fillStyle = '#FFFFFF';
          wctx.fillRect(0, 0, scaled.width, scaled.height);
          wctx.imageSmoothingEnabled = true;
          wctx.imageSmoothingQuality = 'high';
          decoded.drawTo(wctx, scaled.width, scaled.height);
          const blob = await canvasToBlob(whiteCanvas, 'image/jpeg', candidate.quality);
          if (blob && blob.type === 'image/jpeg') {
            bestBlob = blob;
            bestMime = 'image/jpeg';
            break;
          }
        }
      } else {
        const blob = await canvasToBlob(canvas, candidate.mime, candidate.quality);
        if (blob && blob.type === candidate.mime && blob.size > 0) {
          bestBlob = blob;
          bestMime = candidate.mime;
          break;
        }
      }
    }

    if (!bestBlob || bestBlob.size <= 0) {
      return {
        ...passthrough,
        width: decoded.width,
        height: decoded.height,
      };
    }

    const savedEnough = bestBlob.size < file.size * 0.92;
    const mustAdoptResize = scaled.wasResized && bestBlob.size <= file.size;

    if (!savedEnough && !mustAdoptResize) {
      return {
        ...passthrough,
        width: decoded.width,
        height: decoded.height,
      };
    }

    const nextExt = extensionForMimeType(bestMime);
    const baseName = (file.name || 'illustration').replace(/\.[^/.]+$/, '') || 'illustration';
    const optimizedFileName = `${baseName}.${nextExt}`;
    const optimizedFile =
      typeof File !== 'undefined'
        ? new File([bestBlob], optimizedFileName, { type: bestMime })
        : Object.assign(bestBlob, { name: optimizedFileName });

    const optimizedValidation = await validateExerciseImageFile(optimizedFile, lang);
    if (!optimizedValidation.valid) {
      return {
        ...passthrough,
        width: decoded.width,
        height: decoded.height,
      };
    }

    return {
      file: optimizedFile,
      originalSizeBytes: file.size,
      optimizedSizeBytes: optimizedFile.size,
      width: scaled.width,
      height: scaled.height,
      wasCompressed: optimizedFile.size < file.size || scaled.wasResized,
      mimeType: bestMime,
      extension: nextExt,
    };
  } catch (err) {
    console.warn('Image optimization skipped; falling back to validated original:', err);
    return passthrough;
  } finally {
    decoded?.cleanup();
  }
}

export function isValidHttpsImageUrl(url?: string | null): url is string {
  return Boolean(
    typeof url === 'string' &&
      url.length >= 10 &&
      url.length <= 2048 &&
      HTTPS_URL_PATTERN.test(url)
  );
}

export function isValidCanonicalExerciseId(id?: string | null): id is string {
  return Boolean(typeof id === 'string' && EXERCISE_ID_PATTERN.test(id));
}

/**
 * Resolves any exercise reference (Capability Registry, Menu Latihan, Workout Player,
 * Progressive Overload) strictly to its canonical exercise ID so illustrations never
 * cross-contaminate sibling variations (e.g. dumbbell_biceps_curl vs barbell_ez_biceps_curl).
 */
export function resolveCanonicalExerciseIdForIllustration(
  exercise?: ExerciseVisualLookupInput | null
): string | null {
  if (!exercise) return null;

  const directCandidates = [
    exercise.capabilityExerciseId,
    exercise.canonicalId,
    exercise.exerciseId,
    exercise.id,
  ];

  for (const raw of directCandidates) {
    const clean = (raw || '').trim();
    if (!clean) continue;
    if (CAPABILITY_BY_ID[clean]) return clean;
    if (WARMUP_MOBILITY_BY_ID[clean]) return clean;
  }

  const mapped = resolveCapabilityMapping({
    exerciseId: exercise.exerciseId || exercise.id,
    exerciseName: exercise.name || exercise.exerciseName,
    equipment: exercise.equipment,
    capabilityExerciseId: exercise.capabilityExerciseId || exercise.canonicalId,
  });
  if (mapped?.capabilityExerciseId) {
    return mapped.capabilityExerciseId;
  }

  const warmupMapped = resolveWarmupMobilityMapping({
    exerciseId: exercise.exerciseId || exercise.id,
    exerciseName: exercise.name || exercise.exerciseName,
  });
  if (warmupMapped?.id) {
    return warmupMapped.id;
  }

  return null;
}

export function sanitizeStorageFileName(fileName: string, ext: string): string {
  const base = (fileName || 'illustration')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const safeBase = base || 'exercise_image';
  return `${safeBase}.${ext}`;
}

function getCacheStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

function readCachedIllustrationsForUser(userId: string): Record<string, ExerciseIllustrationRecord> {
  const ls = getCacheStorage();
  if (!ls || !userId) return {};
  try {
    const raw = ls.getItem(`${LOCAL_CACHE_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const valid: Record<string, ExerciseIllustrationRecord> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const rec = v as ExerciseIllustrationRecord;
      if (
        rec &&
        isValidCanonicalExerciseId(k) &&
        rec.exerciseId === k &&
        rec.updatedByUid === userId &&
        (rec.status === 'hidden' || (rec.status === 'active' && isValidHttpsImageUrl(rec.imageUrl)))
      ) {
        valid[k] = rec;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function writeCachedIllustrationsForUser(
  userId: string,
  map: Record<string, ExerciseIllustrationRecord>
): void {
  const ls = getCacheStorage();
  if (!ls || !userId) return;
  try {
    ls.setItem(`${LOCAL_CACHE_PREFIX}${userId}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota warnings
  }
}

// -----------------------------------------------------------------------------
// Reactive In-Memory Store (Synchronized with Firestore per authenticated user)
// -----------------------------------------------------------------------------

interface CustomIllustrationsSnapshot {
  userId: string | null;
  records: Record<string, ExerciseIllustrationRecord>;
  isLoading: boolean;
}

let storeSnapshot: CustomIllustrationsSnapshot = {
  userId: null,
  records: {},
  isLoading: false,
};

const storeListeners = new Set<() => void>();

function emitStoreChange(): void {
  for (const listener of storeListeners) {
    listener();
  }
}

export function subscribeCustomIllustrationStore(listener: () => void): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

export function getCustomIllustrationSnapshot(): CustomIllustrationsSnapshot {
  return storeSnapshot;
}

export function setCustomIllustrationsState(
  userId: string | null,
  records: Record<string, ExerciseIllustrationRecord>,
  options?: { isLoading?: boolean; persistLocalCache?: boolean }
): void {
  storeSnapshot = {
    userId,
    records: { ...records },
    isLoading: options?.isLoading ?? false,
  };
  if (userId && options?.persistLocalCache !== false) {
    writeCachedIllustrationsForUser(userId, storeSnapshot.records);
  }
  emitStoreChange();
}

export function upsertCustomIllustrationInStore(
  userId: string,
  record: ExerciseIllustrationRecord
): void {
  if (storeSnapshot.userId && storeSnapshot.userId !== userId) return;
  const next = {
    ...storeSnapshot.records,
    [record.exerciseId]: record,
  };
  setCustomIllustrationsState(userId, next);
}

export function removeCustomIllustrationFromStore(userId: string, exerciseId: string): void {
  if (storeSnapshot.userId && storeSnapshot.userId !== userId) return;
  const next = { ...storeSnapshot.records };
  delete next[exerciseId];
  setCustomIllustrationsState(userId, next);
}

export function clearCustomIllustrationsState(): void {
  storeSnapshot = {
    userId: null,
    records: {},
    isLoading: false,
  };
  emitStoreChange();
}

export function useCustomExerciseIllustrations(): CustomIllustrationsSnapshot {
  return useSyncExternalStore(
    subscribeCustomIllustrationStore,
    getCustomIllustrationSnapshot,
    getCustomIllustrationSnapshot
  );
}

/**
 * Resolves the effective image reference to render in UI components:
 * 1. Custom active illustration uploaded by user for exact canonical exerciseId
 * 2. Explicit 'hidden' override if user deleted an illustration (returns null -> placeholder)
 * 3. Static built-in illustration from exerciseVisualRegistry
 */
export function resolveEffectiveExerciseImageReference(
  exercise?: ExerciseVisualLookupInput | null,
  customRecords: Record<string, ExerciseIllustrationRecord> = storeSnapshot.records
): (ExerciseVisualImageReference & { isCustom: boolean; customRecord?: ExerciseIllustrationRecord }) | null {
  if (!exercise) return null;

  const canonicalId = resolveCanonicalExerciseIdForIllustration(exercise);
  const customRecord = canonicalId ? customRecords[canonicalId] : undefined;

  if (customRecord) {
    if (customRecord.status === 'hidden') {
      return null;
    }
    if (customRecord.status === 'active' && isValidHttpsImageUrl(customRecord.imageUrl)) {
      const capabilityDef = canonicalId ? CAPABILITY_BY_ID[canonicalId] || WARMUP_MOBILITY_BY_ID[canonicalId] : undefined;
      const staticRef = getExerciseImageReference(exercise);
      const displayName =
        exercise.name ||
        exercise.exerciseName ||
        customRecord.exerciseName ||
        capabilityDef?.name ||
        staticRef?.captionTitle ||
        'Exercise';
      return {
        imageUrl: customRecord.imageUrl,
        imageAlt: `Ilustrasi gerakan ${displayName}`,
        captionTitle: capabilityDef?.name || customRecord.exerciseName || displayName,
        subtitle:
          staticRef?.subtitle ||
          capabilityDef?.targetMuscleGroup ||
          exercise.targetMuscle ||
          'Ilustrasi Gerakan Kustom',
        isCustom: true,
        customRecord,
      };
    }
  }

  const staticRef = getExerciseImageReference(exercise);
  if (!staticRef) return null;
  return {
    ...staticRef,
    isCustom: false,
  };
}

// -----------------------------------------------------------------------------
// Diagnostics, Timeout Guards, & Friendly Storage Error Mapping
// -----------------------------------------------------------------------------

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err: any = new Error(`${label} timed out after ${timeoutMs}ms`);
      err.code = 'storage/timeout';
      reject(err);
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function probeFirebaseStorageBucketStatus(
  bucketName?: string | null
): Promise<'exists' | 'bucket_not_found' | 'unreachable'> {
  if (!bucketName || typeof fetch !== 'function') return 'unreachable';
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 4500) : undefined;
  try {
    const res = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucketName)}/o`,
      {
        method: 'GET',
        signal: controller?.signal,
      }
    );
    if (res.status === 404) {
      return 'bucket_not_found';
    }
    return 'exists';
  } catch {
    return 'unreachable';
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function mapStorageUploadError(
  error: any,
  lang: 'id' | 'en' = 'id',
  bucketName?: string | null
): Error {
  const code = String(error?.code || '').toLowerCase();
  const rawMessage = String(error?.message || '');
  const bucketLabel = bucketName ? ` (${bucketName})` : '';

  if (code === 'storage/bucket-not-found' || /bucket.*not.*exist|not_found/i.test(rawMessage)) {
    return new Error(
      lang === 'en'
        ? `Firebase Storage bucket${bucketLabel} is not enabled in this Firebase project yet. Activate Storage and Storage Rules in Firebase Console, then tap Try Again.`
        : `Bucket Firebase Storage${bucketLabel} belum aktif pada project Firebase ini. Aktifkan layanan Storage dan atur Storage Rules di Firebase Console, lalu tekan Coba Lagi.`
    );
  }

  if (code === 'storage/unauthorized') {
    return new Error(
      lang === 'en'
        ? 'Upload blocked by Firebase Storage Rules (permission denied). Verify rules allow authenticated owners to write to exercise_illustrations/{userId}/...'
        : 'Upload ditolak oleh Firebase Storage Rules (izin tidak mencukupi). Pastikan Storage Rules mengizinkan pemilik akun menulis ke folder exercise_illustrations/{userId}/.'
    );
  }

  if (code === 'storage/unauthenticated') {
    return new Error(
      lang === 'en'
        ? 'Your authentication session expired. Please sign in again and retry.'
        : 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali lalu coba lagi.'
    );
  }

  if (code === 'storage/quota-exceeded') {
    return new Error(
      lang === 'en'
        ? 'Firebase Storage quota has been exceeded for this project.'
        : 'Kuota penyimpanan Firebase Storage telah penuh atau melebihi batas.'
    );
  }

  if (code === 'storage/retry-limit-exceeded' || code === 'storage/timeout') {
    return new Error(
      lang === 'en'
        ? 'Upload stalled or timed out due to network/CORS or Storage server unavailability. Check your connection and Firebase Storage status, then tap Try Again.'
        : 'Proses upload terhenti atau kehabisan waktu karena koneksi tidak stabil atau server Firebase Storage tidak merespons. Periksa koneksi Anda lalu tekan Coba Lagi.'
    );
  }

  if (code === 'storage/canceled') {
    return new Error(
      lang === 'en'
        ? 'Upload was canceled before completion. Tap Try Again to restart.'
        : 'Upload dibatalkan sebelum selesai. Tekan Coba Lagi untuk mengulang.'
    );
  }

  if (/permission-denied/i.test(rawMessage)) {
    return new Error(
      lang === 'en'
        ? 'Firestore permission denied while saving illustration metadata.'
        : 'Izin Firestore ditolak saat menyimpan metadata ilustrasi.'
    );
  }

  if (error instanceof Error && rawMessage && !/^FirebaseError:/i.test(rawMessage)) {
    return error;
  }

  return new Error(
    lang === 'en'
      ? `Upload failed (${code || 'unknown error'}). Please check your connection and try again.`
      : `Gagal mengunggah gambar (${code || 'gangguan jaringan'}). Silakan periksa koneksi lalu coba lagi.`
  );
}

// -----------------------------------------------------------------------------
// Adapter-backed Firebase Storage + Firestore Operations
// -----------------------------------------------------------------------------

export interface ExerciseIllustrationPersistenceAdapter {
  ensureUserParentExists: (userId: string) => Promise<void>;
  uploadFile: (params: {
    userId: string;
    storagePath: string;
    file: FileLikeInput;
    mimeType: ExerciseIllustrationMimeType;
    onProgress?: (percent: number) => void;
    lang?: 'id' | 'en';
  }) => Promise<string>;
  deleteStorageObject: (storagePath: string) => Promise<void>;
  saveFirestoreRecord: (userId: string, record: ExerciseIllustrationRecord) => Promise<void>;
  deleteFirestoreRecord: (userId: string, exerciseId: string) => Promise<void>;
}

const defaultFirebaseAdapter: ExerciseIllustrationPersistenceAdapter = {
  async ensureUserParentExists(userId: string): Promise<void> {
    await auth.authStateReady();
    const fbUser = auth.currentUser;
    if (!fbUser || fbUser.isAnonymous || fbUser.uid !== userId) {
      const err: any = new Error('Sesi autentikasi tidak aktif. Silakan masuk kembali.');
      err.code = 'storage/unauthenticated';
      throw err;
    }

    // Ensure auth token is fresh so Firebase Storage requests never fail silently on expired tokens
    await withTimeout(fbUser.getIdToken(), FIRESTORE_OP_TIMEOUT_MS, 'auth.getIdToken');

    const userDocRef = doc(db, 'users', userId);
    try {
      const snap = await withTimeout(
        getDoc(userDocRef),
        FIRESTORE_OP_TIMEOUT_MS,
        'getUserParentDoc'
      );
      if (snap.exists()) return;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${userId}`);
    }

    const cached = StorageService.getCurrentUser();
    if (cached && cached.id === userId && !cached.isGuest) {
      await withTimeout(
        saveUserProfileToFirestoreStrict(cached),
        FIRESTORE_OP_TIMEOUT_MS,
        'saveUserProfileToFirestoreStrict'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    try {
      await withTimeout(
        setDoc(
          userDocRef,
          {
            id: userId,
            name: (fbUser.displayName || '').trim(),
            email: (fbUser.email || '').toLowerCase(),
            createdAt: nowIso,
            updatedAt: nowIso,
            isGuest: false,
          },
          { merge: true }
        ),
        FIRESTORE_OP_TIMEOUT_MS,
        'createUserParentDoc'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${userId}`);
    }
  },

  uploadFile({ storagePath, file, mimeType, onProgress, lang = 'id' }): Promise<string> {
    const bucketName = storage.app.options.storageBucket || null;

    return new Promise((resolve, reject) => {
      let settled = false;
      let lastReportedPct = -1;
      let lastBytesTransferred = 0;
      let stallTimer: ReturnType<typeof setTimeout> | undefined;
      let zeroByteProbeTimer: ReturnType<typeof setTimeout> | undefined;

      const fileRef = storageRef(storage, storagePath);
      const task = uploadBytesResumable(fileRef, file as unknown as Blob, {
        contentType: mimeType,
        cacheControl: 'public,max-age=31536000',
      });

      const clearTimers = () => {
        if (stallTimer !== undefined) {
          clearTimeout(stallTimer);
          stallTimer = undefined;
        }
        if (zeroByteProbeTimer !== undefined) {
          clearTimeout(zeroByteProbeTimer);
          zeroByteProbeTimer = undefined;
        }
      };

      const failWith = async (rawErr: any) => {
        if (settled) return;
        settled = true;
        clearTimers();
        const code = String(rawErr?.code || '').toLowerCase();
        if (
          code === 'storage/retry-limit-exceeded' ||
          code === 'storage/unknown' ||
          code === 'storage/timeout'
        ) {
          const bucketStatus = await probeFirebaseStorageBucketStatus(bucketName);
          if (bucketStatus === 'bucket_not_found') {
            reject(mapStorageUploadError({ code: 'storage/bucket-not-found' }, lang, bucketName));
            return;
          }
        }
        reject(mapStorageUploadError(rawErr, lang, bucketName));
      };

      const resetStallWatchdog = () => {
        if (stallTimer !== undefined) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          if (settled) return;
          try {
            task.cancel();
          } catch {
            // ignore
          }
          void failWith({ code: 'storage/timeout' });
        }, UPLOAD_STALL_TIMEOUT_MS);
      };

      // If 0 bytes have moved after 2.5s, quickly verify whether the Storage bucket exists
      zeroByteProbeTimer = setTimeout(() => {
        if (settled || lastBytesTransferred > 0) return;
        void probeFirebaseStorageBucketStatus(bucketName).then((status) => {
          if (!settled && status === 'bucket_not_found' && lastBytesTransferred === 0) {
            try {
              task.cancel();
            } catch {
              // ignore
            }
            void failWith({ code: 'storage/bucket-not-found' });
          }
        });
      }, 2500);

      resetStallWatchdog();

      task.on(
        'state_changed',
        (snapshot) => {
          if (settled) return;
          if (snapshot.bytesTransferred > lastBytesTransferred) {
            lastBytesTransferred = snapshot.bytesTransferred;
            resetStallWatchdog();
            if (zeroByteProbeTimer !== undefined) {
              clearTimeout(zeroByteProbeTimer);
              zeroByteProbeTimer = undefined;
            }
          }

          if (snapshot.totalBytes > 0 && snapshot.bytesTransferred > 0) {
            // Genuine monotonic upload progress capped at 99% until getDownloadURL completes
            const genuinePct = Math.min(
              99,
              Math.max(0, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100))
            );
            if (genuinePct > lastReportedPct) {
              lastReportedPct = genuinePct;
              onProgress?.(genuinePct);
            }
          } else if (lastReportedPct < 0) {
            lastReportedPct = 0;
            onProgress?.(0);
          }
        },
        (error) => {
          void failWith(error);
        },
        async () => {
          if (settled) return;
          clearTimers();
          try {
            const downloadUrl = await withTimeout(
              getDownloadURL(task.snapshot.ref),
              FIRESTORE_OP_TIMEOUT_MS,
              'getDownloadURL'
            );
            settled = true;
            onProgress?.(100);
            resolve(downloadUrl);
          } catch (err) {
            void failWith(err);
          }
        }
      );
    });
  },

  async deleteStorageObject(storagePath: string): Promise<void> {
    if (!storagePath) return;
    try {
      await withTimeout(
        deleteObject(storageRef(storage, storagePath)),
        FIRESTORE_OP_TIMEOUT_MS,
        'deleteStorageObject'
      );
    } catch (error: any) {
      // If object was already deleted, missing, or bucket unprovisioned, ignore safely
      if (error?.code === 'storage/object-not-found' || error?.code === 'storage/bucket-not-found') {
        return;
      }
      throw error;
    }
  },

  async saveFirestoreRecord(userId: string, record: ExerciseIllustrationRecord): Promise<void> {
    const docPath = `users/${userId}/exerciseIllustrations/${record.exerciseId}`;
    const docRef = doc(db, 'users', userId, 'exerciseIllustrations', record.exerciseId);
    try {
      await withTimeout(setDoc(docRef, record), FIRESTORE_OP_TIMEOUT_MS, 'saveFirestoreRecord');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
  },

  async deleteFirestoreRecord(userId: string, exerciseId: string): Promise<void> {
    const docPath = `users/${userId}/exerciseIllustrations/${exerciseId}`;
    const docRef = doc(db, 'users', userId, 'exerciseIllustrations', exerciseId);
    try {
      await withTimeout(deleteDoc(docRef), FIRESTORE_OP_TIMEOUT_MS, 'deleteFirestoreRecord');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  },
};

export interface UploadExerciseIllustrationParams {
  userId: string;
  exerciseId: string;
  exerciseName: string;
  file: FileLikeInput;
  previousRecord?: ExerciseIllustrationRecord | null;
  onProgress?: (percent: number) => void;
  onStageChange?: (stage: ExerciseIllustrationUploadStage) => void;
  skipOptimization?: boolean;
  lang?: 'id' | 'en';
}

export interface DeleteExerciseIllustrationParams {
  userId: string;
  exerciseId: string;
  exerciseName: string;
  currentRecord?: ExerciseIllustrationRecord | null;
  hasStaticBuiltIn?: boolean;
}

export function createExerciseIllustrationRepository(
  adapter: ExerciseIllustrationPersistenceAdapter = defaultFirebaseAdapter,
  options?: { syncGlobalStore?: boolean }
) {
  const syncStore = options?.syncGlobalStore !== false;

  return {
    async uploadIllustration(params: UploadExerciseIllustrationParams): Promise<ExerciseIllustrationRecord> {
      const {
        userId,
        exerciseId,
        exerciseName,
        file,
        previousRecord,
        onProgress,
        onStageChange,
        skipOptimization = false,
        lang = 'id',
      } = params;

      if (!isValidCanonicalExerciseId(userId)) {
        throw new Error(lang === 'en' ? 'Invalid user session.' : 'Sesi pengguna tidak valid.');
      }
      if (!isValidCanonicalExerciseId(exerciseId)) {
        throw new Error(lang === 'en' ? 'Invalid exercise ID.' : 'ID gerakan tidak valid.');
      }

      onStageChange?.('optimizing');
      const prepared = skipOptimization
        ? await (async (): Promise<OptimizedIllustrationResult> => {
            const v = await validateExerciseImageFile(file, lang);
            if (!v.valid || !v.mimeType || !v.extension) {
              throw new Error(v.error || 'File gambar tidak valid.');
            }
            return {
              file,
              originalSizeBytes: file.size,
              optimizedSizeBytes: file.size,
              wasCompressed: false,
              mimeType: v.mimeType,
              extension: v.extension,
            };
          })()
        : await optimizeExerciseIllustrationImage(file, lang);

      const safeName = sanitizeStorageFileName(prepared.file.name, prepared.extension);
      const uniqueStoragePath = `exercise_illustrations/${userId}/${exerciseId}/${Date.now()}_${safeName}`;
      if (uniqueStoragePath.length > 512) {
        throw new Error(lang === 'en' ? 'File name is too long.' : 'Nama file terlalu panjang.');
      }

      const cleanExerciseName = (exerciseName || exerciseId).trim().slice(0, 150) || exerciseId;

      onStageChange?.('uploading');
      onProgress?.(0);

      await adapter.ensureUserParentExists(userId);

      const imageUrl = await adapter.uploadFile({
        userId,
        storagePath: uniqueStoragePath,
        file: prepared.file,
        mimeType: prepared.mimeType,
        onProgress,
        lang,
      });

      if (!isValidHttpsImageUrl(imageUrl)) {
        await adapter.deleteStorageObject(uniqueStoragePath).catch(() => {});
        throw new Error(
          lang === 'en'
            ? 'Upload did not return a valid HTTPS image URL.'
            : 'Gagal mendapatkan URL gambar permanen yang valid.'
        );
      }

      onStageChange?.('saving_metadata');

      const record: ExerciseIllustrationRecord = {
        exerciseId,
        exerciseName: cleanExerciseName,
        status: 'active',
        imageUrl,
        storagePath: uniqueStoragePath,
        mimeType: prepared.mimeType,
        fileSizeBytes: prepared.file.size,
        updatedAt: new Date().toISOString(),
        updatedByUid: userId,
      };

      try {
        await adapter.saveFirestoreRecord(userId, record);
      } catch (err) {
        // Roll back newly uploaded orphan file if Firestore metadata write fails
        await adapter.deleteStorageObject(uniqueStoragePath).catch(() => {});
        throw err;
      }

      if (previousRecord?.storagePath && previousRecord.storagePath !== uniqueStoragePath) {
        await adapter.deleteStorageObject(previousRecord.storagePath).catch((err) => {
          console.warn('Could not clean up previous illustration object in Storage:', err);
        });
      }

      if (syncStore) {
        upsertCustomIllustrationInStore(userId, record);
      }

      onStageChange?.('idle');
      return record;
    },

    async deleteIllustration(params: DeleteExerciseIllustrationParams): Promise<ExerciseIllustrationRecord | null> {
      const { userId, exerciseId, exerciseName, currentRecord, hasStaticBuiltIn = false } = params;

      if (!isValidCanonicalExerciseId(userId) || !isValidCanonicalExerciseId(exerciseId)) {
        throw new Error('Identitas pengguna atau gerakan tidak valid.');
      }

      if (currentRecord?.storagePath) {
        await adapter.deleteStorageObject(currentRecord.storagePath);
      }

      if (hasStaticBuiltIn) {
        await adapter.ensureUserParentExists(userId);
        const hiddenRecord: ExerciseIllustrationRecord = {
          exerciseId,
          exerciseName: (exerciseName || exerciseId).trim().slice(0, 150) || exerciseId,
          status: 'hidden',
          updatedAt: new Date().toISOString(),
          updatedByUid: userId,
        };
        await adapter.saveFirestoreRecord(userId, hiddenRecord);
        if (syncStore) {
          upsertCustomIllustrationInStore(userId, hiddenRecord);
        }
        return hiddenRecord;
      }

      if (currentRecord) {
        await adapter.deleteFirestoreRecord(userId, exerciseId);
      }
      if (syncStore) {
        removeCustomIllustrationFromStore(userId, exerciseId);
      }
      return null;
    },
  };
}

const liveRepository = createExerciseIllustrationRepository(defaultFirebaseAdapter, {
  syncGlobalStore: true,
});

export function uploadUserExerciseIllustration(
  params: UploadExerciseIllustrationParams
): Promise<ExerciseIllustrationRecord> {
  return liveRepository.uploadIllustration(params);
}

export function deleteUserExerciseIllustration(
  params: DeleteExerciseIllustrationParams
): Promise<ExerciseIllustrationRecord | null> {
  return liveRepository.deleteIllustration(params);
}

/**
 * Subscribes to `/users/{userId}/exerciseIllustrations` via Firestore `onSnapshot`
 * strictly scoped to authenticated owner (`where('updatedByUid', '==', userId)`).
 * Hydrates from local per-UID metadata cache first for instant paint, then streams live updates.
 */
export function subscribeToUserExerciseIllustrations(userId: string): () => void {
  if (!isValidCanonicalExerciseId(userId)) {
    clearCustomIllustrationsState();
    return () => {};
  }

  const cached = readCachedIllustrationsForUser(userId);
  setCustomIllustrationsState(userId, cached, {
    isLoading: true,
    persistLocalCache: false,
  });

  const colPath = `users/${userId}/exerciseIllustrations`;
  const q = query(
    collection(db, 'users', userId, 'exerciseIllustrations'),
    where('updatedByUid', '==', userId)
  );

  let unsubscribed = false;
  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      if (unsubscribed) return;
      const nextMap: Record<string, ExerciseIllustrationRecord> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ExerciseIllustrationRecord;
        const exId = docSnap.id;
        if (
          data &&
          isValidCanonicalExerciseId(exId) &&
          data.exerciseId === exId &&
          data.updatedByUid === userId &&
          (data.status === 'hidden' ||
            (data.status === 'active' && isValidHttpsImageUrl(data.imageUrl)))
        ) {
          nextMap[exId] = data;
        }
      });
      setCustomIllustrationsState(userId, nextMap, { isLoading: false });
    },
    (error) => {
      if (unsubscribed) return;
      console.error('Failed to listen to exerciseIllustrations:', error);
      setCustomIllustrationsState(userId, storeSnapshot.records, {
        isLoading: false,
        persistLocalCache: false,
      });
      handleFirestoreError(error, OperationType.GET, colPath);
    }
  );

  return () => {
    unsubscribed = true;
    unsubscribe();
  };
}
