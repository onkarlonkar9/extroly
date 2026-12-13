import { Injectable } from '@nestjs/common';
import {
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
  type ReviewCommunityJoinRequestInput,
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

      const inserted = await client.query<{ id: string; slug: string; name: string }>(
        `INSERT INTO communities (
           slug, name, description, rules_text, category_id, neighborhood_id,
           creator_user_id, join_policy, is_seed_curated, member_count, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, 1, 'ACTIVE')
         RETURNING id, slug, name`,
        [
          slug,
          input.name,
          input.description,
          input.rulesText,
          input.categoryId,
          input.neighborhoodId ?? null,
          creatorUserId,
          input.joinPolicy,
        ],
      );
      const community = inserted.rows[0];
      if (!community) throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not create community.');

      await client.query(
        `INSERT INTO community_members (community_id, user_id, role, notify_new_activities)
         VALUES ($1, $2, 'ADMIN', TRUE)`,
        [community.id, creatorUserId],
      );
      await client.query('COMMIT');
      return community;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listPosts(viewerId: string, communityId: string): Promise<CommunityPostDto[]> {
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

  async listComments(postId: string): Promise<CommunityPostCommentDto[]> {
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
    const list = await this.listComments(postId);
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
    if (input.joinPolicy !== undefined) {
      params.push(input.joinPolicy);
      sets.push(`join_policy = $${params.length}`);
    }
    if (input.coverAssetId !== undefined) {
      params.push(input.coverAssetId);
      sets.push(`cover_asset_id = $${params.length}`);
    }

    if (sets.length > 0) {
      params.push(communityId);
      await this.database.pool.query(
        `UPDATE communities SET ${sets.join(', ')}, updated_at = NOW()
         WHERE id = $${params.length} AND status = 'ACTIVE' AND deleted_at IS NULL`,
        params,
      );
      await this.communities.clearCommunityDirectoryCache();
    }

    return this.communities.getCommunityDetail(viewerId, communityId);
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
    const communityRes = await this.database.pool.query<{ join_policy: string }>(
      `SELECT join_policy FROM communities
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

    if (community.join_policy === 'OPEN') {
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
    const member = await this.database.pool.query(
      `SELECT 1 FROM community_members WHERE community_id = $1 AND user_id = $2 LIMIT 1`,
      [communityId, viewerId],
    );
    if (member.rows.length === 0) {
      throw new DomainException(ERROR_CODES.NOT_MEMBER, 'Join this community to create invites.');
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
}
