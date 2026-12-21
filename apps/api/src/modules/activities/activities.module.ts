import { Module } from '@nestjs/common';
import { ActivitiesController } from './activities.controller';
import { ActivityPhase2Controller } from './activity-phase2.controller';
import { ActivitiesService } from './activities.service';
import { ActivityInvitationsService } from './activity-invitations.service';
import { ActivityLifecycleService } from './activity-lifecycle.service';
import { CheckInWaitlistService } from './checkin-waitlist.service';
import { FeedbackService } from './feedback.service';
import { HostOwnershipGuard } from './guards/host-ownership.guard';
import { ParticipationReadService } from './participation-read.service';
import { ParticipationService } from './participation.service';
import { VerifiedEmailGuard } from './guards/verified-email.guard';
import { MediaModule } from '../media/media.module';

/** Activity CRUD, public-venue check, atomic join, waitlist/check-in, host approvals, lifecycle. */
@Module({
  imports: [MediaModule],
  controllers: [ActivitiesController, ActivityPhase2Controller],
  providers: [
    ActivitiesService,
    ActivityInvitationsService,
    ActivityLifecycleService,
    CheckInWaitlistService,
    FeedbackService,
    HostOwnershipGuard,
    VerifiedEmailGuard,
    ParticipationReadService,
    ParticipationService,
  ],
  exports: [ParticipationReadService],
})
export class ActivitiesModule {}
