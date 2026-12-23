import { Module } from '@nestjs/common';
import { DiscoveryController } from './discovery.controller';
import { ExploreService } from './explore.service';
import { HomeFeedService } from './home-feed.service';
import { MapDiscoveryService } from './map-discovery.service';
import { PeopleDiscoveryController } from './people-discovery.controller';
import { PeopleDiscoveryService } from './people-discovery.service';
import { SavedController } from './saved.controller';
import { SavedActivitiesService } from './saved-activities.service';
import { SemanticMatchingService } from './semantic-matching.service';

/** Home feed, Explore search/filters, People directory, map viewport pins, saved bookmarks. */
@Module({
  controllers: [DiscoveryController, PeopleDiscoveryController, SavedController],
  providers: [
    HomeFeedService,
    ExploreService,
    MapDiscoveryService,
    PeopleDiscoveryService,
    SavedActivitiesService,
    SemanticMatchingService,
  ],
  exports: [SemanticMatchingService],
})
export class DiscoveryModule {}
