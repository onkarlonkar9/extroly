import { Injectable } from '@nestjs/common';
import type {
  ClientPlatform,
  LegalConsentDto,
  RecordLegalConsentInput,
  SessionRevokeReason,
} from '@extroly/contracts';
import { and, desc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import { type Database, DatabaseService } from '../../infrastructure/database/database.service';
import {
  authOauthAccounts,
  neighborhoods,
  notificationPreferences,
  pushTokens,
  userLegalConsents,
  userProfiles,
  users,
  userSessions,
} from '../../infrastructure/database/schema';

export type DbTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type DbExecutor = Database | DbTransaction;

/** Everything auth flows need about an account, in one row. Never includes the DOB. */
export interface AuthAccount {
  id: string;
  email: string;
  passwordHash: string | null;
  role: (typeof users.$inferSelect)['role'];
  status: (typeof users.$inferSelect)['status'];
  statusReason: string | null;
  suspendedUntil: Date | null;
  deletedAt: Date | null;
  emailVerifiedAt: Date | null;
  displayName: string;
  neighborhoodId: string | null;
  onboardingCompletedAt: Date | null;
  lifetimeJoinsCount: number;
}

export interface NewAccount {
  email: string;
  passwordHash: string;
  dob: string;
  displayName: string;
  neighborhoodId: string;
  acceptedAt: Date;
  safetyGuidelinesAccepted?: boolean;
  weeklyDigestOptIn?: boolean;
}

export interface OAuthSignupDetails {
  dob: string;
  acceptedAt: Date;
  safetyGuidelinesAccepted: true;
  weeklyDigestOptIn: boolean;
}

export interface NewSession {
  userId: string;
  tokenFamilyId: string;
  refreshTokenHash: string;
  deviceName: string | null;
  platform: ClientPlatform;
  ipPrefix: string | null;
  expiresAt: Date;
}

export type StoredSession = typeof userSessions.$inferSelect;

const CURRENT_TOS_VERSION = '2026-01';
const CURRENT_PRIVACY_VERSION = '2026-01';

const accountColumns = {
  id: users.id,
  email: users.email,
  passwordHash: users.passwordHash,
  role: users.role,
  status: users.status,
  statusReason: users.statusReason,
  suspendedUntil: users.suspendedUntil,
  deletedAt: users.deletedAt,
  emailVerifiedAt: users.emailVerifiedAt,
  displayName: userProfiles.displayName,
  neighborhoodId: userProfiles.neighborhoodId,
  onboardingCompletedAt: userProfiles.onboardingCompletedAt,
  lifetimeJoinsCount: userProfiles.lifetimeJoinsCount,
};

/** Queries owned by AuthModule. Every value is bound as a parameter by Drizzle. */
@Injectable()
export class AuthRepository {
  constructor(private readonly database: DatabaseService) {}

  get db(): Database {
    return this.database.db;
  }

  transaction<T>(work: (tx: DbTransaction) => Promise<T>): Promise<T> {
    return this.database.db.transaction(work);
  }

  async isActiveNeighborhood(id: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: neighborhoods.id })
      .from(neighborhoods)
      .where(and(eq(neighborhoods.id, id), eq(neighborhoods.isActive, true)))
      .limit(1);
    return rows.length > 0;
  }

  /** Live (not DELETED) account for an already-normalized email. */
  async findByEmail(email: string, db: DbExecutor = this.db): Promise<AuthAccount | undefined> {
    const rows = await db
      .select(accountColumns)
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(and(sql`LOWER(${users.email}) = ${email}`, ne(users.status, 'DELETED')))
      .limit(1);
    return rows[0];
  }

  async findById(userId: string, db: DbExecutor = this.db): Promise<AuthAccount | undefined> {
    const rows = await db
      .select(accountColumns)
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(eq(users.id, userId))
      .limit(1);
    return rows[0];
  }

  /** users + user_profiles + notification_preferences, inside the caller's transaction. */
  async createUnverifiedAccount(tx: DbTransaction, account: NewAccount): Promise<string> {
    const [user] = await tx
      .insert(users)
      .values({
        email: account.email,
        passwordHash: account.passwordHash,
        dobDate: account.dob,
        status: 'UNVERIFIED',
        tosAcceptedAt: account.acceptedAt,
        privacyAcceptedAt: account.acceptedAt,
      })
      .returning({ id: users.id });
    if (!user) {
      throw new Error('User insert returned no row');
    }
    await tx.insert(userProfiles).values({
      userId: user.id,
      displayName: account.displayName,
      neighborhoodId: account.neighborhoodId,
    });
    await tx.insert(notificationPreferences).values({ userId: user.id });
    await tx.insert(userLegalConsents).values({
      userId: user.id,
      tosVersion: CURRENT_TOS_VERSION,
      privacyVersion: CURRENT_PRIVACY_VERSION,
      safetyGuidelinesAccepted: account.safetyGuidelinesAccepted ?? true,
      weeklyDigestOptIn: account.weeklyDigestOptIn ?? false,
      sourceScreen: 'sign_up',
      acceptedAt: account.acceptedAt,
    });
    return user.id;
  }

  async recordLegalConsent(
    userId: string,
    input: RecordLegalConsentInput,
    db: DbExecutor = this.db,
  ): Promise<LegalConsentDto> {
    const [row] = await db
      .insert(userLegalConsents)
      .values({
        userId,
        tosVersion: input.tosVersion,
        privacyVersion: input.privacyVersion,
        safetyGuidelinesAccepted: input.safetyGuidelinesAccepted,
        weeklyDigestOptIn: input.weeklyDigestOptIn,
        sourceScreen: input.sourceScreen,
      })
      .returning();
    if (!row) {
      throw new Error('Legal consent insert returned no row');
    }
    return {
      id: row.id,
      userId: row.userId,
      tosVersion: row.tosVersion,
      privacyVersion: row.privacyVersion,
      safetyGuidelinesAccepted: row.safetyGuidelinesAccepted,
      weeklyDigestOptIn: row.weeklyDigestOptIn,
      sourceScreen: row.sourceScreen,
      acceptedAt: row.acceptedAt.toISOString(),
    };
  }

  async markEmailVerified(userId: string, db: DbExecutor = this.db): Promise<void> {
    await db
      .update(users)
      .set({ status: 'ACTIVE', emailVerifiedAt: sql`NOW()` })
      .where(and(eq(users.id, userId), eq(users.status, 'UNVERIFIED')));
  }

  async updatePassword(userId: string, passwordHash: string, db: DbExecutor): Promise<void> {
    await db
      .update(users)
      .set({ passwordHash, passwordChangedAt: sql`NOW()` })
      .where(eq(users.id, userId));
  }

  async insertSession(session: NewSession, db: DbExecutor = this.db): Promise<void> {
    await db.insert(userSessions).values(session);
  }

  /** Lock the session row so concurrent refreshes of the same token serialize. */
  async findSessionForUpdate(
    refreshTokenHash: string,
    tx: DbTransaction,
  ): Promise<StoredSession | undefined> {
    const rows = await tx
      .select()
      .from(userSessions)
      .where(eq(userSessions.refreshTokenHash, refreshTokenHash))
      .limit(1)
      .for('update');
    return rows[0];
  }

  async findSessionByHash(refreshTokenHash: string): Promise<StoredSession | undefined> {
    const rows = await this.db
      .select()
      .from(userSessions)
      .where(eq(userSessions.refreshTokenHash, refreshTokenHash))
      .limit(1);
    return rows[0];
  }

  async revokeSession(id: string, reason: SessionRevokeReason, db: DbExecutor): Promise<void> {
    await db
      .update(userSessions)
      .set({ revokedAt: sql`NOW()`, revokeReason: reason })
      .where(and(eq(userSessions.id, id), isNull(userSessions.revokedAt)));
  }

  async revokeFamily(
    userId: string,
    tokenFamilyId: string,
    reason: SessionRevokeReason,
    db: DbExecutor = this.db,
  ): Promise<void> {
    await db
      .update(userSessions)
      .set({ revokedAt: sql`NOW()`, revokeReason: reason })
      .where(
        and(
          eq(userSessions.userId, userId),
          eq(userSessions.tokenFamilyId, tokenFamilyId),
          isNull(userSessions.revokedAt),
        ),
      );
  }

  /** Revoke every live session of a user, optionally keeping one login (session family). */
  async revokeAllSessions(
    userId: string,
    reason: SessionRevokeReason,
    db: DbExecutor,
    exceptFamilyId?: string,
  ): Promise<void> {
    await db
      .update(userSessions)
      .set({ revokedAt: sql`NOW()`, revokeReason: reason })
      .where(
        and(
          eq(userSessions.userId, userId),
          isNull(userSessions.revokedAt),
          exceptFamilyId ? ne(userSessions.tokenFamilyId, exceptFamilyId) : undefined,
        ),
      );
  }

  async deactivatePushToken(userId: string, token: string): Promise<void> {
    await this.db
      .update(pushTokens)
      .set({ isActive: false })
      .where(and(eq(pushTokens.userId, userId), eq(pushTokens.token, token)));
  }

  async findDefaultNeighborhoodId(db: DbExecutor = this.db): Promise<string | undefined> {
    const rows = await db
      .select({ id: neighborhoods.id })
      .from(neighborhoods)
      .where(eq(neighborhoods.isActive, true))
      .limit(1);
    return rows[0]?.id;
  }

  async findOAuthAccount(
    provider: string,
    providerSubject: string,
    db: DbExecutor = this.db,
  ): Promise<{ userId: string } | undefined> {
    const rows = await db
      .select({ userId: authOauthAccounts.userId })
      .from(authOauthAccounts)
      .where(
        and(
          eq(authOauthAccounts.provider, provider),
          eq(authOauthAccounts.providerSubject, providerSubject),
        ),
      )
      .limit(1);
    return rows[0];
  }

  async linkOAuthAccount(
    tx: DbTransaction,
    input: { userId: string; provider: string; providerSubject: string; email: string },
  ): Promise<void> {
    await tx
      .insert(authOauthAccounts)
      .values({
        userId: input.userId,
        provider: input.provider,
        providerSubject: input.providerSubject,
        email: input.email.toLowerCase(),
        emailVerified: true,
      })
      .onConflictDoNothing();
    await tx
      .update(users)
      .set({
        status: sql`CASE WHEN ${users.status} = 'UNVERIFIED' THEN 'ACTIVE' ELSE ${users.status} END`,
        emailVerifiedAt: sql`COALESCE(${users.emailVerifiedAt}, NOW())`,
      })
      .where(eq(users.id, input.userId));
  }

  async createOAuthUser(
    tx: DbTransaction,
    input: {
      email: string;
      displayName: string;
      neighborhoodId?: string | null;
      provider: string;
      providerSubject: string;
      signup: OAuthSignupDetails;
    },
  ): Promise<string> {
    const [user] = await tx
      .insert(users)
      .values({
        email: input.email.toLowerCase(),
        passwordHash: null,
        dobDate: input.signup.dob,
        status: 'ACTIVE',
        emailVerifiedAt: input.signup.acceptedAt,
        tosAcceptedAt: input.signup.acceptedAt,
        privacyAcceptedAt: input.signup.acceptedAt,
      })
      .returning({ id: users.id });
    if (!user) throw new Error('OAuth user insert returned no row');
    await tx.insert(userProfiles).values({
      userId: user.id,
      displayName: input.displayName,
      neighborhoodId: input.neighborhoodId ?? null,
    });
    await tx.insert(notificationPreferences).values({ userId: user.id });
    await tx.insert(userLegalConsents).values({
      userId: user.id,
      tosVersion: CURRENT_TOS_VERSION,
      privacyVersion: CURRENT_PRIVACY_VERSION,
      safetyGuidelinesAccepted: input.signup.safetyGuidelinesAccepted,
      weeklyDigestOptIn: input.signup.weeklyDigestOptIn,
      sourceScreen: 'google_sign_up',
      acceptedAt: input.signup.acceptedAt,
    });
    await tx.insert(authOauthAccounts).values({
      userId: user.id,
      provider: input.provider,
      providerSubject: input.providerSubject,
      email: input.email.toLowerCase(),
      emailVerified: true,
    });
    return user.id;
  }

  async hasCompleteOAuthSignup(userId: string, db: DbExecutor = this.db): Promise<boolean> {
    const [user] = await db
      .select({ dobDate: users.dobDate })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!user?.dobDate) return false;

    const consent = await db
      .select({ id: userLegalConsents.id })
      .from(userLegalConsents)
      .where(
        and(
          eq(userLegalConsents.userId, userId),
          eq(userLegalConsents.safetyGuidelinesAccepted, true),
        ),
      )
      .limit(1);
    return consent.length > 0;
  }

  async completeOAuthSignup(
    tx: DbTransaction,
    userId: string,
    details: OAuthSignupDetails,
  ): Promise<void> {
    const [user] = await tx
      .update(users)
      .set({
        dobDate: details.dob,
        tosAcceptedAt: details.acceptedAt,
        privacyAcceptedAt: details.acceptedAt,
        updatedAt: details.acceptedAt,
      })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    if (!user) throw new Error('OAuth account was not found while completing signup.');

    await tx.insert(userLegalConsents).values({
      userId,
      tosVersion: CURRENT_TOS_VERSION,
      privacyVersion: CURRENT_PRIVACY_VERSION,
      safetyGuidelinesAccepted: details.safetyGuidelinesAccepted,
      weeklyDigestOptIn: details.weeklyDigestOptIn,
      sourceScreen: 'google_sign_up',
      acceptedAt: details.acceptedAt,
    });
  }

  async listActiveSessions(userId: string) {
    return this.db
      .select()
      .from(userSessions)
      .where(
        and(
          eq(userSessions.userId, userId),
          isNull(userSessions.revokedAt),
          gt(userSessions.expiresAt, sql`NOW()`),
        ),
      )
      .orderBy(desc(userSessions.lastActiveAt));
  }

  async revokeOwnedSession(userId: string, sessionId: string): Promise<boolean> {
    const updated = await this.db
      .update(userSessions)
      .set({ revokedAt: sql`NOW()`, revokeReason: 'LOGOUT' })
      .where(
        and(
          eq(userSessions.id, sessionId),
          eq(userSessions.userId, userId),
          isNull(userSessions.revokedAt),
        ),
      )
      .returning({ id: userSessions.id });
    return updated.length > 0;
  }
}
