import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { NotificationsService } from './notifications.service';

interface CommunityDigestMember {
  userId: string;
  communityId: string;
  communityName: string;
  activityCount: number;
}

@Injectable()
export class CommunityDigestService {
  private readonly logger = new Logger(CommunityDigestService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  // Run every Monday at 9 AM
  @Cron('0 0 9 * * 1')
  async dispatchWeeklyDigests(): Promise<void> {
    try {
      const members = await this.getDigestMembers();
      await Promise.all(
        members.map(async (member) => {
          await this.notifications.createAndDispatch(
            {
              recipientUserId: member.userId,
              category: 'COMMUNITIES',
              type: 'COMMUNITY_DIGEST',
              title: `${member.communityName} weekly digest`,
              body: `${member.activityCount} new plan${member.activityCount === 1 ? '' : 's'} this week in ${member.communityName}.`,
              targetType: 'COMMUNITY',
              targetId: member.communityId,
              deepLinkPath: `/communities/${member.communityId}`,
            },
            { category: 'COMMUNITY' },
          );
        }),
      );
    } catch (error) {
      this.logger.error({ err: error }, 'Community digests could not be processed');
    }
  }

  private async getDigestMembers(): Promise<CommunityDigestMember[]> {
    const result = await this.database.db.execute<CommunityDigestMember & { [key: string]: unknown }>(sql`
      SELECT cm.user_id AS "userId",
             c.id AS "communityId",
             c.name AS "communityName",
             (SELECT COUNT(*)::int FROM activities a
              WHERE a.community_id = c.id
                AND a.status IN ('PUBLISHED', 'FULL')
                AND a.deleted_at IS NULL
                AND a.created_at >= NOW() - INTERVAL '7 days') AS "activityCount"
      FROM community_members cm
      INNER JOIN communities c ON c.id = cm.community_id
        AND c.status = 'ACTIVE' AND c.deleted_at IS NULL
      INNER JOIN users u ON u.id = cm.user_id
        AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
      WHERE cm.notify_new_activities = TRUE
        AND (SELECT COUNT(*)::int FROM activities a
             WHERE a.community_id = c.id
               AND a.status IN ('PUBLISHED', 'FULL')
               AND a.deleted_at IS NULL
               AND a.created_at >= NOW() - INTERVAL '7 days') > 0`);
    return result.rows.map((row) => ({
      userId: row.userId,
      communityId: row.communityId,
      communityName: row.communityName,
      activityCount: row.activityCount,
    }));
  }
}
