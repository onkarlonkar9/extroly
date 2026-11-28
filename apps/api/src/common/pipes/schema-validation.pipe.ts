import { type ArgumentMetadata, Injectable, StandardSchemaValidationPipe } from '@nestjs/common';
import { ERROR_CODES, type ValidationDetail } from '@extroly/contracts';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { DomainException } from '../exceptions/domain.exception';

const UNKNOWN_FIELD_MESSAGE = 'Unknown field is not allowed.';

/** Map Standard Schema issues to the API `details[]` shape, dropping exact duplicates. */
export function issuesToValidationDetails(
  issues: readonly StandardSchemaV1.Issue[],
): ValidationDetail[] {
  const seen = new Set<string>();
  const details: ValidationDetail[] = [];

  for (const issue of issues) {
    const segments = (issue.path ?? []).map((segment) =>
      String(typeof segment === 'object' ? segment.key : segment),
    );
    const field = segments.length > 0 ? segments.join('.') : 'root';
    const key = `${field}::${issue.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      details.push({ field, message: issue.message });
    }
  }

  return details;
}

/** The subset of Zod v3 internals needed to walk a schema's object shapes. */
interface ZodDefLike {
  typeName?: string;
  schema?: ZodLike;
  innerType?: ZodLike;
  in?: ZodLike;
  type?: ZodLike;
  getter?: () => ZodLike;
  shape?: () => Record<string, ZodLike>;
  unknownKeys?: 'strip' | 'strict' | 'passthrough';
  catchall?: ZodLike;
}

interface ZodLike {
  _def: ZodDefLike;
}

function innerSchemaOf(def: ZodDefLike): ZodLike | undefined {
  switch (def.typeName) {
    case 'ZodEffects':
      return def.schema;
    case 'ZodPipeline':
      return def.in;
    case 'ZodBranded':
      return def.type;
    case 'ZodLazy':
      return def.getter?.();
    case 'ZodOptional':
    case 'ZodNullable':
    case 'ZodDefault':
    case 'ZodReadonly':
    case 'ZodCatch':
      return def.innerType;
    default:
      return undefined;
  }
}

/** Peel wrappers (`.optional()`, `.refine()`, `.transform()`, `.default()`, ...) off a schema. */
function unwrapZod(schema: ZodLike): ZodLike {
  let current = schema;
  // Bounded loop: guards against a self-referencing z.lazy() with no object inside.
  for (let i = 0; i < 64; i += 1) {
    const next = innerSchemaOf(current._def);
    if (!next) {
      return current;
    }
    current = next;
  }
  return current;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Report keys that a Zod object schema would silently strip. This gives the shared
 * contracts schemas (plain `z.object`, which strips) the `forbidNonWhitelisted` behavior
 * required by TRD §10.1 without changing how the mobile app parses them.
 */
export function findUnknownKeyIssues(
  schema: ZodLike,
  value: unknown,
  path: PropertyKey[] = [],
): StandardSchemaV1.Issue[] {
  const inner = unwrapZod(schema);
  const def = inner._def;
  const issues: StandardSchemaV1.Issue[] = [];

  if (def.typeName === 'ZodArray' && def.type && Array.isArray(value)) {
    value.forEach((item: unknown, index) => {
      issues.push(...findUnknownKeyIssues(def.type as ZodLike, item, [...path, index]));
    });
    return issues;
  }

  if (def.typeName !== 'ZodObject' || !def.shape || !isRecord(value)) {
    return issues;
  }

  // `.strict()` objects already reject unknown keys; `.passthrough()`/`.catchall()` allow them.
  const allowsOrReportsUnknown =
    def.unknownKeys !== 'strip' || (def.catchall && def.catchall._def.typeName !== 'ZodNever');
  const shape = def.shape();

  for (const [key, child] of Object.entries(value)) {
    const fieldSchema = Object.hasOwn(shape, key) ? shape[key] : undefined;
    if (fieldSchema) {
      issues.push(...findUnknownKeyIssues(fieldSchema, child, [...path, key]));
    } else if (!allowsOrReportsUnknown) {
      issues.push({ message: UNKNOWN_FIELD_MESSAGE, path: [...path, key] });
    }
  }

  return issues;
}

function isZodSchema(schema: StandardSchemaV1): schema is StandardSchemaV1 & ZodLike {
  return schema['~standard'].vendor === 'zod' && '_def' in schema;
}

/**
 * Global validation pipe built on Nest's StandardSchemaValidationPipe.
 *
 * Usage: `@Body({ schema: VerifyOtpSchema }) body: VerifyOtpInput`. Parameters without a
 * schema pass through unchanged. Failures become `400 VALIDATION_ERROR` with `details[]`,
 * and unknown fields are rejected instead of stripped.
 */
@Injectable()
export class SchemaValidationPipe extends StandardSchemaValidationPipe {
  constructor() {
    super({
      transform: true,
      exceptionFactory: (issues) =>
        new DomainException(
          ERROR_CODES.VALIDATION_ERROR,
          'Validation failed for one or more fields.',
          issuesToValidationDetails(issues),
        ),
    });
  }

  override transform<T = unknown>(value: T, metadata: ArgumentMetadata): Promise<T> {
    // Express leaves `req.body` undefined when no body is sent. Validating `{}` instead
    // reports each missing field by name rather than a single "root: Required".
    const input = value === undefined && metadata.type === 'body' && !metadata.data ? {} : value;
    return super.transform(input as T, metadata);
  }

  protected override async validate<T = unknown>(
    value: unknown,
    schema: StandardSchemaV1,
    options?: Record<string, unknown>,
  ): Promise<StandardSchemaV1.Result<T>> {
    const result = await super.validate<T>(value, schema, options);
    const unknownKeyIssues = isZodSchema(schema) ? findUnknownKeyIssues(schema, value) : [];

    if (unknownKeyIssues.length === 0) {
      return result;
    }
    return { issues: [...unknownKeyIssues, ...(result.issues ?? [])] };
  }
}
