import { Controller, Get, Query } from '@nestjs/common';
import { PUNE_ZONES, UuidSchema } from '@extroly/contracts';
import { z } from 'zod';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PeopleDiscoveryService } from './people-discovery.service';

const PeopleSearchQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  neighborhoodId: UuidSchema.optional(),
  zone: z.enum(PUNE_ZONES).optional(),
  verifiedOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  mutualOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  minSharedInterests: z.coerce.number().int().min(1).max(10).optional(),
  mode: z.enum(['directory', 'suggested', 'nearby']).default('directory'),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});
type PeopleSearchQuery = z.infer<typeof PeopleSearchQuerySchema>;

@Controller('discovery')
export class PeopleDiscoveryController {
  constructor(private readonly people: PeopleDiscoveryService) {}

  @Get('people')
  searchPeople(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: PeopleSearchQuerySchema }) query: PeopleSearchQuery,
  ) {
    return this.people.searchPeople(viewer.id, query);
  }
}
