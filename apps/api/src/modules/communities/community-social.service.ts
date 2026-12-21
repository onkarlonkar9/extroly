import { Injectable } from '@nestjs/common';
import {
  type AddCommunityMembersInput,
  type CommunityInviteDto,
  type CommunityJoinRequestDto,
  type CommunityPostCommentDto,
  type CommunityPostDto,
  type CreateCommunityCommentInput,
  type CreateCommunityInput,
  type CreateCommunityInviteInput,
  type CreateCommunityJoinRequestInput,
  type CreateCommunityPostInput,
  ERROR_CODES,
  type RespondInvitationInput,
  type ReviewCommunityJoinRequestInput,
  type TransferCommunityOwnershipInput,
  type UpdateCommunityInput,
  type UpdateCommunityMemberRoleInput,
} from '@extroly/contracts';
import { randomBytes } from 'node:crypto';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { CommunitiesService } from './communities.service';

interface PostRow {
  id: string;
  communityId: string;
  authorUserId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  title: string | null;
  body: string;
  isPinned: boolean;
  likesCount: number;
  commentsCount: number;
  viewerHasLiked: boolean;
  createdAt: Date | string;
}

function mapPost(row: PostRow): CommunityPostDto {
  return {
    id: row.id,
    communityId: row.communityId,
    authorUserId: row.authorUserId,
    authorName: row.authorName,
    authorAvatarUrl: row.authorAvatarUrl,
    title: row.title,
    body: row.body,
    isPinned: Boolean(row.isPinned),
    likesCount: Number(row.likesCount ?? 0),
    commentsCount: Number(row.commentsCount ?? 0),
    viewerHasLiked: Boolean(row.viewerHasLiked),
    createdAt:
      row.createdAt instanceof Date ? row.createdAt.toISOString() : new Date(row.createdAt).toISOString(),
  };
}

@Injectable()
export class CommunitySocialService {
  constructor(
    private readonly database: DatabaseService,
    private readonly communities: CommunitiesService,
  ) {}

  async createCommunity(creatorUserId: string, input: CreateCommunityInput) {
    const slugBase = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 56);
    const slug = `${slugBase || 'pune-group'}-${randomBytes(2).toString('hex')}`;
    const visibility = input.visibility ?? 'PUBLIC';
    const joinPolicy = visibility === 'PUBLIC' ? input.joinPolicy : 'APPROVAL_REQUIRED';
    const maxMembers = input.maxMembers ?? null;
    const requestedMembers = [...new Set(input.memberUserIds ?? [])].filter(
      (id) => id !== creatorUserId,
    );
    const adminSet = new Set(input.adminUserIds ?? []);

    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const userCheck = await client.query<{ email_verified_at: Date | null }>(
        `SELECT email_verified_at FROM users WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL`,
        [creatorUserId],
      );
      if (!userCheck.rows[0]?.email_verified_at) {
        throw new DomainException(
          ERROR_CODES.EMAIL_UNVERIFIED,
          'Verify your email before creating a Pune community.',
        );
      }

      if (input.coverAssetId) {
        const asset = await client.query<{ id: string }>(
          `SELECT id FROM media_assets
           WHERE id = $1 AND owner_user_id = $2 AND status = 'ACTIVE' AND purpose = 'COMMUNITY_COVER'
           LIMIT 1`,
          [input.coverAssetId, creatorUserId],
        );
        if (asset.rows.length === 0) {
          throw new DomainException(
            ERROR_CODES.VALIDATION_ERROR,
            'Cover image must be a confirmed community cover upload.',
          );
        }
      }

      let validMembers: string[] = [];
      if (requestedMembers.length > 0) {
        const eligibleRes = await client.query<{ id: string }>(
          `SELECT u.id FROM users u
           WHERE u.id = ANY($1::uuid[])
             AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
             AND NOT EXISTS (
               SELECT 1 FROM user_blocks b
               WHERE (b.blocker_id = $2 AND b.blocked_id = u.id)
                  OR (b.blocker_id = u.id AND b.blocked_id = $2)
             )`,
          [requestedMembers, creatorUserId],
        );
        validMembers = eligibleRes.rows.map((r) => r.id);
      }

      const initialMemberCount = 1 + validMembers.length;
      if (maxMembers !== null && initialMemberCount > maxMembers) {
        throw new DomainException(
          ERROR_CODES.COMMUNITY_FULL,
          `Initial members (${initialMemberCount}) exceed group capacity (${maxMembers}).`,
        );
      }

      const inserted = await client.query<{ id: string; slug: string; name: string }>(
        `INSERT INTO communities (
           slug, name, description, rules_text, category_id, neighborhood_id,
           cover_asset_id, creator_user_id, join_policy, visibility, max_members,
           is_open_for_joining, is_seed_curated, member_count, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE, FALSE, $12, 'ACTIVE')
         RETURNING id, slug, name`,
        [
          slug,
          input.name,
          input.description,
          input.rulesText,
          input.categoryId,
          input.neighborhoodId ?? null,
          input.coverAssetId ?? null,
          creatorUserId,
          joinPolicy,
          visibility,
          maxMembers,
          initialMemberCount,
        ],
      );
      const community = inserted.rows[0];
      if (!community) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create community.');

      await client.query(
        `INSERT INTO community_members (community_id, user_id, role, notify_new_activities)
         VALUES ($1, $2, 'ADMIN', TRUE)`,
        [community.id, creatorUserId],
      );
      for (const memberId of validMembers) {
        const role = adminSet.has(memberId) ? 'ADMIN' : 'MEMBER';
        await client.query(
          `INSERT INTO community_members (community_id, user_id, role, notify_new_activities)
           VALUES ($1, $2, $3, TRUE)
           ON CONFLICT (community_id, user_id) DO NOTHING`,
          [community.id, memberId, role],
        );
      }

