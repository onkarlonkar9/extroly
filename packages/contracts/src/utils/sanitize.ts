/**
 * Platform-agnostic sanitizers, residential-venue keyword detection, and IST age validation helpers.
 */

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const ISO_DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

// Strip HTML tags (<script>, <b>, <!-- -->) while preserving math comparisons like "5 < 10"
const HTML_TAG_REGEX = /<\/?[a-zA-Z!/?][^>\n]*>/g;
// Strip ASCII C0/C1 control chars (except \n when multiline is true) and zero-width unicode markers
const ZERO_WIDTH_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
// eslint-disable-next-line no-control-regex -- Intentional stripping of C0/C1 control characters
const CONTROL_CHARS_SINGLELINE_REGEX = /[\u0000-\u001F\u007F-\u009F]/g;
// eslint-disable-next-line no-control-regex -- Intentional stripping of C0/C1 control characters except \n
const CONTROL_CHARS_MULTILINE_REGEX = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g;

/**
 * Residential-venue blocklist matching private residences (flats, BHK units, apartments,
 * bungalows, personal rooms/houses, PG/hostel rooms) while avoiding false positives on public
 * cafes such as "Flat White Cafe" or "Indian Coffee House".
 */
export const RESIDENTIAL_VENUE_REGEX =
  /\b(?:flat\s*(?:no\.?|#|\d+)|(?:\d+\s*)?bhk|apartments?|apt\.?\s*(?:no\.?|#)?\s*\d+|bungalows?|(?:my|our)\s+(?:house|home|room|flat|pg|apartment|hostel)|(?:p\.?g\.?|hostel)\s+rooms?)\b/i;

export interface SanitizeOptions {
  multiline?: boolean;
}

/**
 * Strip HTML tags, zero-width formatting characters, and control characters from plain text.
 * Collapses extra whitespace while optionally preserving paragraph newlines.
 */
export function sanitizePlainText(input: string, options: SanitizeOptions = {}): string {
  const { multiline = false } = options;

  let cleaned = input.replace(ZERO_WIDTH_REGEX, '').replace(HTML_TAG_REGEX, '');

  if (multiline) {
    cleaned = cleaned
      .replace(/\r\n?/g, '\n')
      .replace(CONTROL_CHARS_MULTILINE_REGEX, '')
      .replace(/[ \t\f\v]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else {
    cleaned = cleaned.replace(CONTROL_CHARS_SINGLELINE_REGEX, ' ').replace(/\s+/g, ' ').trim();
  }

  return cleaned;
}

/** Returns the matched residential keyword fragment if present, or null when clean. */
export function findResidentialKeywordMatch(text: string): string | null {
  const sanitized = sanitizePlainText(text, { multiline: true });
  const match = RESIDENTIAL_VENUE_REGEX.exec(sanitized);
  return match?.[0] ?? null;
}

/** Returns true if text contains unambiguous private-residence location indicators. */
export function containsResidentialKeywords(text: string): boolean {
  return findResidentialKeywordMatch(text) !== null;
}

export interface IstDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

/** Convert any instant into its calendar Year/Month/Day in Asia/Kolkata (UTC+05:30). */
export function getIstDateParts(date: Date = new Date()): IstDateParts {
  const istInstant = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: istInstant.getUTCFullYear(),
    month: istInstant.getUTCMonth() + 1,
    day: istInstant.getUTCDate(),
  };
}

/** Parse and validate an exact Gregorian YYYY-MM-DD date string (rejects invalid dates like Feb 30). */
export function parseStrictIsoDate(dob: string): IstDateParts | null {
  const match = ISO_DATE_ONLY_REGEX.exec(dob.trim());
  if (!match) {
    return null;
  }

  const yearStr = match[1];
  const monthStr = match[2];
  const dayStr = match[3];
  if (yearStr === undefined || monthStr === undefined || dayStr === undefined) {
    return null;
  }

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/** Calculate exact completed years of age in Asia/Kolkata (IST), or null if dob is invalid. */
export function calculateAgeInIst(dob: string, referenceDate: Date = new Date()): number | null {
  const birth = parseStrictIsoDate(dob);
  if (!birth) {
    return null;
  }

  const today = getIstDateParts(referenceDate);
  let age = today.year - birth.year;

  if (today.month < birth.month || (today.month === birth.month && today.day < birth.day)) {
    age -= 1;
  }

  return age;
}

/**
 * Check whether the user is strictly at least 18 years old in Asia/Kolkata (IST).
 * Handles leap-day birthdays (Feb 29) conservatively: turns 18 on Mar 1 in non-leap years.
 */
export function ageIsAtLeast18InIst(dob: string, referenceDate: Date = new Date()): boolean {
  const age = calculateAgeInIst(dob, referenceDate);
  return age !== null && age >= 18;
}
