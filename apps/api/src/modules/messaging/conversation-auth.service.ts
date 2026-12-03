import { Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { and, eq, sql } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  conversationMembers,
  conversations,
  userConnections,
} from '../../infrastructure/database/schema';

export interface ConversationAccess {
  conversationId: string;
  type: 'ACTIVITY_GROUP' | 'DIRECT' | 'COMMUNITY';
  status: 'ACTIVE' | 'READ_ONLY' | 'ARCHIVED' | 'LOCKED';
  activityId: string | null;
  directPairKey: string | null;
  membershipStatus: 'ACTIVE' | 'LEFT' | 'REMOVED';
}

function notMember(): DomainException {
  return new DomainException(
    ERROR_CODES.NOT_MEMBER,
    'You are not an active member of this conversation.',
  );
}

function blocked(): DomainException {
  return new DomainException(ERROR_CODES.BLOCKED_USER, 'This conversation is unavailable.');
}

function chatArchived(): DomainException {
  return new DomainException(ERROR_CODES.CHAT_ARCHIVED, 'This conversation is read-only.');
}

@Injectable()
export class ConversationAuthService {
  constructor(private readonly database: DatabaseService) {}

  async getAccess(userId: string, conversationId: string): Promise<ConversationAccess> {
    const [row] = await this.database.db
      .select({
        conversationId: conversations.id,
        type: conversations.type,
        status: conversations.status,
        activityId: conversations.activityId,
        directPairKey: conversations.directPairKey,
        membershipStatus: conversationMembers.membershipStatus,
      })
      .from(conversationMembers)
      .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
      .where(
        and(
          eq(conversationMembers.conversationId, conversationId),
          eq(conversationMembers.userId, userId),
        ),
      )
      .limit(1);
    if (!row) throw notMember();
    return row as ConversationAccess;
  }

  async assertCanReadMessages(userId: string, conversationId: string): Promise<ConversationAccess> {
    const access = await this.getAccess(userId, conversationId);
    if (access.membershipStatus !== 'ACTIVE') throw notMember();
    if (access.type === 'DIRECT' && (await this.isDirectBlocked(userId, access.directPairKey))) {
      throw blocked();
    }
    if (
      access.status === 'ACTIVE' ||
      access.status === 'READ_ONLY' ||
      access.status === 'ARCHIVED' ||
      (access.type === 'DIRECT' && access.status === 'LOCKED')
    ) {
      return access;
    }
    throw chatArchived();
  }

  async assertCanWrite(userId: string, conversationId: string): Promise<ConversationAccess> {
    const access = await this.getAccess(userId, conversationId);
    if (access.membershipStatus !== 'ACTIVE') throw notMember();
    if (access.status !== 'ACTIVE') throw chatArchived();
    if (access.type === 'DIRECT') {
      if (await this.isDirectBlocked(userId, access.directPairKey)) throw blocked();
      if (!(await this.hasDirectConnection(userId, access.directPairKey))) {
        throw new DomainException(
          ERROR_CODES.NOT_CONNECTED,
          'A direct chat requires an accepted connection.',
        );
      }
    }
    return access;
  }

  async assertCanUpdateMemberState(
    userId: string,
    conversationId: string,
  ): Promise<ConversationAccess> {
    const access = await this.getAccess(userId, conversationId);
    if (access.membershipStatus !== 'ACTIVE') throw notMember();
    if (access.type === 'DIRECT' && (await this.isDirectBlocked(userId, access.directPairKey))) {
      throw blocked();
    }
    return access;
  }

  private async isDirectBlocked(userId: string, directPairKey: string | null): Promise<boolean> {
    const peerId = this.peerIdFromPair(userId, directPairKey);
    if (!peerId) return true;
    const result = await this.database.db.execute<{ blocked: boolean }>(sql`
      SELECT EXISTS (
        SELECT 1 FROM user_blocks AS block
        WHERE (block.blocker_id = ${userId}::uuid AND block.blocked_id = ${peerId}::uuid)
           OR (block.blocker_id = ${peerId}::uuid AND block.blocked_id = ${userId}::uuid)
      ) AS blocked
    `);
    return Boolean(result.rows[0]?.blocked);
  }

  private async hasDirectConnection(
    userId: string,
    directPairKey: string | null,
  ): Promise<boolean> {
    const peerId = this.peerIdFromPair(userId, directPairKey);
    if (!peerId) return false;
    const [row] = await this.database.db
      .select({ userAId: userConnections.userAId })
      .from(userConnections)
      .where(
        and(
          eq(userConnections.userAId, userId < peerId ? userId : peerId),
          eq(userConnections.userBId, userId < peerId ? peerId : userId),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  private peerIdFromPair(userId: string, directPairKey: string | null): string | null {
    if (!directPairKey) return null;
    const [userAId, userBId] = directPairKey.split(':');
    if (userAId === userId) return userBId ?? null;
    if (userBId === userId) return userAId ?? null;
    return null;
  }
}
