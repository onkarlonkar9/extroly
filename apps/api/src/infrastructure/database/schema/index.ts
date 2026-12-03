/**
 * Drizzle table definitions used for typed queries. The SQL files in apps/api/migrations are
 * the only source of DDL; test/integration/migrations.int-spec.ts fails if these drift.
 */
export * from './reference.schema';
export * from './identity.schema';
export * from './activities.schema';
export * from './social.schema';
export * from './safety.schema';
export * from './phase2_3.schema';
