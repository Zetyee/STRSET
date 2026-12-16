import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  User as FirebaseUser,
  UserCredential,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  getDoc,
  setDoc,
  runTransaction,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserProfile, MembershipTier, SubscriptionStatus } from '../types';
import { StorageService, mergeMembershipHistories } from './storageService';
import { getLocalDateString } from './dateService';
import {
  expirePremiumProfileIfNeeded,
  parseTimestampMs,
} from './membershipService';
import {
  getRecordTimestampMs,
  mergeCapabilityHistoryLists,
  resolveCapabilityMapping,
  sortAndDeduplicatePerformanceLogs,
  syncCapabilitiesFromPerformanceLogs,
} from './capabilitySyncService';
import {
  UsernameAvailabilityResult,
  UsernameConflictError,
  UsernameReservationDoc,
  UsernameStoreAdapter,
  UsernameValidationError,
  checkUsernameAvailability,
  claimOrUpdateIdentityAtomic,
  isValidNormalizedUsername,
  normalizeUsername,
  reconcileLegacyUsername,
} from './usernameService';
import {
  createGoogleAuthOrchestrator,
  detectGoogleAuthDeviceEnvironment,
  EnrichedGoogleAuthError,
  getBrowserSessionStorageAdapter,
  mapFirebaseAuthErrorMessage,
} from './googleAuthStrategy';
import {
  createProfileHydrationCoordinator,
  FirestoreProfileFetchResult,
  HydratedProfileSource,
  ProfileHydrationOutcome,
} from './profileHydration';

// Initialize Firebase App instance
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// CRITICAL: The app will break without this line as required by Firebase integration
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Export initialized Firebase Auth instance
export const auth = getAuth(app);

// Export initialized Firebase Storage instance for exercise illustration uploads
export const storage = getStorage(app);
storage.maxUploadRetryTime = 15000;
storage.maxOperationRetryTime = 10000;

let authPersistenceReady = typeof window === 'undefined';
let authPersistencePromise: Promise<void> | null = null;

/**
 * Returns true once the one-time startup Firebase Auth persistence initialization has settled.
 */
export function isAuthPersistenceReady(): boolean {
  return authPersistenceReady;
}

/**
 * Initializes Firebase Auth persistence strictly once at app startup using a shared Promise.
 * Falls back cleanly to browserSessionPersistence if browserLocalPersistence is restricted.
 */
export function ensureAuthPersistenceInitialized(): Promise<void> {
  if (authPersistenceReady) {
    return Promise.resolve();
  }
  if (authPersistencePromise) {
    return authPersistencePromise;
  }
  if (typeof window === 'undefined') {
    authPersistenceReady = true;
    return Promise.resolve();
  }

  authPersistencePromise = (async () => {
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch (localErr) {
      console.warn(
        'browserLocalPersistence unavailable, falling back to browserSessionPersistence:',
        localErr
      );
      try {
        await setPersistence(auth, browserSessionPersistence);
      } catch (sessionErr) {
        console.warn('browserSessionPersistence fallback also failed:', sessionErr);
      }
    } finally {
      authPersistenceReady = true;
    }
  })();

  return authPersistencePromise;
}

if (typeof window !== 'undefined') {
  void ensureAuthPersistenceInitialized();
}

