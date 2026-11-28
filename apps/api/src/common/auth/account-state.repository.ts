import { Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { users, userSessions } from '../../infrastructure/database/schema';

export interface AuthState {
  id: string;
  role: (typeof users.$inferSelect)['role'];
  status: (typeof users.$inferSelect)['status'];
  suspendedUntil: Date | null;
  deletedAt: Date | null;
  /** The token's login (session family) still has an unrevoked, unexpired session. */
  sessionActive: boolean;
}

/** The single lookup the auth guard runs on every authenticated request. */
@Injectable()
export class AccountStateRepository {
  constructor(private readonly database: DatabaseService) {}

  async findAuthState(userId: string, sessionFamilyId: string): Promise<AuthState | undefined> {
    const activeSession = this.database.db
      .select({ one: sql`1` })
      .from(userSessions)
      .where(
        and(
          eq(userSessions.tokenFamilyId, sessionFamilyId),
          eq(userSessions.userId, users.id),
          isNull(userSessions.revokedAt),
          gt(userSessions.expiresAt, sql`NOW()`),
        ),
      );

    const rows = await this.database.db
      .select({
        id: users.id,
        role: users.role,
        status: users.status,
        suspendedUntil: users.suspendedUntil,
        deletedAt: users.deletedAt,
        sessionActive: sql<boolean>`EXISTS (${activeSession})`,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return rows[0];
  }
}
