import { Module } from '@nestjs/common';
import { CommunitiesModule } from '../communities/communities.module';
import { AdminController } from './admin.controller';
import { AdminOpsController } from './admin-ops.controller';
import { AdminOpsService } from './admin-ops.service';
import { AdminService } from './admin.service';

/** Ops stats, seed data management, moderation/analytics, verification & admin audit logs. */
@Module({
  imports: [CommunitiesModule],
  controllers: [AdminController, AdminOpsController],
  providers: [AdminService, AdminOpsService],
})
export class AdminModule {}
