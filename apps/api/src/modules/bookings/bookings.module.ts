import { Module } from '@nestjs/common';
import {
  BookingsController,
  ExperiencesController,
  HostEarningsController,
} from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  controllers: [ExperiencesController, BookingsController, HostEarningsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
