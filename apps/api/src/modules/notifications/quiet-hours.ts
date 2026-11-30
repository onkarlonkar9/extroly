const IST_TIME_ZONE = 'Asia/Kolkata';
const IST_CLOCK_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: IST_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function wallClockMinutes(value: string): number {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Returns whether an instant falls in a wall-clock interval in Pune/IST. */
export function isWithinQuietHours(
  now: Date,
  quietStart = '23:00:00',
  quietEnd = '07:00:00',
): boolean {
  const parts = IST_CLOCK_FORMATTER.formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  const current = hour * 60 + minute;
  const start = wallClockMinutes(quietStart);
  const end = wallClockMinutes(quietEnd);
  if (start === end) return true;
  return start < end ? current >= start && current < end : current >= start || current < end;
}