// Connection verification test per Firebase architectural guidelines
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (typeof window !== 'undefined') {
  testConnection();
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Merges a local user profile with a remote Firestore user profile cleanly.
 * Guarantees no data loss across workouts, meal logs, biometrics, capabilities, streak, or assessment.
 */
export function mergeUserProfiles(
  localUser: UserProfile | null,
  remoteUser: UserProfile | null
): UserProfile {
  if (!localUser && !remoteUser) {
    throw new Error('Cannot merge null user profiles');
  }
  if (!localUser) return remoteUser!;
  if (!remoteUser) return localUser;

  // Use the remote ID if valid Firebase UID, else local
  const id = remoteUser.id || localUser.id;
  const name =
    (remoteUser.name && remoteUser.name.trim()) ||
    (localUser.name && localUser.name.trim()) ||
    '';
  const remoteNorm = normalizeUsername(remoteUser.usernameNormalized || remoteUser.username || '');
  const localNorm = normalizeUsername(localUser.usernameNormalized || localUser.username || '');
  const resolvedNorm = isValidNormalizedUsername(remoteNorm)
    ? remoteNorm
    : isValidNormalizedUsername(localNorm)
    ? localNorm
    : undefined;
  const updatedAt = remoteUser.updatedAt || localUser.updatedAt;
  const usernameConflictDetected = resolvedNorm
    ? false
    : Boolean(remoteUser.usernameConflictDetected || localUser.usernameConflictDetected);
  const email = (remoteUser.email || localUser.email || '').toLowerCase();
  const createdAt = remoteUser.createdAt || localUser.createdAt || new Date().toISOString();
  const isGuest = false; // Once synced with Firestore account, user is registered

  // Merge Membership History & Subscription Status cleanly without wiping historical transitions
  const mergedMembershipHistory = mergeMembershipHistories(
    remoteUser.membershipHistory,
    localUser.membershipHistory
  );
  const remotePlanTs = remoteUser.selectedPlanAt || '';
  const localPlanTs = localUser.selectedPlanAt || '';
  const latestHistoryEntry =
    mergedMembershipHistory.length > 0
      ? mergedMembershipHistory[mergedMembershipHistory.length - 1]
      : undefined;
  const latestHistoryTs = latestHistoryEntry?.effectiveAt || '';

  let membershipTier: MembershipTier;
  if (latestHistoryEntry && latestHistoryTs >= remotePlanTs && latestHistoryTs >= localPlanTs) {
    membershipTier = latestHistoryEntry.tier;
  } else if (localPlanTs && (!remotePlanTs || localPlanTs > remotePlanTs)) {
    membershipTier = localUser.membershipTier || (localUser.subscriptionStatus === 'premium_active' ? 'premium' : 'free');
  } else if (remotePlanTs && (!localPlanTs || remotePlanTs > localPlanTs)) {
    membershipTier = remoteUser.membershipTier || (remoteUser.subscriptionStatus === 'premium_active' ? 'premium' : 'free');
  } else {
    const isRemotePrem = remoteUser.membershipTier === 'premium' || remoteUser.subscriptionStatus === 'premium_active';
    const isLocalPrem = localUser.membershipTier === 'premium' || localUser.subscriptionStatus === 'premium_active';
    membershipTier = isRemotePrem || isLocalPrem ? 'premium' : (remoteUser.membershipTier || localUser.membershipTier || 'free');
  }

  const subscriptionStatus: SubscriptionStatus =
    membershipTier === 'premium'
      ? 'premium_active'
      : 'free_selected';
  const subscriptionBillingCycle = remoteUser.subscriptionBillingCycle || localUser.subscriptionBillingCycle;
  const subscriptionPriceIdr =
    membershipTier === 'premium'
      ? (remoteUser.subscriptionPriceIdr ?? localUser.subscriptionPriceIdr ?? 49999)
      : 0;
  const subscriptionVerifiedAt = remoteUser.subscriptionVerifiedAt || localUser.subscriptionVerifiedAt;
  const selectedPlanAt =
    localPlanTs > remotePlanTs ? localPlanTs : remotePlanTs || latestHistoryTs || undefined;

  const remoteExpMs = parseTimestampMs(remoteUser.premiumExpiresAt);
  const localExpMs = parseTimestampMs(localUser.premiumExpiresAt);
  let premiumExpiresAt: string | undefined;
  let premiumStartedAt: string | undefined;
  if (localExpMs !== null && remoteExpMs !== null) {
    if (localExpMs > remoteExpMs) {
      premiumExpiresAt = localUser.premiumExpiresAt;
      premiumStartedAt = localUser.premiumStartedAt || remoteUser.premiumStartedAt;
    } else {
      premiumExpiresAt = remoteUser.premiumExpiresAt;
      premiumStartedAt = remoteUser.premiumStartedAt || localUser.premiumStartedAt;
    }
  } else {
    premiumExpiresAt = remoteUser.premiumExpiresAt || localUser.premiumExpiresAt;
    premiumStartedAt = remoteUser.premiumStartedAt || localUser.premiumStartedAt;
  }

  const remoteExpiredMs = parseTimestampMs(remoteUser.premiumExpiredAt);
  const localExpiredMs = parseTimestampMs(localUser.premiumExpiredAt);
  let premiumExpiredAt: string | undefined;
  if (remoteExpiredMs !== null && localExpiredMs !== null) {
    premiumExpiredAt =
      localExpiredMs >= remoteExpiredMs ? localUser.premiumExpiredAt : remoteUser.premiumExpiredAt;
  } else {
    premiumExpiredAt = remoteUser.premiumExpiredAt || localUser.premiumExpiredAt;
  }
  // If latest expiry/downgrade occurred after latest start and tier is free, retain premiumExpiredAt;
  // if a fresh upgrade extended/started after expiredAt, clear stale premiumExpiredAt.
  const resolvedStartMs = parseTimestampMs(premiumStartedAt);
  const resolvedExpiredMs = parseTimestampMs(premiumExpiredAt);
  if (
    membershipTier === 'premium' &&
    resolvedStartMs !== null &&
    resolvedExpiredMs !== null &&
    resolvedStartMs > resolvedExpiredMs
  ) {
    premiumExpiredAt = undefined;
  }

  let premiumAccessEnabled: boolean | undefined;
  let premiumAccessUpdatedAt: string | undefined;
  if (membershipTier !== 'premium') {
    if (
      remoteUser.premiumAccessEnabled !== undefined ||
      localUser.premiumAccessEnabled !== undefined
    ) {
      premiumAccessEnabled = false;
      premiumAccessUpdatedAt =
        remoteUser.premiumAccessUpdatedAt || localUser.premiumAccessUpdatedAt;
    }
  } else {
    const remoteToggleMs = parseTimestampMs(remoteUser.premiumAccessUpdatedAt);
    const localToggleMs = parseTimestampMs(localUser.premiumAccessUpdatedAt);
    if (localToggleMs !== null && remoteToggleMs !== null) {
      if (localToggleMs > remoteToggleMs) {
        premiumAccessEnabled = localUser.premiumAccessEnabled;
        premiumAccessUpdatedAt = localUser.premiumAccessUpdatedAt;
      } else if (remoteToggleMs > localToggleMs) {
        premiumAccessEnabled = remoteUser.premiumAccessEnabled;
        premiumAccessUpdatedAt = remoteUser.premiumAccessUpdatedAt;
      } else {
        premiumAccessEnabled =
          remoteUser.premiumAccessEnabled !== undefined
            ? remoteUser.premiumAccessEnabled
            : localUser.premiumAccessEnabled;
        premiumAccessUpdatedAt =
          remoteUser.premiumAccessUpdatedAt || localUser.premiumAccessUpdatedAt;
      }
    } else if (localToggleMs !== null) {
      premiumAccessEnabled = localUser.premiumAccessEnabled;
      premiumAccessUpdatedAt = localUser.premiumAccessUpdatedAt;
    } else if (remoteToggleMs !== null) {
      premiumAccessEnabled = remoteUser.premiumAccessEnabled;
      premiumAccessUpdatedAt = remoteUser.premiumAccessUpdatedAt;
    } else if (
      remoteUser.premiumAccessEnabled !== undefined ||
      localUser.premiumAccessEnabled !== undefined
    ) {
      premiumAccessEnabled =
        remoteUser.premiumAccessEnabled !== undefined
          ? remoteUser.premiumAccessEnabled
          : localUser.premiumAccessEnabled;
    }
  }

  // Preferences
  const preferredLanguage = remoteUser.preferredLanguage || localUser.preferredLanguage || StorageService.getLanguagePreference();
  const themePreference = remoteUser.themePreference || localUser.themePreference || StorageService.getThemePreference();
  const textSizePreference = remoteUser.textSizePreference || localUser.textSizePreference || StorageService.getTextSizePreference();

  // Merge Completed Workouts without loss
  const mergedWorkouts = {
    ...(localUser.completedWorkouts || {}),
    ...(remoteUser.completedWorkouts || {}),
  };
  // If keys conflict, preserve whichever has higher exercise count or valid date
  for (const [key, localRecord] of Object.entries(localUser.completedWorkouts || {})) {
    const remoteRecord = remoteUser.completedWorkouts?.[key];
    if (remoteRecord && localRecord) {
      const localExCount = localRecord.completedExercises?.length || 0;
      const remoteExCount = remoteRecord.completedExercises?.length || 0;
      if (localExCount > remoteExCount) {
        mergedWorkouts[key] = localRecord;
      }
    }
  }

  // Merge deletion tombstones first so deleted logs never resurrect from stale caches
  const mergedTombstonesRaw: Record<string, string> = {
    ...(localUser.deletedPerformanceLogIds || {}),
    ...(remoteUser.deletedPerformanceLogIds || {}),
  };
  const mergedDeletedIds = Object.fromEntries(
    Object.entries(mergedTombstonesRaw)
      .sort((a, b) => b[1].localeCompare(a[1]))
      .slice(0, 250)
  );

  // Merge Exercise Performance Logs cleanly without loss, honoring deletion tombstones, sorted newest-first
  const mergedLogs: Record<string, any> = {};
  if (remoteUser.exercisePerformanceLogs) {
    for (const [exId, logs] of Object.entries(remoteUser.exercisePerformanceLogs)) {
      if (Array.isArray(logs)) {
        mergedLogs[exId] = sortAndDeduplicatePerformanceLogs(logs, mergedDeletedIds);
      }
    }
  }
  if (localUser.exercisePerformanceLogs) {
    for (const [exId, logs] of Object.entries(localUser.exercisePerformanceLogs)) {
      if (!Array.isArray(logs)) continue;
      const existing = mergedLogs[exId] || [];
      mergedLogs[exId] = sortAndDeduplicatePerformanceLogs(
        [...existing, ...logs],
        mergedDeletedIds
      );
    }
  }

  // Merge Body Composition History
  const remoteBodyHistory = remoteUser.bodyCompositionHistory || [];
  const localBodyHistory = localUser.bodyCompositionHistory || [];
  const seenBcIds = new Set(remoteBodyHistory.map((b) => b.id).filter(Boolean));
  const seenBcDates = new Set(remoteBodyHistory.map((b) => b.date).filter(Boolean));
  const deduplicatedLocalBc = localBodyHistory.filter((b) => {
    if (b.id && seenBcIds.has(b.id)) return false;
    if (b.date && seenBcDates.has(b.date)) return false;
    if (b.id) seenBcIds.add(b.id);
    if (b.date) seenBcDates.add(b.date);
    return true;
  });
  const mergedBodyHistory = [...remoteBodyHistory, ...deduplicatedLocalBc].sort(
    (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
  );

  const latestBodyComposition =
    mergedBodyHistory.length > 0
      ? mergedBodyHistory[0]
      : remoteUser.latestBodyComposition || localUser.latestBodyComposition;

  // Merge Fitness Assessment History
  const remoteFaHistory = remoteUser.fitnessAssessmentHistory || [];
  const localFaHistory = localUser.fitnessAssessmentHistory || [];
  const seenFaIds = new Set(remoteFaHistory.map((f) => f.id).filter(Boolean));
  const deduplicatedLocalFa = localFaHistory.filter((f) => {
    if (f.id && seenFaIds.has(f.id)) return false;
    if (f.id) seenFaIds.add(f.id);
    return true;
  });
  const mergedFaHistory = [...remoteFaHistory, ...deduplicatedLocalFa];

  // Merge capabilityDismissedAt BEFORE merging latestFitnessAssessment so dismissed records never resurrect
  const capabilityDismissedAt: Record<string, string> = {
    ...(localUser.capabilityDismissedAt || {}),
    ...(remoteUser.capabilityDismissedAt || {}),
  };
  for (const [capId, localIso] of Object.entries(localUser.capabilityDismissedAt || {})) {
    const remoteIso = remoteUser.capabilityDismissedAt?.[capId];
    if (remoteIso && Date.parse(localIso) > Date.parse(remoteIso)) {
      capabilityDismissedAt[capId] = localIso;
    }
  }

  // Pick & merge latestFitnessAssessment per individual capability record by timestamp (no device overwrites!)
  const remoteFa = remoteUser.latestFitnessAssessment;
  const localFa = localUser.latestFitnessAssessment;
  let latestFitnessAssessment = remoteFa || localFa;
  if (remoteFa && localFa) {
    const pickNewerSession =
      (localFa.date || '') > (remoteFa.date || '') ? localFa : remoteFa;

    const mergedTestsMap = new Map<string, any>();
    const considerTest = (t: any, sessionDate?: string) => {
      if (!t || !t.id) return;
      const key = t.capabilityExerciseId || t.id;
      const tMs = getRecordTimestampMs(t.measuredDate, t.updatedAt, sessionDate);
      const dismissedIso = capabilityDismissedAt[key] || capabilityDismissedAt[t.id];
      if (dismissedIso) {
        const dMs = Date.parse(dismissedIso);
        if (!Number.isNaN(dMs) && tMs <= dMs) return;
      }
      const existing = mergedTestsMap.get(key);
      if (!existing) {
        mergedTestsMap.set(key, t);
      } else {
        const existingMs = getRecordTimestampMs(
          existing.measuredDate,
          existing.updatedAt,
          existing._sessionDate
        );
        if (tMs > existingMs) {
          mergedTestsMap.set(key, t);
        }
      }
    };
    for (const t of remoteFa.tests || []) considerTest(t, remoteFa.date);
    for (const t of localFa.tests || []) considerTest(t, localFa.date);

    const mergedResMap = new Map<string, { rec: any; ms: number }>();
    const considerRes = (r: any, sessionDate?: string) => {
      if (!r) return;
      const mapped = resolveCapabilityMapping({
        exerciseId: r.capabilityExerciseId || r.id,
        exerciseName: r.customExerciseName || r.exerciseName,
        loadType: r.loadType,
        weightKg: r.weightKg,
        capabilityExerciseId: r.capabilityExerciseId,
      });
      const key = mapped?.capabilityExerciseId || r.capabilityExerciseId || r.id;
      if (!key) return;
      const rMs = getRecordTimestampMs(r.measuredDate, r.updatedAt, sessionDate);
      const dismissedIso = capabilityDismissedAt[key] || (r.id ? capabilityDismissedAt[r.id] : undefined);
      if (dismissedIso) {
        const dMs = Date.parse(dismissedIso);
        if (!Number.isNaN(dMs) && rMs <= dMs) return;
      }
      const existing = mergedResMap.get(key);
      if (!existing || rMs > existing.ms) {
        mergedResMap.set(key, {
          rec: { ...r, capabilityExerciseId: mapped?.capabilityExerciseId || r.capabilityExerciseId },
          ms: rMs,
        });
      }
    };
    for (const r of remoteFa.dumbbellRecords || []) considerRes(r, remoteFa.date);
    for (const r of localFa.dumbbellRecords || []) considerRes(r, localFa.date);

    latestFitnessAssessment = {
      ...pickNewerSession,
      date: (localFa.date || '') >= (remoteFa.date || '') ? localFa.date : remoteFa.date,
      tests: Array.from(mergedTestsMap.values()),
      dumbbellRecords: Array.from(mergedResMap.values()).map((entry) => entry.rec),
    };
  }

  const mergedCapabilityChangeHistory = mergeCapabilityHistoryLists(
    remoteUser.capabilityChangeHistory,
    localUser.capabilityChangeHistory
  );

  // Merge Weekly Evaluations (one immutable submitted evaluation per program + week)
  const remoteEvals = remoteUser.weeklyEvaluations || [];
  const localEvals = localUser.weeklyEvaluations || [];
  const evalMap = new Map<string, any>();
  for (const e of remoteEvals) {
    if (e?.programId && typeof e.weekNumber === 'number') {
      evalMap.set(`${e.programId}_w${e.weekNumber}`, e);
    }
  }
  for (const e of localEvals) {
    if (e?.programId && typeof e.weekNumber === 'number') {
      const key = `${e.programId}_w${e.weekNumber}`;
      if (!evalMap.has(key)) {
        evalMap.set(key, e);
      }
    }
  }
  const mergedEvals = Array.from(evalMap.values()).sort((a, b) =>
    a.weekNumber !== b.weekNumber
      ? b.weekNumber - a.weekNumber
      : (b.submittedAt || '').localeCompare(a.submittedAt || '')
  );

  // Pick latest weekly evaluation
  const currentProgramWeek = Math.max(remoteUser.currentProgramWeek || 1, localUser.currentProgramWeek || 1);
  const latestWeeklyEvaluation =
    mergedEvals.length > 0
      ? mergedEvals[0]
      : remoteUser.latestWeeklyEvaluation || localUser.latestWeeklyEvaluation;

  // Merge Deleted Meal Item Tombstones (prevents deleted meal items from resurrecting during sync)
  const mergedMealTombstonesRaw: Record<string, string> = {};
  for (const [itemId, ts] of Object.entries(localUser.deletedMealItemIds || {})) {
    if (itemId && ts) mergedMealTombstonesRaw[itemId] = ts;
  }
  for (const [itemId, ts] of Object.entries(remoteUser.deletedMealItemIds || {})) {
    if (itemId && ts) {
      const existingTs = mergedMealTombstonesRaw[itemId];
      if (!existingTs || ts > existingTs) {
        mergedMealTombstonesRaw[itemId] = ts;
      }
    }
  }
  const mergedDeletedMealItemIds = Object.fromEntries(
    Object.entries(mergedMealTombstonesRaw)
      .sort((a, b) => b[1].localeCompare(a[1]))
      .slice(0, 250)
  );

  // Merge Meal Logs (immutable clone, tombstone-aware, updatedAt/loggedAt newest-wins per item id)
  const mergedMealLogs: Record<string, any> = {};
  const allMealDates = new Set<string>([
    ...Object.keys(remoteUser.mealLogs || {}),
    ...Object.keys(localUser.mealLogs || {}),
  ]);
  for (const dateStr of allMealDates) {
    const remoteDayLog = remoteUser.mealLogs?.[dateStr];
    const localDayLog = localUser.mealLogs?.[dateStr];
    const itemMap = new Map<string, any>();

    const considerMealItem = (rawItem: any) => {
      if (!rawItem || !rawItem.id) return;
      const itemIso = rawItem.updatedAt || rawItem.loggedAt;
      const itemMs = parseTimestampMs(itemIso) ?? 0;
      const deletedIso = mergedDeletedMealItemIds[rawItem.id];
      if (deletedIso) {
        const deletedMs = parseTimestampMs(deletedIso);
        if (deletedMs !== null && itemMs <= deletedMs) {
          return;
        }
      }
      const existing = itemMap.get(rawItem.id);
      if (!existing) {
        itemMap.set(rawItem.id, rawItem);
        return;
      }
      const existingMs = parseTimestampMs(existing.updatedAt || existing.loggedAt) ?? 0;
      if (itemMs > existingMs) {
        itemMap.set(rawItem.id, rawItem);
      }
    };

    for (const item of remoteDayLog?.items || []) considerMealItem(item);
    for (const item of localDayLog?.items || []) considerMealItem(item);

    const clonedDayLog = {
      ...(localDayLog || {}),
      ...(remoteDayLog || {}),
      date: dateStr,
      items: Array.from(itemMap.values()),
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFat: 0,
      totalFiber: 0,
    };
    StorageService.recomputeMealLogTotals(clonedDayLog);
    mergedMealLogs[dateStr] = clonedDayLog;
  }

  // Assessment decision
  const remoteAss = remoteUser.assessment;
  const localAss = localUser.assessment;
  let finalAssessment = remoteAss || localAss;
  if (remoteAss && localAss) {
    if (remoteAss.isCompleted && !localAss.isCompleted) {
      finalAssessment = remoteAss;
    } else if (localAss.isCompleted && !remoteAss.isCompleted) {
      finalAssessment = localAss;
    } else {
      const remoteVer = remoteAss.version || 1;
      const localVer = localAss.version || 1;
      finalAssessment = localVer > remoteVer ? localAss : remoteAss;
    }
  }

  // Physical Goal merge (latest physicalGoalUpdatedAt strictly wins; keep assessment.muscleStrategy aligned)
  const localGoalTs = parseTimestampMs(localUser.physicalGoalUpdatedAt) ?? 0;
  const remoteGoalTs = parseTimestampMs(remoteUser.physicalGoalUpdatedAt) ?? 0;
  const useLocalPhysicalGoal =
    localGoalTs > remoteGoalTs ||
    (localGoalTs === remoteGoalTs && !remoteUser.activePhysicalGoal && Boolean(localUser.activePhysicalGoal));
  const activePhysicalGoal = useLocalPhysicalGoal
    ? localUser.activePhysicalGoal || remoteUser.activePhysicalGoal || finalAssessment?.muscleStrategy
    : remoteUser.activePhysicalGoal || localUser.activePhysicalGoal || finalAssessment?.muscleStrategy;
  const physicalGoalUpdatedAt = useLocalPhysicalGoal
    ? localUser.physicalGoalUpdatedAt || remoteUser.physicalGoalUpdatedAt
    : remoteUser.physicalGoalUpdatedAt || localUser.physicalGoalUpdatedAt;
  const physicalGoalSource = useLocalPhysicalGoal
    ? localUser.physicalGoalSource || remoteUser.physicalGoalSource
    : remoteUser.physicalGoalSource || localUser.physicalGoalSource;
  if (finalAssessment && activePhysicalGoal) {
    finalAssessment = {
      ...finalAssessment,
      muscleStrategy: activePhysicalGoal,
    };
  }

  const goalHistoryMap = new Map<string, any>();
  for (const h of remoteUser.physicalGoalHistory || []) {
    if (h?.id) goalHistoryMap.set(h.id, h);
  }
  for (const h of localUser.physicalGoalHistory || []) {
    if (h?.id && !goalHistoryMap.has(h.id)) goalHistoryMap.set(h.id, h);
  }
  const physicalGoalHistory = Array.from(goalHistoryMap.values())
    .sort((a, b) => (b.changedAt || '').localeCompare(a.changedAt || ''))
    .slice(0, 30);

  const localAiGoalTs = parseTimestampMs(localUser.aiRecommendedGoal?.evaluatedAt) ?? 0;
  const remoteAiGoalTs = parseTimestampMs(remoteUser.aiRecommendedGoal?.evaluatedAt) ?? 0;
  const aiRecommendedGoal =
    localAiGoalTs > remoteAiGoalTs
      ? localUser.aiRecommendedGoal || remoteUser.aiRecommendedGoal
      : remoteUser.aiRecommendedGoal || localUser.aiRecommendedGoal;

  const localAiProgTs = parseTimestampMs(localUser.aiRecommendedProgram?.evaluatedAt) ?? 0;
  const remoteAiProgTs = parseTimestampMs(remoteUser.aiRecommendedProgram?.evaluatedAt) ?? 0;
  const aiRecommendedProgram =
    localAiProgTs > remoteAiProgTs
      ? localUser.aiRecommendedProgram || remoteUser.aiRecommendedProgram
      : remoteUser.aiRecommendedProgram || localUser.aiRecommendedProgram;

  const localSchedTs = parseTimestampMs(localUser.customWorkoutSchedule?.updatedAt) ?? 0;
  const remoteSchedTs = parseTimestampMs(remoteUser.customWorkoutSchedule?.updatedAt) ?? 0;
  const customWorkoutSchedule =
    localSchedTs > remoteSchedTs
      ? localUser.customWorkoutSchedule || remoteUser.customWorkoutSchedule
      : remoteUser.customWorkoutSchedule || localUser.customWorkoutSchedule;

  // Country of Origin & Dietary Preferences merge (timestamp-aware; never auto-inferred, never wipes other fields)
  const localDietTs = parseTimestampMs(localUser.dietaryPreferencesUpdatedAt || localUser.assessment?.dietaryPreferencesUpdatedAt) ?? 0;
  const remoteDietTs = parseTimestampMs(remoteUser.dietaryPreferencesUpdatedAt || remoteUser.assessment?.dietaryPreferencesUpdatedAt) ?? 0;
  const useLocalDiet =
    localDietTs > remoteDietTs ||
    (localDietTs === remoteDietTs &&
      !remoteUser.countryOfOrigin &&
      !remoteUser.assessment?.countryOfOrigin &&
      Boolean(localUser.countryOfOrigin || localUser.assessment?.countryOfOrigin));

  const primaryDietUser = useLocalDiet ? localUser : remoteUser;
  const fallbackDietUser = useLocalDiet ? remoteUser : localUser;

  const pickOptionalCountry = (primaryVal?: string, fallbackVal?: string): string | undefined => {
    if (primaryVal !== undefined) {
      return primaryVal.trim() ? primaryVal.trim().toUpperCase() : undefined;
    }
    if (fallbackVal !== undefined) {
      return fallbackVal.trim() ? fallbackVal.trim().toUpperCase() : undefined;
    }
    return undefined;
  };

  const mergedCountryOfOrigin = pickOptionalCountry(
    primaryDietUser.countryOfOrigin ?? primaryDietUser.assessment?.countryOfOrigin,
    fallbackDietUser.countryOfOrigin ?? fallbackDietUser.assessment?.countryOfOrigin
  );
  const mergedHalalPriority =
    primaryDietUser.halalPriority ??
    primaryDietUser.assessment?.halalPriority ??
    fallbackDietUser.halalPriority ??
    fallbackDietUser.assessment?.halalPriority;
  const mergedDietaryPreference =
    primaryDietUser.dietaryPreference ??
    primaryDietUser.assessment?.dietaryPreference ??
    fallbackDietUser.dietaryPreference ??
    fallbackDietUser.assessment?.dietaryPreference;
  const mergedFoodAllergies =
    primaryDietUser.foodAllergies ??
    primaryDietUser.assessment?.foodAllergies ??
    fallbackDietUser.foodAllergies ??
    fallbackDietUser.assessment?.foodAllergies;
  const mergedDislikedFoods =
    primaryDietUser.dislikedFoods ??
    primaryDietUser.assessment?.dislikedFoods ??
    fallbackDietUser.dislikedFoods ??
    fallbackDietUser.assessment?.dislikedFoods;
  const mergedFoodBudget =
    primaryDietUser.foodBudget ??
    primaryDietUser.assessment?.foodBudget ??
    fallbackDietUser.foodBudget ??
    fallbackDietUser.assessment?.foodBudget;
  const mergedDietaryPreferencesUpdatedAt =
    (useLocalDiet
      ? localUser.dietaryPreferencesUpdatedAt || remoteUser.dietaryPreferencesUpdatedAt
      : remoteUser.dietaryPreferencesUpdatedAt || localUser.dietaryPreferencesUpdatedAt) || undefined;

  if (finalAssessment) {
    finalAssessment = {
      ...finalAssessment,
      ...(mergedCountryOfOrigin ? { countryOfOrigin: mergedCountryOfOrigin } : { countryOfOrigin: '' }),
      ...(mergedHalalPriority !== undefined ? { halalPriority: mergedHalalPriority } : {}),
      ...(mergedDietaryPreference ? { dietaryPreference: mergedDietaryPreference } : {}),
      ...(mergedFoodAllergies ? { foodAllergies: mergedFoodAllergies } : {}),
      ...(mergedDislikedFoods ? { dislikedFoods: mergedDislikedFoods } : {}),
      ...(mergedFoodBudget ? { foodBudget: mergedFoodBudget } : {}),
      ...(mergedDietaryPreferencesUpdatedAt
        ? { dietaryPreferencesUpdatedAt: mergedDietaryPreferencesUpdatedAt }
        : {}),
    };
  }

  const pendingGoalProgramAdjustment = useLocalPhysicalGoal
    ? localUser.pendingGoalProgramAdjustment
    : remoteUser.pendingGoalProgramAdjustment;

  const hasCompletedAssessment = Boolean(
    remoteUser.hasCompletedAssessment ||
      localUser.hasCompletedAssessment ||
      finalAssessment?.isCompleted
  );

  const localVer = localAss?.version || 1;
  const remoteVer = remoteAss?.version || 1;
  const activeProgramId =
    localVer > remoteVer && localUser.activeProgramId
      ? localUser.activeProgramId
      : remoteUser.activeProgramId || localUser.activeProgramId;
  const lastGeneratedProgramId =
    localVer > remoteVer && localUser.lastGeneratedProgramId
      ? localUser.lastGeneratedProgramId
      : remoteUser.lastGeneratedProgramId || localUser.lastGeneratedProgramId;
  const lastAssessmentRecordId = remoteUser.lastAssessmentRecordId || localUser.lastAssessmentRecordId;
  const previousProgramIds = Array.from(
    new Set([...(remoteUser.previousProgramIds || []), ...(localUser.previousProgramIds || [])])
  );

  // Onboarding access state
  let onboardingAccessState = remoteUser.onboardingAccessState || localUser.onboardingAccessState || 'assessment_required';
  if (remoteUser.onboardingAccessState === 'program_ready' || localUser.onboardingAccessState === 'program_ready') {
    onboardingAccessState = 'program_ready';
  } else if (hasCompletedAssessment && latestFitnessAssessment && activeProgramId) {
    onboardingAccessState = 'program_ready';
  } else if (hasCompletedAssessment) {
    onboardingAccessState = 'assessment_completed';
  }

  // Water intake
  const todayStr = StorageService.getLocalDateString();
  const waterIntakeTodayMl =
    remoteUser.lastWaterDate === todayStr || localUser.lastWaterDate === todayStr
      ? Math.max(
          remoteUser.lastWaterDate === todayStr ? remoteUser.waterIntakeTodayMl || 0 : 0,
          localUser.lastWaterDate === todayStr ? localUser.waterIntakeTodayMl || 0 : 0
        )
      : 0;

  const mergedHydrationLogs: Record<string, number> = {
    ...(localUser.hydrationLogs || {}),
    ...(remoteUser.hydrationLogs || {}),
  };
  for (const [d, ml] of Object.entries(localUser.hydrationLogs || {})) {
    mergedHydrationLogs[d] = Math.max(mergedHydrationLogs[d] || 0, ml || 0);
  }
  if (remoteUser.lastWaterDate && (remoteUser.waterIntakeTodayMl || 0) > 0) {
    mergedHydrationLogs[remoteUser.lastWaterDate] = Math.max(
      mergedHydrationLogs[remoteUser.lastWaterDate] || 0,
      remoteUser.waterIntakeTodayMl || 0
    );
  }
  if (localUser.lastWaterDate && (localUser.waterIntakeTodayMl || 0) > 0) {
    mergedHydrationLogs[localUser.lastWaterDate] = Math.max(
      mergedHydrationLogs[localUser.lastWaterDate] || 0,
      localUser.waterIntakeTodayMl || 0
    );
  }

  // Calculate streak authoritatively from full merged workout history
  const streakDays = StorageService.calculateStreak(mergedWorkouts, todayStr);

  // Preserve earliest immutable Day 1 initialBaselineAssessment
  let initialBaselineAssessment =
    remoteUser.initialBaselineAssessment || localUser.initialBaselineAssessment;
  if (remoteUser.initialBaselineAssessment && localUser.initialBaselineAssessment) {
    initialBaselineAssessment =
      (localUser.initialBaselineAssessment.date || '') <
      (remoteUser.initialBaselineAssessment.date || '')
        ? localUser.initialBaselineAssessment
        : remoteUser.initialBaselineAssessment;
  }

  // Merge equipment inventory & program adaptation snapshots by timestamp
  const remoteEqTs = remoteUser.equipmentUpdatedAt || remoteUser.equipmentInventory?.updatedAt || '';
  const localEqTs = localUser.equipmentUpdatedAt || localUser.equipmentInventory?.updatedAt || '';
  const useLocalEquipment = Boolean(localEqTs && localEqTs >= remoteEqTs);

  const equipmentInventory = useLocalEquipment
    ? localUser.equipmentInventory || remoteUser.equipmentInventory
    : remoteUser.equipmentInventory || localUser.equipmentInventory;
  const equipmentUpdatedAt = useLocalEquipment
    ? localEqTs || remoteEqTs || undefined
    : remoteEqTs || localEqTs || undefined;
  const appliedProgramEquipmentOverride = useLocalEquipment
    ? localUser.appliedProgramEquipmentOverride
    : remoteUser.appliedProgramEquipmentOverride;
  const pendingEquipmentAdaptation = useLocalEquipment
    ? localUser.pendingEquipmentAdaptation
    : remoteUser.pendingEquipmentAdaptation;

  const snapMap = new Map<string, any>();
  for (const snap of remoteUser.programAdaptationHistory || []) {
    if (snap?.id) snapMap.set(snap.id, snap);
  }
  for (const snap of localUser.programAdaptationHistory || []) {
    if (snap?.id && !snapMap.has(snap.id)) snapMap.set(snap.id, snap);
  }
  const programAdaptationHistory = Array.from(snapMap.values())
    .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''))
    .slice(0, 20);

  const candidateStartDates = [
    remoteUser.programStartDate,
    localUser.programStartDate,
    initialBaselineAssessment?.date,
    createdAt,
  ].filter((d): d is string => Boolean(d && typeof d === 'string'));
  const programStartDate =
    candidateStartDates.length > 0 ? candidateStartDates.sort()[0] : createdAt;

  const mergedProfile: UserProfile = {
    id,
    name,
    username: resolvedNorm,
    usernameNormalized: resolvedNorm,
    updatedAt,
    usernameConflictDetected: usernameConflictDetected || undefined,
    email,
    createdAt,
    isGuest,
    preferredLanguage,
    themePreference,
    textSizePreference,
    membershipTier,
    subscriptionStatus,
    subscriptionBillingCycle,
    subscriptionPriceIdr,
    subscriptionVerifiedAt,
    selectedPlanAt,
    premiumStartedAt,
    premiumExpiresAt,
    premiumExpiredAt,
    ...(premiumAccessEnabled !== undefined ? { premiumAccessEnabled } : {}),
    ...(premiumAccessUpdatedAt !== undefined ? { premiumAccessUpdatedAt } : {}),
    membershipHistory: mergedMembershipHistory.length > 0 ? mergedMembershipHistory : undefined,
    assessment: finalAssessment,
    hasCompletedAssessment,
    activeProgramId,
    previousProgramIds,
    onboardingAccessState,
    lastGeneratedProgramId,
    lastAssessmentRecordId,
    completedWorkouts: mergedWorkouts,
    weeklyEvaluations: mergedEvals,
    latestWeeklyEvaluation,
    currentProgramWeek,
    draftWeeklyRating: remoteUser.draftWeeklyRating !== undefined ? remoteUser.draftWeeklyRating : localUser.draftWeeklyRating,
    exercisePerformanceLogs: mergedLogs,
    initialBaselineAssessment,
    latestFitnessAssessment,
    fitnessAssessmentHistory: mergedFaHistory,
    capabilityDismissedAt: Object.keys(capabilityDismissedAt).length > 0 ? capabilityDismissedAt : undefined,
    capabilityChangeHistory: mergedCapabilityChangeHistory.length > 0 ? mergedCapabilityChangeHistory : undefined,
    deletedPerformanceLogIds: Object.keys(mergedDeletedIds).length > 0 ? mergedDeletedIds : undefined,
    latestBodyComposition,
    bodyCompositionHistory: mergedBodyHistory,
    waterIntakeTodayMl,
    lastWaterDate: todayStr,
    hydrationLogs: Object.keys(mergedHydrationLogs).length > 0 ? mergedHydrationLogs : undefined,
    streakDays,
    lastActiveDate: todayStr,
    mealLogs: mergedMealLogs,
    deletedMealItemIds:
      Object.keys(mergedDeletedMealItemIds).length > 0 ? mergedDeletedMealItemIds : undefined,
    programStartDate,
    equipmentInventory,
    equipmentUpdatedAt,
    programAdaptationHistory: programAdaptationHistory.length > 0 ? programAdaptationHistory : undefined,
    appliedProgramEquipmentOverride,
    pendingEquipmentAdaptation,
    ...(activePhysicalGoal ? { activePhysicalGoal } : {}),
    ...(physicalGoalUpdatedAt ? { physicalGoalUpdatedAt } : {}),
    ...(physicalGoalSource ? { physicalGoalSource } : {}),
    ...(physicalGoalHistory.length > 0 ? { physicalGoalHistory } : {}),
    ...(aiRecommendedGoal ? { aiRecommendedGoal } : {}),
    ...(aiRecommendedProgram ? { aiRecommendedProgram } : {}),
    ...(customWorkoutSchedule ? { customWorkoutSchedule } : {}),
    ...(pendingGoalProgramAdjustment ? { pendingGoalProgramAdjustment } : {}),
    countryOfOrigin: mergedCountryOfOrigin || '',
    ...(mergedHalalPriority !== undefined ? { halalPriority: mergedHalalPriority } : {}),
    ...(mergedDietaryPreference ? { dietaryPreference: mergedDietaryPreference } : {}),
    ...(mergedFoodAllergies ? { foodAllergies: mergedFoodAllergies } : {}),
    ...(mergedDislikedFoods ? { dislikedFoods: mergedDislikedFoods } : {}),
    ...(mergedFoodBudget ? { foodBudget: mergedFoodBudget } : {}),
    ...(mergedDietaryPreferencesUpdatedAt
      ? { dietaryPreferencesUpdatedAt: mergedDietaryPreferencesUpdatedAt }
      : {}),
  };

  const syncedProfile = syncCapabilitiesFromPerformanceLogs(mergedProfile);
  return expirePremiumProfileIfNeeded(syncedProfile).user;
}

