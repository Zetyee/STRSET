import { useEffect, useRef, useState } from 'react';
import {
  createAutoDateRolloverController,
  getLocalDateString,
} from '../services/dateService';

/**
 * React hook returning a reactive local calendar date key (`YYYY-MM-DD`).
 * Automatically rolls over at local midnight, on tab visibility resume, window focus, pageshow,
 * and periodic 30s wake-drift checks without requiring a manual page reload.
 */
export function useAutoDateRollover(
  timeZone?: string,
  onDateChange?: (nextDateKey: string, prevDateKey: string) => void
): { currentDateKey: string; checkRolloverNow: () => void } {
  const [currentDateKey, setCurrentDateKey] = useState<string>(() =>
    getLocalDateString(new Date(), timeZone)
  );
  const onChangeRef = useRef(onDateChange);
  onChangeRef.current = onDateChange;

  const controllerRef = useRef<ReturnType<typeof createAutoDateRolloverController> | null>(null);

  useEffect(() => {
    const controller = createAutoDateRolloverController({
      timeZone,
      onDateChange: (nextKey, prevKey) => {
        setCurrentDateKey(nextKey);
        if (onChangeRef.current) {
          onChangeRef.current(nextKey, prevKey);
        }
      },
    });

    controllerRef.current = controller;
    setCurrentDateKey(controller.getCurrentDateKey());
    controller.start();

    return () => {
      controller.stop();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [timeZone]);

  return {
    currentDateKey,
    checkRolloverNow: () => {
      controllerRef.current?.checkNow();
    },
  };
}
