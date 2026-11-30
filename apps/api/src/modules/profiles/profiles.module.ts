import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { ConnectionsModule } from '../connections/connections.module';
import { MediaModule } from '../media/media.module';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';

/** Display name, bio, avatar, neighborhood, radius, preferences (TRD §6.2 #3, TASK-013). */
@Module({
  imports: [MediaModule, ActivitiesModule, ConnectionsModule],
  controllers: [ProfilesController],
  providers: [ProfilesService],
  exports: [ProfilesService],
})
export class ProfilesModule {}
