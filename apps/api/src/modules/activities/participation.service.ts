import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERROR_CODES } from '@extroly/contracts';
import type { PoolClient } from 'pg';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import type {
  ActivityJoinedEvent,
  ActivityLeftEvent,
  ActivitySystemChatEvent,
} from './activity-events';
import type { JoinActivityInput } from './dto/join-activity.dto';
import type { LeaveActivityInput } from './dto/leave-activity.dto';
import type { CompleteActivityInput } from './dto/complete-activity.dto';
import type { RemoveParticipantInput } from './dto/remove-participant.dto';

interface LockedActivity {
  id: string;
  hostUserId: string;
  title: string;
  joinRule: 'OPEN' | 'APPROVAL_REQUIRED';
  visibility?: string;
  communityId?: string | null;
  status: string;
  joinedCount: number;
  maxParticipants: number;
  startTime: Date | string;
  deletedAt: Date | null;
  moderationPaused: boolean;
}

interface JoiningUser {
  emailVerifiedAt: Date | null;
  createdAt: Date;
  attendedCount: number;
  lifetimeJoinsCount: number;
}

interface CurrentParticipant {
  role: 'HOST' | 'PARTICIPANT';
  status: 'CONFIRMED' | 'LEFT' | 'REMOVED';
}

interface TransactionEvent {
  name: string;
  payload: unknown;
}

interface TransactionResult<T> {
  value: T;
  event?: TransactionEvent;
  systemChat?: ActivitySystemChatEvent;
}

interface SystemMessageReference {
  messageId: string;
  eventType: ActivitySystemChatEvent['eventType'];
  body: string;
  createdAt: Date;
}

interface JoinResponse {
  outcome: 'JOINED' | 'REQUEST_PENDING';
  spotsLeft: number;
  conversationId?: string;
  lifetimeJoinsCount: number;
}

function unavailableActivity(): DomainException {
  return new DomainException(ERROR_CODES.ACTIVITY_UNAVAILABLE, 'This activity is unavailable.');
}

function activityConflict(message: string): DomainException {
  return new DomainException(ERROR_CODES.CONFLICT, message);
}

@Injectable()
export class ParticipationService {
  private readonly logger = new Logger(ParticipationService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly events: EventEmitter2,
  ) {}

