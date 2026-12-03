import { Module } from '@nestjs/common';
import { CommunitiesController } from './communities.controller';
import { CommunitiesService } from './communities.service';
import { CommunityAdminGuard } from './guards/community-admin.guard';
import { CommunitySocialController } from './community-social.controller';
import { CommunitySocialService } from './community-social.service';

/** Curated & member Pune communities, join/leave, posts, chat, linked plans. */
@Module({
  controllers: [CommunitiesController, CommunitySocialController],
  providers: [CommunitiesService, CommunitySocialService, CommunityAdminGuard],
  exports: [CommunitiesService],
})
export class CommunitiesModule {}
