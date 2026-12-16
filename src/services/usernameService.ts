import { UserProfile } from '../types';

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const USERNAME_PATTERN = /^[a-z0-9_]+$/;
export const USERNAME_UNDERSCORES_ONLY_PATTERN = /^_+$/;

export type UsernameValidationErrorCode =
  | 'empty'
  | 'has_spaces'
  | 'invalid_chars'
  | 'too_short'
  | 'too_long'
  | 'underscores_only';

export interface UsernameValidationResult {
  valid: boolean;
  normalized: string;
  errorCode?: UsernameValidationErrorCode;
  errorMessage?: string;
}

export interface NameValidationResult {
  valid: boolean;
  cleanName: string;
  errorMessage?: string;
}

export type UsernameAvailabilityStatus =
  | 'idle'
  | 'invalid'
  | 'checking'
  | 'available'
  | 'taken'
  | 'owned_by_self'
  | 'error';

export interface UsernameAvailabilityResult {
  status: UsernameAvailabilityStatus;
  available: boolean;
  normalized: string;
  message: string;
}

export interface UsernameReservationDoc {
  uid: string;
  createdAt: string;
}

export interface IdentityTransactionContext {
  getUser: (uid: string) => Promise<Record<string, any> | null>;
  getUsername: (usernameNormalized: string) => Promise<UsernameReservationDoc | null>;
  setUsername: (usernameNormalized: string, data: UsernameReservationDoc) => void;
  deleteUsername: (usernameNormalized: string) => void;
  mergeUser: (uid: string, data: Record<string, any>) => void;
}

export interface UsernameStoreAdapter {
  getUsernameReservation: (usernameNormalized: string) => Promise<UsernameReservationDoc | null>;
  runIdentityTransaction: <T>(fn: (tx: IdentityTransactionContext) => Promise<T>) => Promise<T>;
}

export class UsernameConflictError extends Error {
  readonly code = 'username/already-taken';
  constructor(message: string) {
    super(message);
    this.name = 'UsernameConflictError';
  }
}

export class UsernameValidationError extends Error {
  readonly code: UsernameValidationErrorCode | 'invalid_name';
  constructor(code: UsernameValidationErrorCode | 'invalid_name', message: string) {
    super(message);
    this.name = 'UsernameValidationError';
    this.code = code;
  }
}

export function normalizeUsername(raw: string): string {
  return (raw || '').trim().toLowerCase();
}

export function isValidNormalizedUsername(username?: string | null): boolean {
  if (!username || typeof username !== 'string') return false;
  if (/\s/.test(username)) return false;
  const norm = username.toLowerCase();
  if (norm !== username) return false;
  if (norm.length < USERNAME_MIN_LENGTH || norm.length > USERNAME_MAX_LENGTH) return false;
  if (!USERNAME_PATTERN.test(norm)) return false;
  if (USERNAME_UNDERSCORES_ONLY_PATTERN.test(norm)) return false;
  return true;
}

export function formatUsernameHandle(username?: string | null): string {
  if (!username || typeof username !== 'string') return '';
  const cleaned = normalizeUsername(username.replace(/^@+/, ''));
  return cleaned ? `@${cleaned}` : '';
}

export function validateDisplayName(raw: string, lang: 'id' | 'en' = 'id'): NameValidationResult {
  const cleanName = (raw || '').trim();
  const isId = lang === 'id';
  if (!cleanName) {
    return {
      valid: false,
      cleanName: '',
      errorMessage: isId ? 'Nama lengkap wajib diisi.' : 'Full name is required.',
    };
  }
  if (cleanName.length > 100) {
    return {
      valid: false,
      cleanName,
      errorMessage: isId ? 'Nama maksimal 100 karakter.' : 'Name must be 100 characters or fewer.',
    };
  }
  return { valid: true, cleanName };
}

