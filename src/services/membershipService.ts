import {
  AppLanguage,
  MembershipHistoryEntry,
  MembershipTier,
  SubscriptionBillingCycle,
  SubscriptionStatus,
  UserProfile,
} from '../types';
import { getLocalDateString, resolveLocalDateString } from './dateService';

export const PREMIUM_DURATION_DAYS = 30;
export const PREMIUM_DURATION_MS = PREMIUM_DURATION_DAYS * 24 * 60 * 60 * 1000;

export interface PremiumCountdownBreakdown {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

export interface ResolvedMembershipStatus {
  /** True only when membership is Premium, unexpired, AND premiumAccessEnabled is ON */
  isPremiumActive: boolean;
  /** True when user holds a valid, unexpired 30-day Premium membership regardless of ON/OFF toggle */
  hasActivePremiumMembership: boolean;
  /** Current state of the user's Premium access toggle (false when paused or not an active Premium member) */
  isPremiumAccessEnabled: boolean;
  /** True when user has an active unexpired Premium membership but temporarily toggled access OFF */
  isPremiumPaused: boolean;
  isExpired: boolean;
  hasPreviouslyExpired: boolean;
  effectiveTier: MembershipTier;
  status: SubscriptionStatus;
  startedAt?: string;
  expiresAt?: string;
  expiredAt?: string;
  remainingMs: number;
  countdown: PremiumCountdownBreakdown;
  isLegacyDerived: boolean;
}

let serverTimeOffsetMs = 0;
let serverTimeHasSynced = false;
let serverSyncPromise: Promise<number> | null = null;

export function parseTimestampMs(value?: string | null): number | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export function getSynchronizedNowMs(explicitNowMs?: number): number {
  if (typeof explicitNowMs === 'number' && Number.isFinite(explicitNowMs)) {
    return explicitNowMs;
  }
  return Date.now() + serverTimeOffsetMs;
}

export function getServerTimeOffsetMs(): number {
  return serverTimeOffsetMs;
}

export function hasServerTimeSynced(): boolean {
  return serverTimeHasSynced;
}

export function setServerTimeOffsetMs(offsetMs: number): void {
  if (typeof offsetMs === 'number' && Number.isFinite(offsetMs)) {
    serverTimeOffsetMs = offsetMs;
    serverTimeHasSynced = true;
  }
}

export function resetServerTimeOffsetForTests(): void {
  serverTimeOffsetMs = 0;
  serverTimeHasSynced = false;
  serverSyncPromise = null;
}

/**
 * Synchronizes local clock drift against `/api/server-time` so countdown and
 * 30-day expiration evaluation stay accurate even if the user's device clock drifts.
 */
export async function syncServerTimeOffset(
  fetchImpl?: typeof fetch
): Promise<number> {
  const fetcher =
    fetchImpl || (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);
  if (!fetcher) return serverTimeOffsetMs;

  if (serverSyncPromise) return serverSyncPromise;

  serverSyncPromise = (async () => {
    try {
      const reqStartMs = Date.now();
      const response = await fetcher('/api/server-time', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return serverTimeOffsetMs;
      const payload = (await response.json()) as { serverNowMs?: number; serverNowIso?: string };
      const reqEndMs = Date.now();
      const rttHalf = Math.max(0, Math.round((reqEndMs - reqStartMs) / 2));

      const rawServerMs =
        typeof payload?.serverNowMs === 'number' && Number.isFinite(payload.serverNowMs)
          ? payload.serverNowMs
          : parseTimestampMs(payload?.serverNowIso);

      if (rawServerMs !== null) {
        serverTimeOffsetMs = rawServerMs + rttHalf - reqEndMs;
        serverTimeHasSynced = true;
      }
    } catch {
      // Gracefully keep last known offset (or 0 in offline/test environments)
    } finally {
      serverSyncPromise = null;
    }
    return serverTimeOffsetMs;
  })();

  return serverSyncPromise;
}

export function getCountdownBreakdown(
  expiresAtIso?: string | null,
  explicitNowMs?: number
): PremiumCountdownBreakdown {
  const nowMs = getSynchronizedNowMs(explicitNowMs);
  const expiresMs = parseTimestampMs(expiresAtIso);
  if (expiresMs === null) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isExpired: true,
    };
  }

  const totalMs = Math.max(0, expiresMs - nowMs);
  if (totalMs <= 0) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isExpired: true,
    };
  }

  const totalSeconds = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs,
    days,
    hours,
    minutes,
    seconds,
    isExpired: false,
  };
}

/**
 * Formats expiration timestamp into user's local timezone with unambiguous date, time, and TZ label
 * (e.g., "1 Desember 2026, 10.00 WIB").
 */
