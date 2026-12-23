import { Injectable, Logger } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import {
  ERROR_CODES,
  type ConfirmSafetyCheckInInput,
  type CreateSafetyCheckInInput,
  type SafetyCheckInResponse,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { safetyCheckins } from '../../infrastructure/database/schema/safety.schema';
import { activities } from '../../infrastructure/database/schema/activities.schema';

type SafetyCheckInDbRow = typeof safetyCheckins.$inferSelect;

/** Domain logic for safety check-ins: create when joining alone, confirm by deadline. */
@Injectable()
export class SafetyCheckInDomainService {
  private readonly logger = new Logger(SafetyCheckInDomainService.name);

  constructor(private readonly database: DatabaseService) {}

  async createSafetyCheckIn(
    userId: string,
    input: CreateSafetyCheckInInput,
  ): Promise<SafetyCheckInResponse> {
    // Verify activity exists and is published
    const activity = await this.database.db
      .select()
      .from(activities)
      .where(eq(activities.id, input.activityId))
      .limit(1);

    if (!activity[0] || activity[0].deletedAt) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Activity not found.');
    }

    const now = new Date();
    const deadlineAt = new Date(now.getTime() + input.deadlineMinutes * 60 * 1000);

    // Upsert: cancel any existing pending check-in for this user+activity
    await this.database.db
      .update(safetyCheckins)
      .set({ status: 'CANCELLED' })
      .where(
        and(
          eq(safetyCheckins.userId, userId),
          eq(safetyCheckins.activityId, input.activityId),
          eq(safetyCheckins.status, 'PENDING'),
        ),
      );

    const [row] = await this.database.db
      .insert(safetyCheckins)
      .values({
        userId,
        activityId: input.activityId,
        status: 'PENDING',
        deadlineAt,
        createdAt: now,
      })
      .returning();

    if (!row) {
      throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Failed to create safety check-in.');
    }

    return this.mapRow(row);
  }

  async confirmSafetyCheckIn(
    userId: string,
    input: ConfirmSafetyCheckInInput,
  ): Promise<SafetyCheckInResponse> {
    const row = await this.database.db
      .select()
      .from(safetyCheckins)
      .where(
        and(
          eq(safetyCheckins.id, input.checkInId),
          eq(safetyCheckins.userId, userId),
        ),
      )
      .limit(1);

    if (!row[0]) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Safety check-in not found.');
    }

    const existing = row[0];
    if (existing.status !== 'PENDING') {
      throw new DomainException(
        ERROR_CODES.BAD_REQUEST,
        `Safety check-in is already ${existing.status.toLowerCase()}.`,
      );
    }

    if (existing.deadlineAt && new Date(existing.deadlineAt) <= new Date()) {
      throw new DomainException(
        ERROR_CODES.BAD_REQUEST,
        'Safety check-in deadline has passed.',
      );
    }

    const [updated] = await this.database.db
      .update(safetyCheckins)
      .set({ status: 'CHECKED_IN', checkedInAt: new Date() })
      .where(eq(safetyCheckins.id, input.checkInId))
      .returning();

    if (!updated) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Safety check-in not found.');
    }

    return this.mapRow(updated);
  }

  async getPendingCheckIn(
    userId: string,
    activityId: string,
  ): Promise<SafetyCheckInResponse | null> {
    const row = await this.database.db
      .select()
      .from(safetyCheckins)
      .where(
        and(
          eq(safetyCheckins.userId, userId),
          eq(safetyCheckins.activityId, activityId),
          eq(safetyCheckins.status, 'PENDING'),
        ),
      )
      .limit(1);

    if (!row[0]) return null;
    return this.mapRow(row[0]);
  }

  private mapRow(row: SafetyCheckInDbRow): SafetyCheckInResponse {
    return {
      id: row.id,
      userId: row.userId,
      activityId: row.activityId,
      status: row.status as SafetyCheckInResponse['status'],
      deadlineAt: row.deadlineAt.toISOString(),
      checkedInAt: row.checkedInAt?.toISOString() ?? null,
      escalatedAt: row.escalatedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
