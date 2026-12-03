import { ActivitiesModule } from './activities/activities.module';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { BookingsModule } from './bookings/bookings.module';
import { CollectionsModule } from './collections/collections.module';
import { CommunitiesModule } from './communities/communities.module';
import { ConnectionsModule } from './connections/connections.module';
import { DiscoveryModule } from './discovery/discovery.module';
import { InterestsModule } from './interests/interests.module';
import { InvitesModule } from './invites/invites.module';
import { LocationsModule } from './locations/locations.module';
import { MediaModule } from './media/media.module';
import { MessagingModule } from './messaging/messaging.module';
import { ModerationModule } from './moderation/moderation.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ReviewsModule } from './reviews/reviews.module';
import { SafetyModule } from './safety/safety.module';
import { SpontaneousModule } from './spontaneous/spontaneous.module';
import { UsersModule } from './users/users.module';
import { VerificationModule } from './verification/verification.module';

/** Domain modules of the modular monolith cleanly registered in AppModule. */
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
  SpontaneousModule,
  InvitesModule,
  CollectionsModule,
  BookingsModule,
  ReviewsModule,
  VerificationModule,
] as const;
