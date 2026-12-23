import { Module } from '@nestjs/common';
import { ActivitiesController } from './activities.controller';
import { ActivityPhase2Controller } from './activity-phase2.controller';
import { ActivityTemplatesController } from './activity-templates.controller';
import { ActivitiesService } from './activities.service';
import { ActivityInvitationsService } from './activity-invitations.service';
import { ActivityLifecycleService } from './activity-lifecycle.service';
import { ActivityTemplatesService } from './activity-templates.service';
import { CheckInWaitlistService } from './checkin-waitlist.service';
import { FeedbackService } from './feedback.service';
import { HostOwnershipGuard } from './guards/host-ownership.guard';
import { HostReliabilityService } from './host-reliability.service';
import { NoShowPredictionService } from './no-show-prediction.service';
import { ParticipationReadService } from './participation-read.service';
import { ParticipationService } from './participation.service';
import { VerifiedEmailGuard } from './guards/verified-email.guard';
import { MediaModule } from '../media/media.module';

/** Activity CRUD, public-venue check, atomic join, waitlist/check-in, host approvals, lifecycle. */
@Module({
  imports: [MediaModule],
  controllers: [
    ActivitiesController,
    ActivityPhase2Controller,
    ActivityTemplatesController,
  ],
  providers: [
    ActivitiesService,
    ActivityInvitationsService,
    ActivityLifecycleService,
    ActivityTemplatesService,
    CheckInWaitlistService,
    FeedbackService,
    HostOwnershipGuard,
    HostReliabilityService,
    NoShowPredictionService,
    ParticipationReadService,
    ParticipationService,
    VerifiedEmailGuard,
  ],
  exports: [
    ParticipationReadService,
    NoShowPredictionService,
    HostReliabilityService,
    ActivityTemplatesService,
  ],
})
export class ActivitiesModule {}