  async join(viewerId: string, activityId: string, input: JoinActivityInput) {
    return this.withActivityLock<JoinResponse>(activityId, async (client, activity) => {
      this.assertAvailable(activity);
      await this.assertNotBlockedByHost(client, viewerId, activity.hostUserId);
      if (activity.hostUserId === viewerId) {
        throw new DomainException(
          ERROR_CODES.ALREADY_JOINED,
          'You are already hosting this activity.',
        );
      }
      if (activity.visibility && activity.visibility !== 'PUBLIC') {
        await this.assertCanJoinRestrictedActivity(client, viewerId, activity);
      }

      const user = await this.lockJoiningUser(client, viewerId);
      const now = new Date();
      if (!user.emailVerifiedAt) {
        throw new DomainException(
          ERROR_CODES.EMAIL_UNVERIFIED,
          'Verify your email before joining an activity.',
        );
      }
      if (activity.status === 'FULL' || activity.joinedCount >= activity.maxParticipants) {
        throw new DomainException(ERROR_CODES.ACTIVITY_FULL, 'This activity is full.');
      }
      if (activity.status !== 'PUBLISHED') {
        if (activity.status === 'DRAFT') {
          throw activityConflict('This activity is not open for joining.');
        }
        throw new DomainException(
          ERROR_CODES.ALREADY_ENDED,
          'This activity is no longer accepting participants.',
        );
      }
      if (new Date(activity.startTime).getTime() <= now.getTime()) {
        throw new DomainException(
          ERROR_CODES.ALREADY_STARTED,
          'This activity has already started.',
        );
      }

      const currentParticipant = await this.getParticipant(client, activityId, viewerId);
      if (currentParticipant?.status === 'REMOVED') {
        throw new DomainException(
          ERROR_CODES.HOST_REMOVED_CANNOT_REJOIN,
          'The host removed you from this activity, so you cannot rejoin.',
        );
      }
      if (currentParticipant?.status === 'CONFIRMED') {
        throw new DomainException(ERROR_CODES.ALREADY_JOINED, 'You already have a confirmed spot.');
      }

      const pendingRequest = await client.query<{ id: string }>(
        `SELECT id FROM activity_join_requests
         WHERE activity_id = $1 AND requester_user_id = $2 AND status = 'PENDING'
         LIMIT 1`,
        [activityId, viewerId],
      );
      if (pendingRequest.rowCount) {
        throw new DomainException(
          ERROR_CODES.PENDING_EXISTS,
          'Your request is already waiting for the host.',
        );
      }

      await this.enforceNewAccountJoinLimit(client, viewerId, user, now);

      if (activity.joinRule === 'APPROVAL_REQUIRED') {
        const inserted = await client.query<{ id: string; created_at: Date }>(
          `INSERT INTO activity_join_requests
             (activity_id, requester_user_id, intro_note, status)
           VALUES ($1, $2, NULLIF($3, ''), 'PENDING')
           RETURNING id, created_at`,
          [activityId, viewerId, input.introNote?.trim() ?? ''],
        );
        const request = inserted.rows[0];
        if (!request)
          throw new DomainException(
            ERROR_CODES.INTERNAL_ERROR,
            'Could not save your join request.',
          );
        return {
          value: {
            outcome: 'REQUEST_PENDING' as const,
            spotsLeft: Math.max(activity.maxParticipants - activity.joinedCount, 0),
            lifetimeJoinsCount: user.lifetimeJoinsCount,
          },
          event: {
            name: 'activity.join_requested',
            payload: {
              activityId,
              activityTitle: activity.title,
              hostUserId: activity.hostUserId,
              requesterUserId: viewerId,
              requestId: request.id,
            },
          },
        };
      }

      const conversationResult = await client.query<{ id: string }>(
        `SELECT id FROM conversations
         WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP'
         LIMIT 1`,
        [activityId],
      );
      const conversationId = conversationResult.rows[0]?.id;
      if (!conversationId) {
        throw new DomainException(
          ERROR_CODES.INTERNAL_ERROR,
          'This activity chat is not ready yet. Please try again shortly.',
        );
      }

      if (currentParticipant?.status === 'LEFT') {
        await client.query(
          `UPDATE activity_participants
           SET role = 'PARTICIPANT', status = 'CONFIRMED', attendance_status = 'UNKNOWN',
               leave_reason = NULL, removal_reason = NULL, is_late_cancel = FALSE,
               joined_at = NOW(), left_at = NULL
           WHERE activity_id = $1 AND user_id = $2`,
          [activityId, viewerId],
        );
      } else {
        await client.query(
          `INSERT INTO activity_participants (activity_id, user_id, role, status)
           VALUES ($1, $2, 'PARTICIPANT', 'CONFIRMED')`,
          [activityId, viewerId],
        );
      }
      await this.markActivityInviteJoin(client, activityId, viewerId);

      const activityUpdate = await client.query<{ joined_count: number }>(
        `UPDATE activities
         SET joined_count = joined_count + 1,
             status = CASE WHEN joined_count + 1 >= max_participants THEN 'FULL' ELSE 'PUBLISHED' END
         WHERE id = $1
         RETURNING joined_count`,
        [activityId],
      );
      const joinedCount = activityUpdate.rows[0]?.joined_count;
      if (joinedCount === undefined) throw unavailableActivity();

      await client.query(
        `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
         VALUES ($1, $2, 'MEMBER', 'ACTIVE')
         ON CONFLICT (conversation_id, user_id) DO UPDATE
         SET role = 'MEMBER', membership_status = 'ACTIVE', joined_at = NOW(), left_at = NULL`,
        [conversationId, viewerId],
      );
      const systemMessage = await this.writeSystemMessage(
        client,
        conversationId,
        'JOINED',
        'A participant joined.',
        viewerId,
      );

      const profileUpdate = await client.query<{ lifetime_joins_count: number }>(
        `UPDATE user_profiles
         SET lifetime_joins_count = lifetime_joins_count + 1, updated_at = NOW()
         WHERE user_id = $1
         RETURNING lifetime_joins_count`,
        [viewerId],
      );
      const lifetimeJoinsCount = profileUpdate.rows[0]?.lifetime_joins_count;
      if (lifetimeJoinsCount === undefined) {
        throw new DomainException(ERROR_CODES.PROFILE_UNAVAILABLE, 'Your profile is unavailable.');
      }

      if (joinedCount >= activity.maxParticipants) {
        await client.query(
          `UPDATE activity_join_requests
           SET status = 'EXPIRED_FULL', reviewed_at = NOW()
           WHERE activity_id = $1 AND status = 'PENDING'`,
          [activityId],
        );
      }

      const event: ActivityJoinedEvent = {
        activityId,
        activityTitle: activity.title,
        hostUserId: activity.hostUserId,
        userId: viewerId,
        conversationId,
        joinedCount,
      };
      return {
        value: {
          outcome: 'JOINED' as const,
          spotsLeft: Math.max(activity.maxParticipants - joinedCount, 0),
          conversationId,
          lifetimeJoinsCount,
        },
        event: { name: 'activity.joined', payload: event },
        systemChat: {
          activityId,
          activityTitle: activity.title,
          conversationId,
          ...systemMessage,
        },
      };
    });
  }

