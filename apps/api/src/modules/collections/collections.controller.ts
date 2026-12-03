import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  CreateSavedCollectionSchema,
  type CreateSavedCollectionInput,
  UuidSchema,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CollectionsService } from './collections.service';

@Controller('collections')
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.collections.list(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: CreateSavedCollectionSchema }) input: CreateSavedCollectionInput,
  ) {
    return this.collections.create(user.id, input);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) collectionId: string,
  ) {
    return this.collections.deleteCollection(user.id, collectionId);
  }

  @Get(':id/activities')
  listItems(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) collectionId: string,
  ) {
    return this.collections.listItems(user.id, collectionId);
  }

  @Post(':id/activities/:activityId')
  @HttpCode(HttpStatus.OK)
  addItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) collectionId: string,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
  ) {
    return this.collections.addItem(user.id, collectionId, activityId);
  }

  @Delete(':id/activities/:activityId')
  @HttpCode(HttpStatus.OK)
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) collectionId: string,
    @Param('activityId', { schema: UuidSchema }) activityId: string,
  ) {
    return this.collections.removeItem(user.id, collectionId, activityId);
  }
}