export function formatMembershipExpiryDate(
  expiresAtIso?: string | null,
  language: AppLanguage = 'id',
  timeZone?: string
): string {
  const ms = parseTimestampMs(expiresAtIso);
  if (ms === null) return '—';
  const date = new Date(ms);

  try {
    const locale = language === 'en' ? 'en-US' : 'id-ID';
    const formatter = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
      ...(timeZone ? { timeZone } : {}),
    });
    return formatter.format(date);
  } catch {
    return date.toLocaleString(language === 'en' ? 'en-US' : 'id-ID');
  }
}

function appendMembershipHistoryEntry(
  user: UserProfile,
  tier: MembershipTier,
  effectiveAtIso: string,
  source: MembershipHistoryEntry['source']
): void {
  const effectiveDate =
    resolveLocalDateString(effectiveAtIso) || getLocalDateString(new Date(effectiveAtIso));
  user.membershipHistory = Array.isArray(user.membershipHistory)
    ? [...user.membershipHistory]
    : [];

  const last = user.membershipHistory[user.membershipHistory.length - 1];
  if (last && last.tier === tier && last.effectiveDate === effectiveDate && last.source === source) {
    last.effectiveAt = effectiveAtIso;
    return;
  }

  user.membershipHistory.push({
    id: `mh_${effectiveDate}_${tier}_${source || 'sync'}_${user.membershipHistory.length + 1}`,
    tier,
    effectiveDate,
    effectiveAt: effectiveAtIso,
    source,
  });
}

function resolveCandidatePremiumWindow(user: UserProfile): {
  startedAt?: string;
  expiresAt?: string;
  startedMs: number | null;
  expiresMs: number | null;
  isLegacyDerived: boolean;
} {
  const explicitStartedMs = parseTimestampMs(user.premiumStartedAt);
  const explicitExpiresMs = parseTimestampMs(user.premiumExpiresAt);
  const verifiedMs = parseTimestampMs(user.subscriptionVerifiedAt);
  const selectedPlanMs = parseTimestampMs(user.selectedPlanAt);

  if (explicitExpiresMs !== null) {
    const derivedStartMs =
      explicitStartedMs ?? verifiedMs ?? explicitExpiresMs - PREMIUM_DURATION_MS;
    return {
      startedAt: user.premiumStartedAt || new Date(derivedStartMs).toISOString(),
      expiresAt: user.premiumExpiresAt,
      startedMs: derivedStartMs,
      expiresMs: explicitExpiresMs,
      isLegacyDerived: false,
    };
  }

  // Legacy Premium account compatibility:
  // Only derive a 30-day window from pre-existing verified/plan timestamp (NEVER from nowMs),
  // so legacy accounts cannot bypass expiry or reset 30 days on every login.
  // Tampered accounts without any verified/plan anchor get NO window and are denied.
  const hasPremiumMarker =
    user.membershipTier === 'premium' ||
    user.subscriptionStatus === 'premium_active' ||
    user.subscriptionStatus === 'premium_selected' ||
    user.subscriptionStatus === 'premium_pending_verification';

  if (hasPremiumMarker && !user.premiumExpiredAt) {
    const anchorMs = explicitStartedMs ?? verifiedMs ?? selectedPlanMs;
    if (anchorMs !== null) {
      const legacyExpiresMs = anchorMs + PREMIUM_DURATION_MS;
      return {
        startedAt: new Date(anchorMs).toISOString(),
        expiresAt: new Date(legacyExpiresMs).toISOString(),
        startedMs: anchorMs,
        expiresMs: legacyExpiresMs,
        isLegacyDerived: true,
      };
    }
  }

  return {
    startedAt: user.premiumStartedAt,
    expiresAt: undefined,
    startedMs: explicitStartedMs,
    expiresMs: null,
    isLegacyDerived: false,
  };
}

/**
 * Authoritative evaluator for STARTSET Premium 30-day membership status.
 * Enforces strict server-synchronized expiration regardless of stale client tier strings.
 */
