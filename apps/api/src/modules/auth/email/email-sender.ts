import { Logger } from '@nestjs/common';
import type { OtpPurpose } from '@extroly/contracts';
import type { AppConfig } from '../../../config/env.config';
import { maskEmail } from '../auth-helpers';

/** Injection token for the active EmailSender. Tests replace it with an in-memory sender. */
export const EMAIL_SENDER = Symbol('EMAIL_SENDER');

export interface OtpEmail {
  to: string;
  purpose: OtpPurpose;
  code: string;
  expiresInMinutes: number;
}

export interface EmailSender {
  sendOtp(email: OtpEmail): Promise<void>;
}

const SUBJECTS: Record<OtpPurpose, string> = {
  VERIFY_EMAIL: 'Your EXTROLY verification code',
  RESET_PASSWORD: 'Reset your EXTROLY password',
};

function otpText({ purpose, code, expiresInMinutes }: OtpEmail): string {
  const action = purpose === 'VERIFY_EMAIL' ? 'verify your email' : 'reset your password';
  return (
    `Use ${code} to ${action}. It expires in ${expiresInMinutes} minutes.\n\n` +
    'If you did not request this, you can ignore this email. EXTROLY staff will never ask for this code.'
  );
}

/**
 * Development transport: prints the code so you can finish sign-up locally. The env schema
 * forbids `EMAIL_PROVIDER=console` in production, so codes never reach production logs.
 */
export class ConsoleEmailSender implements EmailSender {
  private readonly logger = new Logger('ConsoleEmailSender');

  async sendOtp(email: OtpEmail): Promise<void> {
    this.logger.warn(
      `[DEV EMAIL] ${email.purpose} code for ${maskEmail(email.to)}: ${email.code} ` +
        `(expires in ${email.expiresInMinutes} min)`,
    );
  }
}

/** Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async sendOtp(email: OtpEmail): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to: [email.to],
        subject: SUBJECTS[email.purpose],
        text: otpText(email),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`Resend rejected the email with HTTP ${response.status}`);
    }
  }
}

export function createEmailSender(config: AppConfig): EmailSender {
  switch (config.EMAIL_PROVIDER) {
    case 'console':
      return new ConsoleEmailSender();
    case 'resend':
      // The env schema already requires EMAIL_API_KEY for non-console providers.
      return new ResendEmailSender(config.EMAIL_API_KEY ?? '', config.EMAIL_FROM);
    case 'smtp':
      throw new Error('EMAIL_PROVIDER=smtp is not implemented yet. Use "resend" or "console".');
  }
}