  async withdrawRequest(viewerId: string, activityId: string) {
    return this.withActivityLock(activityId, async (client) => {
      const result = await client.query<{ id: string }>(
        `UPDATE activity_join_requests
         SET status = 'WITHDRAWN', updated_at = NOW()
         WHERE activity_id = $1 AND requester_user_id = $2 AND status = 'PENDING'
         RETURNING id`,
        [activityId, viewerId],
      );
      if (!result.rowCount) {
        throw new DomainException(
          ERROR_CODES.NOT_FOUND,
          'Your pending join request was not found.',
        );
      }
      return { value: { withdrawn: true as const } };
    });
  }

  async leave(viewerId: string, activityId: string, input: LeaveActivityInput) {
    return this.withActivityLock(activityId, async (client, activity) => {
      if (activity.hostUserId === viewerId) {
        throw new DomainException(
          ERROR_CODES.HOST_CANNOT_LEAVE,
          'Hosts must cancel their own activity.',
        );
      }
      const participant = await this.getParticipant(client, activityId, viewerId);
      if (!participant || participant.status !== 'CONFIRMED') {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Your confirmed spot was not found.');
      }
      if (participant.role === 'HOST') {
        throw new DomainException(
          ERROR_CODES.HOST_CANNOT_LEAVE,
          'Hosts must cancel their own activity.',
        );
      }
      const now = new Date();
      if (new Date(activity.startTime).getTime() <= now.getTime()) {
        throw new DomainException(
          ERROR_CODES.ALREADY_STARTED,
          'You can no longer leave after the activity starts.',
        );
      }
      if (activity.status !== 'PUBLISHED' && activity.status !== 'FULL') {
        throw new DomainException(
          ERROR_CODES.ALREADY_ENDED,
          'This activity is no longer accepting changes.',
        );
      }

      const isLateCancel =
        now.getTime() >= new Date(activity.startTime).getTime() - 2 * 60 * 60 * 1000;
      await client.query(
        `UPDATE activity_participants
         SET status = 'LEFT', left_at = $3, leave_reason = NULLIF($4, ''), is_late_cancel = $5
         WHERE activity_id = $1 AND user_id = $2`,
        [activityId, viewerId, now, input.reason?.trim() ?? '', isLateCancel],
      );
      const activityUpdate = await client.query<{ joined_count: number; max_participants: number }>(
        `UPDATE activities
         SET joined_count = GREATEST(joined_count - 1, 1),
             status = CASE WHEN status = 'FULL' THEN 'PUBLISHED' ELSE status END
         WHERE id = $1
         RETURNING joined_count, max_participants`,
        [activityId],
      );
      let joinedCount = activityUpdate.rows[0]?.joined_count;
      const maxParticipants = activityUpdate.rows[0]?.max_participants ?? activity.maxParticipants;
      if (joinedCount === undefined) throw unavailableActivity();

      // Auto-promote the next waitlisted member FIFO if space opened.
      let promotedUserId: string | null = null;
      if (joinedCount < maxParticipants) {
        const nextWaitlisted = await client.query<{ user_id: string }>(
          `SELECT user_id FROM activity_participants
           WHERE activity_id = $1 AND status = 'WAITLISTED'
           ORDER BY waitlist_position ASC NULLS LAST, joined_at ASC
           LIMIT 1 FOR UPDATE`,
          [activityId],
        );
        promotedUserId = nextWaitlisted.rows[0]?.user_id ?? null;
        if (promotedUserId) {
          await client.query(
            `UPDATE activity_participants
             SET status = 'CONFIRMED', waitlist_position = NULL, joined_at = NOW()
             WHERE activity_id = $1 AND user_id = $2`,
            [activityId, promotedUserId],
          );
          await this.markActivityInviteJoin(client, activityId, promotedUserId);
          const promotedAct = await client.query<{ joined_count: number }>(
            `UPDATE activities
             SET joined_count = joined_count + 1,
                 waitlist_count = GREATEST(0, waitlist_count - 1),
                 status = CASE WHEN joined_count + 1 >= max_participants THEN 'FULL' ELSE 'PUBLISHED' END
             WHERE id = $1
             RETURNING joined_count`,
            [activityId],
          );
          joinedCount = promotedAct.rows[0]?.joined_count ?? joinedCount + 1;
          const convRow = await client.query<{ id: string }>(
            `SELECT id FROM conversations WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP' LIMIT 1`,
            [activityId],
          );
          if (convRow.rows[0]?.id) {
            await client.query(
              `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
               VALUES ($1, $2, 'MEMBER', 'ACTIVE')
               ON CONFLICT (conversation_id, user_id) DO UPDATE SET membership_status = 'ACTIVE', left_at = NULL`,
              [convRow.rows[0].id, promotedUserId],
            );
          }
        }
      }

      const conversationResult = await client.query<{ id: string }>(
        `SELECT id FROM conversations
         WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP'
         LIMIT 1`,
        [activityId],
      );
      const conversationId = conversationResult.rows[0]?.id;
      let systemChat: ActivitySystemChatEvent | undefined;
      if (conversationId) {
        await client.query(
          `UPDATE conversation_members
           SET membership_status = 'LEFT', left_at = $3
           WHERE conversation_id = $1 AND user_id = $2 AND membership_status = 'ACTIVE'`,
          [conversationId, viewerId, now],
        );
        const systemMessage = await this.writeSystemMessage(
          client,
          conversationId,
          'LEFT',
          'A participant left this plan.',
          viewerId,
        );
        systemChat = {
          activityId,
          activityTitle: activity.title,
          conversationId,
          affectedUserId: viewerId,
          ...systemMessage,
        };
      }

      const event: ActivityLeftEvent = {
        activityId,
        activityTitle: activity.title,
        hostUserId: activity.hostUserId,
        userId: viewerId,
        promotedUserId,
        joinedCount,
        isLateCancel,
      };
      return {
        value: { left: true as const, isLateCancel },
        event: { name: 'activity.left', payload: event },
        ...(systemChat ? { systemChat } : {}),
      };
    });
  }