export function resolveMembershipStatus(
  user?: UserProfile | null,
  explicitNowMs?: number
): ResolvedMembershipStatus {
  const nowMs = getSynchronizedNowMs(explicitNowMs);

  if (!user) {
    return {
      isPremiumActive: false,
      hasActivePremiumMembership: false,
      isPremiumAccessEnabled: false,
      isPremiumPaused: false,
      isExpired: false,
      hasPreviouslyExpired: false,
      effectiveTier: 'free',
      status: 'none',
      remainingMs: 0,
      countdown: getCountdownBreakdown(null, nowMs),
      isLegacyDerived: false,
    };
  }

  const window = resolveCandidatePremiumWindow(user);
  const expiredMs = parseTimestampMs(user.premiumExpiredAt);

  const hasExplicitFreeOrExpiredStatus =
    user.membershipTier === 'free' ||
    user.subscriptionStatus === 'free_selected' ||
    user.subscriptionStatus === 'premium_expired';

  const hasInvalidatedByExpiryRecord =
    expiredMs !== null && (window.startedMs === null || expiredMs >= window.startedMs);

  const hasPremiumTierIntent =
    !hasExplicitFreeOrExpiredStatus &&
    (user.membershipTier === 'premium' || user.subscriptionStatus === 'premium_active');

  const isWindowCurrentlyValid =
    window.expiresMs !== null && window.expiresMs > nowMs && !hasInvalidatedByExpiryRecord;

  const hasActivePremiumMembership = Boolean(hasPremiumTierIntent && isWindowCurrentlyValid);
  const isPremiumAccessEnabled = hasActivePremiumMembership
    ? user.premiumAccessEnabled !== false
    : false;
  const isPremiumPaused = hasActivePremiumMembership && !isPremiumAccessEnabled;
  const isPremiumActive = hasActivePremiumMembership && isPremiumAccessEnabled;

  // Countdown keeps running as long as the 30-day membership window is active,
  // regardless of whether the user temporarily paused Premium feature access.
  const countdown = hasActivePremiumMembership
    ? getCountdownBreakdown(window.expiresAt, nowMs)
    : {
        totalMs: 0,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isExpired: true,
      };

  const hasHistoricalExpiryTimestamp = Boolean(
    expiredMs !== null || (window.expiresMs !== null && window.expiresMs <= nowMs)
  );
  const isExpired =
    !hasActivePremiumMembership &&
    (user.subscriptionStatus === 'premium_expired' || hasHistoricalExpiryTimestamp);

  return {
    isPremiumActive,
    hasActivePremiumMembership,
    isPremiumAccessEnabled,
    isPremiumPaused,
    isExpired,
    hasPreviouslyExpired: isExpired,
    effectiveTier: hasActivePremiumMembership ? 'premium' : 'free',
    status: hasActivePremiumMembership
      ? 'premium_active'
      : isExpired
      ? 'premium_expired'
      : 'free_selected',
    startedAt: window.startedAt,
    expiresAt: window.expiresAt,
    expiredAt:
      user.premiumExpiredAt ||
      (isExpired && window.expiresAt ? window.expiresAt : undefined),
    remainingMs: countdown.totalMs,
    countdown,
    isLegacyDerived: window.isLegacyDerived,
  };
}

/**
 * Activates a fresh 30-day Premium period, or extends an already-active Premium
 * membership by adding 30 days onto its existing expiration timestamp without
 * cutting remaining days short.
 */
export function activateOrExtendPremiumProfile(
  user: UserProfile,
  options?: {
    nowMs?: number;
    billingCycle?: SubscriptionBillingCycle;
    priceIdr?: number;
    source?: 'initial_plan' | 'upgrade';
  }
): UserProfile {
  const nowMs = getSynchronizedNowMs(options?.nowMs);
  const nowIso = new Date(nowMs).toISOString();
  const currentStatus = resolveMembershipStatus(user, nowMs);

  let nextStartedAt = nowIso;
  let nextExpiresMs = nowMs + PREMIUM_DURATION_MS;
  let nextVerifiedAt = nowIso;

  if (currentStatus.hasActivePremiumMembership && currentStatus.expiresAt) {
    const currentExpiresMs = parseTimestampMs(currentStatus.expiresAt);
    if (currentExpiresMs !== null && currentExpiresMs > nowMs) {
      nextStartedAt = currentStatus.startedAt || user.premiumStartedAt || nowIso;
      nextExpiresMs = currentExpiresMs + PREMIUM_DURATION_MS;
      nextVerifiedAt = user.subscriptionVerifiedAt || nextStartedAt;
    }
  }

  const nextExpiresAt = new Date(nextExpiresMs).toISOString();
  const source: MembershipHistoryEntry['source'] =
    options?.source ||
    (user.membershipHistory && user.membershipHistory.length > 0 ? 'upgrade' : 'initial_plan');

  if (!currentStatus.hasActivePremiumMembership || !user.membershipHistory?.length) {
    appendMembershipHistoryEntry(user, 'premium', nowIso, source);
  }

  user.membershipTier = 'premium';
  user.subscriptionStatus = 'premium_active';
  user.subscriptionBillingCycle = options?.billingCycle || user.subscriptionBillingCycle || 'monthly';
  user.subscriptionPriceIdr =
    options?.priceIdr !== undefined ? options.priceIdr : (user.subscriptionPriceIdr || 49999);
  user.subscriptionVerifiedAt = nextVerifiedAt;
  user.selectedPlanAt = nowIso;
  user.premiumStartedAt = nextStartedAt;
  user.premiumExpiresAt = nextExpiresAt;
  user.premiumExpiredAt = undefined;
  user.premiumAccessEnabled = true;
  user.premiumAccessUpdatedAt = nowIso;

  if (user.assessment) {
    user.assessment.selectedPlan = 'premium';
  }

  return user;
}

