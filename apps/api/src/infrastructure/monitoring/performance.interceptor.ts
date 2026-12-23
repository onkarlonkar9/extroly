import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import * as Sentry from '@sentry/node';

/**
 * Performance monitoring interceptor
 * Tracks request duration and logs slow requests
 */
@Injectable()
export class PerformanceInterceptor implements NestInterceptor {
  private readonly SLOW_REQUEST_THRESHOLD_MS = 500;

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const { method, url, user } = request;
    const startTime = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const duration = Date.now() - startTime;
          const response = context.switchToHttp().getResponse();
          const statusCode = response.statusCode;

          // Log slow requests
          if (duration > this.SLOW_REQUEST_THRESHOLD_MS) {
            console.warn(`[SLOW REQUEST] ${method} ${url} - ${duration}ms (status: ${statusCode})`);
            
            // Send slow request to Sentry as a breadcrumb
            Sentry.addBreadcrumb({
              category: 'performance',
              message: `Slow request: ${method} ${url}`,
              level: 'warning',
              data: { duration, statusCode },
            });
          }
        },
        error: (error) => {
          const duration = Date.now() - startTime;
          
          // Log error request
          console.error(`[ERROR REQUEST] ${method} ${url} - ${duration}ms`, error);

          // Capture exception in Sentry with context
          Sentry.captureException(error, {
            extra: {
              method,
              url,
              duration,
              userId: user?.id,
              statusCode: 500,
            },
          });
        },
      }),
    );
  }

  /**
   * Remove dynamic path segments for better grouping in Sentry
   * e.g., /api/v1/activities/123 -> /api/v1/activities/:id
   */
  private sanitizeUrl(url: string): string {
    return url
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id') // UUIDs
      .replace(/\/\d+/g, '/:id'); // Numeric IDs
  }
}
