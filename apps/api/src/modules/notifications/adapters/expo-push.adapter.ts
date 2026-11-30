import { Injectable, Logger } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { and, eq, isNull, lte } from 'drizzle-orm';
import { Cron } from '@nestjs/schedule';
import { APP_CONFIG } from '../../../config/app-config.module';
import type { AppConfig } from '../../../config/env.config';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { expoPushReceipts, pushTokens } from '../../../infrastructure/database/schema';

const EXPO_SEND_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const EXPO_MESSAGE_BATCH_SIZE = 100;
const EXPO_RECEIPT_BATCH_SIZE = 1_000;
const EXPO_RECEIPT_WAIT_MS = 15 * 60 * 1000;
const EXPO_RECEIPT_RETENTION_MS = 24 * 60 * 60 * 1000;

export interface ExpoPushMessage {
  pushTokenId: string;
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

interface ExpoTicket {
  status?: unknown;
  id?: unknown;
  message?: unknown;
  details?: { error?: unknown };
}

interface ExpoReceipt {
  status?: unknown;
  message?: unknown;
  details?: { error?: unknown };
}

interface ExpoResponse<T> {
  data?: T;
  errors?: unknown;
}

@Injectable()
export class ExpoPushAdapter {
  private readonly logger = new Logger(ExpoPushAdapter.name);

  constructor(
    private readonly database: DatabaseService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async send(messages: readonly ExpoPushMessage[]): Promise<void> {
    for (let offset = 0; offset < messages.length; offset += EXPO_MESSAGE_BATCH_SIZE) {
      const batch = messages.slice(offset, offset + EXPO_MESSAGE_BATCH_SIZE);
      const response = await fetch(EXPO_SEND_URL, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(
          batch.map((message) => ({
            to: message.to,
            title: message.title,
            body: message.body,
            sound: 'default',
            data: message.data,
          })),
        ),
        signal: AbortSignal.timeout(10_000),
      });
      const payload = await this.readResponse<ExpoTicket[]>(response, 'send');
      const tickets = Array.isArray(payload.data) ? payload.data : [];
      await Promise.all(tickets.map((ticket, index) => this.handleTicket(ticket, batch[index])));
    }
  }

  async getReceipts(ticketIds: readonly string[]): Promise<Record<string, ExpoReceipt>> {
    if (ticketIds.length === 0) return {};
    const response = await fetch(EXPO_RECEIPTS_URL, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ ids: ticketIds }),
      signal: AbortSignal.timeout(10_000),
    });
    const payload = await this.readResponse<Record<string, ExpoReceipt>>(response, 'get receipts');
    return payload.data ?? {};
  }

  private async handleTicket(ticket: ExpoTicket, message?: ExpoPushMessage): Promise<void> {
    if (!message) return;
    if (ticket.status === 'ok' && typeof ticket.id === 'string') {
      try {
        await this.database.db
          .insert(expoPushReceipts)
          .values({ ticketId: ticket.id, pushTokenId: message.pushTokenId })
          .onConflictDoNothing();
      } catch (error) {
        this.logger.warn(
          { err: error, pushTokenId: message.pushTokenId },
          'Expo push receipt could not be queued',
        );
      }
      return;
    }
    if (ticket.details?.error === 'DeviceNotRegistered') {
      await this.deactivateToken(message.pushTokenId);
      return;
    }
    if (ticket.status === 'error') {
      this.logger.warn(
        { pushTokenId: message.pushTokenId, providerError: ticket.details?.error },
        'Expo rejected a push notification ticket',
      );
    }
  }

  private async deactivateToken(pushTokenId: string): Promise<void> {
    try {
      await this.database.db
        .update(pushTokens)
        .set({ isActive: false })
        .where(eq(pushTokens.id, pushTokenId));
    } catch (error) {
      this.logger.warn({ err: error, pushTokenId }, 'Stale Expo push token could not be disabled');
    }
  }

  private headers(): HeadersInit {
    return {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
      ...(this.config.EXPO_ACCESS_TOKEN
        ? { Authorization: `Bearer ${this.config.EXPO_ACCESS_TOKEN}` }
        : {}),
    };
  }

  private async readResponse<T>(response: Response, operation: string): Promise<ExpoResponse<T>> {
    const responseText = await response.text();
    let payload: ExpoResponse<T> | undefined;
    try {
      payload = JSON.parse(responseText) as ExpoResponse<T>;
    } catch {
      // Do not log a provider response body that may contain device tokens.
    }
    if (!response.ok || !payload) {
      throw new Error(`Expo push ${operation} failed with HTTP ${response.status}.`);
    }
    return payload;
  }
}

@Injectable()
export class ExpoPushReceiptScheduler {
  private readonly logger = new Logger(ExpoPushReceiptScheduler.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly expo: ExpoPushAdapter,
  ) {}

  @Cron('*/15 * * * *')
  async collectReceipts(): Promise<void> {
    try {
      await this.database.db
        .update(expoPushReceipts)
        .set({ processedAt: new Date() })
        .where(
          and(
            isNull(expoPushReceipts.processedAt),
            lte(expoPushReceipts.createdAt, new Date(Date.now() - EXPO_RECEIPT_RETENTION_MS)),
          ),
        );

      const pending = await this.database.db
        .select({
          id: expoPushReceipts.id,
          ticketId: expoPushReceipts.ticketId,
          pushTokenId: expoPushReceipts.pushTokenId,
        })
        .from(expoPushReceipts)
        .where(
          and(
            isNull(expoPushReceipts.processedAt),
            lte(expoPushReceipts.createdAt, new Date(Date.now() - EXPO_RECEIPT_WAIT_MS)),
          ),
        )
        .orderBy(expoPushReceipts.createdAt)
        .limit(EXPO_RECEIPT_BATCH_SIZE);
      for (let offset = 0; offset < pending.length; offset += EXPO_RECEIPT_BATCH_SIZE) {
        const batch = pending.slice(offset, offset + EXPO_RECEIPT_BATCH_SIZE);
        const receipts = await this.expo.getReceipts(batch.map((entry) => entry.ticketId));
        for (const entry of batch) {
          const receipt = receipts[entry.ticketId];
          if (!receipt) continue;
          if (receipt.details?.error === 'DeviceNotRegistered') {
            await this.database.db
              .update(pushTokens)
              .set({ isActive: false })
              .where(eq(pushTokens.id, entry.pushTokenId));
          } else if (receipt.status === 'error') {
            this.logger.warn(
              { pushTokenId: entry.pushTokenId, providerError: receipt.details?.error },
              'Expo push receipt reported a delivery error',
            );
          }
          await this.database.db
            .update(expoPushReceipts)
            .set({ processedAt: new Date() })
            .where(and(eq(expoPushReceipts.id, entry.id), isNull(expoPushReceipts.processedAt)));
        }
      }
    } catch (error) {
      this.logger.warn({ err: error }, 'Expo push receipts could not be collected');
    }
  }
}