  async approveRequest(viewerId: string, activityId: string, requestId: string) {
    return this.withActivityLock(activityId, async (client, activity) => {
      this.assertHost(viewerId, activity);
      this.assertAvailable(activity);
      if (!['PUBLISHED', 'FULL'].includes(activity.status)) {
        throw new DomainException(
          ERROR_CODES.ALREADY_ENDED,
          'This activity is no longer accepting requests.',
        );
      }
      const requestResult = await client.query<{
        requesterUserId: string;
        introNote: string | null;
      }>(
        `SELECT requester_user_id AS "requesterUserId", intro_note AS "introNote"
         FROM activity_join_requests
         WHERE id = $1 AND activity_id = $2 AND status = 'PENDING'
         FOR UPDATE`,
        [requestId, activityId],
      );
      const request = requestResult.rows[0];
      if (!request)
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This pending request was not found.');
      if (activity.status === 'FULL' || activity.joinedCount >= activity.maxParticipants) {
        throw new DomainException(
          ERROR_CODES.ACTIVITY_FULL,
          'There are no spots left in this activity.',
        );
      }
      if (new Date(activity.startTime).getTime() <= Date.now()) {
        throw new DomainException(
          ERROR_CODES.ALREADY_STARTED,
          'This activity has already started.',
        );
      }
      await this.assertNotBlockedByHost(client, request.requesterUserId, activity.hostUserId);

      const marked = await client.query(
        `UPDATE activity_join_requests
         SET status = 'APPROVED', reviewed_by_user_id = $3, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND activity_id = $2 AND status = 'PENDING'`,
        [requestId, activityId, viewerId],
      );
      if (!marked.rowCount)
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This pending request was not found.');

      await client.query(
        `INSERT INTO activity_participants (activity_id, user_id, role, status)
         VALUES ($1, $2, 'PARTICIPANT', 'CONFIRMED')
         ON CONFLICT (activity_id, user_id) DO UPDATE
         SET role = 'PARTICIPANT', status = 'CONFIRMED', attendance_status = 'UNKNOWN',
             leave_reason = NULL, removal_reason = NULL, is_late_cancel = FALSE,
             joined_at = NOW(), left_at = NULL`,
        [activityId, request.requesterUserId],
      );
      await this.markActivityInviteJoin(client, activityId, request.requesterUserId);
      const activityUpdate = await client.query<{ joined_count: number }>(
        `UPDATE activities
         SET joined_count = joined_count + 1,
             status = CASE WHEN joined_count + 1 >= max_participants THEN 'FULL' ELSE 'PUBLISHED' END
         WHERE id = $1 AND status IN ('PUBLISHED', 'FULL')
         RETURNING joined_count`,
        [activityId],
      );
      const joinedCount = activityUpdate.rows[0]?.joined_count;
      if (joinedCount === undefined)
        throw new DomainException(ERROR_CODES.ACTIVITY_FULL, 'There are no spots left.');

      const conversation = await client.query<{ id: string }>(
        `SELECT id FROM conversations WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP' LIMIT 1`,
        [activityId],
      );
      const conversationId = conversation.rows[0]?.id;
      if (!conversationId) {
        throw new DomainException(
          ERROR_CODES.INTERNAL_ERROR,
          'This activity chat is not ready yet.',
        );
      }
      await client.query(
        `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
         VALUES ($1, $2, 'MEMBER', 'ACTIVE')
         ON CONFLICT (conversation_id, user_id) DO UPDATE
         SET role = 'MEMBER', membership_status = 'ACTIVE', joined_at = NOW(), left_at = NULL`,
        [conversationId, request.requesterUserId],
      );
      const systemMessage = await this.writeSystemMessage(
        client,
        conversationId,
        'JOINED',
        'A participant joined.',
        request.requesterUserId,
      );
      const profile = await client.query<{ lifetimeJoinsCount: number }>(
        `UPDATE user_profiles
         SET lifetime_joins_count = lifetime_joins_count + 1, updated_at = NOW()
         WHERE user_id = $1
         RETURNING lifetime_joins_count AS "lifetimeJoinsCount"`,
        [request.requesterUserId],
      );
      const lifetimeJoinsCount = profile.rows[0]?.lifetimeJoinsCount;
      if (lifetimeJoinsCount === undefined) {
        throw new DomainException(
          ERROR_CODES.PROFILE_UNAVAILABLE,
          'The participant profile is unavailable.',
        );
      }
      if (joinedCount >= activity.maxParticipants) {
        await client.query(
          `UPDATE activity_join_requests
           SET status = 'EXPIRED_FULL', reviewed_at = NOW(), updated_at = NOW()
           WHERE activity_id = $1 AND status = 'PENDING'`,
          [activityId],
        );
      }
      const event: ActivityJoinedEvent = {
        activityId,
        activityTitle: activity.title,
        hostUserId: activity.hostUserId,
        userId: request.requesterUserId,
        conversationId,
        joinedCount,
      };
      return {
        value: {
          approved: true as const,
          joinedCount,
          status: joinedCount >= activity.maxParticipants ? 'FULL' : 'PUBLISHED',
          lifetimeJoinsCount,
        },
        event: { name: 'activity.join_approved', payload: { ...event, requestId } },
        systemChat: {
          activityId,
          activityTitle: activity.title,
          conversationId,
          ...systemMessage,
        },
      };
    });
  }

