import type { OtpPurpose } from '@extroly/contracts';
import type { EmailSender, OtpEmail } from '../../../src/modules/auth/email/email-sender';

/** In-memory EmailSender so tests can read the codes the API "sent". */
export class EmailCapture implements EmailSender {
  readonly sent: OtpEmail[] = [];
  failNext = false;

  async sendOtp(email: OtpEmail): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('simulated email outage');
    }
    this.sent.push(email);
  }

  /** Latest code sent to `to` for `purpose`; throws if none was sent. */
  lastCode(to: string, purpose: OtpPurpose): string {
    const match = [...this.sent].reverse().find((e) => e.to === to && e.purpose === purpose);
    if (!match) {
      throw new Error(`No ${purpose} email was sent to ${to}`);
    }
    return match.code;
  }

  countFor(to: string, purpose?: OtpPurpose): number {
    return this.sent.filter((e) => e.to === to && (!purpose || e.purpose === purpose)).length;
  }
}

/** Background sends (resend/forgot) complete on a later tick. */
export function flushBackgroundWork(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 50));
}
