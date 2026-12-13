export type SchedulePickerMode = 'date' | 'start' | 'end';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const DEFAULT_DURATION_MS = 2 * HOUR_MS;
const MAX_DURATION_MS = 12 * HOUR_MS;
const MIN_START_LEAD_MS = 30 * 60 * 1000;

export function dayStart(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function clampDateToRange(
  date: Date,
  minimumDate?: Date,
  maximumDate?: Date,
): Date {
  const ms = Number.isNaN(date.getTime()) ? Date.now() : date.getTime();
  if (minimumDate && ms < minimumDate.getTime()) {
    return new Date(minimumDate.getTime());
  }
  if (maximumDate && ms > maximumDate.getTime()) {
    return new Date(maximumDate.getTime());
  }
  return new Date(ms);
}

export function formatCompactScheduleDate(date: Date): string {
  const nowYear = new Date().getFullYear();
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== nowYear ? { year: 'numeric' } : {}),
  });
}

export function formatScheduleTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function validDurationMs(start: Date, end: Date): number {
  const diff = end.getTime() - start.getTime();
  if (diff > 0 && diff <= MAX_DURATION_MS) return diff;
  return DEFAULT_DURATION_MS;
}

export function resolveScheduleUpdate(
  mode: SchedulePickerMode,
  start: Date,
  end: Date,
  selected: Date,
): { startTime: string; endTime: string } {
  const duration = validDurationMs(start, end);

  if (mode === 'date') {
    const nextStart = new Date(start);
    nextStart.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    return {
      startTime: nextStart.toISOString(),
      endTime: new Date(nextStart.getTime() + duration).toISOString(),
    };
  }

  if (mode === 'start') {
    const nextStart = new Date(start);
    nextStart.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    return {
      startTime: nextStart.toISOString(),
      endTime: new Date(nextStart.getTime() + duration).toISOString(),
    };
  }

  const nextEnd = new Date(start);
  nextEnd.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
  if (nextEnd.getTime() <= start.getTime()) {
    const nextDay = new Date(nextEnd.getTime() + DAY_MS);
    if (nextDay.getTime() - start.getTime() <= MAX_DURATION_MS) {
      return {
        startTime: start.toISOString(),
        endTime: nextDay.toISOString(),
      };
    }
  }
  return {
    startTime: start.toISOString(),
    endTime: nextEnd.toISOString(),
  };
}

export function refreshStaleSchedule(
  startIso: string,
  endIso: string,
): { startTime: string; endTime: string } {
  const prevStart = new Date(startIso);
  const prevEnd = new Date(endIso);
  if (!Number.isNaN(prevStart.getTime()) && prevStart.getTime() >= Date.now() + MIN_START_LEAD_MS) {
    return { startTime: startIso, endTime: endIso };
  }

  const duration =
    !Number.isNaN(prevStart.getTime()) && !Number.isNaN(prevEnd.getTime())
      ? validDurationMs(prevStart, prevEnd)
      : DEFAULT_DURATION_MS;

  const nextStart = new Date();
  nextStart.setDate(nextStart.getDate() + 1);
  if (!Number.isNaN(prevStart.getTime())) {
    nextStart.setHours(prevStart.getHours(), prevStart.getMinutes(), 0, 0);
  } else {
    nextStart.setHours(10, 0, 0, 0);
  }

  return {
    startTime: nextStart.toISOString(),
    endTime: new Date(nextStart.getTime() + duration).toISOString(),
  };
}