      const convRes = await client.query<{ id: string }>(
        `INSERT INTO conversations (type, community_id, status)
         VALUES ('COMMUNITY', $1, 'ACTIVE')
         RETURNING id`,
        [community.id],
      );
      const convId = convRes.rows[0]?.id;
      if (convId) {
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
           VALUES ($1, $2, 'HOST', 'ACTIVE')`,
          [convId, creatorUserId],
        );
        for (const memberId of validMembers) {
          await client.query(
            `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
             VALUES ($1, $2, $3, 'ACTIVE')
             ON CONFLICT (conversation_id, user_id) DO NOTHING`,
            [convId, memberId, adminSet.has(memberId) ? 'HOST' : 'MEMBER'],
          );
        }
      }

      await client.query('COMMIT');
      await this.communities.clearCommunityDirectoryCache();
      return { ...community, visibility, maxMembers, memberCount: initialMemberCount };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listPosts(viewerId: string, communityId: string): Promise<CommunityPostDto[]> {
    await this.assertCanReadCommunitySocial(viewerId, communityId);
    const res = await this.database.pool.query<PostRow>(
      `SELECT cp.id,
              cp.community_id AS "communityId",
              cp.author_user_id AS "authorUserId",
              p.display_name AS "authorName",
              ma.public_url AS "authorAvatarUrl",
              cp.title,
              cp.body,
              cp.is_pinned AS "isPinned",
              cp.likes_count AS "likesCount",
              cp.comments_count AS "commentsCount",
              EXISTS (
                SELECT 1 FROM community_post_likes cpl WHERE cpl.post_id = cp.id AND cpl.user_id = $1
              ) AS "viewerHasLiked",
              cp.created_at AS "createdAt"
       FROM community_posts cp
       INNER JOIN user_profiles p ON p.user_id = cp.author_user_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       WHERE cp.community_id = $2 AND cp.deleted_at IS NULL
       ORDER BY cp.is_pinned DESC, cp.created_at DESC
       LIMIT 40`,
      [viewerId, communityId],
    );
    return res.rows.map(mapPost);
  }

  async createPost(
    viewerId: string,
    communityId: string,
    input: CreateCommunityPostInput,
  ): Promise<CommunityPostDto> {
    const member = await this.database.pool.query(
      `SELECT user_id FROM community_members WHERE community_id = $1 AND user_id = $2 LIMIT 1`,
      [communityId, viewerId],
    );
    if (member.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_MEMBER, 'Join this community before posting.');
    }
    const inserted = await this.database.pool.query<{ id: string }>(
      `INSERT INTO community_posts (community_id, author_user_id, title, body)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [communityId, viewerId, input.title ?? null, input.body],
    );
    const posts = await this.listPosts(viewerId, communityId);
    const created = posts.find((p) => p.id === inserted.rows[0]?.id);
    if (!created) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not load created post.');
    return created;
  }

  async toggleLike(viewerId: string, communityId: string, postId: string) {
    await this.assertCanReadCommunitySocial(viewerId, communityId);
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const post = await client.query<{ id: string }>(
        `SELECT id FROM community_posts WHERE id = $1 AND community_id = $2 AND deleted_at IS NULL LIMIT 1`,
        [postId, communityId],
      );
      if (post.rows.length === 0) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Community post not found.');
      }
      const deleted = await client.query(
        `DELETE FROM community_post_likes WHERE post_id = $1 AND user_id = $2`,
        [postId, viewerId],
      );
      let liked = false;
      if ((deleted.rowCount ?? 0) === 0) {
        await client.query(
          `INSERT INTO community_post_likes (post_id, user_id) VALUES ($1, $2)`,
          [postId, viewerId],
        );
        liked = true;
      }
      const updated = await client.query<{ likes_count: number }>(
        `UPDATE community_posts
         SET likes_count = (SELECT COUNT(*)::int FROM community_post_likes WHERE post_id = $1)
         WHERE id = $1
         RETURNING likes_count`,
        [postId],
      );
      await client.query('COMMIT');
      return { liked, likesCount: Number(updated.rows[0]?.likes_count ?? 0) };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listComments(
    postId: string,
    viewerId?: string,
    communityId?: string,
  ): Promise<CommunityPostCommentDto[]> {
    if (viewerId && communityId) {
      await this.assertCanReadCommunitySocial(viewerId, communityId);
    }
    const res = await this.database.pool.query<
      Omit<CommunityPostCommentDto, 'createdAt'> & { createdAt: Date | string }
    >(
      `SELECT c.id,
              c.post_id AS "postId",
              c.author_user_id AS "authorUserId",
              p.display_name AS "authorName",
              ma.public_url AS "authorAvatarUrl",
              c.body,
              c.created_at AS "createdAt"
       FROM community_post_comments c
       INNER JOIN user_profiles p ON p.user_id = c.author_user_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       WHERE c.post_id = $1 AND c.deleted_at IS NULL
       ORDER BY c.created_at ASC
       LIMIT 60`,
      [postId],
    );
    return res.rows.map((row) => ({
      ...row,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : new Date(row.createdAt).toISOString(),
    }));
  }

  async addComment(
    viewerId: string,
    communityId: string,
    postId: string,
    input: CreateCommunityCommentInput,
  ): Promise<CommunityPostCommentDto> {
    await this.assertCanReadCommunitySocial(viewerId, communityId);
    const post = await this.database.pool.query(
      `SELECT id FROM community_posts WHERE id = $1 AND community_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [postId, communityId],
    );
    if (post.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Community post not found.');
    }
    const res = await this.database.pool.query<{ id: string }>(
      `INSERT INTO community_post_comments (post_id, author_user_id, body)
       VALUES ($1, $2, $3) RETURNING id`,
      [postId, viewerId, input.body],
    );
    await this.database.pool.query(
      `UPDATE community_posts
       SET comments_count = (SELECT COUNT(*)::int FROM community_post_comments WHERE post_id = $1 AND deleted_at IS NULL)
       WHERE id = $1`,
      [postId],
    );
    const list = await this.listComments(postId, viewerId, communityId);
    const created = list.find((c) => c.id === res.rows[0]?.id);
    if (!created) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not load comment.');
    return created;
  }

  async openCommunityChat(viewerId: string, communityId: string): Promise<{ conversationId: string }> {
    const member = await this.database.pool.query<{ role: string }>(
      `SELECT role FROM community_members WHERE community_id = $1 AND user_id = $2 LIMIT 1`,
      [communityId, viewerId],
    );
    if (member.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_MEMBER, 'Join this community to enter its group chat.');
    }

    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM conversations WHERE community_id = $1 AND type = 'COMMUNITY' LIMIT 1`,
        [communityId],
      );
      let conversationId = existing.rows[0]?.id;
      if (!conversationId) {
        const created = await client.query<{ id: string }>(
          `INSERT INTO conversations (type, community_id, status)
           VALUES ('COMMUNITY', $1, 'ACTIVE')
           RETURNING id`,
          [communityId],
        );
        conversationId = created.rows[0]?.id;
      }
      if (!conversationId) {
        throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not initialize community chat.');
      }
      await client.query(
        `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
         VALUES ($1, $2, $3, 'ACTIVE')
         ON CONFLICT (conversation_id, user_id) DO UPDATE SET membership_status = 'ACTIVE', left_at = NULL`,
        [conversationId, viewerId, member.rows[0]?.role === 'ADMIN' ? 'HOST' : 'MEMBER'],
      );
      await client.query('COMMIT');
      return { conversationId };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async updateCommunity(viewerId: string, communityId: string, input: UpdateCommunityInput) {
    if (input.coverAssetId) {
      const asset = await this.database.pool.query<{ id: string }>(
        `SELECT id FROM media_assets
         WHERE id = $1 AND owner_user_id = $2 AND status = 'ACTIVE' AND purpose = 'COMMUNITY_COVER'
         LIMIT 1`,
        [input.coverAssetId, viewerId],
      );
      if (asset.rows.length === 0) {
        throw new DomainException(
          ERROR_CODES.VALIDATION_ERROR,
          'Cover image must be a confirmed community cover upload.',
        );
      }
    }

    const currentRes = await this.database.pool.query<{
      member_count: number;
      visibility: string;
      status: string;
    }>(
      `SELECT member_count, visibility, status FROM communities
       WHERE id = $1 AND status IN ('ACTIVE', 'PAUSED', 'ARCHIVED') AND deleted_at IS NULL
       LIMIT 1`,
      [communityId],
    );
    const current = currentRes.rows[0];
    if (!current) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');
    }
    if (
      input.maxMembers !== undefined &&
      input.maxMembers !== null &&
      input.maxMembers < Number(current.member_count)
    ) {
      throw new DomainException(
        ERROR_CODES.CAPACITY_TOO_LOW,
        `Capacity cannot be below current member count (${current.member_count}).`,
      );
    }

    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.name !== undefined) {
      params.push(input.name);
      sets.push(`name = $${params.length}`);
    }
    if (input.description !== undefined) {
      params.push(input.description);
      sets.push(`description = $${params.length}`);
    }
    if (input.rulesText !== undefined) {
      params.push(input.rulesText);
      sets.push(`rules_text = $${params.length}`);
    }
    const effectiveVisibility = input.visibility ?? current.visibility;
    if (input.visibility !== undefined) {
      params.push(input.visibility);
      sets.push(`visibility = $${params.length}`);
      if (input.visibility === 'CLOSE_FRIENDS' || input.visibility === 'PRIVATE') {
        sets.push(`join_policy = 'APPROVAL_REQUIRED'`);
      }
    }
    if (input.joinPolicy !== undefined && effectiveVisibility === 'PUBLIC') {
      params.push(input.joinPolicy);
      sets.push(`join_policy = $${params.length}`);
    }
    if (input.maxMembers !== undefined) {
      params.push(input.maxMembers);
      sets.push(`max_members = $${params.length}`);
    }
    if (input.isOpenForJoining !== undefined) {
      params.push(input.isOpenForJoining);
      sets.push(`is_open_for_joining = $${params.length}`);
    }
    if (input.categoryId !== undefined) {
      params.push(input.categoryId);
      sets.push(`category_id = $${params.length}`);
    }
    if (input.neighborhoodId !== undefined) {
      params.push(input.neighborhoodId);
      sets.push(`neighborhood_id = $${params.length}`);
    }
    if (input.status !== undefined) {
      params.push(input.status);
      sets.push(`status = $${params.length}`);
      if (input.status === 'ARCHIVED') {
        sets.push(`is_open_for_joining = FALSE`);
      }
    }
    if (input.coverAssetId !== undefined) {
      params.push(input.coverAssetId);
      sets.push(`cover_asset_id = $${params.length}`);
    }

    if (sets.length > 0) {
      params.push(communityId);
      await this.database.pool.query(
        `UPDATE communities SET ${sets.join(', ')}, updated_at = NOW()
         WHERE id = $${params.length} AND deleted_at IS NULL`,
        params,
      );
      if (input.status === 'ARCHIVED') {
        await this.database.pool.query(
          `UPDATE conversations SET status = 'READ_ONLY', updated_at = NOW()
           WHERE community_id = $1 AND type = 'COMMUNITY' AND status = 'ACTIVE'`,
          [communityId],
        );
      }
      await this.communities.clearCommunityDirectoryCache();
    }

    if (input.status === 'ARCHIVED') {
      return { id: communityId, status: 'ARCHIVED' };
    }
    return this.communities.getCommunityDetail(viewerId, communityId);
  }

  async addMembers(actorId: string, communityId: string, input: AddCommunityMembersInput) {
    const candidateIds = [...new Set(input.userIds)].filter((id) => id !== actorId);
    if (candidateIds.length === 0) {
      throw new DomainException(ERROR_CODES.BAD_REQUEST, 'Select at least one member to add.');
    }

    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const commRes = await client.query<{
        id: string;
        visibility: string;
        creator_user_id: string;
        member_count: number;
        max_members: number | null;
      }>(
        `SELECT id, visibility, creator_user_id, member_count, max_members
         FROM communities WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL FOR UPDATE`,
        [communityId],
      );
      const comm = commRes.rows[0];
      if (!comm) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');
      }
      if (comm.visibility === 'CLOSE_FRIENDS' && comm.creator_user_id !== actorId) {
        const actorRole = await client.query<{ role: string }>(
          `SELECT role FROM community_members WHERE community_id = $1 AND user_id = $2`,
          [communityId, actorId],
        );
        if (actorRole.rows[0]?.role !== 'ADMIN') {
          throw new DomainException(
            ERROR_CODES.FORBIDDEN,
            'Only the Close Friends circle creator can add members.',
          );
        }
      }

      const eligibleRes = await client.query<{ id: string }>(
        `SELECT u.id FROM users u
         WHERE u.id = ANY($1::uuid[])
           AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM user_blocks b
             WHERE (b.blocker_id = $2 AND b.blocked_id = u.id)
                OR (b.blocker_id = u.id AND b.blocked_id = $2)
           )`,
        [candidateIds, actorId],
      );
      const eligibleIds = eligibleRes.rows.map((r) => r.id);
      if (eligibleIds.length === 0) {
        throw new DomainException(ERROR_CODES.BAD_REQUEST, 'No eligible users found to add.');
      }

      const existingRes = await client.query<{ user_id: string }>(
        `SELECT user_id FROM community_members WHERE community_id = $1 AND user_id = ANY($2::uuid[])`,
        [communityId, eligibleIds],
      );
      const existingSet = new Set(existingRes.rows.map((r) => r.user_id));
      const newIds = eligibleIds.filter((id) => !existingSet.has(id));

      if (
        comm.max_members !== null &&
        Number(comm.member_count) + newIds.length > Number(comm.max_members)
      ) {
        throw new DomainException(
          ERROR_CODES.COMMUNITY_FULL,
          `This group allows at most ${comm.max_members} members.`,
        );
      }

      for (const userId of newIds) {
        await client.query(
          `INSERT INTO community_members (community_id, user_id, role, notify_new_activities)
           VALUES ($1, $2, $3, TRUE) ON CONFLICT (community_id, user_id) DO NOTHING`,
          [communityId, userId, input.role],
        );
        await client.query(
          `UPDATE community_join_requests
           SET status = 'APPROVED', reviewed_by_user_id = $3, reviewed_at = NOW(), updated_at = NOW()
           WHERE community_id = $1 AND user_id = $2 AND status = 'PENDING'`,
          [communityId, userId, actorId],
        );
        await client.query(
          `UPDATE community_invites SET status = 'ACCEPTED'
           WHERE community_id = $1 AND invitee_user_id = $2 AND status = 'PENDING'`,
          [communityId, userId],
        );
      }

      let nextCount = Number(comm.member_count);
      if (newIds.length > 0) {
        const updated = await client.query<{ member_count: number }>(
          `UPDATE communities SET member_count = member_count + $2 WHERE id = $1 RETURNING member_count`,
          [communityId, newIds.length],
        );
        nextCount = Number(updated.rows[0]?.member_count ?? comm.member_count + newIds.length);
        const convRes = await client.query<{ id: string }>(
          `SELECT id FROM conversations WHERE community_id = $1 AND type = 'COMMUNITY' LIMIT 1`,
          [communityId],
        );
        let convId = convRes.rows[0]?.id;
        if (!convId) {
          const createdConv = await client.query<{ id: string }>(
            `INSERT INTO conversations (type, community_id, status) VALUES ('COMMUNITY', $1, 'ACTIVE') RETURNING id`,
            [communityId],
          );
          convId = createdConv.rows[0]?.id;
        }
        if (convId) {
          for (const userId of newIds) {
            await client.query(
              `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
               VALUES ($1, $2, $3, 'ACTIVE')
               ON CONFLICT (conversation_id, user_id) DO UPDATE
               SET membership_status = 'ACTIVE', left_at = NULL`,
              [convId, userId, input.role === 'ADMIN' ? 'HOST' : 'MEMBER'],
            );
          }
        }
      }

      await client.query('COMMIT');
      if (newIds.length > 0) await this.communities.clearCommunityDirectoryCache();
      return { addedUserIds: newIds, memberCount: nextCount };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async transferOwnership(
    actorId: string,
    communityId: string,
    input: TransferCommunityOwnershipInput,
  ) {
    if (actorId === input.newAdminUserId) {
      throw new DomainException(ERROR_CODES.BAD_REQUEST, 'Select another member to transfer ownership to.');
    }
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const comm = await client.query<{ creator_user_id: string }>(
        `SELECT creator_user_id FROM communities
         WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL FOR UPDATE`,
        [communityId],
      );
      if (!comm.rows[0]) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');
      }
      const actorMember = await client.query<{ role: string }>(
        `SELECT role FROM community_members WHERE community_id = $1 AND user_id = $2 FOR UPDATE`,
        [communityId, actorId],
      );
      if (comm.rows[0].creator_user_id !== actorId && actorMember.rows[0]?.role !== 'ADMIN') {
        throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only a group admin can transfer ownership.');
      }
      const targetMember = await client.query<{ role: string }>(
        `SELECT role FROM community_members WHERE community_id = $1 AND user_id = $2 FOR UPDATE`,
        [communityId, input.newAdminUserId],
      );
      if (!targetMember.rows[0]) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'The selected user is not a member of this group.');
      }

      await client.query(
        `UPDATE communities SET creator_user_id = $2, updated_at = NOW() WHERE id = $1`,
        [communityId, input.newAdminUserId],
      );
      await client.query(
        `UPDATE community_members SET role = 'ADMIN' WHERE community_id = $1 AND user_id = $2`,
        [communityId, input.newAdminUserId],
      );
      await client.query(
        `UPDATE community_members SET role = 'MODERATOR' WHERE community_id = $1 AND user_id = $2`,
        [communityId, actorId],
      );
      await client.query(
        `UPDATE conversation_members cm
         SET role = CASE WHEN cm.user_id = $2 THEN 'HOST' ELSE 'MEMBER' END
         FROM conversations c
         WHERE cm.conversation_id = c.id
           AND c.community_id = $1
           AND c.type = 'COMMUNITY'
           AND cm.user_id IN ($2, $3)`,
        [communityId, input.newAdminUserId, actorId],
      );

      await client.query('COMMIT');
      await this.communities.clearCommunityDirectoryCache();
      return { transferred: true as const, creatorUserId: input.newAdminUserId };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async archiveOrDeleteCommunity(
    actorId: string,
    communityId: string,
    mode: 'archive' | 'delete' = 'archive',
  ) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const actorRes = await client.query<{ globalRole: string; commRole: string | null; creatorId: string }>(
        `SELECT u.role AS "globalRole", m.role AS "commRole", c.creator_user_id AS "creatorId"
         FROM communities c
         INNER JOIN users u ON u.id = $2
         LEFT JOIN community_members m ON m.community_id = c.id AND m.user_id = $2
         WHERE c.id = $1 AND c.deleted_at IS NULL FOR UPDATE OF c`,
        [communityId, actorId],
      );
      const row = actorRes.rows[0];
      if (!row) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Community not found.');
      }
      if (row.globalRole !== 'ADMIN' && row.creatorId !== actorId && row.commRole !== 'ADMIN') {
        throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only a group admin can delete or archive this group.');
      }

      if (mode === 'delete') {
        await client.query(
          `UPDATE communities SET status = 'ARCHIVED', is_open_for_joining = FALSE, deleted_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [communityId],
        );
      } else {
        await client.query(
          `UPDATE communities SET status = 'ARCHIVED', is_open_for_joining = FALSE, updated_at = NOW()
           WHERE id = $1`,
          [communityId],
        );
      }
      await client.query(
        `UPDATE conversations SET status = 'READ_ONLY', updated_at = NOW()
         WHERE community_id = $1 AND type = 'COMMUNITY' AND status = 'ACTIVE'`,
        [communityId],
      );
      await client.query('COMMIT');
      await this.communities.clearCommunityDirectoryCache();
      return { id: communityId, archived: mode === 'archive', deleted: mode === 'delete' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async updateMemberRole(communityId: string, input: UpdateCommunityMemberRoleInput) {
    const client = await this.database.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query<{ role: string }>(
        `SELECT role FROM community_members WHERE community_id = $1 AND user_id = $2 FOR UPDATE`,
        [communityId, input.userId],
      );
      const current = existing.rows[0];
      if (!current) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Community member not found.');
      }
      if (current.role === 'ADMIN' && input.role !== 'ADMIN') {
        const admins = await client.query<{ count: number }>(
          `SELECT COUNT(*)::int AS count FROM community_members
           WHERE community_id = $1 AND role = 'ADMIN'`,
          [communityId],
        );
        if (Number(admins.rows[0]?.count ?? 0) <= 1) {
          throw new DomainException(
            ERROR_CODES.SOLE_ADMIN,
            'A community must keep at least one admin.',
          );
        }
      }
      await client.query(
        `UPDATE community_members SET role = $3 WHERE community_id = $1 AND user_id = $2`,
        [communityId, input.userId, input.role],
      );
      await client.query('COMMIT');
      return { userId: input.userId, role: input.role };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async submitJoinRequest(
    viewerId: string,
    communityId: string,
    input: CreateCommunityJoinRequestInput,
  ): Promise<{ outcome: 'JOINED' | 'PENDING'; status: string }> {
    const communityRes = await this.database.pool.query<{
      join_policy: string;
      visibility: string;
      max_members: number | null;
      member_count: number;
      is_open_for_joining: boolean;
    }>(
      `SELECT join_policy, visibility, max_members, member_count, is_open_for_joining
       FROM communities
       WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL
       LIMIT 1`,
      [communityId],
    );
    const community = communityRes.rows[0];
    if (!community) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');
    }

    const memberRes = await this.database.pool.query(
      `SELECT 1 FROM community_members WHERE community_id = $1 AND user_id = $2 LIMIT 1`,
      [communityId, viewerId],
    );
    if (memberRes.rows.length > 0) {
      return { outcome: 'JOINED', status: 'APPROVED' };
    }
    if (community.visibility === 'CLOSE_FRIENDS') {
      throw new DomainException(
        ERROR_CODES.FORBIDDEN,
        'Close Friends circles are controlled by their creator.',
      );
    }
    if (!community.is_open_for_joining) {
      throw new DomainException(
        ERROR_CODES.COMMUNITY_CLOSED,
        'Membership is currently closed by the group admin.',
      );
    }
    if (
      community.max_members !== null &&
      Number(community.member_count) >= Number(community.max_members)
    ) {
      throw new DomainException(
        ERROR_CODES.COMMUNITY_FULL,
        'This group has reached its maximum capacity.',
      );
    }

    if (community.join_policy === 'OPEN' && community.visibility === 'PUBLIC') {
      await this.communities.joinCommunity(viewerId, communityId);
      return { outcome: 'JOINED', status: 'APPROVED' };
    }

    const userRes = await this.database.pool.query<{ verified: boolean }>(
      `SELECT email_verified_at IS NOT NULL AS verified
       FROM users WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL
       LIMIT 1`,
      [viewerId],
    );
    if (userRes.rows[0]?.verified !== true) {
      throw new DomainException(
        ERROR_CODES.EMAIL_UNVERIFIED,
        'Verify your email before requesting to join a community.',
      );
    }

    await this.database.pool.query(
      `INSERT INTO community_join_requests (community_id, user_id, intro_note, status, reviewed_by_user_id, reviewed_at)
       VALUES ($1, $2, $3, 'PENDING', NULL, NULL)
       ON CONFLICT (community_id, user_id)
       DO UPDATE SET intro_note = EXCLUDED.intro_note, status = 'PENDING', reviewed_by_user_id = NULL, reviewed_at = NULL, updated_at = NOW()`,
      [communityId, viewerId, input.introNote ?? null],
    );
    return { outcome: 'PENDING', status: 'PENDING' };
  }

  async listJoinRequests(communityId: string): Promise<CommunityJoinRequestDto[]> {
    const res = await this.database.pool.query<{
      id: string;
      communityId: string;
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      introNote: string | null;
      status: CommunityJoinRequestDto['status'];
      reviewedAt: Date | string | null;
      createdAt: Date | string;
    }>(
      `SELECT r.id,
              r.community_id AS "communityId",
              r.user_id AS "userId",
              p.display_name AS "displayName",
              ma.public_url AS "avatarUrl",
              r.intro_note AS "introNote",
              r.status,
              r.reviewed_at AS "reviewedAt",
              r.created_at AS "createdAt"
       FROM community_join_requests r
       INNER JOIN user_profiles p ON p.user_id = r.user_id
       LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
       WHERE r.community_id = $1 AND r.status = 'PENDING'
       ORDER BY r.created_at ASC
       LIMIT 50`,
      [communityId],
    );
    return res.rows.map((row) => ({
      id: row.id,
      communityId: row.communityId,
      userId: row.userId,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      introNote: row.introNote,
      status: row.status,
      reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null,
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  async reviewJoinRequest(
    reviewerId: string,
    communityId: string,
    requestId: string,
    input: ReviewCommunityJoinRequestInput,
  ) {
    const client = await this.database.pool.connect();
    let approvedJoin = false;
    try {
      await client.query('BEGIN');
      const comm = await client.query<{ member_count: number; max_members: number | null }>(
        `SELECT member_count, max_members FROM communities
         WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL FOR UPDATE`,
        [communityId],
      );
      const community = comm.rows[0];
      if (!community) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');
      }
      const existing = await client.query<{ id: string; user_id: string; status: string }>(
        `SELECT id, user_id, status FROM community_join_requests
         WHERE id = $1 AND community_id = $2
         FOR UPDATE`,
        [requestId, communityId],
      );
      const req = existing.rows[0];
      if (!req || req.status !== 'PENDING') {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Pending join request not found.');
      }

      if (input.decision === 'APPROVED') {
        const alreadyMember = await client.query(
          `SELECT 1 FROM community_members WHERE community_id = $1 AND user_id = $2 LIMIT 1`,
          [communityId, req.user_id],
        );
        if (
          alreadyMember.rows.length === 0 &&
          community.max_members !== null &&
          Number(community.member_count) >= Number(community.max_members)
        ) {
          throw new DomainException(
            ERROR_CODES.COMMUNITY_FULL,
            'This group has reached its maximum capacity. Increase capacity or remove a member first.',
          );
        }
      }

      await client.query(
        `UPDATE community_join_requests
         SET status = $3, reviewed_by_user_id = $4, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND community_id = $2`,
        [requestId, communityId, input.decision, reviewerId],
      );

      if (input.decision === 'APPROVED') {
        const added = await client.query(
          `INSERT INTO community_members (community_id, user_id, role)
           VALUES ($1, $2, 'MEMBER')
           ON CONFLICT DO NOTHING
           RETURNING user_id`,
          [communityId, req.user_id],
        );
        if (added.rows.length > 0) {
          approvedJoin = true;
          await client.query(
            `UPDATE communities SET member_count = member_count + 1 WHERE id = $1`,
            [communityId],
          );
          await client.query(
            `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
             SELECT c.id, $2, 'MEMBER', 'ACTIVE'
             FROM conversations c WHERE c.community_id = $1 AND c.type = 'COMMUNITY'
             ON CONFLICT (conversation_id, user_id) DO UPDATE
             SET membership_status = 'ACTIVE', left_at = NULL`,
            [communityId, req.user_id],
          );
        }
      }

      await client.query('COMMIT');
      if (approvedJoin) await this.communities.clearCommunityDirectoryCache();
      return { id: requestId, status: input.decision };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async createCommunityInvite(
    viewerId: string,
    communityId: string,
    input: CreateCommunityInviteInput,
  ): Promise<CommunityInviteDto> {
    const member = await this.database.pool.query<{ role: string; visibility: string }>(
      `SELECT m.role, c.visibility
       FROM community_members m
       INNER JOIN communities c ON c.id = m.community_id AND c.status = 'ACTIVE' AND c.deleted_at IS NULL
       WHERE m.community_id = $1 AND m.user_id = $2
       LIMIT 1`,
      [communityId, viewerId],
    );
    const membership = member.rows[0];
    if (!membership) {
      throw new DomainException(ERROR_CODES.NOT_MEMBER, 'Join this community to create invites.');
    }
    if (membership.visibility === 'CLOSE_FRIENDS' && membership.role !== 'ADMIN') {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Only the Close Friends creator can invite members.');
    }

    const code = `EXTC${randomBytes(4).toString('hex').toUpperCase()}`;
    const res = await this.database.pool.query<{
      id: string;
      communityId: string;
      inviterUserId: string;
      inviteeUserId: string | null;
      code: string;
      status: CommunityInviteDto['status'];
      expiresAt: Date | string | null;
      createdAt: Date | string;
    }>(
      `INSERT INTO community_invites (community_id, inviter_user_id, invitee_user_id, code, expires_at)
       VALUES ($1, $2, $3, $4, NOW() + INTERVAL '7 days')
       RETURNING id,
                 community_id AS "communityId",
                 inviter_user_id AS "inviterUserId",
                 invitee_user_id AS "inviteeUserId",
                 code,
                 status,
                 expires_at AS "expiresAt",
                 created_at AS "createdAt"`,
      [communityId, viewerId, input.inviteeUserId ?? null, code],
    );
    const row = res.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create community invite.');
    }
    return {
      id: row.id,
      communityId: row.communityId,
      inviterUserId: row.inviterUserId,
      inviteeUserId: row.inviteeUserId,
      code: row.code,
      status: row.status,
      expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
      createdAt: new Date(row.createdAt).toISOString(),
    };
  }

  async listMyInvites(viewerId: string): Promise<CommunityInviteDto[]> {
    const res = await this.database.pool.query<{
      id: string;
      communityId: string;
      communityName: string;
      communityDescription: string;
      communityVisibility: CommunityInviteDto['communityVisibility'];
      communityCoverUrl: string | null;
      communityMemberCount: number;
      communityMaxMembers: number | null;
      hostName: string | null;
      inviterUserId: string;
      inviterName: string;
      inviterAvatarUrl: string | null;
      inviteeUserId: string | null;
      code: string;
      status: CommunityInviteDto['status'];
      expiresAt: Date | string | null;
      createdAt: Date | string;
    }>(
      `SELECT ci.id,
              ci.community_id AS "communityId",
              c.name AS "communityName",
              c.description AS "communityDescription",
              c.visibility AS "communityVisibility",
              COALESCE(cov.public_url, cat.default_cover_key) AS "communityCoverUrl",
              c.member_count AS "communityMemberCount",
              c.max_members AS "communityMaxMembers",
              hp.display_name AS "hostName",
              ci.inviter_user_id AS "inviterUserId",
              ip.display_name AS "inviterName",
              iav.public_url AS "inviterAvatarUrl",
              ci.invitee_user_id AS "inviteeUserId",
              ci.code,
              ci.status,
              ci.expires_at AS "expiresAt",
              ci.created_at AS "createdAt"
       FROM community_invites ci
       INNER JOIN communities c ON c.id = ci.community_id AND c.status = 'ACTIVE' AND c.deleted_at IS NULL
       INNER JOIN activity_categories cat ON cat.id = c.category_id
       LEFT JOIN media_assets cov ON cov.id = c.cover_asset_id AND cov.status = 'ACTIVE'
       LEFT JOIN user_profiles hp ON hp.user_id = c.creator_user_id
       INNER JOIN user_profiles ip ON ip.user_id = ci.inviter_user_id
       LEFT JOIN media_assets iav ON iav.id = ip.avatar_asset_id AND iav.status = 'ACTIVE'
       WHERE ci.invitee_user_id = $1
         AND ci.status = 'PENDING'
         AND (ci.expires_at IS NULL OR ci.expires_at > NOW())
       ORDER BY ci.created_at DESC
       LIMIT 50`,
      [viewerId],
    );

    return res.rows.map((row) => ({
      id: row.id,
      communityId: row.communityId,
      communityName: row.communityName,
      communityDescription: row.communityDescription,
      communityVisibility: row.communityVisibility,
      communityCoverUrl: row.communityCoverUrl,
      communityMemberCount: Number(row.communityMemberCount),
      communityMaxMembers: row.communityMaxMembers !== null ? Number(row.communityMaxMembers) : null,
      hostName: row.hostName,
      inviterUserId: row.inviterUserId,
      inviterName: row.inviterName,
      inviterAvatarUrl: row.inviterAvatarUrl,
      inviteeUserId: row.inviteeUserId,
      code: row.code,
      status: row.status,
      expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  async respondToInvite(viewerId: string, inviteId: string, input: RespondInvitationInput) {
    const client = await this.database.pool.connect();
    let joined = false;
    try {
      await client.query('BEGIN');
      const invRes = await client.query<{
        id: string;
        community_id: string;
        status: string;
        expires_at: Date | null;
      }>(
        `SELECT id, community_id, status, expires_at
         FROM community_invites
         WHERE id = $1 AND invitee_user_id = $2 FOR UPDATE`,
        [inviteId, viewerId],
      );
      const invite = invRes.rows[0];
      if (!invite || invite.status !== 'PENDING') {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Pending invitation not found.');
      }
      if (invite.expires_at && invite.expires_at <= new Date()) {
        await client.query(`UPDATE community_invites SET status = 'EXPIRED' WHERE id = $1`, [inviteId]);
        await client.query('COMMIT');
        throw new DomainException(ERROR_CODES.INVITE_EXPIRED, 'This community invitation has expired.');
      }

      if (input.decision === 'DECLINED') {
        await client.query(`UPDATE community_invites SET status = 'REVOKED' WHERE id = $1`, [inviteId]);
        await client.query('COMMIT');
        return { id: inviteId, status: 'DECLINED', communityId: invite.community_id };
      }

      const commRes = await client.query<{
        id: string;
        member_count: number;
        max_members: number | null;
      }>(
        `SELECT id, member_count, max_members FROM communities
         WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL FOR UPDATE`,
        [invite.community_id],
      );
      const comm = commRes.rows[0];
      if (!comm) {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'This community is unavailable.');
      }
      const existing = await client.query(
        `SELECT 1 FROM community_members WHERE community_id = $1 AND user_id = $2 LIMIT 1`,
        [invite.community_id, viewerId],
      );
      if (
        existing.rows.length === 0 &&
        comm.max_members !== null &&
        Number(comm.member_count) >= Number(comm.max_members)
      ) {
        throw new DomainException(ERROR_CODES.COMMUNITY_FULL, 'This group has reached its maximum capacity.');
      }

      await client.query(`UPDATE community_invites SET status = 'ACCEPTED' WHERE id = $1`, [inviteId]);
      if (existing.rows.length === 0) {
        await client.query(
          `INSERT INTO community_members (community_id, user_id, role) VALUES ($1, $2, 'MEMBER') ON CONFLICT DO NOTHING`,
          [invite.community_id, viewerId],
        );
        await client.query(
          `UPDATE communities SET member_count = member_count + 1 WHERE id = $1`,
          [invite.community_id],
        );
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
           SELECT c.id, $2, 'MEMBER', 'ACTIVE'
           FROM conversations c WHERE c.community_id = $1 AND c.type = 'COMMUNITY'
           ON CONFLICT (conversation_id, user_id) DO UPDATE SET membership_status = 'ACTIVE', left_at = NULL`,
          [invite.community_id, viewerId],
        );
        joined = true;
      }

      await client.query('COMMIT');
      if (joined) await this.communities.clearCommunityDirectoryCache();
      return { id: inviteId, status: 'ACCEPTED', communityId: invite.community_id };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async redeemInviteCode(viewerId: string, code: string) {
    const client = await this.database.pool.connect();
    let joined = false;
    try {
      await client.query('BEGIN');
      const invRes = await client.query<{
        id: string;
        community_id: string;
        invitee_user_id: string | null;
        status: string;
        expires_at: Date | null;
      }>(
        `SELECT id, community_id, invitee_user_id, status, expires_at
         FROM community_invites WHERE UPPER(code) = UPPER($1) FOR UPDATE`,
        [code],
      );
      const invite = invRes.rows[0];
      if (!invite || invite.status !== 'PENDING') {
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Community invite not found or already used.');
      }
      if (invite.invitee_user_id && invite.invitee_user_id !== viewerId) {
        throw new DomainException(ERROR_CODES.FORBIDDEN, 'This invitation was issued for another user.');
      }
      if (invite.expires_at && invite.expires_at <= new Date()) {
        await client.query(`UPDATE community_invites SET status = 'EXPIRED' WHERE id = $1`, [invite.id]);
        await client.query('COMMIT');
        throw new DomainException(ERROR_CODES.INVITE_EXPIRED, 'This invite code has expired.');
      }

      const commRes = await client.query<{ member_count: number; max_members: number | null }>(
        `SELECT member_count, max_members FROM communities
         WHERE id = $1 AND status = 'ACTIVE' AND deleted_at IS NULL FOR UPDATE`,
        [invite.community_id],
      );
      const comm = commRes.rows[0];
      if (!comm) throw new DomainException(ERROR_CODES.NOT_FOUND, 'Community unavailable.');
      const existing = await client.query(
        `SELECT 1 FROM community_members WHERE community_id = $1 AND user_id = $2 LIMIT 1`,
        [invite.community_id, viewerId],
      );
      if (
        existing.rows.length === 0 &&
        comm.max_members !== null &&
        Number(comm.member_count) >= Number(comm.max_members)
      ) {
        throw new DomainException(ERROR_CODES.COMMUNITY_FULL, 'This group is currently full.');
      }

      if (existing.rows.length === 0) {
        await client.query(
          `INSERT INTO community_members (community_id, user_id, role) VALUES ($1, $2, 'MEMBER') ON CONFLICT DO NOTHING`,
          [invite.community_id, viewerId],
        );
        await client.query(
          `UPDATE communities SET member_count = member_count + 1 WHERE id = $1`,
          [invite.community_id],
        );
        await client.query(
          `INSERT INTO conversation_members (conversation_id, user_id, role, membership_status)
           SELECT c.id, $2, 'MEMBER', 'ACTIVE'
           FROM conversations c WHERE c.community_id = $1 AND c.type = 'COMMUNITY'
           ON CONFLICT (conversation_id, user_id) DO UPDATE SET membership_status = 'ACTIVE', left_at = NULL`,
          [invite.community_id, viewerId],
        );
        joined = true;
      }
      if (invite.invitee_user_id === viewerId) {
        await client.query(`UPDATE community_invites SET status = 'ACCEPTED' WHERE id = $1`, [invite.id]);
      }
      await client.query('COMMIT');
      if (joined) await this.communities.clearCommunityDirectoryCache();
      return { communityId: invite.community_id, joined };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listViewerRequestsSummary(viewerId: string): Promise<{
    outgoing: Array<CommunityJoinRequestDto & { communityName: string }>;
    incoming: Array<CommunityJoinRequestDto & { communityName: string }>;
  }> {
    const [outRes, inRes] = await Promise.all([
      this.database.pool.query<{
        id: string;
        communityId: string;
        communityName: string;
        userId: string;
        introNote: string | null;
        status: CommunityJoinRequestDto['status'];
        reviewedAt: Date | string | null;
        createdAt: Date | string;
      }>(
        `SELECT r.id, r.community_id AS "communityId", c.name AS "communityName",
                r.user_id AS "userId", r.intro_note AS "introNote", r.status,
                r.reviewed_at AS "reviewedAt", r.created_at AS "createdAt"
         FROM community_join_requests r
         INNER JOIN communities c ON c.id = r.community_id AND c.status = 'ACTIVE' AND c.deleted_at IS NULL
         WHERE r.user_id = $1 AND r.status = 'PENDING'
         ORDER BY r.created_at DESC
         LIMIT 50`,
        [viewerId],
      ),
      this.database.pool.query<{
        id: string;
        communityId: string;
        communityName: string;
        userId: string;
        displayName: string;
        avatarUrl: string | null;
        introNote: string | null;
        status: CommunityJoinRequestDto['status'];
        reviewedAt: Date | string | null;
        createdAt: Date | string;
      }>(
        `SELECT r.id, r.community_id AS "communityId", c.name AS "communityName",
                r.user_id AS "userId", p.display_name AS "displayName",
                ma.public_url AS "avatarUrl", r.intro_note AS "introNote",
                r.status, r.reviewed_at AS "reviewedAt", r.created_at AS "createdAt"
         FROM community_join_requests r
         INNER JOIN communities c ON c.id = r.community_id AND c.status = 'ACTIVE' AND c.deleted_at IS NULL
         INNER JOIN community_members m ON m.community_id = c.id AND m.user_id = $1 AND m.role IN ('ADMIN', 'MODERATOR')
         INNER JOIN user_profiles p ON p.user_id = r.user_id
         LEFT JOIN media_assets ma ON ma.id = p.avatar_asset_id AND ma.status = 'ACTIVE'
         WHERE r.status = 'PENDING'
         ORDER BY r.created_at ASC
         LIMIT 50`,
        [viewerId],
      ),
    ]);

    return {
      outgoing: outRes.rows.map((row) => ({
        id: row.id,
        communityId: row.communityId,
        communityName: row.communityName,
        userId: row.userId,
        introNote: row.introNote,
        status: row.status,
        reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null,
        createdAt: new Date(row.createdAt).toISOString(),
      })),
      incoming: inRes.rows.map((row) => ({
        id: row.id,
        communityId: row.communityId,
        communityName: row.communityName,
        userId: row.userId,
        displayName: row.displayName,
        avatarUrl: row.avatarUrl,
        introNote: row.introNote,
        status: row.status,
        reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null,
        createdAt: new Date(row.createdAt).toISOString(),
      })),
    };
  }

  private async assertCanReadCommunitySocial(viewerId: string, communityId: string): Promise<void> {
    const res = await this.database.pool.query<{ visibility: string; is_member: boolean }>(
      `SELECT c.visibility,
              EXISTS (SELECT 1 FROM community_members m WHERE m.community_id = c.id AND m.user_id = $2) AS is_member
       FROM communities c
       WHERE c.id = $1 AND c.status = 'ACTIVE' AND c.deleted_at IS NULL
       LIMIT 1`,
      [communityId, viewerId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Community not found.');
    }
    if (row.visibility !== 'PUBLIC' && !row.is_member) {
      throw new DomainException(ERROR_CODES.FORBIDDEN, 'Join this private group to view posts.');
    }
  }
}
