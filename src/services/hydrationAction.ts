import { UserProfile } from '../types';
import { StorageService } from './storageService';

export type WaterActionKind = 'add' | 'reset';

export interface RunWaterActionParams {
  action: WaterActionKind;
  amountMl?: number;
  currentUser: UserProfile | null;
  onUpdateUser: (updatedUser: UserProfile) => void;
  persistToFirestore?: (updatedUser: UserProfile) => Promise<void>;
  nowMs?: number;
  eventTimeStamp?: number;
}

export interface RunWaterActionResult {
  status: 'updated' | 'deduplicated' | 'failed';
  user: UserProfile | null;
  firestoreTriggered: boolean;
}

export interface HydrationControllerOptions {
  duplicateWindowMs?: number;
}

export function createHydrationActionController(options?: HydrationControllerOptions) {
  const duplicateWindowMs = options?.duplicateWindowMs ?? 80;
  let inFlight = false;
  let lastActionKey: string | null = null;
  let lastAcceptedAtMs = -Infinity;
  let lastEventTimeStamp: number | null = null;

  return {
    runWaterAction(params: RunWaterActionParams): RunWaterActionResult {
      const nowMs = params.nowMs ?? Date.now();
      const actionKey =
        params.action === 'reset' ? 'reset' : `add:${params.amountMl ?? 0}`;

      if (inFlight) {
        return {
          status: 'deduplicated',
          user: params.currentUser,
          firestoreTriggered: false,
        };
      }

      if (
        typeof params.eventTimeStamp === 'number' &&
        params.eventTimeStamp > 0 &&
        lastEventTimeStamp !== null &&
        params.eventTimeStamp === lastEventTimeStamp &&
        lastActionKey === actionKey
      ) {
        return {
          status: 'deduplicated',
          user: params.currentUser,
          firestoreTriggered: false,
        };
      }

      if (lastActionKey === actionKey && nowMs - lastAcceptedAtMs < duplicateWindowMs) {
        return {
          status: 'deduplicated',
          user: params.currentUser,
          firestoreTriggered: false,
        };
      }

      inFlight = true;
      try {
        const updated =
          params.action === 'reset'
            ? StorageService.resetWaterIntake(params.currentUser)
            : StorageService.addWaterIntake(params.amountMl ?? 0, params.currentUser);

        if (!updated) {
          return {
            status: 'failed',
            user: null,
            firestoreTriggered: false,
          };
        }

        lastActionKey = actionKey;
        lastAcceptedAtMs = nowMs;
        lastEventTimeStamp =
          typeof params.eventTimeStamp === 'number' && params.eventTimeStamp > 0
            ? params.eventTimeStamp
            : null;

        params.onUpdateUser(updated);

        let firestoreTriggered = false;
        if (
          params.persistToFirestore &&
          !StorageService.isGuestUser(updated) &&
          Boolean(updated.id)
        ) {
          firestoreTriggered = true;
          Promise.resolve(params.persistToFirestore(updated)).catch((err) => {
            console.warn('Hydration Firestore persistence failed:', err);
          });
        }

        return {
          status: 'updated',
          user: updated,
          firestoreTriggered,
        };
      } finally {
        inFlight = false;
      }
    },

    resetGuard(): void {
      inFlight = false;
      lastActionKey = null;
      lastAcceptedAtMs = -Infinity;
      lastEventTimeStamp = null;
    },
  };
}
