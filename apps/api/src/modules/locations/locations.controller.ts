import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { NeighborhoodQuerySchema, type NeighborhoodQuery } from './dto/neighborhood-query.dto';
import {
  ResolveNeighborhoodSchema,
  type ResolveNeighborhoodInput,
} from './dto/resolve-neighborhood.dto';
import { LocationsService } from './locations.service';

@Controller('locations')
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Public()
  @Get('neighborhoods')
  listNeighborhoods(@Query({ schema: NeighborhoodQuerySchema }) query: NeighborhoodQuery) {
    return this.locations.listNeighborhoods(query.city ?? 'pune');
  }

  @Post('resolve-neighborhood')
  @HttpCode(HttpStatus.OK)
  resolveNeighborhood(
    @Body({ schema: ResolveNeighborhoodSchema }) input: ResolveNeighborhoodInput,
  ) {
    return this.locations.resolveNeighborhood(input);
  }
}
