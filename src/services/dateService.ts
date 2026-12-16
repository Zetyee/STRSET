import { AppLanguage } from '../types';

const CALENDAR_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the user's active IANA timezone (e.g. 'Asia/Jakarta'), falling back safely to 'Asia/Jakarta'.
 */
export function getUserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved && typeof resolved === 'string') {
      return resolved;
    }
  } catch {
    // Ignore environments without full Intl timeZone resolution
  }
  return 'Asia/Jakarta';
}

function formatFallbackLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a Date into YYYY-MM-DD in the specified or detected local timezone (never UTC-shifted).
 */
export function getLocalDateString(d: Date = new Date(), timeZone?: string): string {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) {
    d = new Date();
  }

  const targetTz = timeZone || getUserTimeZone();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: targetTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fall back to Date local components if targetTz is unsupported
  }

  return formatFallbackLocalDate(d);
}

/**
 * Extracts YYYY-MM-DD prefix from keys such as '2026-10-21_day_2'.
 */
export function extractDateFromKey(key: string): string | null {
  if (!key || typeof key !== 'string') return null;
  const match = key.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

/**
 * Converts a YYYY-MM-DD calendar string or ISO timestamp into a local calendar YYYY-MM-DD string.
 */
export function resolveLocalDateString(
  raw: string | undefined | null,
  timeZone?: string
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (CALENDAR_DATE_REGEX.test(trimmed)) return trimmed;
  if (trimmed.includes('T')) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalDateString(parsed, timeZone);
    }
  }
  return extractDateFromKey(trimmed);
}

function parseCalendarParts(dateKey: string): { year: number; month: number; day: number } | null {
  if (!dateKey || !CALENDAR_DATE_REGEX.test(dateKey)) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m, day: d };
}

/**
 * Shifts a YYYY-MM-DD calendar key by `deltaDays` using pure UTC calendar math (immune to DST shifts).
 */
export function shiftLocalDate(dateKey: string, deltaDays: number): string {
  const parts = parseCalendarParts(dateKey);
  if (!parts) return dateKey;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Exact signed calendar day difference (`toKey - fromKey` in whole days).
 */
export function diffCalendarDays(fromKey: string, toKey: string): number {
  const a = parseCalendarParts(fromKey);
  const b = parseCalendarParts(toKey);
  if (!a || !b) return 0;
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86400000);
}

/**
 * Formats a YYYY-MM-DD calendar key into a human-friendly localized date badge (e.g. "Rabu, 21 Okt 2026").
 */
export function formatDisplayDate(dateKey: string, language: AppLanguage = 'id'): string {
  const parts = parseCalendarParts(dateKey);
  if (!parts) return dateKey;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const weekdayIdx = utc.getUTCDay(); // 0 = Sun ... 6 = Sat

  const weekdaysId = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const weekdaysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthsId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const dayName = language === 'en' ? weekdaysEn[weekdayIdx] : weekdaysId[weekdayIdx];
  const monthName = (language === 'en' ? monthsEn : monthsId)[parts.month - 1] || '';

  return language === 'en'
    ? `${dayName}, ${monthName} ${parts.day}, ${parts.year}`
    : `${dayName}, ${parts.day} ${monthName} ${parts.year}`;
}

/**
 * Computes milliseconds remaining until the next 00:00:00.250 in `timeZone`.
 */
export function getMsUntilNextLocalMidnight(
  now: Date = new Date(),
  timeZone?: string
): number {
  const targetTz = timeZone || getUserTimeZone();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: targetTz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const hour = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10) % 24;
    const minute = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
    const second = parseInt(parts.find((p) => p.type === 'second')?.value || '0', 10);
    const elapsedSecondsToday = hour * 3600 + minute * 60 + second;
    const remainingMs = (86400 - elapsedSecondsToday) * 1000 - now.getMilliseconds() + 250;
    return Math.max(1000, Math.min(86405000, remainingMs));
  } catch {
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      250
    );
    return Math.max(1000, nextMidnight.getTime() - now.getTime());
  }
}

export interface AutoDateRolloverController {
  getCurrentDateKey: () => string;
  checkNow: (customNow?: Date) => boolean;
  start: () => void;
  stop: () => void;
}

/**
 * Framework-agnostic midnight & wake-drift rollover controller.
 * Shared by React `useAutoDateRollover` hook and automated Node tests.
 */
export function createAutoDateRolloverController(options: {
  timeZone?: string;
  nowProvider?: () => Date;
  onDateChange: (nextDateKey: string, prevDateKey: string) => void;
  driftIntervalMs?: number;
}): AutoDateRolloverController {
  const nowProvider = options.nowProvider || (() => new Date());
  const driftIntervalMs = options.driftIntervalMs ?? 30_000;
  let currentDateKey = getLocalDateString(nowProvider(), options.timeZone);
  let midnightTimer: ReturnType<typeof setTimeout> | null = null;
  let driftTimer: ReturnType<typeof setInterval> | null = null;
  let active = false;

  const armMidnightTimer = () => {
    if (!active) return;
    if (midnightTimer !== null) {
      clearTimeout(midnightTimer);
      midnightTimer = null;
    }
    const msUntilMidnight = getMsUntilNextLocalMidnight(nowProvider(), options.timeZone);
    midnightTimer = setTimeout(() => {
      checkNow();
      armMidnightTimer();
    }, msUntilMidnight);
  };

  const checkNow = (customNow?: Date): boolean => {
    const latestKey = getLocalDateString(customNow || nowProvider(), options.timeZone);
    if (latestKey !== currentDateKey) {
      const prevKey = currentDateKey;
      currentDateKey = latestKey;
      options.onDateChange(latestKey, prevKey);
      if (active) {
        armMidnightTimer();
      }
      return true;
    }
    return false;
  };

  const handleVisibility = () => {
    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      checkNow();
      if (active) armMidnightTimer();
    }
  };

  const handleWindowFocus = () => {
    checkNow();
    if (active) armMidnightTimer();
  };

  const start = () => {
    if (active) return;
    active = true;
    checkNow();
    armMidnightTimer();
    driftTimer = setInterval(() => {
      checkNow();
    }, driftIntervalMs);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleWindowFocus);
      window.addEventListener('pageshow', handleWindowFocus);
    }
  };

  const stop = () => {
    active = false;
    if (midnightTimer !== null) {
      clearTimeout(midnightTimer);
      midnightTimer = null;
    }
    if (driftTimer !== null) {
      clearInterval(driftTimer);
      driftTimer = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('pageshow', handleWindowFocus);
    }
  };

  return {
    getCurrentDateKey: () => currentDateKey,
    checkNow,
    start,
    stop,
  };
}