let syncTimer: any = null;
let pendingUserForSync: UserProfile | null = null;

export async function flushPendingFirestoreSync(): Promise<void> {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (pendingUserForSync) {
    const userToSave = pendingUserForSync;
    pendingUserForSync = null;
    await saveUserProfileToFirestore(userToSave);
  }
}

export function triggerPendingFirestoreFlushOnHide(): void {
  if (pendingUserForSync) {
    flushPendingFirestoreSync().catch(() => {});
  }
}

// Automatically sync updates when StorageService.saveCurrentUser is invoked
StorageService.registerSyncListener((user: UserProfile) => {
  // Only sync to Firestore if user is not guest, not demo, and matches currently authenticated Firebase user
  if (!user.isGuest && !user.id.startsWith('demo-') && auth.currentUser && auth.currentUser.uid === user.id) {
    pendingUserForSync = user;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      flushPendingFirestoreSync().catch((e) => console.warn('Background auto-sync to Firestore failed:', e));
    }, 400); // 400ms debounce
  }
});

// Flush on page unload, mobile pagehide, or background visibility change
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', triggerPendingFirestoreFlushOnHide);
  window.addEventListener('pagehide', triggerPendingFirestoreFlushOnHide);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        triggerPendingFirestoreFlushOnHide();
      }
    });
  }
}

