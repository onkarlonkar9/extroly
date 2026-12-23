import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  CreateActivityTemplateSchema,
  UuidSchema,
  UpdateActivityTemplateSchema,
} from '@extroly/contracts';
import type {
  ActivityTemplate,
  CreateActivityTemplateInput,
  UpdateActivityTemplateInput,
} from '@extroly/contracts';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ActivityTemplatesService } from './activity-templates.service';

@Controller('activities/templates')
export class ActivityTemplatesController {
  constructor(private readonly templates: ActivityTemplatesService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  listTemplates(@CurrentUser() viewer: AuthenticatedUser): Promise<ActivityTemplate[]> {
    return this.templates.listTemplates(viewer.id);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  getTemplate(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) templateId: string,
  ): Promise<ActivityTemplate | null> {
    return this.templates.getTemplate(viewer.id, templateId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createTemplate(
    @CurrentUser() viewer: AuthenticatedUser,
    @Body({ schema: CreateActivityTemplateSchema }) input: CreateActivityTemplateInput,
  ): Promise<ActivityTemplate> {
    return this.templates.createTemplate(viewer.id, input);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  updateTemplate(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) templateId: string,
    @Body({ schema: UpdateActivityTemplateSchema }) input: UpdateActivityTemplateInput,
  ): Promise<ActivityTemplate> {
    return this.templates.updateTemplate(viewer.id, templateId, input);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  deleteTemplate(
    @CurrentUser() viewer: AuthenticatedUser,
    @Param('id', { schema: UuidSchema }) templateId: string,
  ): Promise<{ deleted: true }> {
    return this.templates.deleteTemplate(viewer.id, templateId);
  }
}
