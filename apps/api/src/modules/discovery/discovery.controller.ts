import { Controller, Get, Param, Query } from '@nestjs/common';
import { UuidSchema } from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ExploreQuerySchema, type ExploreQuery } from './dto/explore-query.dto';
import { HomeQuerySchema, type HomeQuery } from './dto/home-query.dto';
import { MapPreviewQuerySchema, type MapPreviewQuery } from './dto/map-bounds.dto';
import { SemanticSearchQuerySchema, type SemanticSearchQuery } from './dto/semantic-search-query.dto';
import { ExploreService } from './explore.service';
import { HomeFeedService } from './home-feed.service';
import { MapDiscoveryService } from './map-discovery.service';
import { SemanticMatchingService } from './semantic-matching.service';

/** Authenticated discovery, map previews, and saved activity bookmarks (`BACKEND_SCHEMA_API` §11.4). */
@Controller('discovery')
export class DiscoveryController {
  constructor(
    private readonly home: HomeFeedService,
    private readonly explore: ExploreService,
    private readonly map: MapDiscoveryService,
    private readonly semantic: SemanticMatchingService,
  ) {}

  @Get('home')
  getHome(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: HomeQuerySchema }) query: HomeQuery,
  ) {
    return this.home.getHome(viewer.id, query);
  }

  @Get('explore')
  search(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: ExploreQuerySchema }) query: ExploreQuery,
  ) {
    return this.explore.search(viewer.id, query);
  }

  @Get('search-semantic')
  async searchSemantic(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: SemanticSearchQuerySchema }) query: SemanticSearchQuery,
  ) {
    return this.semantic.searchActivities(query.q, query.cityCode, query.limit);
  }

  @Get('map')
  getMap(@CurrentUser() viewer: AuthenticatedUser, @Query() query: unknown) {
    return this.map.search(viewer.id, query);
  }

  @Get('map/spontaneous')
  getMapSpontaneous(@CurrentUser() viewer: AuthenticatedUser, @Query() query: unknown) {
    return this.map.searchSpontaneous(viewer.id, query);
  }

  @Get('map/:activityId/preview')
  getMapPreview(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
    @Query({ schema: MapPreviewQuerySchema }) query: MapPreviewQuery,
  ) {
    return this.map.preview(viewer.id, activityId, query);
  }
}
