import { randomUUID } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';

/**
 * Access-token contract shared by the guard (TASK-007) and the issuer (TASK-010).
 * HS256, 15-minute lifetime (JWT_ACCESS_TTL_SEC), claims per TRD §9.2 / BACKEND_SCHEMA_API §16.
 */
export const ACCESS_TOKEN_ISSUER = 'extroly-api';
export const ACCESS_TOKEN_AUDIENCE = 'extroly-app';
const ACCESS_TOKEN_ALGORITHM = 'HS256';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AccessTokenClaims {
  /** users.id */
  userId: string;
  /** Unique token ID; revoked early via `auth:revoked:jti:{jti}` in Redis. */
  jti: string;
  /** user_sessions.token_family_id of the login this token belongs to. */
  sessionFamilyId: string;
  expiresAt: Date;
}

export class InvalidAccessTokenError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'InvalidAccessTokenError';
  }
}

function keyFrom(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export interface SignAccessTokenInput {
  userId: string;
  sessionFamilyId: string;
  secret: string;
  ttlSec: number;
  jti?: string;
}

export async function signAccessToken(input: SignAccessTokenInput): Promise<string> {
  return new SignJWT({ sid: input.sessionFamilyId })
    .setProtectedHeader({ alg: ACCESS_TOKEN_ALGORITHM, typ: 'JWT' })
    .setSubject(input.userId)
    .setJti(input.jti ?? randomUUID())
    .setIssuer(ACCESS_TOKEN_ISSUER)
    .setAudience(ACCESS_TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${input.ttlSec}s`)
    .sign(keyFrom(input.secret));
}

/** Verify signature, algorithm, issuer, audience, expiry, and claim shapes. */
export async function verifyAccessToken(token: string, secret: string): Promise<AccessTokenClaims> {
  let payload;
  try {
    ({ payload } = await jwtVerify(token, keyFrom(secret), {
      algorithms: [ACCESS_TOKEN_ALGORITHM],
      issuer: ACCESS_TOKEN_ISSUER,
      audience: ACCESS_TOKEN_AUDIENCE,
      requiredClaims: ['sub', 'jti', 'sid', 'exp', 'iat'],
    }));
  } catch (error) {
    throw new InvalidAccessTokenError(error instanceof Error ? error.name : 'verification failed');
  }

  const { sub, jti, sid, exp } = payload;
  if (typeof sub !== 'string' || !UUID_REGEX.test(sub)) {
    throw new InvalidAccessTokenError('sub must be a user UUID');
  }
  if (typeof sid !== 'string' || !UUID_REGEX.test(sid)) {
    throw new InvalidAccessTokenError('sid must be a session family UUID');
  }
  if (typeof jti !== 'string' || jti.length === 0 || jti.length > 64) {
    throw new InvalidAccessTokenError('jti must be a short non-empty string');
  }

  return { userId: sub, jti, sessionFamilyId: sid, expiresAt: new Date((exp ?? 0) * 1000) };
}
