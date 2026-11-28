import {
  CompleteActivitySchema,
  ERROR_CODES,
  VerifyOtpSchema,
  type ValidationDetail,
} from '@extroly/contracts';
import { z } from 'zod';
import { DomainException } from '../src/common/exceptions/domain.exception';
import { MAX_PAYLOAD_DEPTH, sanitizeDeep } from '../src/common/pipes/sanitize-text.transform';
import { SchemaValidationPipe } from '../src/common/pipes/schema-validation.pipe';

async function validationDetails(promise: Promise<unknown>): Promise<ValidationDetail[]> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException && error.code === ERROR_CODES.VALIDATION_ERROR) {
      return error.details;
    }
    throw error;
  }
  throw new Error('Expected a VALIDATION_ERROR DomainException');
}

describe('sanitizeDeep', () => {
  it('strips HTML and control characters from nested strings but keeps newlines', () => {
    const result = sanitizeDeep({
      title: '  <script>alert(1)</script>Sunrise walk  ',
      tags: ['<b>chess</b>', 'run\u200B'],
      venue: { notes: 'Gate 2\u0007\nBring water' },
      count: 4,
    });

    expect(result).toEqual({
      title: 'alert(1)Sunrise walk',
      tags: ['chess', 'run'],
      venue: { notes: 'Gate 2\nBring water' },
      count: 4,
    });
  });

  it('leaves password fields byte-for-byte untouched', () => {
    const result = sanitizeDeep({ password: '  my<pass>word 1 ', newPassword: '<a>b</a>' });
    expect(result).toEqual({ password: '  my<pass>word 1 ', newPassword: '<a>b</a>' });
  });

  it('drops __proto__ keys instead of polluting prototypes', () => {
    const payload: unknown = JSON.parse('{"__proto__":{"polluted":true},"name":"ok"}');
    const result = sanitizeDeep(payload) as Record<string, unknown>;

    expect(result).toEqual({ name: 'ok' });
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('rejects payloads nested deeper than the limit', () => {
    let payload: unknown = 'leaf';
    for (let i = 0; i <= MAX_PAYLOAD_DEPTH; i += 1) {
      payload = { child: payload };
    }

    expect(() => sanitizeDeep(payload)).toThrow(DomainException);
  });
});

describe('SchemaValidationPipe', () => {
  const pipe = new SchemaValidationPipe();

  it('passes values through when no schema is attached', async () => {
    await expect(pipe.transform({ anything: true }, { type: 'body' })).resolves.toEqual({
      anything: true,
    });
  });

  it('returns the schema output (shared contracts normalize email)', async () => {
    const result = await pipe.transform(
      { email: 'Priya@Example.COM', otp: '482913', platform: 'ANDROID' },
      { type: 'body', schema: VerifyOtpSchema },
    );
    expect(result).toEqual({ email: 'priya@example.com', otp: '482913', platform: 'ANDROID' });
  });

  it('reports unknown keys together with invalid values', async () => {
    const details = await validationDetails(
      pipe.transform(
        { email: 'priya@example.com', otp: '12', platform: 'ANDROID', role: 'ADMIN' },
        { type: 'body', schema: VerifyOtpSchema },
      ),
    );

    expect(details).toEqual(
      expect.arrayContaining([
        { field: 'role', message: 'Unknown field is not allowed.' },
        { field: 'otp', message: 'Verification code must be exactly 6 digits.' },
      ]),
    );
  });

  it('finds unknown keys inside optional arrays of objects', async () => {
    const details = await validationDetails(
      pipe.transform(
        {
          attendance: [
            { userId: 'b8f6c7de-2f4b-4d36-9a58-55c1f0f4c7a1', status: 'ATTENDED', rating: 5 },
          ],
        },
        { type: 'body', schema: CompleteActivitySchema },
      ),
    );

    expect(details).toEqual([
      { field: 'attendance.0.rating', message: 'Unknown field is not allowed.' },
    ]);
  });

  it('does not double-report .strict() objects or flag .passthrough() objects', async () => {
    const strictDetails = await validationDetails(
      pipe.transform(
        { a: 'x', extra: 1 },
        { type: 'body', schema: z.object({ a: z.string() }).strict() },
      ),
    );
    expect(strictDetails).toHaveLength(1);

    await expect(
      pipe.transform(
        { a: 'x', extra: 1 },
        { type: 'body', schema: z.object({ a: z.string() }).passthrough() },
      ),
    ).resolves.toEqual({ a: 'x', extra: 1 });
  });
});
