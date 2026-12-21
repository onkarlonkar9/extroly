import {
  clampDateToRange,
  dayStart,
  formatCompactScheduleDate,
  formatScheduleTime,
  refreshStaleSchedule,
  resolveScheduleUpdate,
} from '../utils/scheduleSelection';

describe('scheduleSelection date/time confirmation helpers', () => {
  it('clamps selected dates within minimumDate and maximumDate boundaries', () => {
    const min = new Date('2026-12-10T00:00:00.000Z');
    const max = new Date('2026-12-20T23:59:59.000Z');

    expect(clampDateToRange(new Date('2026-12-09T10:00:00.000Z'), min, max).toISOString()).toBe(
      min.toISOString(),
    );
    expect(clampDateToRange(new Date('2026-12-22T10:00:00.000Z'), min, max).toISOString()).toBe(
      max.toISOString(),
    );
    expect(clampDateToRange(new Date('2026-12-15T10:00:00.000Z'), min, max).toISOString()).toBe(
      '2026-12-15T10:00:00.000Z',
    );
  });

  it('preserves existing duration when changing date or start time', () => {
    const start = new Date(2026, 11, 10, 10, 0, 0, 0);
    const end = new Date(2026, 11, 10, 13, 30, 0, 0); // 3.5h duration

    const afterDate = resolveScheduleUpdate('date', start, end, new Date(2026, 11, 14, 0, 0, 0));
    const nextStartAfterDate = new Date(afterDate.startTime);
    const nextEndAfterDate = new Date(afterDate.endTime);
    expect(nextStartAfterDate.getDate()).toBe(14);
    expect(nextEndAfterDate.getTime() - nextStartAfterDate.getTime()).toBe(3.5 * 60 * 60 * 1000);

    const afterStart = resolveScheduleUpdate(
      'start',
      start,
      end,
      new Date(2026, 11, 10, 17, 15, 0),
    );
    const s2 = new Date(afterStart.startTime);
    const e2 = new Date(afterStart.endTime);
    expect(s2.getHours()).toBe(17);
    expect(s2.getMinutes()).toBe(15);
    expect(e2.getHours()).toBe(20);
    expect(e2.getMinutes()).toBe(45);
  });

  it('rolls end time onto next morning when an evening meetup ends after midnight', () => {
    const start = new Date(2026, 11, 10, 22, 0, 0, 0);
    const end = new Date(2026, 11, 10, 23, 30, 0, 0);
    const afterMidnightEnd = new Date(2026, 11, 10, 1, 0, 0, 0);

    const resolved = resolveScheduleUpdate('end', start, end, afterMidnightEnd);
    const resolvedEnd = new Date(resolved.endTime);
    expect(resolvedEnd.getTime() - start.getTime()).toBe(3 * 60 * 60 * 1000);
    expect(resolvedEnd.getDate()).toBe(11);
  });

  it('bumps stale draft timestamps forward while keeping valid future schedules intact', () => {
    const stale = refreshStaleSchedule('2020-01-01T10:00:00.000Z', '2020-01-01T12:00:00.000Z');
    expect(new Date(stale.startTime).getTime()).toBeGreaterThan(Date.now());
    expect(new Date(stale.endTime).getTime() - new Date(stale.startTime).getTime()).toBe(
      2 * 60 * 60 * 1000,
    );

    const futureStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
    expect(refreshStaleSchedule(futureStart, futureEnd)).toEqual({
      startTime: futureStart,
      endTime: futureEnd,
    });
  });

  it('formats dates and day starts cleanly', () => {
    const sample = new Date(2026, 11, 12, 16, 45, 0);
    expect(dayStart(sample).getHours()).toBe(0);
    expect(dayStart(sample).getMinutes()).toBe(0);
    expect(formatCompactScheduleDate(sample)).toBeTruthy();
    expect(formatScheduleTime(sample)).toBeTruthy();
  });
});
