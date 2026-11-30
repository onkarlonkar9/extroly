import type { OtpPurpose } from '@extroly/contracts';

/**
 * Redis key builders (BACKEND_SCHEMA_API §9). The client adds the `extroly:{env}:` namespace
 * prefix, so these return the unprefixed part only. Emails appear only as SHA-256 digests.
 */
export const RedisKeys = {
  neighborhoods: (city: string) => `cache:v1:neighborhoods:${city}`,
  communityDirectoryPage: (digest: string) => `cache:v1:communities:seed:${digest}`,
  communityDirectoryIndex: () => 'cache:v1:communities:seed:index',
  interestTaxonomy: () => 'cache:v1:taxonomy:v1',
  revokedJti: (jti: string) => `auth:revoked:jti:${jti}`,
  rateLimit: (scope: string, identifier: string) => `rl:${scope}:${identifier}`,
  wsUserSockets: (userId: string) => `ws:user_sockets:${userId}`,
  otp: (purpose: OtpPurpose, emailDigest: string) => `otp:verify:${purpose}:${emailDigest}`,
  otpCooldown: (purpose: OtpPurpose, emailDigest: string) =>
    `otp:cooldown:${purpose}:${emailDigest}`,
} as const;

export function redisKeyPrefix(nodeEnv: string): string {
  return `extroly:${nodeEnv}:`;
}
