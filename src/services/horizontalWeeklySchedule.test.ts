import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

describe('Horizontal Weekly Schedule Redesign', () => {
  it('renders a compact horizontal 7-day track with internal mobile scroll and 7-column desktop grid', () => {
    const src = read('src/components/WeeklyScheduleSection.tsx');
    assert.ok(src.includes('data-testid="weekly-schedule-horizontal-track"'));
    assert.ok(src.includes('overflow-x-auto'));
    assert.ok(src.includes('lg:grid lg:grid-cols-7 lg:overflow-x-visible'));
    assert.ok(src.includes('min-w-0 max-w-full overflow-hidden'));
    assert.ok(src.includes('ss-card-primary rounded-2xl'));
  });

  it('uses distinct athletic outlined states for today, completed, rest, and upcoming days', () => {
    const src = read('src/components/WeeklyScheduleSection.tsx');
    assert.ok(src.includes('border-[#2563EB] dark:border-[#3B82F6]'), 'Today must highlight in blue');
    assert.ok(src.includes('border-emerald-300/90 dark:border-emerald-700/65'), 'Completed must use green indicator');
    assert.ok(src.includes('bg-[#F5F7FA] dark:bg-[#0D1629]'), 'Rest day must use neutral surface');
    assert.ok(src.includes('border-[#DCE3ED] dark:border-[#243B61]'), 'Upcoming must use subtle outline');
    assert.ok(src.includes('data-day-status='));
  });

  it('preserves View All toggle opening full detailed schedule without losing workout info', () => {
    const src = read('src/components/WeeklyScheduleSection.tsx');
    assert.ok(src.includes('data-testid="weekly-schedule-view-all-btn"'));
    assert.ok(src.includes('data-testid="weekly-schedule-full-list"'));
    assert.ok(src.includes('day.exercises.length'));
    assert.ok(src.includes('estimatedMinutes'));
    assert.ok(src.includes("onClick={() => onSelectDay(day.dayNumber)}"));
  });

  it('wires real cycle dates via shiftLocalDate in Dashboard and preserves Montserrat + Inter', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    assert.ok(dashboard.includes('shiftLocalDate(todaySchedule.cycleStartDateKey, scheduleIndex)'));
    assert.ok(dashboard.includes('dateKey,'));

    const weekly = read('src/components/WeeklyScheduleSection.tsx');
    assert.ok(weekly.includes('font-extrabold uppercase tracking-tight font-display'));
    assert.ok(weekly.includes('font-bold font-display'));
    assert.ok(weekly.includes('font-sans'));
  });
});
