import { Module } from '@nestjs/common';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';
import { ToxicityModerationService } from './toxicity-moderation.service';
import { MessagingModule } from '../messaging/messaging.module';

/** Report triage, warnings, suspensions, takedowns, audit trail (TRD §6.2 #14, TASK-039). */
@Module({
  imports: [MessagingModule],
  controllers: [ModerationController],
  providers: [ModerationService, ToxicityModerationService],
  exports: [ToxicityModerationService],
})
export class ModerationModule {}
