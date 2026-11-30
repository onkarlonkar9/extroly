import { Module } from '@nestjs/common';
import { AccountStateRepository } from '../../common/auth/account-state.repository';
import { ConversationAuthService } from './conversation-auth.service';
import { ConversationMemberGuard } from './guards/conversation-member.guard';
import { WsJwtGuard } from './guards/ws-jwt.guard';
import { MessagingController } from './messaging.controller';
import { MessagingGateway } from './messaging.gateway';
import { MessagingService } from './messaging.service';

/** Inbox, activity group chats, 1:1 DMs, Socket.IO gateway (TRD §6.2 #9, TASK-031/032). */
@Module({
  controllers: [MessagingController],
  providers: [
    MessagingService,
    ConversationAuthService,
    ConversationMemberGuard,
    AccountStateRepository,
    WsJwtGuard,
    MessagingGateway,
  ],
  exports: [MessagingService, ConversationAuthService, MessagingGateway],
})
export class MessagingModule {}
