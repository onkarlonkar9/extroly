import { Module } from '@nestjs/common';
import { ConnectionsController } from './connections.controller';
import { ConnectionsReadService } from './connections-read.service';
import { ConnectionsService } from './connections.service';

/** Co-participant connection requests and connection list (TRD §6.2 #8, TASK-029). */
@Module({
  controllers: [ConnectionsController],
  providers: [ConnectionsService, ConnectionsReadService],
  exports: [ConnectionsReadService],
})
export class ConnectionsModule {}
