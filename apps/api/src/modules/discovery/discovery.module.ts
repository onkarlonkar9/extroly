import { Module } from '@nestjs/common';
import { DiscoveryController } from './discovery.controller';
import { ExploreService } from './explore.service';
import { HomeFeedService } from './home-feed.service';
import { MapDiscoveryService } from './map-discovery.service';
import { SavedController } from './saved.controller';
import { SavedActivitiesService } from './saved-activities.service';

/** Home feed, Explore search/filters, map viewport pins, saved bookmarks (TRD §6.2 #6, TASK-016/026/042). */
@Module({
  controllers: [DiscoveryController, SavedController],
  providers: [HomeFeedService, ExploreService, MapDiscoveryService, SavedActivitiesService],
})
export class DiscoveryModule {}
