import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ConfirmUploadSchema, type ConfirmUploadInput } from './dto/confirm-upload.dto';
import { PresignUploadSchema, type PresignUploadInput } from './dto/presign-upload.dto';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('presign')
  @HttpCode(HttpStatus.OK)
  presign(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: PresignUploadSchema }) input: PresignUploadInput,
  ) {
    return this.media.presignUpload(user.id, input);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: ConfirmUploadSchema }) input: ConfirmUploadInput,
  ) {
    return this.media.confirmUpload(user.id, input.assetId);
  }
}