export function validateUsernameFormat(
  raw: string,
  lang: 'id' | 'en' = 'id'
): UsernameValidationResult {
  const isId = lang === 'id';
  const value = raw ?? '';

  if (!value || !value.trim()) {
    return {
      valid: false,
      normalized: '',
      errorCode: 'empty',
      errorMessage: isId ? 'Username wajib diisi.' : 'Username is required.',
    };
  }

  if (/\s/.test(value)) {
    return {
      valid: false,
      normalized: value.trim().toLowerCase(),
      errorCode: 'has_spaces',
      errorMessage: isId
        ? 'Username hanya boleh menggunakan huruf, angka, dan underscore.'
        : 'Username can only contain letters, numbers, and underscores without spaces.',
    };
  }

  const normalized = value.toLowerCase();

  if (!USERNAME_PATTERN.test(normalized)) {
    return {
      valid: false,
      normalized,
      errorCode: 'invalid_chars',
      errorMessage: isId
        ? 'Username hanya boleh menggunakan huruf, angka, dan underscore.'
        : 'Username can only contain letters, numbers, and underscores.',
    };
  }

  if (normalized.length < USERNAME_MIN_LENGTH) {
    return {
      valid: false,
      normalized,
      errorCode: 'too_short',
      errorMessage: isId
        ? `Username minimal ${USERNAME_MIN_LENGTH} karakter.`
        : `Username must be at least ${USERNAME_MIN_LENGTH} characters.`,
    };
  }

  if (normalized.length > USERNAME_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      errorCode: 'too_long',
      errorMessage: isId
        ? `Username maksimal ${USERNAME_MAX_LENGTH} karakter.`
        : `Username must be at most ${USERNAME_MAX_LENGTH} characters.`,
    };
  }

  if (USERNAME_UNDERSCORES_ONLY_PATTERN.test(normalized)) {
    return {
      valid: false,
      normalized,
      errorCode: 'underscores_only',
      errorMessage: isId
        ? 'Username tidak boleh hanya berisi underscore.'
        : 'Username cannot consist only of underscores.',
    };
  }

  return {
    valid: true,
    normalized,
  };
}

export function isGuestOrDemoUser(user: UserProfile | null): boolean {
  if (!user) return true;
  if (user.isGuest === true) return true;
  if (user.id.startsWith('usr_') || user.id === 'demo-user-1' || user.id.startsWith('demo-')) {
    return true;
  }
  const email = (user.email || '').toLowerCase();
  if (email === 'tamu@startset.app' || email === 'tamu@eazyfit.app' || email === 'demo@startset.app') {
    return true;
  }
  return false;
}

/**
 * Determines whether an authenticated user must complete or repair their Name + Unique Username
 * before entering the STARTSET Dashboard or Onboarding flow.
 * Never prompts Demo or Guest users, and never re-prompts users with valid complete identity.
 */
export function needsUsernameProfileCompletion(user: UserProfile | null): boolean {
  if (!user) return false;
  if (isGuestOrDemoUser(user)) return false;
  if (user.usernameConflictDetected) return true;

  const nameValid = Boolean(user.name && user.name.trim().length > 0 && user.name.trim().length <= 100);
  if (!nameValid) return true;

  const rawHandle = user.usernameNormalized || user.username || '';
  if (!rawHandle) return true;

  const norm = normalizeUsername(rawHandle);
  return !isValidNormalizedUsername(norm);
}

/**
 * Checks global username availability against the store adapter (/usernames/{usernameNormalized}).
 */
