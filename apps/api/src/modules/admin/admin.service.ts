import { Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@extroly/contracts';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  activityCategories,
  adminAuditLogs,
  communities,
  communityMembers,
  mediaAssets,
  neighborhoods,
  users,
} from '../../infrastructure/database/schema';
import { CommunitiesService } from '../communities/communities.service';
import type { CreateSeedCommunityInput } from '../communities/dto/create-seed-community.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly database: DatabaseService,
    private readonly communities: CommunitiesService,
  ) {}

  async createSeedCommunity(actorId: string, input: CreateSeedCommunityInput) {
    const communityId = await this.database.db.transaction(async (tx) => {
      const [category] = await tx
        .select({ id: activityCategories.id })
        .from(activityCategories)
        .where(
          and(eq(activityCategories.id, input.categoryId), eq(activityCategories.isActive, true)),
        )
        .limit(1);
      if (!category)
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'The community category is unavailable.');

      if (input.neighborhoodId) {
        const [neighborhood] = await tx
          .select({ id: neighborhoods.id })
          .from(neighborhoods)
          .where(
            and(
              eq(neighborhoods.id, input.neighborhoodId),
              eq(neighborhoods.cityCode, 'pune'),
              eq(neighborhoods.isActive, true),
            ),
          )
          .limit(1);
        if (!neighborhood) {
          throw new DomainException(ERROR_CODES.NOT_FOUND, 'The Pune neighborhood is unavailable.');
        }
      }

      if (input.coverAssetId) {
        const [cover] = await tx
          .select({ id: mediaAssets.id })
          .from(mediaAssets)
          .where(
            and(
              eq(mediaAssets.id, input.coverAssetId),
              eq(mediaAssets.status, 'ACTIVE'),
              eq(mediaAssets.purpose, 'COMMUNITY_COVER'),
            ),
          )
          .limit(1);
        if (!cover)
          throw new DomainException(ERROR_CODES.NOT_FOUND, 'The community cover is unavailable.');
      }

      const [adminUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.id, input.adminUserId),
            eq(users.status, 'ACTIVE'),
            isNotNull(users.emailVerifiedAt),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);
      if (!adminUser) {
        throw new DomainException(
          ERROR_CODES.NOT_FOUND,
          'The community admin account is unavailable.',
        );
      }
      const [community] = await tx
        .insert(communities)
        .values({
          slug: input.slug,
          name: input.name,
          description: input.description,
          rulesText: input.rulesText,
          categoryId: input.categoryId,
          neighborhoodId: input.neighborhoodId ?? null,
          coverAssetId: input.coverAssetId ?? null,
          creatorUserId: actorId,
          joinPolicy: 'OPEN',
          isSeedCurated: true,
          memberCount: 1,
          status: 'ACTIVE',
        })
        .onConflictDoNothing({ target: communities.slug })
        .returning({ id: communities.id });
      if (!community) {
        throw new DomainException(
          ERROR_CODES.ALREADY_EXISTS,
          'A community with this slug already exists.',
        );
      }

      await tx.insert(communityMembers).values({
        communityId: community.id,
        userId: input.adminUserId,
        role: 'ADMIN',
      });
      await tx.insert(adminAuditLogs).values({
        adminUserId: actorId,
        action: 'COMMUNITY_SEEDED',
        resourceType: 'COMMUNITY',
        resourceId: community.id,
        metadata: {
          slug: input.slug,
          name: input.name,
          assignedAdminUserId: input.adminUserId,
          categoryId: input.categoryId,
          neighborhoodId: input.neighborhoodId ?? null,
        },
      });
      return community.id;
    });

    await this.communities.clearCommunityDirectoryCache();
    return this.communities.getCommunityDetail(actorId, communityId);
  }
}
