import { EXTROLY_API_PREFIX, EXTROLY_LAUNCH_CITY, EXTROLY_WS_NAMESPACE } from '@extroly/contracts';
import { z } from 'zod';

const PublicEnvSchema = z.object({
  apiUrl: z.string().url().default(`http://localhost:3000${EXTROLY_API_PREFIX}`),
  wsUrl: z.string().url().default(`http://localhost:3000${EXTROLY_WS_NAMESPACE}`),
  mapboxToken: z.string().min(1).optional(),
  launchCity: z.literal(EXTROLY_LAUNCH_CITY).default(EXTROLY_LAUNCH_CITY),
});

export type PublicEnvConfig = z.infer<typeof PublicEnvSchema>;

export interface ParsedEnvResult {
  config: PublicEnvConfig;
  warnings: string[];
  isValid: boolean;
}

/**
 * Safely parse client-exposed EXPO_PUBLIC_* variables without touching build-time secrets.
 * Logs concise warnings in development rather than crashing test runners or offline cold starts.
 */
export function readPublicEnv(
  source: Record<string, string | undefined> = process.env,
): ParsedEnvResult {
  const warnings: string[] = [];

  const rawApiUrl = source.EXPO_PUBLIC_API_URL?.trim();
  const rawWsUrl = source.EXPO_PUBLIC_WS_URL?.trim();
  const rawMapboxToken = source.EXPO_PUBLIC_MAPBOX_TOKEN?.trim();

  if (!rawApiUrl) {
    warnings.push('EXPO_PUBLIC_API_URL is missing; falling back to local development API URL.');
  }
  if (!rawWsUrl) {
    warnings.push('EXPO_PUBLIC_WS_URL is missing; falling back to local WebSocket namespace.');
  }
  if (!rawMapboxToken) {
    warnings.push('EXPO_PUBLIC_MAPBOX_TOKEN is missing; Mapbox tiles require a public token.');
  }

  const parsed = PublicEnvSchema.safeParse({
    apiUrl: rawApiUrl || undefined,
    wsUrl: rawWsUrl || undefined,
    mapboxToken: rawMapboxToken || undefined,
    launchCity: EXTROLY_LAUNCH_CITY,
  });

  if (!parsed.success) {
    warnings.push(
      `Invalid EXPO_PUBLIC configuration (${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}).`,
    );
    return {
      config: PublicEnvSchema.parse({}),
      warnings,
      isValid: false,
    };
  }

  const result = {
    config: parsed.data,
    warnings,
    isValid: warnings.length === 0,
  };

  if (typeof __DEV__ !== 'undefined' && __DEV__ && warnings.length > 0) {
    console.warn(`[extroly/env] ${warnings.join(' ')}`);
  }

  return result;
}

export const mobileEnv = readPublicEnv().config;
