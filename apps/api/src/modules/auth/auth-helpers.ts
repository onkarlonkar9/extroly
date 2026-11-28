import { createHash, randomBytes } from 'node:crypto';
import { isIPv4, isIPv6 } from 'node:net';

/** `priya@example.in` -> `pr***@example.in`. */
export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

/** Stable digest used in Redis keys and rate-limit identifiers instead of the raw email. */
export function emailDigest(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

/** Opaque 256-bit refresh token, URL-safe. Only its SHA-256 is stored. */
export function newRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Truncate a client IP for `user_sessions.ip_prefix`: IPv4 to /24, IPv6 to /48, so sessions
 * can be audited without storing exact addresses.
 */
export function ipPrefix(ip: string | undefined): string | null {
  if (!ip) {
    return null;
  }
  const address = ip.startsWith('::ffff:') && isIPv4(ip.slice(7)) ? ip.slice(7) : ip;
  if (isIPv4(address)) {
    return `${address.split('.').slice(0, 3).join('.')}.0/24`;
  }
  if (isIPv6(address)) {
    const groups = address.split('::')[0]?.split(':').filter(Boolean) ?? [];
    return `${[...groups, '0', '0', '0'].slice(0, 3).join(':')}::/48`;
  }
  return null;
}
