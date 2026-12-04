import { SignJWT } from 'jose';

/**
 * JWT helpers for testing authenticated endpoints
 */
export class JwtHelpers {
  /**
   * Create a test JWT access token
   */
  static async createAccessToken(userId: string, secret?: string): Promise<string> {
    const jwtSecret = secret ?? process.env.JWT_ACCESS_SECRET ?? 'test-secret-min-32-chars-long';
    const secretKey = new TextEncoder().encode(jwtSecret);

    return new SignJWT({ sub: userId, type: 'access' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(secretKey);
  }

  /**
   * Create a test JWT refresh token
   */
  static async createRefreshToken(userId: string, secret?: string): Promise<string> {
    const jwtSecret = secret ?? process.env.JWT_REFRESH_SECRET ?? 'test-refresh-secret-min-32-chars-long';
    const secretKey = new TextEncoder().encode(jwtSecret);

    return new SignJWT({ sub: userId, type: 'refresh' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('30d')
      .sign(secretKey);
  }

  /**
   * Create a Bearer token header for HTTP requests
   */
  static async createAuthHeader(userId: string): Promise<string> {
    const token = await this.createAccessToken(userId);
    return `Bearer ${token}`;
  }
}
