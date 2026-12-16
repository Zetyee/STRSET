import { UserProfile } from '../types';
import { needsUsernameProfileCompletion } from './usernameService';
import { StorageService } from './storageService';

export type AppProtectedView = 'home' | 'dashboard' | 'onboarding' | 'plan_selection';

export type AppAccessStage =
  | 'loading'
  | 'auth_gate'
  | 'profile_load_error'
  | 'profile_completion'
  | 'plan_selection'
  | 'onboarding'
  | 'dashboard';

export interface AppAccessDecision {
  stage: AppAccessStage;
  allowInternalApp: boolean;
  resolvedView:
    | 'auth_loading'
    | 'auth_gate'
    | 'profile_load_error'
    | 'profile_completion'
    | 'dashboard'
    | 'onboarding'
    | 'plan_selection';
  blockedBypassReason?:
    | 'auth_not_ready'
    | 'unauthenticated'
    | 'anonymous_auth_blocked'
    | 'guest_or_demo_blocked'
    | 'uid_mismatch'
    | 'profile_load_failed'
    | 'assessment_incomplete';
}

export function isValidAuthenticatedUser(
  firebaseUid: string | null | undefined,
  isAnonymous: boolean | undefined,
  user: UserProfile | null | undefined
): boolean {
  if (!firebaseUid || isAnonymous) return false;
  if (!user) return false;
  if (user.isGuest === true) return false;
  if (user.id === 'demo-user-1') return false;
  if (user.email === 'tamu@startset.app' || user.email === 'tamu@eazyfit.app' || user.email === 'demo@startset.app') {
    return false;
  }
  if (user.id.startsWith('usr_')) return false;
  if (user.id !== firebaseUid) return false;
  return true;
}

/**
 * Pure access control resolver enforcing Mandatory Authentication before ANY internal route/view.
 * Prevents unauthenticated URL/hash bypasses, guest profiles, anonymous auth, and stale cached views.
 */
export function resolveAppAccessState(params: {
  isAuthReady: boolean;
  firebaseUid: string | null | undefined;
  isAnonymous?: boolean;
  currentUser: UserProfile | null | undefined;
  hasProfileLoadError?: boolean;
  requestedView?: AppProtectedView | string | null;
  requestedHashOrPath?: string | null;
}): AppAccessDecision {
  const {
    isAuthReady,
    firebaseUid,
    isAnonymous,
    currentUser,
    hasProfileLoadError,
    requestedView,
  } = params;

  if (!isAuthReady) {
    return {
      stage: 'loading',
      allowInternalApp: false,
      resolvedView: 'auth_loading',
      blockedBypassReason: 'auth_not_ready',
    };
  }

  if (!firebaseUid) {
    return {
      stage: 'auth_gate',
      allowInternalApp: false,
      resolvedView: 'auth_gate',
      blockedBypassReason: 'unauthenticated',
    };
  }

  if (isAnonymous) {
    return {
      stage: 'auth_gate',
      allowInternalApp: false,
      resolvedView: 'auth_gate',
      blockedBypassReason: 'anonymous_auth_blocked',
    };
  }

  if (hasProfileLoadError) {
    return {
      stage: 'profile_load_error',
      allowInternalApp: false,
      resolvedView: 'profile_load_error',
      blockedBypassReason: 'profile_load_failed',
    };
  }

  if (!currentUser) {
    return {
      stage: 'auth_gate',
      allowInternalApp: false,
      resolvedView: 'auth_gate',
      blockedBypassReason: 'unauthenticated',
    };
  }

  if (!isValidAuthenticatedUser(firebaseUid, isAnonymous, currentUser)) {
    const reason =
      currentUser.id !== firebaseUid && !currentUser.isGuest && currentUser.id !== 'demo-user-1'
        ? 'uid_mismatch'
        : 'guest_or_demo_blocked';
    return {
      stage: 'auth_gate',
      allowInternalApp: false,
      resolvedView: 'auth_gate',
      blockedBypassReason: reason,
    };
  }

  if (needsUsernameProfileCompletion(currentUser)) {
    return {
      stage: 'profile_completion',
      allowInternalApp: true,
      resolvedView: 'profile_completion',
    };
  }

  const hasCompleted = StorageService.hasCompletedAssessment(currentUser);
  if (!hasCompleted) {
    const nextView = requestedView === 'onboarding' ? 'onboarding' : 'plan_selection';
    return {
      stage: nextView,
      allowInternalApp: true,
      resolvedView: nextView,
      blockedBypassReason: requestedView === 'dashboard' ? 'assessment_incomplete' : undefined,
    };
  }

  if (requestedView === 'onboarding') {
    return {
      stage: 'onboarding',
      allowInternalApp: true,
      resolvedView: 'onboarding',
    };
  }

  if (requestedView === 'plan_selection') {
    return {
      stage: 'plan_selection',
      allowInternalApp: true,
      resolvedView: 'plan_selection',
    };
  }

  return {
    stage: 'dashboard',
    allowInternalApp: true,
    resolvedView: 'dashboard',
  };
}
