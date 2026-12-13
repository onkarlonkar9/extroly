import { randomUUID } from 'node:crypto';
import { signAccessToken } from '../../src/common/auth/access-token';
import { buildTestEnv } from '../support/test-env';

/** JWT helpers for testing authenticated endpoints with the canonical Extroly token contract. */
export class JwtHelpers {
  static async createAccessToken(
    userId: string,
    sessionFamilyId: string = randomUUID(),
    secret?: string,
  ): Promise<string> {
    const jwtSecret =
      secret ?? process.env.JWT_ACCESS_SECRET ?? buildTestEnv().JWT_ACCESS_SECRET!;
    return signAccessToken({
      userId,
      sessionFamilyId,
      secret: jwtSecret,
      ttlSec: 900,
    });
  }

  static async createAuthHeader(
    userId: string,
    sessionFamilyId: string = randomUUID(),
    secret?: string,
  ): Promise<string> {
    const token = await this.createAccessToken(userId, sessionFamilyId, secret);
    return `Bearer ${token}`;
  }
}