  async rejectRequest(viewerId: string, activityId: string, requestId: string) {
    return this.withActivityLock(activityId, async (client, activity) => {
      this.assertHost(viewerId, activity);
      const result = await client.query<{ requesterUserId: string }>(
        `UPDATE activity_join_requests
         SET status = 'DECLINED', reviewed_by_user_id = $3, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND activity_id = $2 AND status = 'PENDING'
         RETURNING requester_user_id AS "requesterUserId"`,
        [requestId, activityId, viewerId],
      );
      if (!result.rowCount)
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This pending request was not found.');
      return {
        value: { rejected: true as const },
        event: {
          name: 'activity.join_rejected',
          payload: {
            activityId,
            activityTitle: activity.title,
            hostUserId: activity.hostUserId,
            requesterUserId: result.rows[0]?.requesterUserId,
            requestId,
          },
        },
      };
    });
  }

  async removeParticipant(
    viewerId: string,
    activityId: string,
    participantUserId: string,
    input: RemoveParticipantInput,
  ) {
    return this.withActivityLock(activityId, async (client, activity) => {
      this.assertHost(viewerId, activity);
      if (participantUserId === viewerId || participantUserId === activity.hostUserId) {
        throw new DomainException(ERROR_CODES.BAD_REQUEST, 'The host cannot remove themself.');
      }
      if (
        !['PUBLISHED', 'FULL'].includes(activity.status) ||
        new Date(activity.startTime).getTime() <= Date.now()
      ) {
        throw new DomainException(
          ERROR_CODES.ALREADY_ENDED,
          'Participants can only be removed before the activity starts.',
        );
      }
      const removed = await client.query(
        `UPDATE activity_participants
         SET status = 'REMOVED', removal_reason = $3, left_at = NOW(), leave_reason = NULL
         WHERE activity_id = $1 AND user_id = $2 AND status = 'CONFIRMED' AND role <> 'HOST'
         RETURNING user_id`,
        [activityId, participantUserId, input.reason],
      );
      if (!removed.rowCount)
        throw new DomainException(
          ERROR_CODES.NOT_FOUND,
          'This confirmed participant was not found.',
        );
      const activityUpdate = await client.query<{ joined_count: number; status: string }>(
        `UPDATE activities
         SET joined_count = GREATEST(joined_count - 1, 1),
             status = CASE WHEN status = 'FULL' THEN 'PUBLISHED' ELSE status END
         WHERE id = $1
         RETURNING joined_count, status`,
        [activityId],
      );
      const updated = activityUpdate.rows[0];
      if (!updated) throw unavailableActivity();
      const conversation = await client.query<{ id: string }>(
        `SELECT id FROM conversations WHERE activity_id = $1 AND type = 'ACTIVITY_GROUP' LIMIT 1`,
        [activityId],
      );
      const conversationId = conversation.rows[0]?.id;
      let systemChat: ActivitySystemChatEvent | undefined;
      if (conversationId) {
        await client.query(
          `UPDATE conversation_members SET membership_status = 'REMOVED', left_at = NOW()
           WHERE conversation_id = $1 AND user_id = $2 AND membership_status <> 'REMOVED'`,
          [conversationId, participantUserId],
        );
        const systemMessage = await this.writeSystemMessage(
          client,
          conversationId,
          'REMOVED',
          'A participant was removed by the host.',
          viewerId,
        );
        systemChat = {
          activityId,
          activityTitle: activity.title,
          conversationId,
          affectedUserId: participantUserId,
          ...systemMessage,
        };
      }
      return {
        value: { removed: true as const, joinedCount: updated.joined_count },
        event: {
          name: 'activity.participant_removed',
          payload: {
            activityId,
            activityTitle: activity.title,
            hostUserId: activity.hostUserId,
            userId: participantUserId,
            joinedCount: updated.joined_count,
            reason: input.reason,
          },
        },
        ...(systemChat ? { systemChat } : {}),
      };
    });
  }

