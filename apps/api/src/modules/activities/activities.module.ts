import { Module } from '@nestjs/common';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { ActivityLifecycleService } from './activity-lifecycle.service';
import { FeedbackService } from './feedback.service';
import { HostOwnershipGuard } from './guards/host-ownership.guard';
import { ParticipationReadService } from './participation-read.service';
import { ParticipationService } from './participation.service';
import { VerifiedEmailGuard } from './guards/verified-email.guard';
import { MediaModule } from '../media/media.module';

/** Activity CRUD, public-venue check, atomic join, host approvals, lifecycle (TRD §6.2 #5, TASK-019/020/023). */
@Module({
  imports: [MediaModule],
  controllers: [ActivitiesController],
  providers: [
    ActivitiesService,
    ActivityLifecycleService,
    FeedbackService,
    HostOwnershipGuard,
    VerifiedEmailGuard,
    ParticipationReadService,
    ParticipationService,
  ],
  exports: [ParticipationReadService],
})
export class ActivitiesModule {}
