import { Module } from '@nestjs/common';
import { SafetyController } from './safety.controller';
import { BlockService } from './block.service';
import { ReportService } from './report.service';

/** Bidirectional blocking, reporting, Safety Centre content (TRD §6.2 #13, TASK-039). */
@Module({
  controllers: [SafetyController],
  providers: [BlockService, ReportService],
  exports: [BlockService],
})
export class SafetyModule {}
