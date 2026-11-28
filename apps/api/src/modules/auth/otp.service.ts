import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ERROR_CODES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SEC,
  OTP_TTL_SEC,
  type OtpPurpose,
} from '@extroly/contracts';
import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { DomainException } from '../../common/exceptions/domain.exception';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { RedisKeys } from '../../infrastructure/redis/redis-keys';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { emailDigest } from './auth-helpers';

/**
 * Atomically reserve one attempt before comparing, so parallel guesses can never exceed the
 * cap. KEYS[1] = OTP hash. Returns { status, codeHash, attempts }:
 * status 0 = no code (expired or never sent), 1 = attempt reserved, 2 = cap already used.
 */
const RESERVE_ATTEMPT_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 0 then return {0, '', 0} end
local attempts = redis.call('HINCRBY', KEYS[1], 'attempts', 1)
local max = tonumber(redis.call('HGET', KEYS[1], 'maxAttempts'))
if attempts > max then
  redis.call('DEL', KEYS[1])
  return {2, '', attempts}
end
return {1, redis.call('HGET', KEYS[1], 'codeHash'), attempts}
`;

/**
 * Email OTPs in Redis (BACKEND_SCHEMA_API §9): 6 digits, 10-minute TTL, 60-second resend
 * cooldown, 5 attempts. Only an HMAC of the code is stored. Every Redis failure fails closed
 * with 503: verification is never skipped.
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly hmacKey: Buffer;

  constructor(
    private readonly redis: RedisService,
    @Inject(APP_CONFIG) config: AppConfig,
  ) {
    // Derived key: a leaked Redis dump cannot be brute-forced back to codes without it.
    this.hmacKey = createHash('sha256').update(`extroly-otp:${config.JWT_REFRESH_SECRET}`).digest();
  }

  private codeHash(purpose: OtpPurpose, digest: string, code: string): string {
    return createHmac('sha256', this.hmacKey).update(`${purpose}:${digest}:${code}`).digest('hex');
  }

  /**
   * Start the resend cooldown for this email + purpose. Throws 429 COOLDOWN_ACTIVE (with
   * Retry-After) if one is running. Applied whether or not the account exists, so the
   * response never reveals that.
   */
  async startCooldown(purpose: OtpPurpose, email: string): Promise<void> {
    const key = RedisKeys.otpCooldown(purpose, emailDigest(email));
    const started = await this.failClosed(() =>
      this.redis.client.set(key, '1', 'EX', OTP_RESEND_COOLDOWN_SEC, 'NX'),
    );
    if (started !== 'OK') {
      const ttl = await this.failClosed(() => this.redis.client.ttl(key));
      throw new DomainException(
        ERROR_CODES.COOLDOWN_ACTIVE,
        'Please wait before requesting another code.',
        [],
        { retryAfterSec: ttl > 0 ? ttl : OTP_RESEND_COOLDOWN_SEC },
      );
    }
  }

  /**
   * (Re)start the cooldown unconditionally. Used at registration, where a cooldown left by an
   * anonymous resend call for the same email must not block a genuine sign-up.
   */
  async resetCooldown(purpose: OtpPurpose, email: string): Promise<void> {
    await this.failClosed(() =>
      this.redis.client.set(
        RedisKeys.otpCooldown(purpose, emailDigest(email)),
        '1',
        'EX',
        OTP_RESEND_COOLDOWN_SEC,
      ),
    );
  }

  /** Create (or replace) the code for this email + purpose and return it for sending. */
  async issue(purpose: OtpPurpose, email: string): Promise<string> {
    const digest = emailDigest(email);
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const key = RedisKeys.otp(purpose, digest);
    await this.failClosed(() =>
      this.redis.client
        .multi()
        .del(key)
        .hset(key, {
          codeHash: this.codeHash(purpose, digest, code),
          attempts: 0,
          maxAttempts: OTP_MAX_ATTEMPTS,
        })
        .expire(key, OTP_TTL_SEC)
        .exec(),
    );
    return code;
  }

  /** Drop a code, e.g. when the email carrying it could not be sent. */
  async discard(purpose: OtpPurpose, email: string): Promise<void> {
    const digest = emailDigest(email);
    await this.failClosed(() =>
      this.redis.client.del(RedisKeys.otp(purpose, digest), RedisKeys.otpCooldown(purpose, digest)),
    );
  }

  /**
   * Check a submitted code. A correct code is consumed (single use). The 5th wrong attempt
   * deletes the code and locks it (429 OTP_LOCKED) until a new one is requested.
   */
  async verify(purpose: OtpPurpose, email: string, code: string): Promise<void> {
    const digest = emailDigest(email);
    const key = RedisKeys.otp(purpose, digest);
    const [status, storedHash, attempts] = (await this.failClosed(() =>
      this.redis.client.eval(RESERVE_ATTEMPT_SCRIPT, 1, key),
    )) as [number, string, number];

    if (status === 0) {
      throw new DomainException(
        ERROR_CODES.OTP_EXPIRED,
        'This code has expired. Request a new one.',
      );
    }
    if (status === 2) {
      throw this.lockedError();
    }

    const submitted = Buffer.from(this.codeHash(purpose, digest, code), 'hex');
    const expected = Buffer.from(storedHash, 'hex');
    if (expected.length === submitted.length && timingSafeEqual(expected, submitted)) {
      await this.failClosed(() => this.redis.client.del(key));
      return;
    }

    const remaining = OTP_MAX_ATTEMPTS - attempts;
    if (remaining <= 0) {
      await this.failClosed(() => this.redis.client.del(key));
      throw this.lockedError();
    }
    throw new DomainException(ERROR_CODES.OTP_INVALID, 'That code is incorrect.', [
      {
        field: 'otp',
        message: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`,
      },
    ]);
  }

  private lockedError(): DomainException {
    return new DomainException(
      ERROR_CODES.OTP_LOCKED,
      'Too many incorrect attempts. Request a new code.',
    );
  }

  private async failClosed<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      this.logger.error({ err: error }, 'Redis unavailable for OTP operation');
      throw new DomainException(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Verification is temporarily unavailable. Please try again shortly.',
      );
    }
  }
}
