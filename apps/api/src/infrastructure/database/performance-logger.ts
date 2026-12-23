import * as Sentry from '@sentry/node';

/**
 * Log slow database queries for performance monitoring
 * Integrates with Sentry for production monitoring
 */
export class DatabasePerformanceLogger {
  private readonly SLOW_QUERY_THRESHOLD_MS = 100;

  /**
   * Log a database query and capture slow ones
   */
  logQuery(sql: string, params: unknown[], duration: number): void {
    if (duration > this.SLOW_QUERY_THRESHOLD_MS) {
      console.warn(`[SLOW QUERY] ${duration}ms: ${this.sanitizeSql(sql)}`);

      // Send to Sentry in production
      if (process.env.NODE_ENV === 'production' || process.env.SENTRY_ENABLED) {
        Sentry.captureMessage(`Slow database query (${duration}ms)`, {
          level: 'warning',
          extra: {
            sql: this.sanitizeSql(sql),
            duration,
            params: this.sanitizeParams(params),
          },
        });
      }
    }
  }

  /**
   * Sanitize SQL to remove sensitive data and improve readability
   */
  private sanitizeSql(sql: string): string {
    return sql
      .replace(/\s+/g, ' ') // Collapse whitespace
      .replace(/password\s*=\s*'[^']*'/gi, "password='REDACTED'")
      .replace(/token\s*=\s*'[^']*'/gi, "token='REDACTED'")
      .trim();
  }

  /**
   * Sanitize query parameters to avoid logging sensitive data
   */
  private sanitizeParams(params: unknown[]): unknown[] {
    if (!Array.isArray(params)) return [];

    return params.map((param) => {
      if (typeof param === 'string' && param.length > 100) {
        return `${param.substring(0, 100)}... (truncated)`;
      }
      return param;
    });
  }
}

export const dbPerfLogger = new DatabasePerformanceLogger();
