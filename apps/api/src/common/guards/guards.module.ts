import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountStateRepository } from '../auth/account-state.repository';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RateLimitGuard } from './rate-limit.guard';
import { RolesGuard } from './roles.guard';

/**
 * Global guards, run in registration order: authenticate, then rate-limit (so `by: 'user'`
 * can see the caller), then check roles.
 */
@Module({
  providers: [
    AccountStateRepository,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class GuardsModule {}
