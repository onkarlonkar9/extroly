import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CreateGroupAnnouncementSchema,
  type CreateGroupAnnouncementInput,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ConversationMemberGuard } from './guards/conversation-member.guard';
import { ConversationsQuerySchema, type ConversationsQuery } from './dto/conversations-query.dto';
import { CreateDirectSchema, type CreateDirectInput } from './dto/create-direct.dto';
import { MessagesQuerySchema, type MessagesQuery } from './dto/messages-query.dto';
import { MuteConversationSchema, type MuteConversationInput } from './dto/mute-conversation.dto';
import { ReadConversationSchema, type ReadConversationInput } from './dto/read-conversation.dto';
import { SendMessageSchema, type SendMessageInput } from './dto/send-message.dto';
import { MessagingService } from './messaging.service';

@Controller('conversations')
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Post('direct')
  createDirect(
    @CurrentUser() viewer: AuthenticatedUser,
    @Body({ schema: CreateDirectSchema }) input: CreateDirectInput,
  ) {
    return this.messaging.createDirect(viewer.id, input.targetUserId);
  }

  @Get()
  getConversations(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: ConversationsQuerySchema }) query: ConversationsQuery,
  ) {
    return this.messaging.getConversations(viewer.id, query);
  }

  @Get(':id')
  getConversation(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
  ) {
    return this.messaging.getConversation(viewer.id, conversationId);
  }

  @Get(':id/messages')
  @UseGuards(ConversationMemberGuard)
  getMessages(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
    @Query({ schema: MessagesQuerySchema }) query: MessagesQuery,
  ) {
    return this.messaging.getMessages(viewer.id, conversationId, query);
  }

  @Get(':id/members')
  @UseGuards(ConversationMemberGuard)
  getMembers(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
  ) {
    return this.messaging.getMembers(viewer.id, conversationId);
  }

  @Get(':id/media')
  @UseGuards(ConversationMemberGuard)
  getSharedMedia(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
  ) {
    return this.messaging.getSharedMedia(viewer.id, conversationId);
  }

  @Post(':id/messages')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ConversationMemberGuard)
  sendMessage(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
    @Body({ schema: SendMessageSchema }) input: SendMessageInput,
  ) {
    return this.messaging.persistTextMessage(
      conversationId,
      viewer.id,
      input.body,
      input.clientMessageId,
      input.attachmentAssetId,
    );
  }

  @Post(':id/announcements')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ConversationMemberGuard)
  sendAnnouncement(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
    @Body({ schema: CreateGroupAnnouncementSchema }) input: CreateGroupAnnouncementInput,
  ) {
    return this.messaging.persistAnnouncement(conversationId, viewer.id, input.body);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ConversationMemberGuard)
  markRead(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
    @Body({ schema: ReadConversationSchema }) input: ReadConversationInput,
  ) {
    return this.messaging.markRead(viewer.id, conversationId, input);
  }

  @Patch(':id/mute')
  @UseGuards(ConversationMemberGuard)
  mute(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) conversationId: string,
    @Body({ schema: MuteConversationSchema }) input: MuteConversationInput,
  ) {
    return this.messaging.mute(viewer.id, conversationId, input.duration);
  }
}
