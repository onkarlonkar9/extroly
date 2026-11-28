import { Reflector } from '@nestjs/core';

export interface RateLimitOptions {
  /** Namespace for the counter, e.g. `auth:register`. */
  scope: string;
  /** Allowed attempts per window. */
  limit: number;
  windowSec: number;
  /** Count per client IP (default) or per authenticated user (falls back to IP). */
  by?: 'ip' | 'user';
  /**
   * What to do when Redis is unavailable. Default `false`: reject with 503, as required for
   * auth and OTP endpoints. Set `true` only for non-critical reads (TRD §8).
   */
  failOpen?: boolean;
}

/**
 * Sliding-window rate limit enforced by RateLimitGuard. Exceeding it returns
 * `429 RATE_LIMITED` with a `Retry-After` header.
 *
 * @example @RateLimit({ scope: 'auth:register', limit: 5, windowSec: 3600 })
 */
export const RateLimit = Reflector.createDecorator<RateLimitOptions>();
