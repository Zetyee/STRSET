import { UserProfile } from '../types';
import { isValidAuthenticatedUser } from './authGate';
import { getLocalDateString } from './dateService';
import { isGuestOrDemoUser } from './usernameService';

export type FirestoreProfileFetchResult =
  | { status: 'found'; profile: UserProfile }
  | { status: 'not_found'; profile: null }
  | { status: 'unavailable'; profile: null; error?: unknown };

export type HydratedProfileSource = 'firestore' | 'local_cache' | 'new_user';

export type ProfileHydrationOutcome =
  | {
      status: 'ready';
      source: HydratedProfileSource;
      user: UserProfile;
      hasFirestoreDocument: boolean;
    }
  | {
      status: 'profile_load_error';
      uid: string;
      email: string;
      displayName: string;
      error?: unknown;
    }
  | {
      status: 'unauthenticated';
    };

export interface HydrateAuthUserInput {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  isAnonymous?: boolean | null;
}

export interface ProfileHydrationDeps {
  getUserProfileFetchResult: (uid: string) => Promise<FirestoreProfileFetchResult>;
  getCurrentCachedUser: () => UserProfile | null;
  getCachedUserByEmail: (email: string) => UserProfile | null;
  saveCurrentUser: (user: UserProfile, options?: { skipSyncListener?: boolean }) => boolean;
  saveUserProfileToFirestore: (user: UserProfile) => Promise<void>;
  mergeUserProfiles: (localUser: UserProfile | null, remoteUser: UserProfile | null) => UserProfile;
  syncCapabilitiesFromPerformanceLogs: (user: UserProfile) => UserProfile;
  reconcileLegacyUsername: (user: UserProfile) => Promise<UserProfile>;
  isGuestUser: (user: UserProfile | null) => boolean;
  migrateGuestDataToUser: (guestUser: UserProfile, targetUser: UserProfile) => UserProfile;
  now?: () => Date;
}

function hasGuestProgressData(
  currentUser: UserProfile | null | undefined,
  isGuestUserFn: (user: UserProfile | null) => boolean
): boolean {
  if (!currentUser || !isGuestUserFn(currentUser)) return false;
  return Boolean(
    currentUser.hasCompletedAssessment ||
      (currentUser.completedWorkouts && Object.keys(currentUser.completedWorkouts).length > 0) ||
      currentUser.streakDays > 0
  );
}

function pickValidCachedProfile(
  uid: string,
  userEmail: string,
  deps: Pick<ProfileHydrationDeps, 'getCurrentCachedUser' | 'getCachedUserByEmail'>
): UserProfile | null {
  const cachedCurrent = deps.getCurrentCachedUser();
  if (cachedCurrent && isValidAuthenticatedUser(uid, false, cachedCurrent)) {
    return cachedCurrent;
  }

  if (userEmail) {
    const cachedByEmail = deps.getCachedUserByEmail(userEmail.toLowerCase());
    if (
      cachedByEmail &&
      !isGuestOrDemoUser(cachedByEmail) &&
      isValidAuthenticatedUser(uid, false, cachedByEmail)
    ) {
      return cachedByEmail;
    }
  }

  return null;
}

