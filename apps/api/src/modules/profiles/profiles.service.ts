import { Injectable } from '@nestjs/common';
import {
  type AvailabilitySlot,
  type ComfortTag,
  type CreateSupportTicketInput,
  type DiscoveryRadiusKm,
  ERROR_CODES,
  type PreferredGroupSize,
  type ProfileVisibility,
  type PuneZone,
  type SupportTicketDto,
} from '@extroly/contracts';
import { and, asc, count, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';
import {
  communities,
  communityMembers,
  interests,
  mediaAssets,
  neighborhoods,
  supportTickets,
  userBlocks,
  userConnections,
  userInterests,
  userProfiles,
  users,
} from '../../infrastructure/database/schema';
import type { UpdateProfileInput, UpdateProfilePreferencesInput } from '@extroly/contracts';
import { ParticipationReadService } from '../activities/participation-read.service';
import { ConnectionsReadService } from '../connections/connections-read.service';
import { MediaService } from '../media/media.service';

interface ProfileRow {
  userId: string;
  displayName: string;
  bio: string | null;
  avatarAssetId: string | null;
  avatarUrl: string | null;
  neighborhoodId: string | null;
  neighborhoodName: string | null;
  neighborhoodZone: PuneZone | null;
  discoveryRadiusKm: DiscoveryRadiusKm;
  preferredGroupSize: PreferredGroupSize;
  comfortTags: ComfortTag[];
  availabilitySlots: AvailabilitySlot[];
  profileVisibility: ProfileVisibility;
  emailVerifiedAt: Date | null;
  lifetimeJoinsCount: number;
  hostedCompletedCount: number;
  attendedCount: number;
  onboardingCompletedAt: Date | null;
}

type PublicInterestDto = {
  id: string;
  slug: string;
  name: string;
  iconName: string;
};

type ProfileInterestRow = PublicInterestDto;

const unavailableProfile = () =>
  new DomainException(ERROR_CODES.PROFILE_UNAVAILABLE, 'This profile is unavailable.');

@Injectable()
export class ProfilesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly media: MediaService,
    private readonly participationRead: ParticipationReadService,
    private readonly connectionsRead: ConnectionsReadService,
  ) {}

  async getOwnProfile(userId: string) {
    const profile = await this.findProfileRow(userId);
    if (!profile) throw unavailableProfile();

    const [email, selectedInterests, communitiesCount, connectionsCount] = await Promise.all([
      this.database.db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1)
        .then((rows) => rows[0]?.email ?? ''),
      this.listUserInterests(userId),
      this.countCommunities(userId),
      this.countConnections(userId),
    ]);

    return {
      id: profile.userId,
      email,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarAssetId: profile.avatarAssetId,
      avatarUrl: profile.avatarUrl,
      neighborhood: this.neighborhoodDto(profile),
      discoveryRadiusKm: profile.discoveryRadiusKm,
      profileVisibility: profile.profileVisibility,
      onboardingCompletedAt: profile.onboardingCompletedAt,
      interests: selectedInterests,
      preferences: {
        preferredGroupSize: profile.preferredGroupSize,
        comfortTags: profile.comfortTags,
        availabilitySlots: profile.availabilitySlots,
      },
      stats: {
        lifetimeJoinsCount: profile.lifetimeJoinsCount,
        hostedCompletedCount: profile.hostedCompletedCount,
        attendedCount: profile.attendedCount,
        communitiesCount,
        connectionsCount,
      },
      profileCompletionPct: this.completionPct(profile),
    };
  }

  async updateOwnProfile(userId: string, input: UpdateProfileInput) {
    if (input.avatarAssetId) {
      await this.media.assertOwnedActiveAsset(input.avatarAssetId, userId, 'AVATAR');
    }

    if (input.neighborhoodId) {
      const [neighborhood] = await this.database.db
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
        throw new DomainException(ERROR_CODES.NOT_FOUND, 'Choose an active Pune neighborhood.');
      }
    }

    await this.database.db
      .update(userProfiles)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(userProfiles.userId, userId));

    return this.getOwnProfile(userId);
  }

  async updatePreferences(userId: string, input: UpdateProfilePreferencesInput) {
    const [profile] = await this.database.db
      .update(userProfiles)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(userProfiles.userId, userId))
      .returning({
        preferredGroupSize: userProfiles.preferredGroupSize,
        comfortTags: userProfiles.comfortTags,
        availabilitySlots: userProfiles.availabilitySlots,
      });
    if (!profile) throw unavailableProfile();

    const current = await this.findProfileRow(userId);
    if (!current) throw unavailableProfile();
    return { ...profile, profileCompletionPct: this.completionPct(current) };
  }

  async replaceInterests(userId: string, interestIds: string[]) {
    if (interestIds.length < 3 || interestIds.length > 10) {
      throw new DomainException(ERROR_CODES.MIN_INTERESTS_3, 'Choose between 3 and 10 interests.');
    }
    if (new Set(interestIds).size !== interestIds.length) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'Interest selections must be unique.',
        [{ field: 'interestIds', message: 'Interest selections must be unique.' }],
      );
    }

    const active = await this.database.db
      .select({ id: interests.id })
      .from(interests)
      .where(
        and(
          inArray(interests.id, interestIds),
          eq(interests.isActive, true),
          eq(interests.level, 1),
        ),
      );
    if (active.length !== interestIds.length) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        'One or more selected interests are unavailable.',
        [{ field: 'interestIds', message: 'Select active interests only.' }],
      );
    }

    await this.database.db.transaction(async (tx) => {
      await tx.delete(userInterests).where(eq(userInterests.userId, userId));
      await tx
        .insert(userInterests)
        .values(interestIds.map((interestId) => ({ userId, interestId })));
    });

    return { interests: await this.listUserInterests(userId) };
  }

  async completeOnboarding(userId: string) {
    return this.database.db.transaction(async (tx) => {
      const [profile] = await tx
        .select({ neighborhoodId: userProfiles.neighborhoodId })
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .limit(1);

      const [selected] = await tx
        .select({ value: count() })
        .from(userInterests)
        .innerJoin(interests, eq(interests.id, userInterests.interestId))
        .where(
          and(
            eq(userInterests.userId, userId),
            eq(interests.isActive, true),
            eq(interests.level, 1),
          ),
        );

      let hasActiveNeighborhood = false;
      if (profile?.neighborhoodId) {
        const [neighborhood] = await tx
          .select({ id: neighborhoods.id })
          .from(neighborhoods)
          .where(
            and(
              eq(neighborhoods.id, profile.neighborhoodId),
              eq(neighborhoods.cityCode, 'pune'),
              eq(neighborhoods.isActive, true),
            ),
          )
          .limit(1);
        hasActiveNeighborhood = Boolean(neighborhood);
      }

      if (!profile || Number(selected?.value ?? 0) < 3 || !hasActiveNeighborhood) {
        throw new DomainException(
          ERROR_CODES.ONBOARDING_REQUIREMENTS_UNMET,
          'Choose a Pune neighborhood and at least three active interests to finish setup.',
        );
      }

      const completedAt = new Date();
      await tx
        .update(userProfiles)
        .set({ onboardingCompletedAt: completedAt, updatedAt: completedAt })
        .where(eq(userProfiles.userId, userId));
      return { onboardingCompleted: true as const, completedAt };
    });
  }

  async getPublicProfile(viewerId: string, targetId: string) {
    const [profile, [blocked]] = await Promise.all([
      this.findProfileRow(targetId, true),
      this.database.db
        .select({ blockerId: userBlocks.blockerId })
        .from(userBlocks)
        .where(
          or(
            and(eq(userBlocks.blockerId, viewerId), eq(userBlocks.blockedId, targetId)),
            and(eq(userBlocks.blockerId, targetId), eq(userBlocks.blockedId, viewerId)),
          ),
        )
        .limit(1)
        .then((rows) => [rows[0]] as const),
    ]);

    if (!profile || blocked) throw unavailableProfile();

    const [
      targetInterests,
      viewerInterests,
      mutualActivitiesCount,
      mutualActivities,
      sharedCommunity,
      sharedCommunities,
      connectionDetails,
    ] = await Promise.all([
      this.listUserInterests(targetId),
      this.listUserInterests(viewerId),
      this.participationRead.getMutualActivityCount(viewerId, targetId),
      this.participationRead.getMutualActivities(viewerId, targetId),
      this.connectionsRead.hasSharedCommunity(viewerId, targetId),
      this.connectionsRead.getSharedCommunities(viewerId, targetId),
      this.connectionsRead.getConnectionDetails(viewerId, targetId),
    ]);

    const connectionState = connectionDetails.state;

    const viewerIds = new Set(viewerInterests.map((interest) => interest.id));
    const sharedInterestIds = targetInterests
      .filter((interest) => viewerIds.has(interest.id))
      .map((interest) => interest.id);
    const hasSharedContext =
      mutualActivitiesCount > 0 || sharedCommunity || connectionState !== 'NONE';
    const isLimited = profile.profileVisibility === 'SHARED_CONTEXT_ONLY' && !hasSharedContext;

    if (isLimited) {
      return {
        id: profile.userId,
        displayName: profile.displayName,
        avatarUrl: null,
        neighborhood: null,
        sharedInterestIds: [],
        mutualActivitiesCount: 0,
        connectionState,
        isLimited: true,
      };
    }

    return {
      id: profile.userId,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      neighborhood: this.neighborhoodDto(profile),
      interests: targetInterests,
      sharedInterestIds,
      mutualActivitiesCount,
      stats: {
        hostedCompletedCount: profile.hostedCompletedCount,
        attendedCount: profile.attendedCount,
      },
      emailVerified: Boolean(profile.emailVerifiedAt),
      mutualActivities,
      sharedCommunities,
      connectionState,
      connectionRequestId: connectionDetails.requestId,
      isLimited: false,
    };
  }

  private async findProfileRow(
    userId: string,
    activeAccountOnly = false,
  ): Promise<ProfileRow | undefined> {
    const conditions = [eq(userProfiles.userId, userId), isNull(users.deletedAt)];
    if (activeAccountOnly) conditions.push(eq(users.status, 'ACTIVE'));

    const [row] = await this.database.db
      .select({
        userId: userProfiles.userId,
        displayName: userProfiles.displayName,
        bio: userProfiles.bio,
        avatarAssetId: userProfiles.avatarAssetId,
        avatarUrl: mediaAssets.publicUrl,
        neighborhoodId: userProfiles.neighborhoodId,
        neighborhoodName: neighborhoods.name,
        neighborhoodZone: neighborhoods.zone,
        discoveryRadiusKm: userProfiles.discoveryRadiusKm,
        preferredGroupSize: userProfiles.preferredGroupSize,
        comfortTags: userProfiles.comfortTags,
        availabilitySlots: userProfiles.availabilitySlots,
        profileVisibility: userProfiles.profileVisibility,
        emailVerifiedAt: users.emailVerifiedAt,
        lifetimeJoinsCount: userProfiles.lifetimeJoinsCount,
        hostedCompletedCount: userProfiles.hostedCompletedCount,
        attendedCount: userProfiles.attendedCount,
        onboardingCompletedAt: userProfiles.onboardingCompletedAt,
      })
      .from(userProfiles)
      .innerJoin(users, eq(users.id, userProfiles.userId))
      .leftJoin(
        mediaAssets,
        and(
          eq(mediaAssets.id, userProfiles.avatarAssetId),
          eq(mediaAssets.status, 'ACTIVE'),
          eq(mediaAssets.purpose, 'AVATAR'),
        ),
      )
      .leftJoin(neighborhoods, eq(neighborhoods.id, userProfiles.neighborhoodId))
      .where(and(...conditions))
      .limit(1);
    return row;
  }

  private async listUserInterests(userId: string): Promise<ProfileInterestRow[]> {
    return this.database.db
      .select({
        id: interests.id,
        slug: interests.slug,
        name: interests.name,
        iconName: interests.iconName,
      })
      .from(userInterests)
      .innerJoin(interests, eq(interests.id, userInterests.interestId))
      .where(and(eq(userInterests.userId, userId), eq(interests.isActive, true)))
      .orderBy(asc(interests.sortOrder), asc(interests.name));
  }

  private async countCommunities(userId: string): Promise<number> {
    const [result] = await this.database.db
      .select({ value: count() })
      .from(communityMembers)
      .innerJoin(communities, eq(communities.id, communityMembers.communityId))
      .where(
        and(
          eq(communityMembers.userId, userId),
          eq(communities.status, 'ACTIVE'),
          isNull(communities.deletedAt),
        ),
      );
    return Number(result?.value ?? 0);
  }

  private async countConnections(userId: string): Promise<number> {
    const [result] = await this.database.db
      .select({ value: count() })
      .from(userConnections)
      .where(or(eq(userConnections.userAId, userId), eq(userConnections.userBId, userId)));
    return Number(result?.value ?? 0);
  }

  private neighborhoodDto(profile: ProfileRow) {
    if (!profile.neighborhoodId || !profile.neighborhoodName || !profile.neighborhoodZone) {
      return null;
    }
    return {
      id: profile.neighborhoodId,
      name: profile.neighborhoodName,
      zone: profile.neighborhoodZone,
    };
  }

  private completionPct(profile: ProfileRow): number {
    const basicsComplete = Boolean(profile.displayName.trim() && profile.neighborhoodId);
    if (!basicsComplete) return 0;
    return (
      40 +
      (profile.avatarAssetId ? 20 : 0) +
      (profile.bio?.trim() ? 10 : 0) +
      (profile.preferredGroupSize !== 'ANY' ? 10 : 0) +
      (profile.comfortTags.length > 0 ? 10 : 0) +
      (profile.availabilitySlots.length > 0 ? 10 : 0)
    );
  }

  async createSupportTicket(
    userId: string,
    input: CreateSupportTicketInput,
  ): Promise<SupportTicketDto> {
    const [row] = await this.database.db
      .insert(supportTickets)
      .values({
        userId,
        category: input.category,
        subject: input.subject,
        message: input.message,
        contactEmail: input.contactEmail ?? null,
      })
      .returning();
    if (!row) {
      throw new DomainException(ERROR_CODES.SERVICE_UNAVAILABLE, 'Could not create support ticket.');
    }
    return {
      id: row.id,
      userId: row.userId,
      category: row.category,
      subject: row.subject,
      message: row.message,
      contactEmail: row.contactEmail,
      status: row.status,
      resolutionNote: row.resolutionNote,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listSupportTickets(userId: string): Promise<SupportTicketDto[]> {
    const rows = await this.database.db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.createdAt))
      .limit(20);
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      category: row.category,
      subject: row.subject,
      message: row.message,
      contactEmail: row.contactEmail,
      status: row.status,
      resolutionNote: row.resolutionNote,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  }
}