  async complete(viewerId: string, activityId: string, input: CompleteActivityInput) {
    return this.withActivityLock(activityId, async (client, activity) => {
      this.assertHost(viewerId, activity);
      this.assertAvailable(activity);
      const now = new Date();
      if (new Date(activity.startTime).getTime() > now.getTime()) {
        throw new DomainException(
          ERROR_CODES.TOO_EARLY_TO_COMPLETE,
          'This activity cannot be completed before it starts.',
        );
      }
      if (!['PUBLISHED', 'FULL', 'IN_PROGRESS'].includes(activity.status)) {
        throw new DomainException(ERROR_CODES.ALREADY_ENDED, 'This activity has already ended.');
      }

      const marks = input.attendance ?? [];
      if (marks.length > 0) {
        const ids = marks.map((mark) => mark.userId);
        const confirmed = await client.query<{ user_id: string }>(
          `SELECT user_id FROM activity_participants
           WHERE activity_id = $1 AND user_id = ANY($2::uuid[]) AND status = 'CONFIRMED'
           FOR UPDATE`,
          [activityId, ids],
        );
        if (confirmed.rowCount !== new Set(ids).size) {
          throw new DomainException(
            ERROR_CODES.VALIDATION_ERROR,
            'Attendance can only be marked for confirmed participants.',
          );
        }
        for (const mark of marks) {
          await client.query(
            `UPDATE activity_participants SET attendance_status = $3
             WHERE activity_id = $1 AND user_id = $2 AND status = 'CONFIRMED'`,
            [activityId, mark.userId, mark.status],
          );
        }
      }
      await client.query(
        `UPDATE activity_participants
         SET attendance_status = 'ATTENDED'
         WHERE activity_id = $1 AND user_id = $2 AND role = 'HOST' AND status = 'CONFIRMED'`,
        [activityId, viewerId],
      );
      const transitioned = await client.query(
        `UPDATE activities
         SET status = 'COMPLETED', completed_at = $2, archived_at = $2 + INTERVAL '7 days'
         WHERE id = $1 AND status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS')
         RETURNING id`,
        [activityId, now],
      );
      if (!transitioned.rowCount)
        throw new DomainException(ERROR_CODES.ALREADY_ENDED, 'This activity has already ended.');
      await client.query(
        `UPDATE user_profiles
         SET hosted_completed_count = hosted_completed_count + 1,
             attended_count = attended_count + CASE WHEN EXISTS (
               SELECT 1 FROM activity_participants AS participant
               WHERE participant.activity_id = $1 AND participant.user_id = user_profiles.user_id
                 AND participant.status = 'CONFIRMED' AND participant.attendance_status = 'ATTENDED'
             ) THEN 1 ELSE 0 END,
             updated_at = NOW()
         WHERE user_id = $2`,
        [activityId, activity.hostUserId],
      );
      await client.query(
        `UPDATE user_profiles AS profile
         SET attended_count = attended_count + 1, updated_at = NOW()
         FROM activity_participants AS participant
         WHERE participant.activity_id = $1 AND participant.user_id = profile.user_id
           AND participant.role = 'PARTICIPANT' AND participant.status = 'CONFIRMED'
             AND participant.attendance_status <> 'NO_SHOW'`,
        [activityId],
      );
      return {
        value: { status: 'COMPLETED' as const, completedAt: now.toISOString() },
        event: {
          name: 'activity.completed',
          payload: { activityId, activityTitle: activity.title, hostUserId: activity.hostUserId },
        },
      };
    });
  }

