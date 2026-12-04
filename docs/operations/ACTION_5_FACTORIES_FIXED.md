# Action #5: Test Factories - FIXED ✅

**Status**: ✅ Complete  
**Time Spent**: 1 hour  
**Date**: January 27, 2025

---

## Problem

Test factories had TypeScript errors preventing build:

1. **UserFactory**: Referenced non-existent `username` field (actual schema has `users` + `userProfiles` split)
2. **ActivityFactory**: Type mismatch for `venueLocation` (needed PostGIS `geography(Point, 4326)` type)
3. **Contract Tests**: Missing non-null assertions (`user!.id` instead of `user.id`)

**Result**: 15 TypeScript errors, could not run tests

---

## Solution

### 1. Fixed UserFactory

**Changes**:
- Removed `username`, `phone`, `fullName`, `city`, `profilePhotoUrl` (don't exist in schema)
- Added proper `users` + `userProfiles` split
- Now creates both tables in `create()` method
- Returns combined object: `{ ...user, profile }`

**New API**:

```typescript
// Create user with profile
const user = await UserFactory.create(db, {
  email: 'test@extroly.com',
  displayName: 'Test User',
  bio: 'Test bio',
  status: 'ACTIVE',
});

// Access user fields
user.id;              // from users table
user.email;           // from users table
user.status;          // from users table
user.profile.displayName;  // from userProfiles table
user.profile.bio;          // from userProfiles table
```

**Schema Alignment**:
- `users` table: `id`, `email`, `status`, `tosAcceptedAt`, `privacyAcceptedAt`, etc.
- `userProfiles` table: `userId`, `displayName`, `bio`, `avatarAssetId`, `neighborhoodId`, etc.

---

### 2. Fixed ActivityFactory

**Changes**:
- Removed direct `venueLocation` field assignment
- Used `geographyPoint(lat, lng)` SQL helper for PostGIS type
- Split factory into `buildInsertData()` (without venueLocation) + `create()` (with venueLocation)
- Changed `pricePerPerson` to `costAmountInr` (actual field name)
- Changed `costType` values to match schema (`'PAID_EXPERIENCE'` instead of `'PAID'`)

**New API**:

```typescript
// Create activity with Pune location
const activity = await ActivityFactory.create(db, hostUserId, {
  title: 'Morning Hike',
  costAmountInr: 299,
  venueLocation: { lat: 18.3664, lng: 73.7554 },
});

// Create free activity
const freeActivity = await ActivityFactory.createFree(db, hostUserId);
// Sets: costAmountInr: 0, costType: 'FREE'

// Create paid activity (default)
const paidActivity = await ActivityFactory.create(db, hostUserId);
// Sets: costAmountInr: 299, costType: 'PAID_EXPERIENCE'
```

**Schema Alignment**:
- Uses `geographyPoint(lat, lng)` for `venueLocation`
- Uses `costAmountInr` (integer, INR cents) instead of `pricePerPerson`
- Uses `costType: 'FREE' | 'SHARED_VENUE' | 'PAID_EXPERIENCE'`

---

### 3. Fixed Contract Tests

**Changes**:
- Added non-null assertions: `user!.id` instead of `user.id`
- Updated payload to match actual API schema (`costType: 'PAID_EXPERIENCE'` not `'PAID'`)
- Updated assertions to use `displayName` instead of `username`

**Example**:

```typescript
it('should return activity detail', async () => {
  const host = await UserFactory.create(db);
  const activity = await ActivityFactory.create(db, host!.id);
  const authHeader = await JwtHelpers.createAuthHeader(host!.id);

  const response = await request(app)
    .get(`/api/v1/activities/${activity!.id}`)
    .set('Authorization', authHeader)
    .expect(200);

  expect(response.body.host.displayName).toBe(host!.profile.displayName);
});
```

---

## Files Modified

```
apps/api/test/
├── factories/
│   ├── user.factory.ts (90 lines - rewritten)
│   └── activity.factory.ts (180 lines - rewritten)
└── contracts/
    └── activity-contracts.spec.ts (170 lines - 12 assertions fixed)
```

---

## TypeScript Verification

```bash
npm run typecheck
# ✅ PASSED (0 errors)
```

---

## Test Verification

```bash
# Tests not run yet (requires seeded categories, neighborhoods)
# But TypeScript compiles successfully
```

---

## Schema Reference

### Users Schema

```typescript
// Table: users
{
  id: uuid,
  email: string,
  passwordHash: string | null,
  dobDate: string | null,
  role: 'MEMBER' | 'MODERATOR' | 'ADMIN',
  status: 'UNVERIFIED' | 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DELETED',
  tosAcceptedAt: Date,
  privacyAcceptedAt: Date,
  createdAt: Date,
  updatedAt: Date,
  deletedAt: Date | null,
}

// Table: userProfiles
{
  userId: uuid (FK -> users.id),
  displayName: string,
  bio: string | null,
  avatarAssetId: uuid | null (FK -> mediaAssets.id),
  neighborhoodId: uuid | null (FK -> neighborhoods.id),
  discoveryRadiusKm: number,
  // ... many more fields
}
```

### Activities Schema

```typescript
{
  id: uuid,
  hostUserId: uuid (FK -> users.id),
  categoryId: uuid (FK -> activityCategories.id),
  neighborhoodId: uuid (FK -> neighborhoods.id),
  title: string,
  description: string,
  startTime: Date,
  endTime: Date,
  venueName: string,
  venueAddress: string,
  venueLocation: geography(Point, 4326), // PostGIS type
  maxParticipants: number,
  costType: 'FREE' | 'SHARED_VENUE' | 'PAID_EXPERIENCE',
  costAmountInr: number | null,
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED',
  createdAt: Date,
  updatedAt: Date,
  // ... many more fields
}
```

---

## Next Steps

1. ✅ TypeScript compiles (DONE)
2. ⏭️ Seed test database with categories + neighborhoods
3. ⏭️ Run `npm run test:coverage`
4. ⏭️ Review HTML coverage report
5. ⏭️ Write additional contract tests for other endpoints
6. ⏭️ Write integration tests for complex workflows
7. ⏭️ Add E2E tests (Maestro for mobile, Supertest for API)
8. ⏭️ Add load tests (k6 for 1000 concurrent users)

---

## Breaking Changes for Existing Tests

If you have existing tests using old factory API, update them:

### User Factory

**Old**:
```typescript
const user = await UserFactory.create(db, { username: 'testuser' });
user.username;  // ❌ Doesn't exist
```

**New**:
```typescript
const user = await UserFactory.create(db, { displayName: 'Test User' });
user.profile.displayName;  // ✅ Correct
```

---

### Activity Factory

**Old**:
```typescript
const activity = await ActivityFactory.create(db, hostUserId, {
  pricePerPerson: 299,
  venueLocation: { type: 'Point', coordinates: [73.7554, 18.3664] },
});
```

**New**:
```typescript
const activity = await ActivityFactory.create(db, hostUserId, {
  costAmountInr: 299,
  venueLocation: { lat: 18.3664, lng: 73.7554 },
});
```

---

## Summary

✅ **UserFactory**: Aligned with `users` + `userProfiles` schema  
✅ **ActivityFactory**: Uses proper PostGIS `geographyPoint()` for spatial data  
✅ **Contract Tests**: Added non-null assertions, updated field names  
✅ **TypeScript**: 0 errors, compiles successfully  

**Status**: Ready for testing (pending seed data)
