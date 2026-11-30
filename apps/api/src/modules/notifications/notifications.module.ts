import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ExpoPushAdapter, ExpoPushReceiptScheduler } from './adapters/expo-push.adapter';
import { NotificationEventListener } from './notification-event-listener';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PushDispatcherService } from './push-dispatcher.service';
import { ReminderSchedulerService } from './reminder-scheduler.service';

/** In-app feed, preferences, push tokens, reminders (TRD §6.2 #11, TASK-037). */
@Module({
  imports: [AuthModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    PushDispatcherService,
    ExpoPushAdapter,
    ExpoPushReceiptScheduler,
    NotificationEventListener,
    ReminderSchedulerService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
