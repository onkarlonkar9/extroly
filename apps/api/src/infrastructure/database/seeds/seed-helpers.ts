import { createHash } from 'node:crypto';

/**
 * Stable UUID for a seed record (RFC 4122 version-5 layout over SHA-1), so every run targets
 * the same rows and `ON CONFLICT` keeps the seed idempotent.
 */
export function seedId(key: string): string {
  const bytes = createHash('sha1').update(`extroly-seed:${key}`).digest().subarray(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** The instant that is `hour:minute` Asia/Kolkata wall-clock time, `dayOffset` days from `now`. */
export function istTime(now: Date, dayOffset: number, hour: number, minute = 0): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const wallClockAsUtc = Date.UTC(
    ist.getUTCFullYear(),
    ist.getUTCMonth(),
    ist.getUTCDate() + dayOffset,
    hour,
    minute,
  );
  return new Date(wallClockAsUtc - IST_OFFSET_MS);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

/** `"{smaller}:{larger}"`, matching conversations.direct_pair_key and uuid ordering. */
export function directPairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

/** Order a pair the way user_connections requires (`user_a_id < user_b_id`). */
export function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}
