import { hash, verify } from '@node-rs/argon2';

/**
 * Argon2id with the BACKEND_SCHEMA_API §16 parameters. `@node-rs/argon2` defaults to the
 * Argon2id variant and embeds a random per-hash salt in the encoded output.
 */
const ARGON2_OPTIONS = {
  memoryCost: 65_536, // KiB
  timeCost: 3,
  parallelism: 1,
} as const;

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

/** Constant-time verification. Returns false (never throws) for a malformed hash. */
export async function verifyPassword(encodedHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(encodedHash, plain);
  } catch {
    return false;
  }
}
