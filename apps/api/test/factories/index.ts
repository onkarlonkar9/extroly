/**
 * Test Data Factories
 * 
 * Factories provide a consistent way to create test data with sensible defaults
 * and the ability to override specific fields.
 * 
 * Usage:
 * 
 * ```typescript
 * // Create a user
 * const user = await UserFactory.create(db);
 * 
 * // Create a user with overrides
 * const admin = await UserFactory.create(db, { username: 'admin', email: 'admin@extroly.com' });
 * 
 * // Create an activity
 * const activity = await ActivityFactory.create(db, user.id);
 * 
 * // Create a free activity
 * const freeActivity = await ActivityFactory.createFree(db, user.id);
 * ```
 */

export { UserFactory } from './user.factory';
export { ActivityFactory } from './activity.factory';
