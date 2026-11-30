import { Module } from '@nestjs/common';
import { CommunitiesController } from './communities.controller';
import { CommunitiesService } from './communities.service';
import { CommunityAdminGuard } from './guards/community-admin.guard';

/** Curated seed Pune communities, join/leave, linked plans (TRD §6.2 #10, TASK-035). */
@Module({
  controllers: [CommunitiesController],
  providers: [CommunitiesService, CommunityAdminGuard],
  exports: [CommunitiesService],
})
export class CommunitiesModule {}