export async function checkUsernameAvailability(
  store: UsernameStoreAdapter,
  rawUsername: string,
  currentUid?: string | null,
  lang: 'id' | 'en' = 'id'
): Promise<UsernameAvailabilityResult> {
  const isId = lang === 'id';
  const validation = validateUsernameFormat(rawUsername, lang);

  if (!validation.valid) {
    return {
      status: 'invalid',
      available: false,
      normalized: validation.normalized,
      message: validation.errorMessage || (isId ? 'Format username tidak valid.' : 'Invalid username format.'),
    };
  }

  const normalized = validation.normalized;
  try {
    const reservation = await store.getUsernameReservation(normalized);
    if (!reservation) {
      return {
        status: 'available',
        available: true,
        normalized,
        message: isId ? 'Username tersedia' : 'Username available',
      };
    }

    if (currentUid && reservation.uid === currentUid) {
      return {
        status: 'owned_by_self',
        available: true,
        normalized,
        message: isId ? 'Username aktif Anda saat ini' : 'Your current active username',
      };
    }

    return {
      status: 'taken',
      available: false,
      normalized,
      message: isId
        ? 'Username sudah digunakan, coba username lain.'
        : 'Username is already taken, please try another one.',
    };
  } catch (error: any) {
    const isPermissionError =
      error?.code === 'permission-denied' ||
      (typeof error?.message === 'string' &&
        error.message.toLowerCase().includes('missing or insufficient permissions'));
    return {
      status: 'error',
      available: false,
      normalized,
      message: isPermissionError
        ? isId
          ? 'Akses pemeriksaan username ditolak oleh aturan Firestore. Pastikan akun login aktif dan aturan keamanan telah diperbarui.'
          : 'Username availability check was denied by Firestore security rules. Ensure you are signed in and rules are updated.'
        : isId
        ? 'Gagal memeriksa ketersediaan username. Periksa koneksi Anda.'
        : 'Could not verify username availability. Please check your connection.',
    };
  }
}

export interface ClaimOrUpdateIdentityInput {
  uid: string;
  name: string;
  username: string;
  email?: string;
  fallbackProfile?: Partial<UserProfile>;
  lang?: 'id' | 'en';
  nowIso?: string;
}

export interface ClaimOrUpdateIdentityResult {
  name: string;
  username: string;
  usernameNormalized: string;
  updatedAt: string;
  previousUsernameNormalized?: string;
}

/**
 * Atomically claims a new username or swaps an existing user's username inside a single transaction.
 * Guarantees:
 * - Case-insensitive uniqueness lock on /usernames/{usernameNormalized}
 * - Concurrent race protection
 * - Safe release of old username reservation ONLY when owned by same UID
 * - Non-destructive merge onto /users/{uid} (never overwrites Day 1 Assessment, capabilities, workouts, or history)
 */
