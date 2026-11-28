import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RedisKeys } from './redis-keys';
import { RedisService } from './redis.service';

/**
 * Sliding-window log in one atomic script. Uses the Redis server clock so several API
 * instances agree on the window. Rejected attempts are not recorded, so a key never holds
 * more than `limit` entries.
 *
 * KEYS[1] = counter key, ARGV = windowMs, limit, unique member.
 * Returns { allowed (1|0), remaining, retryAfterMs }.
 */
const SLIDING_WINDOW_SCRIPT = `
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local window = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])

redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)
local count = redis.call('ZCARD', KEYS[1])

if count < limit then
  redis.call('ZADD', KEYS[1], now, ARGV[3])
  redis.call('PEXPIRE', KEYS[1], window)
  return {1, limit - count - 1, 0}
end

local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
local retry = window - (now - tonumber(oldest[2]))
if retry < 1 then retry = 1 end
return {0, 0, retry}
`;

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

@Injectable()
export class RateLimiterService {
  constructor(private readonly redis: RedisService) {}

  /**
   * Record one attempt against `scope` + `identifier` and say whether it is allowed.
   * Throws if Redis is unavailable; the caller decides whether to fail open or closed.
   */
  async consume(
    scope: string,
    identifier: string,
    limit: number,
    windowMs: number,
  ): Promise<RateLimitDecision> {
    const reply = (await this.redis.client.eval(
      SLIDING_WINDOW_SCRIPT,
      1,
      RedisKeys.rateLimit(scope, identifier),
      windowMs,
      limit,
      randomUUID(),
    )) as [number, number, number];

    return { allowed: reply[0] === 1, remaining: reply[1], retryAfterMs: reply[2] };
  }
}
