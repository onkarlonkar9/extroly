import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { type RequestWithId, resolveRequestId } from '../request-id/request-id';

/** Binds `X-Request-Id` to the request and echoes it on the response header. */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: RequestWithId, res: ServerResponse, next: () => void): void {
    resolveRequestId(req, res);
    next();
  }
}
