import { Module } from '@nestjs/common';
import { SafetyController } from './safety.controller';
import { SafetyCheckInController } from './safety-checkin.controller';
import { BlockService } from './block.service';
import { ReportService } from './report.service';
import { SafetyCheckInDomainService } from './safety-checkin.service';

/** Bidirectional blocking, reporting, Safety Centre content (TRD §6.2 #13, TASK-039). */
@Module({
  controllers: [SafetyController, SafetyCheckInController],
  providers: [BlockService, ReportService, SafetyCheckInDomainService],
  exports: [BlockService, SafetyCheckInDomainService],
})
export class SafetyModule {}
