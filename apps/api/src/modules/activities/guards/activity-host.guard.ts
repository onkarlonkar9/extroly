/**
 * Activity Host Guard
 * 
 * Ensures that only the host of an activity can perform certain actions
 * (edit, delete, manage participants, etc.)
 * 
 * Usage:
 * ```typescript
 * @Patch(':id')
 * @UseGuards(JwtAuthGuard, ActivityHostGuard)
 * async updateActivity(@Param('id') id: string, @Body() dto: UpdateActivityDto) {
 *   return this.activitiesService.update(id, dto);
 * }
 * ```
 */

import { Injectable } from '@nestjs/common';
import { ResourceOwnerGuard } from '../../../common/guards/resource-owner.guard';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { activities } from '../../../infrastructure/database/schema';
import { eq, and, sql } from 'drizzle-orm';

@Injectable()
export class ActivityHostGuard extends ResourceOwnerGuard {
  constructor(private readonly database: DatabaseService) {
    super();
  }

  protected async getResourceOwnerId(activityId: string): Promise<string | null> {
    const result = await this.database.db
      .select({ hostUserId: activities.hostUserId })
      .from(activities)
      .where(
        and(
          eq(activities.id, activityId),
          sql`${activities.deletedAt} IS NULL`
        )
      )
      .limit(1);

    return result[0]?.hostUserId || null;
  }

  protected getForbiddenMessage(): string {
    return 'Only the host can perform this action on this activity';
  }

  protected getNotFoundMessage(): string {
    return 'Activity not found';
  }
}