  private async withActivityLock<T>(
    activityId: string,
    operation: (client: PoolClient, activity: LockedActivity) => Promise<TransactionResult<T>>,
  ): Promise<T> {
    const client = await this.database.pool.connect();
    let outcome: TransactionResult<T> | undefined;
    try {
      await client.query('BEGIN');
      // The activity row is the first lock in every participation transaction.
      const result = await client.query<LockedActivity>(
        `SELECT id, host_user_id AS "hostUserId", title,
                join_rule AS "joinRule", visibility, community_id AS "communityId", status,
                joined_count AS "joinedCount", max_participants AS "maxParticipants",
                start_time AS "startTime", deleted_at AS "deletedAt",
                moderation_paused AS "moderationPaused"
         FROM activities WHERE id = $1 FOR UPDATE`,
        [activityId],
      );
      const activity = result.rows[0];
      if (!activity) throw unavailableActivity();
      outcome = await operation(client, activity);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }

    if (!outcome)
      throw new DomainException(
        ERROR_CODES.INTERNAL_ERROR,
        'The activity change did not complete.',
      );
    if (outcome.event) {
      try {
        this.events.emit(outcome.event.name, outcome.event.payload);
      } catch (error) {
        // A post-commit subscriber failure must not make a committed join look rolled back.
        this.logger.error(
          { err: error, event: outcome.event.name },
          'Activity event subscriber failed',
        );
      }
    }
    if (outcome.systemChat) {
      try {
        this.events.emit('activity.system_chat', outcome.systemChat);
      } catch (error) {
        this.logger.error(
          { err: error, activityId: outcome.systemChat.activityId },
          'Activity chat event subscriber failed',
        );
      }
    }
    return outcome.value;
  }

  private assertAvailable(activity: LockedActivity): void {
    if (activity.deletedAt || activity.moderationPaused) throw unavailableActivity();
  }

  private async markActivityInviteJoin(
    client: PoolClient,
    activityId: string,
    userId: string,
  ): Promise<void> {
    await client.query(
      `WITH eligible_redemption AS (
         SELECT redemption.id
         FROM friend_invite_redemptions redemption
         INNER JOIN friend_invites invite ON invite.id = redemption.invite_id
         WHERE invite.invite_type = 'ACTIVITY_INVITE'
           AND invite.target_activity_id = $1
           AND redemption.redeemed_by_user_id = $2
           AND redemption.activity_joined_at IS NULL
           AND redemption.created_at >= NOW() - INTERVAL '30 days'
         ORDER BY redemption.created_at DESC, redemption.id DESC
         LIMIT 1
         FOR UPDATE OF redemption
       )
       UPDATE friend_invite_redemptions redemption
       SET activity_joined_at = NOW()
       FROM eligible_redemption
       WHERE redemption.id = eligible_redemption.id`,
      [activityId, userId],
    );
  }

