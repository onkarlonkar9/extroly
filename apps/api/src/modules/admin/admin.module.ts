import { Module } from '@nestjs/common';
import { CommunitiesModule } from '../communities/communities.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

/** Ops stats, seed data management, user lookup, admin audit logs (TRD §6.2 #15). */
@Module({
  imports: [CommunitiesModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
