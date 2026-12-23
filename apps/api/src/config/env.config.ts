import { z } from 'zod';
import { EXTROLY_LAUNCH_CITY } from '@extroly/contracts';

/** Values copied from `.env.example` start with this prefix and must never reach production. */
const PLACEHOLDER_PREFIX = 'replace_with_';

function requiredString(name: string) {
  return z
    .string({ required_error: `${name} is required.` })
    .trim()
    .min(1, `${name} is required.`);
}

function urlWithProtocol(name: string, protocols: readonly string[]) {
  return requiredString(name)
    .url(`${name} must be a valid URL.`)
    .refine((value) => protocols.includes(new URL(value).protocol), {
      message: `${name} must use one of: ${protocols.map((p) => `${p}//`).join(', ')}.`,
    });
}

function secret(name: string) {
  return requiredString(name).min(32, `${name} must be at least 32 characters.`);
}

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    RATE_LIMIT_CLIENT_IP_SOURCE: z.enum(['request', 'cloudflare']).default('request'),
    CORS_ORIGINS: z.string().trim().optional(),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
    DEFAULT_LAUNCH_CITY: z.literal(EXTROLY_LAUNCH_CITY).default(EXTROLY_LAUNCH_CITY),

    DATABASE_URL: urlWithProtocol('DATABASE_URL', ['postgres:', 'postgresql:']),
    REDIS_URL: urlWithProtocol('REDIS_URL', ['redis:', 'rediss:']),
    UPSTASH_REDIS_REST_URL: z.string().trim().url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().trim().optional(),

    JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
    JWT_ACCESS_TTL_SEC: z.coerce.number().int().min(60).max(3600).default(900),
    JWT_REFRESH_SECRET: secret('JWT_REFRESH_SECRET'),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),

    EMAIL_PROVIDER: z.enum(['console', 'smtp', 'resend']).default('console'),
    EMAIL_FROM: requiredString('EMAIL_FROM').email('EMAIL_FROM must be a valid email address.'),
    EMAIL_API_KEY: z.string().trim().min(1).optional(),

    R2_ACCOUNT_ID: requiredString('R2_ACCOUNT_ID'),
    R2_BUCKET_NAME: requiredString('R2_BUCKET_NAME'),
    R2_ACCESS_KEY_ID: requiredString('R2_ACCESS_KEY_ID'),
    R2_SECRET_ACCESS_KEY: requiredString('R2_SECRET_ACCESS_KEY'),
    R2_PUBLIC_BASE_URL: urlWithProtocol('R2_PUBLIC_BASE_URL', ['https:', 'http:']),

    EXPO_ACCESS_TOKEN: z.string().trim().min(1).optional(),
    GOOGLE_OAUTH_CLIENT_ID: z.string().trim().min(1).optional(),
    GOOGLE_OAUTH_CLIENT_IDS: z.string().trim().optional(),
    GOOGLE_OAUTH_DEV_MODE: z.string().trim().optional(),
    PAID_BOOKINGS_ENABLED: z.enum(['true', 'false']).default('false'),
    RAZORPAY_KEY_ID: z.string().trim().min(1).optional(),
    RAZORPAY_KEY_SECRET: z.string().trim().min(1).optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().trim().min(1).optional(),
  })
  .superRefine((env, ctx) => {
    const hasRazorpayKeyId = Boolean(env.RAZORPAY_KEY_ID);
    const hasRazorpayKeySecret = Boolean(env.RAZORPAY_KEY_SECRET);
    if (hasRazorpayKeyId !== hasRazorpayKeySecret) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RAZORPAY_KEY_SECRET'],
        message: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured together.',
      });
    }

    if (env.EMAIL_PROVIDER !== 'console' && !env.EMAIL_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['EMAIL_API_KEY'],
        message: `EMAIL_API_KEY is required when EMAIL_PROVIDER is "${env.EMAIL_PROVIDER}".`,
      });
    }

    if (env.NODE_ENV !== 'production') {
      return;
    }

    if (env.EMAIL_PROVIDER === 'console') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['EMAIL_PROVIDER'],
        message: 'EMAIL_PROVIDER "console" is not allowed in production.',
      });
    }

    if (hasRazorpayKeyId && !env.RAZORPAY_WEBHOOK_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RAZORPAY_WEBHOOK_SECRET'],
        message: 'RAZORPAY_WEBHOOK_SECRET is required when live payment credentials are configured.',
      });
    }

    for (const [key, value] of Object.entries(env)) {
      if (typeof value === 'string' && value.startsWith(PLACEHOLDER_PREFIX)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${key} still holds the .env.example placeholder value.`,
        });
      }
    }
  });

export type AppConfig = Readonly<z.output<typeof EnvSchema>>;

export class EnvValidationError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Invalid environment configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'EnvValidationError';
  }
}

/**
 * Validate raw environment variables and return a frozen, typed config.
 * Throws EnvValidationError listing variable names and rules only (never the values),
 * so a failed boot cannot print secrets.
 */
export function loadAppConfig(env: NodeJS.ProcessEnv): AppConfig {
  const known = Object.keys(EnvSchema.innerType().shape);
  // Treat blank variables as unset so optional keys like `EMAIL_API_KEY=` behave as absent.
  const input = Object.fromEntries(
    known.map((key) => {
      const value = env[key];
      return [key, value === undefined || value.trim() === '' ? undefined : value];
    }),
  );

  const result = EnvSchema.safeParse(input);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const key = issue.path.join('.') || 'env';
      return issue.message.startsWith(key) ? issue.message : `${key}: ${issue.message}`;
    });
    throw new EnvValidationError(problems);
  }

  return Object.freeze(result.data);
}
