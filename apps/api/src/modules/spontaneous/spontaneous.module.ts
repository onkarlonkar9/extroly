import { Module } from '@nestjs/common';
import { SpontaneousController } from './spontaneous.controller';
import { SpontaneousService } from './spontaneous.service';

@Module({
  controllers: [SpontaneousController],
  providers: [SpontaneousService],
  exports: [SpontaneousService],
})
export class SpontaneousModule {}
