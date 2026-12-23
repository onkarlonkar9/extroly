import { Injectable, Logger } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import type {
  ActivityTemplate,
  ActivityVibeTag,
  CreateActivityTemplateInput,
  UpdateActivityTemplateInput,
} from '@extroly/contracts';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { activityTemplates } from '../../infrastructure/database/schema/activities.schema';

type ActivityTemplateDbRow = typeof activityTemplates.$inferSelect;

@Injectable()
export class ActivityTemplatesService {
  private readonly logger = new Logger(ActivityTemplatesService.name);

  constructor(private readonly database: DatabaseService) {}

  async listTemplates(userId: string): Promise<ActivityTemplate[]> {
    const rows = await this.database.db
      .select()
      .from(activityTemplates)
      .where(eq(activityTemplates.userId, userId))
      .orderBy(desc(activityTemplates.updatedAt));

    return rows.map((row) => this.mapRow(row));
  }

  async getTemplate(userId: string, templateId: string): Promise<ActivityTemplate | null> {
    const row = await this.database.db
      .select()
      .from(activityTemplates)
      .where(eq(activityTemplates.id, templateId))
      .limit(1);

    if (!row[0] || row[0].userId !== userId) return null;

    return this.mapRow(row[0]);
  }

  async createTemplate(
    userId: string,
    input: CreateActivityTemplateInput,
  ): Promise<ActivityTemplate> {
    const now = new Date();
    const [row] = await this.database.db
      .insert(activityTemplates)
      .values({
        userId,
        title: input.title,
        description: input.description,
        categoryId: input.categoryId ?? null,
        neighborhoodId: input.neighborhoodId ?? null,
        venueName: input.venueName ?? null,
        venueAddress: input.venueAddress ?? null,
        lat: input.lat != null ? String(input.lat) : null,
        lng: input.lng != null ? String(input.lng) : null,
        meetingPointInstructions: input.meetingPointInstructions ?? null,
        startTimeOffsetMinutes: input.startTimeOffsetMinutes ?? null,
        durationMinutes: input.durationMinutes ?? null,
        maxParticipants: input.maxParticipants ?? null,
        skillLevel: input.skillLevel ?? null,
        costType: input.costType ?? null,
        costAmountInr: input.costAmountInr ?? null,
        costNote: input.costNote ?? null,
        joinRule: input.joinRule ?? null,
        isPublic: input.isPublic ?? true,
        vibeTags: (input.vibeTags ?? []) as ActivityVibeTag[],
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return this.mapRow(row as ActivityTemplateDbRow);
  }

  async updateTemplate(
    userId: string,
    templateId: string,
    input: UpdateActivityTemplateInput,
  ): Promise<ActivityTemplate> {
    const now = new Date();
    const [row] = await this.database.db
      .update(activityTemplates)
      .set({
        ...(input.title !== undefined && { title: input.title }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.categoryId !== undefined && { categoryId: input.categoryId }),
        ...(input.neighborhoodId !== undefined && { neighborhoodId: input.neighborhoodId }),
        ...(input.venueName !== undefined && { venueName: input.venueName }),
        ...(input.venueAddress !== undefined && { venueAddress: input.venueAddress }),
        ...(input.lat !== undefined && { lat: input.lat != null ? String(input.lat) : null }),
        ...(input.lng !== undefined && { lng: input.lng != null ? String(input.lng) : null }),
        ...(input.meetingPointInstructions !== undefined && {
          meetingPointInstructions: input.meetingPointInstructions,
        }),
        ...(input.startTimeOffsetMinutes !== undefined && {
          startTimeOffsetMinutes: input.startTimeOffsetMinutes,
        }),
        ...(input.durationMinutes !== undefined && { durationMinutes: input.durationMinutes }),
        ...(input.maxParticipants !== undefined && { maxParticipants: input.maxParticipants }),
        ...(input.skillLevel !== undefined && { skillLevel: input.skillLevel }),
        ...(input.costType !== undefined && { costType: input.costType }),
        ...(input.costAmountInr !== undefined && { costAmountInr: input.costAmountInr }),
        ...(input.costNote !== undefined && { costNote: input.costNote }),
        ...(input.joinRule !== undefined && { joinRule: input.joinRule }),
        ...(input.isPublic !== undefined && { isPublic: input.isPublic }),
        ...(input.vibeTags !== undefined && { vibeTags: input.vibeTags as ActivityVibeTag[] }),
        updatedAt: now,
      })
      .where(and(eq(activityTemplates.id, templateId), eq(activityTemplates.userId, userId)))
      .returning();

    if (!row) {
      throw new Error('Template not found or access denied');
    }

    return this.mapRow(row as ActivityTemplateDbRow);
  }

  async deleteTemplate(userId: string, templateId: string): Promise<{ deleted: true }> {
    const res = await this.database.db
      .delete(activityTemplates)
      .where(and(eq(activityTemplates.id, templateId), eq(activityTemplates.userId, userId)));

    if ((res.rowCount ?? 0) === 0) {
      throw new Error('Template not found or access denied');
    }

    return { deleted: true };
  }

  private mapRow(row: ActivityTemplateDbRow): ActivityTemplate {
    return {
      id: row.id,
      userId: row.userId,
      title: row.title,
      description: row.description,
      categoryId: row.categoryId,
      neighborhoodId: row.neighborhoodId,
      venueName: row.venueName,
      venueAddress: row.venueAddress,
      lat: row.lat != null ? Number(row.lat) : undefined,
      lng: row.lng != null ? Number(row.lng) : undefined,
      meetingPointInstructions: row.meetingPointInstructions,
      startTimeOffsetMinutes: row.startTimeOffsetMinutes as ActivityTemplate['startTimeOffsetMinutes'],
      durationMinutes: row.durationMinutes as ActivityTemplate['durationMinutes'],
      maxParticipants: row.maxParticipants as ActivityTemplate['maxParticipants'],
      skillLevel: row.skillLevel as ActivityTemplate['skillLevel'],
      costType: row.costType as ActivityTemplate['costType'],
      costAmountInr: row.costAmountInr as ActivityTemplate['costAmountInr'],
      costNote: row.costNote as ActivityTemplate['costNote'],
      joinRule: row.joinRule as ActivityTemplate['joinRule'],
      isPublic: row.isPublic,
      vibeTags: (row.vibeTags ?? []) as ActivityVibeTag[],
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