function sanitizeProfileForBackgroundSync(user: UserProfile): Record<string, any> {
  const cleaned = JSON.parse(JSON.stringify(user));
  // Username identity fields must ONLY be mutated atomically via claimOrUpdateIdentityInFirestore
  delete cleaned.username;
  delete cleaned.usernameNormalized;
  delete cleaned.usernameConflictDetected;
  return cleaned;
}

/**
 * Saves or updates a user profile in Firestore (best-effort background sync)
 */
export async function saveUserProfileToFirestore(user: UserProfile): Promise<void> {
  if (!user || !user.id || user.isGuest || user.id.startsWith('demo-')) {
    return;
  }
  try {
    const cleaned = sanitizeProfileForBackgroundSync(user);
    await setDoc(doc(db, 'users', user.id), cleaned, { merge: true });
  } catch (error) {
    console.warn('Could not sync user profile to Firestore:', error);
  }
}

/**
 * Strictly persists user profile changes (e.g. log deletion / creation) to Firestore immediately,
 * cancelling any older pending debounced write and throwing structured FirestoreErrorInfo on failure.
 */
export async function saveUserProfileToFirestoreStrict(user: UserProfile): Promise<void> {
  if (!user || !user.id || user.isGuest || user.id.startsWith('demo-')) {
    return;
  }
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (pendingUserForSync?.id === user.id) {
    pendingUserForSync = null;
  }
  const docPath = `users/${user.id}`;
  try {
    const cleaned = sanitizeProfileForBackgroundSync(user);
    await setDoc(doc(db, 'users', user.id), cleaned, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export type {
  FirestoreProfileFetchResult,
  HydratedProfileSource,
  ProfileHydrationOutcome,
} from './profileHydration';

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * Loads a user profile from Firestore after ensuring Firebase Auth readiness,
 * preserving whether the document was confirmed absent (not_found) versus
 * temporarily unavailable (timeout/offline/permission error).
 */
export async function getUserProfileFetchResult(
  userId: string,
  timeoutMs: number = 10000
): Promise<FirestoreProfileFetchResult> {
  if (!userId) {
    return {
      status: 'unavailable',
      profile: null,
      error: new Error('Missing Firebase user ID'),
    };
  }
  try {
    const snap = await withTimeout(
      (async () => {
        await auth.authStateReady();
        return getDoc(doc(db, 'users', userId));
      })(),
      timeoutMs,
      'getUserProfileFromFirestore'
    );
    if (snap.exists()) {
      return { status: 'found', profile: snap.data() as UserProfile };
    }
    return { status: 'not_found', profile: null };
  } catch (error) {
    console.warn('Could not load user profile from Firestore:', error);
    return { status: 'unavailable', profile: null, error };
  }
}

/**
 * Loads a user profile from Firestore by user ID with safety timeout
 */
export async function getUserProfileFromFirestore(userId: string): Promise<UserProfile | null> {
  const result = await getUserProfileFetchResult(userId, 10000);
  return result.status === 'found' ? result.profile : null;
}

export const firestoreUsernameStore: UsernameStoreAdapter = {
  async getUsernameReservation(usernameNormalized: string): Promise<UsernameReservationDoc | null> {
    await auth.authStateReady();
    const targetPath = `usernames/${usernameNormalized}`;
    try {
      const snap = await withTimeout(
        getDoc(doc(db, 'usernames', usernameNormalized)),
        6000,
        'getUsernameReservation'
      );
      if (!snap.exists()) return null;
      const data = snap.data() as UsernameReservationDoc;
      return data?.uid ? data : null;
    } catch (error: any) {
      if (error?.code === 'permission-denied') {
        try {
          handleFirestoreError(error, OperationType.GET, targetPath);
        } catch (wrapped: any) {
          wrapped.code = 'permission-denied';
          throw wrapped;
        }
      }
      throw error;
    }
  },
  async runIdentityTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    await auth.authStateReady();
    let activeTargetPath = 'usernames';
    let activeOp = OperationType.WRITE;
    try {
      return await withTimeout(
        runTransaction(db, async (firestoreTx) => {
          return fn({
            async getUser(uid: string) {
              activeTargetPath = `users/${uid}`;
              activeOp = OperationType.GET;
              const snap = await firestoreTx.get(doc(db, 'users', uid));
              return snap.exists() ? (snap.data() as Record<string, any>) : null;
            },
            async getUsername(usernameNormalized: string) {
              activeTargetPath = `usernames/${usernameNormalized}`;
              activeOp = OperationType.GET;
              const snap = await firestoreTx.get(doc(db, 'usernames', usernameNormalized));
              return snap.exists() ? (snap.data() as UsernameReservationDoc) : null;
            },
            setUsername(usernameNormalized: string, data: UsernameReservationDoc) {
              activeTargetPath = `usernames/${usernameNormalized}`;
              activeOp = OperationType.CREATE;
              firestoreTx.set(doc(db, 'usernames', usernameNormalized), data);
            },
            deleteUsername(usernameNormalized: string) {
              activeTargetPath = `usernames/${usernameNormalized}`;
              activeOp = OperationType.DELETE;
              firestoreTx.delete(doc(db, 'usernames', usernameNormalized));
            },
            mergeUser(uid: string, data: Record<string, any>) {
              activeTargetPath = `users/${uid}`;
              activeOp = OperationType.WRITE;
              firestoreTx.set(doc(db, 'users', uid), data, { merge: true });
            },
          });
        }),
        10000,
        'runIdentityTransaction'
      );
    } catch (error: any) {
      if (error instanceof UsernameConflictError || error instanceof UsernameValidationError) {
        throw error;
      }
      if (error?.code === 'permission-denied') {
        handleFirestoreError(error, activeOp, activeTargetPath);
      }
      throw error;
    }
  },
};

export async function checkUsernameAvailabilityInFirestore(
  rawUsername: string,
  currentUid?: string | null,
  lang: 'id' | 'en' = 'id'
): Promise<UsernameAvailabilityResult> {
  return checkUsernameAvailability(firestoreUsernameStore, rawUsername, currentUid, lang);
}

export async function claimOrUpdateIdentityInFirestore(params: {
  uid: string;
  name: string;
  username: string;
  currentUser?: UserProfile | null;
  lang?: 'id' | 'en';
}): Promise<UserProfile> {
  const { uid, name, username, currentUser, lang = 'id' } = params;

  // Cancel any pending debounced background sync so it cannot race with atomic identity commit
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (pendingUserForSync?.id === uid) {
    pendingUserForSync = null;
  }

  const baseProfile = currentUser || StorageService.getCurrentUser();
  const fallbackProfile = baseProfile && baseProfile.id === uid ? sanitizeProfileForBackgroundSync(baseProfile) : undefined;

  const result = await claimOrUpdateIdentityAtomic(firestoreUsernameStore, {
    uid,
    name,
    username,
    email: auth.currentUser?.email || baseProfile?.email,
    fallbackProfile,
    lang,
  });

  if (auth.currentUser && auth.currentUser.uid === uid && auth.currentUser.displayName !== result.name) {
    try {
      await updateProfile(auth.currentUser, { displayName: result.name });
    } catch (e) {
      console.warn('Could not update Firebase Auth displayName:', e);
    }
  }

  const now = result.updatedAt;
  const updatedUser: UserProfile = {
    ...(baseProfile || {
      id: uid,
      email: (auth.currentUser?.email || '').toLowerCase(),
      createdAt: now,
      isGuest: false,
      completedWorkouts: {},
      waterIntakeTodayMl: 0,
      lastWaterDate: now.split('T')[0],
      streakDays: 0,
      lastActiveDate: now.split('T')[0],
    }),
    id: uid,
    name: result.name,
    username: result.username,
    usernameNormalized: result.usernameNormalized,
    updatedAt: result.updatedAt,
    usernameConflictDetected: undefined,
    isGuest: false,
  };

  // Persist locally without triggering an unnecessary redundant background write right away
  StorageService.saveCurrentUser(updatedUser, { skipSyncListener: true });
  return updatedUser;
}

export async function reconcileLegacyUsernameInFirestore(profile: UserProfile): Promise<UserProfile> {
  return reconcileLegacyUsername(firestoreUsernameStore, profile);
}

/**
 * Registers a new user with Firebase Authentication (Email & Password)
 */
export async function registerWithFirebase(
  name: string,
  email: string,
  password: string,
  currentUser?: UserProfile | null
): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();

  // Create Firebase Auth user
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);

  if (cred.user && cleanName) {
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch (e) {
      console.warn('Could not update Firebase displayName:', e);
    }
  }

  const now = new Date().toISOString();
  const tier: MembershipTier = 'free';
  const status: SubscriptionStatus = 'free_selected';

  let newUser: UserProfile = {
    id: cred.user.uid,
    name: cleanName,
    email: cred.user.email || cleanEmail,
    createdAt: now,
    isGuest: false,
    membershipTier: tier,
    subscriptionStatus: status,
    subscriptionPriceIdr: 0,
    completedWorkouts: {},
    waterIntakeTodayMl: 0,
    lastWaterDate: getLocalDateString(new Date(now)),
    streakDays: 0,
    lastActiveDate: getLocalDateString(new Date(now)),
  };

  // Safely migrate guest progress if guest session exists
  if (currentUser && StorageService.isGuestUser(currentUser)) {
    newUser = StorageService.migrateGuestDataToUser(currentUser, newUser);
  }

  // Persist locally and to Firestore (passwords are NEVER stored in profile data)
  StorageService.saveCurrentUser(newUser);
  await saveUserProfileToFirestore(newUser);

  return newUser;
}

