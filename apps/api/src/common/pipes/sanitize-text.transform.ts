import { type ArgumentMetadata, Injectable, type PipeTransform } from '@nestjs/common';
import { ERROR_CODES, sanitizePlainText } from '@extroly/contracts';
import { DomainException } from '../exceptions/domain.exception';

/**
 * Keys whose values must reach validation byte-for-byte. Stripping `<...>` or collapsing
 * spaces inside a password would silently change the credential.
 */
const RAW_VALUE_KEYS = new Set(['password', 'currentPassword', 'newPassword', 'confirmPassword']);

/** Deeper payloads are rejected so a crafted body cannot exhaust the call stack. */
export const MAX_PAYLOAD_DEPTH = 32;

function isPlainObject(value: object): value is Record<string, unknown> {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively strip HTML tags, zero-width characters, and control characters (keeping
 * newlines) from every string, and trim it. Field-specific rules such as single-line
 * collapsing still run afterwards in the shared Zod schemas.
 */
export function sanitizeDeep(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') {
    return sanitizePlainText(value, { multiline: true });
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (depth >= MAX_PAYLOAD_DEPTH) {
    throw new DomainException(ERROR_CODES.BAD_REQUEST, 'Request payload is nested too deeply.');
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => sanitizeDeep(item, depth + 1));
  }
  if (!isPlainObject(value)) {
    return value;
  }

  const output: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    // Assigning "__proto__" would replace the prototype of `output` (prototype pollution).
    if (key === '__proto__') {
      continue;
    }
    output[key] = RAW_VALUE_KEYS.has(key) ? child : sanitizeDeep(child, depth + 1);
  }
  return output;
}

/** Global pipe: sanitizes body, query, and route params before schema validation runs. */
@Injectable()
export class SanitizeTextPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (metadata.type === 'custom' || (metadata.data && RAW_VALUE_KEYS.has(metadata.data))) {
      return value;
    }
    return sanitizeDeep(value);
  }
}
