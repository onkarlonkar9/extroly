import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UuidSchema } from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import {
  CreateConnectionRequestSchema,
  type CreateConnectionRequestInput,
} from './dto/create-connection-request.dto';
import {
  ConnectionRequestsQuerySchema,
  type ConnectionRequestsQuery,
} from './dto/connection-requests-query.dto';
import { ConnectionsQuerySchema, type ConnectionsQuery } from './dto/connections-query.dto';
import { ConnectionsService } from './connections.service';
import {
  ConnectionOwnerGuard,
  ConnectionRequestRecipientGuard,
  ConnectionRequestRequesterGuard,
} from './guards/connection-ownership.guard';

@Controller('connections')
export class ConnectionsController {
  constructor(private readonly connections: ConnectionsService) {}

  @Post('requests')
  @RateLimit({ scope: 'connections:request', limit: 20, windowSec: 24 * 60 * 60, by: 'user' })
  createRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Body({ schema: CreateConnectionRequestSchema }) input: CreateConnectionRequestInput,
  ) {
    return this.connections.createRequest(viewer.id, input);
  }

  @Get('requests')
  getRequests(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: ConnectionRequestsQuerySchema }) query: ConnectionRequestsQuery,
  ) {
    return this.connections.getRequests(viewer.id, query);
  }

  @Delete('requests/:requestId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ConnectionRequestRequesterGuard)
  withdrawRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('requestId', { schema: UuidSchema }) requestId: string,
  ) {
    return this.connections.withdrawRequest(viewer.id, requestId);
  }

  @Post('requests/:requestId/accept')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ConnectionRequestRecipientGuard)
  acceptRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('requestId', { schema: UuidSchema }) requestId: string,
  ) {
    return this.connections.acceptRequest(viewer.id, requestId);
  }

  @Post('requests/:requestId/decline')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ConnectionRequestRecipientGuard)
  declineRequest(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('requestId', { schema: UuidSchema }) requestId: string,
  ) {
    return this.connections.declineRequest(viewer.id, requestId);
  }

  @Get()
  getConnections(
    @CurrentUser() viewer: AuthenticatedUser,
    @Query({ schema: ConnectionsQuerySchema }) query: ConnectionsQuery,
  ) {
    return this.connections.getConnections(viewer.id, query);
  }

  @Delete(':connectionUserId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ConnectionOwnerGuard)
  removeConnection(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('connectionUserId', { schema: UuidSchema }) connectionUserId: string,
  ) {
    return this.connections.removeConnection(viewer.id, connectionUserId);
  }
}