const profileHydrationCoordinator = createProfileHydrationCoordinator({
  getUserProfileFetchResult: (uid) => getUserProfileFetchResult(uid),
  getCurrentCachedUser: () => StorageService.getCurrentUser(),
  getCachedUserByEmail: (email) => StorageService.getAllUsers()[email.toLowerCase()] || null,
  saveCurrentUser: (user, opts) => StorageService.saveCurrentUser(user, opts),
  saveUserProfileToFirestore: (user) => saveUserProfileToFirestore(user),
  mergeUserProfiles,
  syncCapabilitiesFromPerformanceLogs,
  reconcileLegacyUsername: (user) => reconcileLegacyUsernameInFirestore(user),
  isGuestUser: (user) => StorageService.isGuestUser(user),
  migrateGuestDataToUser: (guestUser, targetUser) =>
    StorageService.migrateGuestDataToUser(guestUser, targetUser),
});

/**
 * Shared single-flight hydration entry point used by onAuthStateChanged,
 * Google popup/redirect login, Email/Password login, and Retry Loading Profile.
 */
export function hydrateAuthenticatedUser(
  firebaseUser: FirebaseUser,
  currentUser?: UserProfile | null
): Promise<ProfileHydrationOutcome> {
  return profileHydrationCoordinator.hydrateAuthenticatedUser(firebaseUser, currentUser);
}

