import { ActivitiesModule } from './activities/activities.module';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CommunitiesModule } from './communities/communities.module';
import { ConnectionsModule } from './connections/connections.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { InterestsModule } from './interests/interests.module';
import { LocationsModule } from './locations/locations.module';
import { MediaModule } from './media/media.module';
import { MessagingModule } from './messaging/messaging.module';
import { ModerationModule } from './moderation/moderation.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ProfilesModule } from './profiles/profiles.module';
import { SafetyModule } from './safety/safety.module';
import { UsersModule } from './users/users.module';

/** The 15 domain modules of the modular monolith, in TRD §6.2 order. */
export const DOMAIN_MODULES = [
  AuthModule,
  UsersModule,
  ProfilesModule,
  InterestsModule,
  ActivitiesModule,
  DiscoveryModule,
  LocationsModule,
  ConnectionsModule,
  MessagingModule,
  CommunitiesModule,
  NotificationsModule,
  MediaModule,
  SafetyModule,
  ModerationModule,
  AdminModule,
] as const;
