import { Controller, Get } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../src/common/auth/authenticated-user';
import { CurrentUser } from '../../../src/common/decorators/current-user.decorator';
import { Public } from '../../../src/common/decorators/public.decorator';
import { RateLimit } from '../../../src/common/decorators/rate-limit.decorator';
import { Roles } from '../../../src/common/decorators/roles.decorator';

/** Test-only routes covering each global guard. */
@Controller('__guards')
export class GuardProbeController {
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): { id: string; role: string } {
    return { id: user.id, role: user.role };
  }

  @Roles(['MODERATOR', 'ADMIN'])
  @Get('moderation')
  moderation(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @RateLimit({ scope: 'test:probe', limit: 2, windowSec: 60 })
  @Get('limited')
  limited(): { ok: true } {
    return { ok: true };
  }

  @RateLimit({ scope: 'test:per-user', limit: 1, windowSec: 60, by: 'user' })
  @Get('limited-per-user')
  limitedPerUser(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @RateLimit({ scope: 'test:fail-open', limit: 5, windowSec: 60, failOpen: true })
  @Get('limited-fail-open')
  limitedFailOpen(): { ok: true } {
    return { ok: true };
  }
}