/**
 * Logs in an existing user with Firebase Authentication (Email & Password)
 */
export async function loginWithFirebase(
  email: string,
  password: string,
  currentUser?: UserProfile | null
): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  const outcome = await hydrateAuthenticatedUser(cred.user, currentUser);

  if (outcome.status === 'profile_load_error') {
    const err: any = new Error(
      'Gagal memuat profil pengguna dari Firestore. Data Anda tetap aman.'
    );
    err.code = 'firestore/profile-unavailable';
    err.cause = outcome.error;
    throw err;
  }

  if (outcome.status !== 'ready') {
    throw new Error('Authentication session is unavailable.');
  }

  return outcome.user;
}

export type GoogleLoginResult =
  | {
      status: 'authenticated';
      method: 'popup';
      user: UserProfile;
      source: HydratedProfileSource;
    }
  | {
      status: 'profile_load_error';
      method: 'popup';
      uid: string;
      email: string;
      displayName: string;
      error?: unknown;
    }
  | { status: 'redirect_started'; method: 'redirect' };

export type GoogleRedirectStartupResult =
  | { status: 'none' }
  | {
      status: 'authenticated';
      firebaseUser: FirebaseUser;
      user: UserProfile;
      source: HydratedProfileSource;
    }
  | {
      status: 'profile_load_error';
      firebaseUser: FirebaseUser;
      email: string;
      displayName: string;
      error?: unknown;
    }
  | { status: 'error'; error: EnrichedGoogleAuthError };

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

