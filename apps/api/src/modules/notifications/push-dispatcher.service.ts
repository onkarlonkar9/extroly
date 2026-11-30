import { Injectable, Logger } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { notificationPreferences, pushTokens } from '../../infrastructure/database/schema';
import { ExpoPushAdapter } from './adapters/expo-push.adapter';
import { isWithinQuietHours } from './quiet-hours';

export type PushCategory =
  'REMINDER' | 'JOIN_UPDATE' | 'CHAT' | 'CONNECTION' | 'COMMUNITY' | 'SAFETY';

export interface PushDispatchInput {
  category: PushCategory;
  urgent?: boolean;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

@Injectable()
export class PushDispatcherService {
  private readonly logger = new Logger(PushDispatcherService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly expo: ExpoPushAdapter,
  ) {}

  async dispatch(userId: string, input: PushDispatchInput): Promise<void> {
    try {
      const [preferences] = await this.database.db
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, userId))
        .limit(1);
      if (!preferences || !this.preferenceEnabled(preferences, input.category)) return;
      if (
        preferences.quietHoursEnabled &&
        !input.urgent &&
        isWithinQuietHours(new Date(), preferences.quietStartIst, preferences.quietEndIst)
      ) {
        return;
      }
      const tokens = await this.database.db
        .select({ id: pushTokens.id, token: pushTokens.token })
        .from(pushTokens)
        .where(and(eq(pushTokens.userId, userId), eq(pushTokens.isActive, true)));
      if (tokens.length === 0) return;
      await this.database.db
        .update(pushTokens)
        .set({ lastUsedAt: new Date() })
        .where(
          inArray(
            pushTokens.id,
            tokens.map((token) => token.id),
          ),
        );
      await this.expo.send(
        tokens.map((token) => ({
          pushTokenId: token.id,
          to: token.token,
          title: input.title,
          body: input.body,
          data: input.data,
        })),
      );
    } catch (error) {
      // Event listeners and reminder workers must not fail a committed domain operation.
      this.logger.warn({ err: error, userId, category: input.category }, 'Push dispatch failed');
    }
  }

  private preferenceEnabled(
    preferences: typeof notificationPreferences.$inferSelect,
    category: PushCategory,
  ): boolean {
    switch (category) {
      case 'REMINDER':
        return preferences.pushReminders;
      case 'JOIN_UPDATE':
        return preferences.pushJoinUpdates;
      case 'CHAT':
        return preferences.pushChatMessages;
      case 'CONNECTION':
        return preferences.pushConnections;
      case 'COMMUNITY':
        return preferences.pushCommunities;
      case 'SAFETY':
        return true;
    }
  }
}
