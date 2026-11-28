import type { PuneZone } from '@extroly/contracts';
import {
  type AnyPgColumn,
  boolean,
  pgTable,
  smallint,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { geographyPointColumn } from '../spatial';

/** Batch 01 tables. DDL source of truth: migrations/0001_extensions_ref.sql. */

export const neighborhoods = pgTable('neighborhoods', {
  id: uuid('id').primaryKey().defaultRandom(),
  cityCode: varchar('city_code', { length: 24 }).notNull().default('pune'),
  name: varchar('name', { length: 64 }).notNull(),
  slug: varchar('slug', { length: 64 }).notNull(),
  zone: varchar('zone', { length: 32 }).$type<PuneZone>().notNull(),
  centroid: geographyPointColumn('centroid').notNull(),
  defaultZoom: smallint('default_zoom').notNull().default(14),
  sortOrder: smallint('sort_order').notNull().default(100),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const activityCategories = pgTable('activity_categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 40 }).notNull(),
  name: varchar('name', { length: 48 }).notNull(),
  iconName: varchar('icon_name', { length: 40 }).notNull(),
  colorToken: varchar('color_token', { length: 32 })
    .$type<'primary' | 'secondary' | 'primaryContainer'>()
    .notNull()
    .default('primary'),
  defaultCoverKey: varchar('default_cover_key', { length: 64 }).notNull(),
  sortOrder: smallint('sort_order').notNull().default(100),
  isActive: boolean('is_active').notNull().default(true),
});

export const interests = pgTable('interests', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 48 }).notNull(),
  name: varchar('name', { length: 48 }).notNull(),
  iconName: varchar('icon_name', { length: 40 }).notNull(),
  level: smallint('level').$type<1 | 2>().notNull().default(1),
  parentId: uuid('parent_id').references((): AnyPgColumn => interests.id),
  activityCategoryId: uuid('activity_category_id').references(() => activityCategories.id),
  sortOrder: smallint('sort_order').notNull().default(100),
  isActive: boolean('is_active').notNull().default(true),
});
