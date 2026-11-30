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

export interface ActivityCancellationAlertEmail {
  to: string;
  activityTitle: string;
  activityId: string;
  note: string | null;
}

export interface EmailSender {
  sendOtp(email: OtpEmail): Promise<void>;
  sendActivityCancellationAlert?(email: ActivityCancellationAlertEmail): Promise<void>;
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
 * Development transport. OTP codes are intentionally not printed: redacting structured log
 * fields cannot remove secrets embedded in a free-form message string.
 */
export class ConsoleEmailSender implements EmailSender {
  private readonly logger = new Logger('ConsoleEmailSender');

  async sendOtp(email: OtpEmail): Promise<void> {
    this.logger.warn(
      `[DEV EMAIL] ${email.purpose} verification message prepared for ${maskEmail(email.to)} ` +
        `(expires in ${email.expiresInMinutes} min; code omitted from logs)`,
    );
  }

  async sendActivityCancellationAlert(email: ActivityCancellationAlertEmail): Promise<void> {
    this.logger.warn(
      `[DEV EMAIL] Activity cancellation alert prepared for ${maskEmail(email.to)} ` +
        `(${email.activityId}; user content omitted from logs)`,
    );
  }
}

/** Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendEmailSender implements EmailSender {
  private readonly logger = new Logger('ResendEmailSender');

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

    const responseBody = await response.text();
    let providerResponse: { id?: unknown; message?: unknown } | undefined;
    try {
      providerResponse = JSON.parse(responseBody) as { id?: unknown; message?: unknown };
    } catch {
      // Keep the status code as the useful diagnostic if the provider returns non-JSON.
    }

    if (!response.ok) {
      const reason =
        typeof providerResponse?.message === 'string'
          ? `: ${providerResponse.message.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted email]').slice(0, 300)}`
          : '';
      throw new Error(`Resend rejected the email with HTTP ${response.status}${reason}`);
    }

    if (typeof providerResponse?.id === 'string') {
      this.logger.log(`Accepted ${email.purpose} email with Resend id ${providerResponse.id}`);
    }
  }

  async sendActivityCancellationAlert(email: ActivityCancellationAlertEmail): Promise<void> {
    const note = email.note?.trim();
    const text = [
      `The host cancelled “${email.activityTitle}”.`,
      note ? `Host note: ${note}` : undefined,
      `Open EXTROLY for details: /activities/${email.activityId}`,
      'This is a critical update for a plan you joined.',
    ]
      .filter((line): line is string => Boolean(line))
      .join('\n\n');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to: [email.to],
        subject: `Activity cancelled: ${email.activityTitle}`.slice(0, 120),
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      // Provider response bodies can contain address details; log only status.
      throw new Error(`Resend rejected the cancellation alert with HTTP ${response.status}.`);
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