async function hydrateGoogleAuthenticatedUser(
  firebaseUser: FirebaseUser,
  currentUser?: UserProfile | null
): Promise<ProfileHydrationOutcome> {
  return hydrateAuthenticatedUser(firebaseUser, currentUser);
}

const googleAuthOrchestrator = createGoogleAuthOrchestrator<UserCredential, FirebaseUser>({
  getEnvironment: () => detectGoogleAuthDeviceEnvironment(),
  isPersistenceReady: () => isAuthPersistenceReady(),
  signInWithPopup: () => signInWithPopup(auth, createGoogleProvider()),
  signInWithRedirect: () => signInWithRedirect(auth, createGoogleProvider()),
  getRedirectResult: () => getRedirectResult(auth),
  getCurrentAuthUser: () => auth.currentUser,
  isAnonymousUser: (user) => Boolean(user.isAnonymous),
  storage: getBrowserSessionStorageAdapter(),
});

let redirectStartupPromise: Promise<GoogleRedirectStartupResult> | null = null;

/**
 * Processes Firebase Google Sign-In redirect result strictly once on app startup
 * after auth persistence initialization has completed.
 */
export function processGoogleRedirectResultOnce(): Promise<GoogleRedirectStartupResult> {
  if (redirectStartupPromise) {
    return redirectStartupPromise;
  }

  redirectStartupPromise = (async (): Promise<GoogleRedirectStartupResult> => {
    await ensureAuthPersistenceInitialized();
    const outcome = await googleAuthOrchestrator.processRedirectResultOnce();
    if (outcome.status === 'authenticated') {
      try {
        const hydration = await hydrateGoogleAuthenticatedUser(outcome.userCredential.user);
        if (hydration.status === 'profile_load_error') {
          return {
            status: 'profile_load_error',
            firebaseUser: outcome.userCredential.user,
            email: hydration.email,
            displayName: hydration.displayName,
            error: hydration.error,
          };
        }
        if (hydration.status === 'ready') {
          return {
            status: 'authenticated',
            firebaseUser: outcome.userCredential.user,
            user: hydration.user,
            source: hydration.source,
          };
        }
        return { status: 'none' };
      } catch (err) {
        return {
          status: 'error',
          error: err as EnrichedGoogleAuthError,
        };
      }
    }

    if (outcome.status === 'error') {
      return {
        status: 'error',
        error: outcome.error,
      };
    }

    return { status: 'none' };
  })();

  return redirectStartupPromise;
}

