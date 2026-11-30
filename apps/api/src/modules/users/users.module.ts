import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { MessagingModule } from '../messaging/messaging.module';
import { UsersController } from './users.controller';
import { AccountDeletionService } from './account-deletion.service';
import { HardPurgeService } from './hard-purge.service';

/** Core user record, account status, DPDP soft/hard deletion (TRD §6.2 #2, TASK-010/040). */
@Module({
  imports: [MediaModule, MessagingModule],
  controllers: [UsersController],
  providers: [AccountDeletionService, HardPurgeService],
  exports: [AccountDeletionService, HardPurgeService],
})
export class UsersModule {}