export async function claimOrUpdateIdentityAtomic(
  store: UsernameStoreAdapter,
  input: ClaimOrUpdateIdentityInput
): Promise<ClaimOrUpdateIdentityResult> {
  const lang = input.lang || 'id';
  const isId = lang === 'id';

  if (!input.uid || !input.uid.trim()) {
    throw new Error('Firebase UID is required for identity update.');
  }

  const nameValidation = validateDisplayName(input.name, lang);
  if (!nameValidation.valid) {
    throw new UsernameValidationError('invalid_name', nameValidation.errorMessage!);
  }

  const usernameValidation = validateUsernameFormat(input.username, lang);
  if (!usernameValidation.valid) {
    throw new UsernameValidationError(
      usernameValidation.errorCode || 'invalid_chars',
      usernameValidation.errorMessage!
    );
  }

  const cleanName = nameValidation.cleanName;
  const newNorm = usernameValidation.normalized;
  const nowIso = input.nowIso || new Date().toISOString();

  return store.runIdentityTransaction(async (tx) => {
    // 1. Perform all transaction reads BEFORE any writes (Firestore transaction requirement)
    const userDoc = await tx.getUser(input.uid);
    const newUsernameDoc = await tx.getUsername(newNorm);

    const existingRawOld =
      userDoc?.usernameNormalized ||
      userDoc?.username ||
      input.fallbackProfile?.usernameNormalized ||
      input.fallbackProfile?.username ||
      '';
    const oldNorm = normalizeUsername(String(existingRawOld));
    const hasDifferentOld = Boolean(
      oldNorm && isValidNormalizedUsername(oldNorm) && oldNorm !== newNorm
    );

    const oldUsernameDoc = hasDifferentOld ? await tx.getUsername(oldNorm) : null;

    // 2. Enforce global uniqueness
    if (newUsernameDoc && newUsernameDoc.uid !== input.uid) {
      throw new UsernameConflictError(
        isId
          ? 'Username sudah digunakan, coba username lain.'
          : 'Username is already taken, please try another one.'
      );
    }

    // 3. Reserve new username only if not already owned by this UID
    if (!newUsernameDoc) {
      tx.setUsername(newNorm, {
        uid: input.uid,
        createdAt: nowIso,
      });
    }

    // 4. Release previous username reservation ONLY if owned by this UID
    if (hasDifferentOld && oldUsernameDoc && oldUsernameDoc.uid === input.uid) {
      tx.deleteUsername(oldNorm);
    }

    // 5. Merge identity fields safely onto users/{uid} without touching existing fitness data
    const userPayload: Record<string, any> = {};
    if (!userDoc && input.fallbackProfile) {
      // Initial document creation: include non-conflicting fallback fields (e.g. guest migrated assessment/workouts)
      const cleanedFallback = JSON.parse(JSON.stringify(input.fallbackProfile));
      delete cleanedFallback.usernameConflictDetected;
      Object.assign(userPayload, cleanedFallback);
    }

    userPayload.id = input.uid;
    userPayload.name = cleanName;
    userPayload.username = newNorm;
    userPayload.usernameNormalized = newNorm;
    userPayload.updatedAt = nowIso;
    userPayload.isGuest = false;
    if (!userDoc?.email && (input.email || input.fallbackProfile?.email)) {
      userPayload.email = (input.email || input.fallbackProfile?.email || '').toLowerCase();
    }
    if (!userDoc?.createdAt) {
      userPayload.createdAt = input.fallbackProfile?.createdAt || nowIso;
    }

    tx.mergeUser(input.uid, userPayload);

    return {
      name: cleanName,
      username: newNorm,
      usernameNormalized: newNorm,
      updatedAt: nowIso,
      previousUsernameNormalized: hasDifferentOld ? oldNorm : undefined,
    };
  });
}

/**
 * Reconciles a legacy user profile that already contains a username field in users/{uid}
 * against the global /usernames/{usernameNormalized} registry.
 * Never deletes or resets assessment/workout/history data.
 */
export async function reconcileLegacyUsername(
  store: UsernameStoreAdapter,
  profile: UserProfile
): Promise<UserProfile> {
  if (!profile || isGuestOrDemoUser(profile)) return profile;
  const rawHandle = profile.usernameNormalized || profile.username || '';
  if (!rawHandle) {
    return profile;
  }

  const norm = normalizeUsername(rawHandle);
  if (!isValidNormalizedUsername(norm)) {
    return {
      ...profile,
      username: undefined,
      usernameNormalized: undefined,
    };
  }

  try {
    const reservation = await store.getUsernameReservation(norm);
    if (reservation && reservation.uid === profile.id) {
      return {
        ...profile,
        username: norm,
        usernameNormalized: norm,
        usernameConflictDetected: false,
      };
    }

    if (reservation && reservation.uid !== profile.id) {
      // Conflict detected on legacy record: flag for smooth user-prompted re-selection without wiping fitness data
      return {
        ...profile,
        username: undefined,
        usernameNormalized: undefined,
        usernameConflictDetected: true,
      };
    }

    // Unreserved in /usernames/{norm}: claim atomically if user has valid display name
    if (profile.name && profile.name.trim()) {
      const result = await claimOrUpdateIdentityAtomic(store, {
        uid: profile.id,
        name: profile.name,
        username: norm,
        email: profile.email,
        fallbackProfile: profile,
      });
      return {
        ...profile,
        name: result.name,
        username: result.username,
        usernameNormalized: result.usernameNormalized,
        updatedAt: result.updatedAt,
        usernameConflictDetected: false,
      };
    }
  } catch (err) {
    if (err instanceof UsernameConflictError) {
      return {
        ...profile,
        username: undefined,
        usernameNormalized: undefined,
        usernameConflictDetected: true,
      };
    }
    // Transient offline/network error: keep local profile intact
  }

  return profile;
}
