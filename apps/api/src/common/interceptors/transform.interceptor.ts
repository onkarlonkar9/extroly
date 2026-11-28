import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { type ApiSuccessResponse, buildApiSuccess } from '@extroly/contracts';
import type { ServerResponse } from 'node:http';
import { map, type Observable } from 'rxjs';
import { type RequestWithId, resolveRequestId } from '../request-id/request-id';

/** Wraps every HTTP handler result in `{ success: true, data, meta: { requestId } }`. */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const requestId = resolveRequestId(
      http.getRequest<RequestWithId>(),
      http.getResponse<ServerResponse>(),
    );

    return next
      .handle()
      .pipe(
        map((data: unknown): ApiSuccessResponse<unknown> =>
          buildApiSuccess(data ?? null, { requestId }),
        ),
      );
  }
}