  private assertHost(viewerId: string, activity: LockedActivity): void {
    if (activity.hostUserId !== viewerId) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the activity host can do that.');
    }
  }

  private async assertNotBlockedByHost(
    client: PoolClient,
    viewerId: string,
    hostUserId: string,
  ): Promise<void> {
    const result = await client.query<{ blocked: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM user_blocks
         WHERE (blocker_id = $1 AND blocked_id = $2)
            OR (blocker_id = $2 AND blocked_id = $1)
       ) AS blocked`,
      [viewerId, hostUserId],
    );
    if (result.rows[0]?.blocked) throw unavailableActivity();
  }

  private async assertCanJoinRestrictedActivity(
    client: PoolClient,
    viewerId: string,
    activity: LockedActivity,
  ): Promise<void> {
    if (!activity.visibility || activity.visibility === 'PUBLIC' || activity.visibility === 'UNLISTED') {
      return;
    }
    const accessRes = await client.query<{ allowed: boolean }>(
      `SELECT (
         EXISTS (
           SELECT 1 FROM activity_invitations
           WHERE activity_id = $1 AND invitee_user_id = $2 AND status IN ('PENDING', 'ACCEPTED')
         )
         OR EXISTS (
           SELECT 1 FROM friend_invite_redemptions fir
           INNER JOIN friend_invites fi ON fi.id = fir.invite_id
           WHERE fi.target_activity_id = $1
             AND fi.revoked_at IS NULL
             AND fir.redeemed_by_user_id = $2
         )
         OR ($3 = 'CONNECTIONS' AND EXISTS (
           SELECT 1 FROM user_connections
           WHERE user_a_id = LEAST($2::uuid, $4::uuid) AND user_b_id = GREATEST($2::uuid, $4::uuid)
         ))
         OR ($3 = 'COMMUNITY_ONLY' AND $5::uuid IS NOT NULL AND EXISTS (
           SELECT 1 FROM community_members
           WHERE community_id = $5::uuid AND user_id = $2::uuid
         ))
       ) AS allowed`,
      [activity.id, viewerId, activity.visibility, activity.hostUserId, activity.communityId ?? null],
    );
    if (!accessRes.rows[0]?.allowed) {
      throw new DomainException(
        ERROR_CODES.PRIVATE_ACTIVITY_ACCESS_DENIED,
        'This activity is private. Ask the host for an invitation to join.',
      );
    }
  }

  private async lockJoiningUser(client: PoolClient, userId: string): Promise<JoiningUser> {
    const result = await client.query<JoiningUser>(
      `SELECT account.email_verified_at AS "emailVerifiedAt",
              account.created_at AS "createdAt",
              profile.attended_count AS "attendedCount",
              profile.lifetime_joins_count AS "lifetimeJoinsCount"
       FROM users AS account
       INNER JOIN user_profiles AS profile ON profile.user_id = account.id
       WHERE account.id = $1 AND account.status = 'ACTIVE' AND account.deleted_at IS NULL
       FOR UPDATE OF profile`,
      [userId],
    );
    const user = result.rows[0];
    if (!user)
      throw new DomainException(ERROR_CODES.PROFILE_UNAVAILABLE, 'Your profile is unavailable.');
    return user;
  }

  private async enforceNewAccountJoinLimit(
    client: PoolClient,
    userId: string,
    user: JoiningUser,
    now: Date,
  ): Promise<void> {
    const accountAgeMs = now.getTime() - new Date(user.createdAt).getTime();
    const isNewWithoutAttendance =
      accountAgeMs < 7 * 24 * 60 * 60 * 1000 && user.attendedCount === 0;
    if (!isNewWithoutAttendance) return;

    const result = await client.query<{ activeCount: string }>(
      `SELECT COUNT(*)::text AS "activeCount"
       FROM activity_participants AS participant
       INNER JOIN activities AS activity ON activity.id = participant.activity_id
       WHERE participant.user_id = $1
         AND participant.status = 'CONFIRMED'
         AND activity.start_time > $2
         AND activity.status IN ('PUBLISHED', 'FULL', 'IN_PROGRESS')
         AND activity.deleted_at IS NULL`,
      [userId, now],
    );
    if (Number(result.rows[0]?.activeCount ?? 0) >= 3) {
      throw new DomainException(
        ERROR_CODES.JOIN_LIMIT_EXCEEDED,
        'New accounts can hold up to three upcoming activity spots until they have attended a plan.',
      );
    }
  }

  private async getParticipant(
    client: PoolClient,
    activityId: string,
    userId: string,
  ): Promise<CurrentParticipant | undefined> {
    const result = await client.query<CurrentParticipant>(
      `SELECT role, status FROM activity_participants
       WHERE activity_id = $1 AND user_id = $2
       FOR UPDATE`,
      [activityId, userId],
    );
    return result.rows[0];
  }

  private async writeSystemMessage(
    client: PoolClient,
    conversationId: string,
    eventType: 'JOINED' | 'LEFT' | 'REMOVED',
    body: string,
    actorId: string,
  ): Promise<SystemMessageReference> {
    const message = await client.query<{ id: string; created_at: Date }>(
      `INSERT INTO messages (conversation_id, sender_id, kind, system_event_type, body)
       VALUES ($1, NULL, 'SYSTEM', $2, $3)
       RETURNING id, created_at`,
      [conversationId, eventType, body],
    );
    const row = message.rows[0];
    if (!row)
      throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not update the activity chat.');
    await client.query(
      `UPDATE conversations
       SET last_message_id = $2, last_message_at = $3, last_message_preview = $4
       WHERE id = $1`,
      [conversationId, row.id, row.created_at, body],
    );
    await client.query(
      `UPDATE conversation_members
       SET unread_count = unread_count + 1
       WHERE conversation_id = $1 AND membership_status = 'ACTIVE' AND user_id <> $2`,
      [conversationId, actorId],
    );
    return {
      messageId: row.id,
      eventType,
      body,
      createdAt: row.created_at,
    };
  }
}