export function createProfileHydrationCoordinator(deps: ProfileHydrationDeps) {
  const inFlightByUid = new Map<string, Promise<ProfileHydrationOutcome>>();

  async function hydrateAuthenticatedUser(
    firebaseUser: HydrateAuthUserInput | null | undefined,
    currentUser?: UserProfile | null
  ): Promise<ProfileHydrationOutcome> {
    if (!firebaseUser || !firebaseUser.uid || firebaseUser.isAnonymous) {
      return { status: 'unauthenticated' };
    }

    const uid = firebaseUser.uid;
    const existing = inFlightByUid.get(uid);
    if (existing) {
      return existing;
    }

    const run = (async (): Promise<ProfileHydrationOutcome> => {
      const userEmail = (firebaseUser.email || '').trim();
      const displayName = (firebaseUser.displayName || '').trim();
      const fetchResult = await deps.getUserProfileFetchResult(uid);

      const validLocalCache = pickValidCachedProfile(uid, userEmail, deps);
      const guestProgress = hasGuestProgressData(currentUser, deps.isGuestUser);
      const nowDate = deps.now ? deps.now() : new Date();
      const nowIso = nowDate.toISOString();
      const todayKey = getLocalDateString(nowDate);

      // 1. Firestore document confirmed found
      if (fetchResult.status === 'found') {
        const remoteNormalized: UserProfile = {
          ...fetchResult.profile,
          id: uid,
          isGuest: false,
        };

        let profile: UserProfile = validLocalCache
          ? deps.mergeUserProfiles(validLocalCache, remoteNormalized)
          : deps.syncCapabilitiesFromPerformanceLogs(remoteNormalized);

        profile.id = uid;
        profile.name = (profile.name && profile.name.trim()) || displayName;
        profile.email = (profile.email || userEmail).toLowerCase();
        profile.isGuest = false;

        if (guestProgress && currentUser) {
          profile = deps.migrateGuestDataToUser(currentUser, profile);
        }

        profile = await deps.reconcileLegacyUsername(profile);
        deps.saveCurrentUser(profile, { skipSyncListener: true });

        if (guestProgress || validLocalCache) {
          await deps.saveUserProfileToFirestore(profile);
        }

        return {
          status: 'ready',
          source: 'firestore',
          user: profile,
          hasFirestoreDocument: true,
        };
      }

      // 2. Firestore read failed / timed out / permission-denied / offline (unavailable)
      if (fetchResult.status === 'unavailable') {
        if (validLocalCache) {
          let profile = deps.syncCapabilitiesFromPerformanceLogs({
            ...validLocalCache,
            id: uid,
            isGuest: false,
          });
          profile.name = (profile.name && profile.name.trim()) || displayName;
          profile.email = (profile.email || userEmail).toLowerCase();
          profile.isGuest = false;

          if (guestProgress && currentUser) {
            profile = deps.migrateGuestDataToUser(currentUser, profile);
          }

          deps.saveCurrentUser(profile, { skipSyncListener: true });

          return {
            status: 'ready',
            source: 'local_cache',
            user: profile,
            hasFirestoreDocument: false,
          };
        }

        // Critical safety guarantee:
        // Never synthesize an empty user profile, never write to localStorage,
        // and never write a blank shell document to Firestore when status is unavailable.
        return {
          status: 'profile_load_error',
          uid,
          email: userEmail.toLowerCase(),
          displayName,
          error: fetchResult.error,
        };
      }

      // 3. Firestore read succeeded and confirmed document does NOT exist (not_found)
      if (validLocalCache) {
        let profile = deps.syncCapabilitiesFromPerformanceLogs({
          ...validLocalCache,
          id: uid,
          isGuest: false,
        });
        profile.name = (profile.name && profile.name.trim()) || displayName;
        profile.email = (profile.email || userEmail).toLowerCase();
        profile.isGuest = false;

        if (guestProgress && currentUser) {
          profile = deps.migrateGuestDataToUser(currentUser, profile);
        }

        profile = await deps.reconcileLegacyUsername(profile);
        deps.saveCurrentUser(profile, { skipSyncListener: true });

        return {
          status: 'ready',
          source: 'local_cache',
          user: profile,
          hasFirestoreDocument: false,
        };
      }

      // Truly new user without a Firestore document:
      // Keep the draft in memory only; wait until registration/profile completion
      // commits atomically to Firestore instead of writing an empty shell eagerly.
      let newUserDraft: UserProfile = {
        id: uid,
        name: displayName,
        email: userEmail.toLowerCase(),
        createdAt: nowIso,
        isGuest: false,
        membershipTier: 'free',
        subscriptionStatus: 'free_selected',
        subscriptionPriceIdr: 0,
        completedWorkouts: {},
        waterIntakeTodayMl: 0,
        lastWaterDate: todayKey,
        streakDays: 0,
        lastActiveDate: todayKey,
      };

      if (guestProgress && currentUser) {
        newUserDraft = deps.migrateGuestDataToUser(currentUser, newUserDraft);
      }

      return {
        status: 'ready',
        source: 'new_user',
        user: newUserDraft,
        hasFirestoreDocument: false,
      };
    })();

    inFlightByUid.set(uid, run);
    try {
      return await run;
    } finally {
      if (inFlightByUid.get(uid) === run) {
        inFlightByUid.delete(uid);
      }
    }
  }

  return {
    hydrateAuthenticatedUser,
    isHydrationInFlight: (uid: string) => inFlightByUid.has(uid),
  };
}
