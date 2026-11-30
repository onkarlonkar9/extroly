export type DiscoveryDateWindow = 'any' | 'today' | 'tonight' | 'tomorrow' | 'weekend' | 'custom';

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

interface IstDate {
  year: number;
  month: number;
  day: number;
  weekday: number;
}

function istDateAt(date: Date): IstDate {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  return { year, month, day, weekday: new Date(Date.UTC(year, month, day)).getUTCDay() };
}

function istMidnightUtc(date: IstDate, daysFromDate = 0): Date {
  return new Date(Date.UTC(date.year, date.month, date.day + daysFromDate) - IST_OFFSET_MS);
}

export interface DiscoveryDateBounds {
  from: Date;
  to: Date;
}

/** Calendar windows are computed in Asia/Kolkata (UTC+05:30), regardless of host timezone. */
export function dateBoundsForWindow(
  window: Exclude<DiscoveryDateWindow, 'any' | 'custom'>,
  now = new Date(),
): DiscoveryDateBounds {
  const today = istDateAt(now);
  const start = istMidnightUtc(today);

  switch (window) {
    case 'today':
      return { from: start, to: istMidnightUtc(today, 1) };
    case 'tonight':
      return {
        from: new Date(start.getTime() + 18 * 60 * 60 * 1000),
        to: istMidnightUtc(today, 1),
      };
    case 'tomorrow':
      return { from: istMidnightUtc(today, 1), to: istMidnightUtc(today, 2) };
    case 'weekend': {
      const daysUntilSaturday = today.weekday === 0 ? -1 : 6 - today.weekday;
      const weekendStart = istMidnightUtc(today, daysUntilSaturday);
      return { from: weekendStart, to: new Date(weekendStart.getTime() + 2 * DAY_MS) };
    }
  }
}

export function dateBoundsForCustom(fromDate: string, toDate: string): DiscoveryDateBounds {
  const fromCalendarDate = new Date(`${fromDate}T00:00:00.000Z`);
  const toCalendarDate = new Date(`${toDate}T00:00:00.000Z`);
  return {
    from: new Date(fromCalendarDate.getTime() - IST_OFFSET_MS),
    to: new Date(toCalendarDate.getTime() + DAY_MS - IST_OFFSET_MS),
  };
}