/**
 * Transitions an account to Regular/Free when its 30-day Premium period expires
 * (or when stale Premium fields exist without a valid unexpired window), while
 * preserving ALL user workouts, nutrition logs, body composition, and progress history.
 * Does NOT expire an active Premium account merely because the user toggled access OFF.
 */
export function expirePremiumProfileIfNeeded(
  user: UserProfile,
  explicitNowMs?: number
): { user: UserProfile; expired: boolean; changed: boolean } {
  const nowMs = getSynchronizedNowMs(explicitNowMs);
  const status = resolveMembershipStatus(user, nowMs);

  if (status.hasActivePremiumMembership) {
    // One-time persistence of deterministic legacy expiration window so it stays synced across devices
    if (status.isLegacyDerived && status.startedAt && status.expiresAt) {
      user.premiumStartedAt = status.startedAt;
      user.premiumExpiresAt = status.expiresAt;
      return { user, expired: false, changed: true };
    }
    return { user, expired: false, changed: false };
  }

  const hasStalePremiumState =
    user.membershipTier === 'premium' ||
    user.subscriptionStatus === 'premium_active' ||
    user.subscriptionStatus === 'premium_selected' ||
    user.subscriptionStatus === 'premium_pending_verification' ||
    user.assessment?.selectedPlan === 'premium';

  if (!hasStalePremiumState) {
    return { user, expired: false, changed: false };
  }

  const nowIso = new Date(nowMs).toISOString();
  const effectiveExpiryIso =
    status.expiresAt && (parseTimestampMs(status.expiresAt) ?? Infinity) <= nowMs
      ? status.expiresAt
      : nowIso;

  if (status.startedAt && !user.premiumStartedAt) {
    user.premiumStartedAt = status.startedAt;
  }
  if (status.expiresAt && !user.premiumExpiresAt) {
    user.premiumExpiresAt = status.expiresAt;
  }

  user.membershipTier = 'free';
  user.subscriptionStatus = 'free_selected';
  user.subscriptionPriceIdr = 0;
  user.premiumExpiredAt = user.premiumExpiredAt || effectiveExpiryIso;
  user.selectedPlanAt = effectiveExpiryIso;
  user.premiumAccessEnabled = false;
  user.premiumAccessUpdatedAt = effectiveExpiryIso;

  if (user.assessment) {
    user.assessment.selectedPlan = 'free';
  }

  const latestHistory =
    Array.isArray(user.membershipHistory) && user.membershipHistory.length > 0
      ? user.membershipHistory[user.membershipHistory.length - 1]
      : undefined;
  if (!latestHistory || latestHistory.tier !== 'free') {
    appendMembershipHistoryEntry(user, 'free', effectiveExpiryIso, 'expired');
  }

  return { user, expired: true, changed: true };
}

export type PremiumToggleFailureReason =
  | 'missing_user'
  | 'unauthorized'
  | 'not_premium'
  | 'expired';

export interface SetPremiumAccessResult {
  success: boolean;
  changed: boolean;
  user: UserProfile | null;
  reason?: PremiumToggleFailureReason;
}

/**
 * Toggles temporary Premium feature access ON/OFF for an active, unexpired Premium user.
 * NEVER modifies premiumStartedAt, premiumExpiresAt, premiumExpiredAt, membershipTier,
 * subscriptionStatus, or membershipHistory. Rejects Regular/Free and Expired users.
 */
export function setPremiumAccessEnabledOnProfile(
  user: UserProfile | null | undefined,
  enabled: boolean,
  explicitNowMs?: number
): SetPremiumAccessResult {
  if (!user) {
    return { success: false, changed: false, user: null, reason: 'missing_user' };
  }

  const nowMs = getSynchronizedNowMs(explicitNowMs);
  const status = resolveMembershipStatus(user, nowMs);

  if (!status.hasActivePremiumMembership) {
    if (status.isExpired) {
      const expRes = expirePremiumProfileIfNeeded(user, nowMs);
      if (user.premiumAccessEnabled !== false) {
        user.premiumAccessEnabled = false;
      }
      return {
        success: false,
        changed: expRes.changed,
        user,
        reason: 'expired',
      };
    }
    return {
      success: false,
      changed: false,
      user,
      reason: 'not_premium',
    };
  }

  const currentEnabled = user.premiumAccessEnabled !== false;
  if (currentEnabled === enabled && user.premiumAccessEnabled === enabled) {
    return { success: true, changed: false, user };
  }

  user.premiumAccessEnabled = enabled;
  user.premiumAccessUpdatedAt = new Date(nowMs).toISOString();

  return { success: true, changed: true, user };
}
