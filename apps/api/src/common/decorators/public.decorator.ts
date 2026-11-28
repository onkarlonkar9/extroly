import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'extroly:isPublic';

/**
 * Opt a controller or route out of the global JwtAuthGuard. Every other route requires a
 * valid access token by default.
 */
export const Public = (): ClassDecorator & MethodDecorator => SetMetadata(IS_PUBLIC_KEY, true);