/**
 * Signs in or creates an account using Firebase Google Sign-In.
 * Intentionally non-async before invoking signInWithPopup so transient user activation
 * from the click event is preserved on iPhone Safari and mobile browsers.
 */
export function loginWithGoogle(
  currentUser?: UserProfile | null
): Promise<GoogleLoginResult> {
  const hasGuestProgress = Boolean(
    currentUser &&
      StorageService.isGuestUser(currentUser) &&
      (currentUser.hasCompletedAssessment ||
        (currentUser.completedWorkouts && Object.keys(currentUser.completedWorkouts).length > 0) ||
        currentUser.streakDays > 0)
  );

  return googleAuthOrchestrator
    .signIn({ hadGuestProgress: hasGuestProgress })
    .then(async (result): Promise<GoogleLoginResult> => {
      if (result.status === 'redirect_started') {
        return {
          status: 'redirect_started',
          method: 'redirect',
        };
      }

      const hydration = await hydrateGoogleAuthenticatedUser(result.userCredential.user, currentUser);
      if (hydration.status === 'profile_load_error') {
        return {
          status: 'profile_load_error',
          method: 'popup',
          uid: hydration.uid,
          email: hydration.email,
          displayName: hydration.displayName,
          error: hydration.error,
        };
      }
      if (hydration.status !== 'ready') {
        throw new Error('Authentication session is unavailable.');
      }

      return {
        status: 'authenticated',
        method: 'popup',
        user: hydration.user,
        source: hydration.source,
      };
    });
}

/**
 * Logs out user from Firebase Auth and clears local user session & Google redirect markers
 */
export async function logoutFromFirebase(): Promise<void> {
  googleAuthOrchestrator.resetForLogout();
  redirectStartupPromise = null;
  try {
    await flushPendingFirestoreSync();
  } catch (err) {
    console.warn('Could not flush pending sync before logout:', err);
  }
  try {
    await signOut(auth);
  } catch (err) {
    console.error('Error signing out of Firebase:', err);
  }
  StorageService.logout();
}

/**
 * Sends a password reset email using Firebase Auth
 */
export async function sendPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  await sendPasswordResetEmail(auth, cleanEmail);
}

/**
 * Maps Firebase Auth error codes to user-friendly localized messages
 */
export function getFirebaseErrorMessage(error: any, lang: 'id' | 'en' = 'id'): string {
  const env = detectGoogleAuthDeviceEnvironment();
  return mapFirebaseAuthErrorMessage(error, lang, {
    isEmbeddedIframe: env.isEmbeddedIframe,
    publicDeploymentUrl: env.publicDeploymentUrl,
  });
}
