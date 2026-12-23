import type { INestApplication } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { nodeProfilingIntegration } from '@sentry/profiling-node';

/**
 * Initialize Sentry error tracking and performance monitoring
 * Only enabled in production environment
 */
export function initSentry(_app: INestApplication): void {
  const sentryDsn = process.env.SENTRY_DSN;
  const nodeEnv = process.env.NODE_ENV;

  // Skip Sentry in development/test unless explicitly enabled
  if (nodeEnv !== 'production' && !process.env.SENTRY_ENABLED) {
    console.log('[Sentry] Skipped (not in production)');
    return;
  }

  if (!sentryDsn) {
    console.warn('[Sentry] SENTRY_DSN not configured, error tracking disabled');
    return;
  }

  Sentry.init({
    dsn: sentryDsn,
    environment: nodeEnv || 'development',
    
    // Performance Monitoring
    tracesSampleRate: parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE || '0.1'), // 10% of transactions
    
    integrations: [
      // HTTP instrumentation for Express/NestJS
      Sentry.httpIntegration(),
      
      // Node profiling (CPU, memory)
      nodeProfilingIntegration(),
    ],

    // Filter out sensitive data
    beforeSend(event, _hint) {
      // Remove Authorization headers
      if (event.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
      }

      // Remove sensitive query params (tokens, keys, etc.)
      if (event.request?.query_string && typeof event.request.query_string === 'string') {
        const sanitized = event.request.query_string
          .replace(/token=[^&]*/gi, 'token=REDACTED')
          .replace(/key=[^&]*/gi, 'key=REDACTED')
          .replace(/secret=[^&]*/gi, 'secret=REDACTED');
        event.request.query_string = sanitized;
      }

      return event;
    },

    // Don't send health check errors
    ignoreErrors: [
      'ECONNREFUSED', // Connection refused (database temporarily down)
      'ETIMEDOUT', // Timeout
      'health check', // Health endpoint errors
    ],
  });

  console.log(`[Sentry] Initialized for ${nodeEnv} environment`);
}

/**
 * Manually capture an exception with context
 */
export function captureException(error: Error, context?: Record<string, unknown>): string {
  return Sentry.captureException(error, {
    extra: context,
  });
}

/**
 * Manually capture a message (warning, info)
 */
export function captureMessage(message: string, level: Sentry.SeverityLevel = 'info'): string {
  return Sentry.captureMessage(message, level);
}

/**
 * Set user context for error tracking
 */
export function setUser(userId: string, username?: string, email?: string): void {
  Sentry.setUser({
    id: userId,
    username,
    email,
  });
}

/**
 * Clear user context (on logout)
 */
export function clearUser(): void {
  Sentry.setUser(null);
}

/**
 * Add breadcrumb (trail of events leading to error)
 */
export function addBreadcrumb(message: string, data?: Record<string, unknown>): void {
  Sentry.addBreadcrumb({
    message,
    level: 'info',
    data,
  });
}

/**
 * Flush events and close Sentry (for graceful shutdown)
 */
export async function closeSentry(): Promise<void> {
  await Sentry.close(2000); // 2 second timeout
}
