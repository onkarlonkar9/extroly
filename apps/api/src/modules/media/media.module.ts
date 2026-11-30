import { Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { R2StorageAdapter } from './adapters/r2-storage.adapter';
import { STORAGE_ADAPTER } from './adapters/storage-adapter';

/** R2 presigned uploads, MIME/size checks, EXIF stripping (TRD §6.2 #12, TASK-009). */
@Module({
  controllers: [MediaController],
  providers: [
    MediaService,
    R2StorageAdapter,
    { provide: STORAGE_ADAPTER, useExisting: R2StorageAdapter },
  ],
  exports: [MediaService],
})
export class MediaModule {}
