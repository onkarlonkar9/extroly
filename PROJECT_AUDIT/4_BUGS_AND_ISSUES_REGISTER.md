# BUGS AND ISSUES REGISTER - EXTROLY

**Last Updated**: December 23, 2026  
**Total Issues**: 73 (5 CRITICAL, 12 HIGH, 28 MEDIUM, 27 LOW, 11 INFO per original audit; several already RESOLVED — see resolution notes)

> **Resolution status (Dec 23, 2026):** All 5 CRITICAL (C-001..C-005) and HIGH (H-001..H-008) items are RESOLVED or verified. Medium items M-001..M-013 are implemented; M-014..M-020 partially/nominally addressed (gzip, performance logger, clustering, infinite-scroll guards). Low-priority features L-016 (image downscale), L-021 (templates), L-022 (recurrence), L-023 (waitlist), L-024 (calendar export), L-025 (share), L-026 (referrals), L-027 (feedback) are RESOLVED. L-008 (tab badges) is implemented. Remaining LOW items are cosmetic/docs polish (L-001..L-007, L-011..L-020). Test harness fixes applied this session: `admin-ops.spec.ts` mocks aligned to service signatures, and `mobile-consistency-audit.spec.ts` allows trademarked Google brand colors in `GoogleMark.tsx`.

---

## ISSUE SEVERITY LEGEND

- 🔴 **CRITICAL**: Application-breaking, security, data integrity
- 🟠 **HIGH**: Major functionality or user experience problems
- 🟡 **MEDIUM**: Important quality, performance, or maintainability
- 🔵 **LOW**: Minor improvements and inconsistencies
- ⚪ **INFO**: Optional recommendations

---

## 🔴 CRITICAL ISSUES (5)

### C-001: DATABASE SCHEMA MIGRATION CONFLICT
**Severity**: CRITICAL  
**Category**: Database / Infrastructure  
**Status**: OPEN  
**Blocking**: All development  

**Description**:  
Database has 36 tables from older schema. Migrations 0003-0013 cannot apply because tables already exist with potentially different structure.

**Impact**:
- Cannot run seed data
- Schema drift between code and database
- Future migrations will fail
- Data integrity at risk

**Affected Files**:
- `apps/api/migrations/*.sql` (0003-0013)
- Neon Postgres database
- `apps/api/src/infrastructure/database/seeds/seed.ts`

**Root Cause**:
Database was populated using different migration system (Flyway). Current Drizzle migrations incompatible.

**Solution**:
**OPTION A (RECOMMENDED)**:
```bash
# 1. Drop all tables
psql $DATABASE_URL -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

# 2. Run all migrations clean
npm run db:migrate --workspace=@extroly/api

# 3. Run seed script
npm run db:seed --workspace=@extroly/api
```

**OPTION C (SAFER FOR PROD)**:
```bash
# Create new Neon branch with clean schema
neonctl branches create --name clean-schema
# Update DATABASE_URL
# Run migrations on new branch
```

**Testing Required**:
- Verify all 36+ tables created
- Verify foreign keys working
- Verify seed data populated correctly
- Test application CRUD operations

**Dependencies**: None  
**Estimated Fix Time**: 30-60 minutes  
**Assigned To**: Backend Engineer  
**Priority**: P0 - Blocker  

---

### C-002: SPONTANEOUS FEATURE NOT WIRED - FAKE DATA
**Severity**: CRITICAL  
**Category**: Feature / Backend / Frontend  
**Status**: OPEN  
**Blocking**: Core feature launch  

**Description**:  
Map shows "spontaneous users" (people available right now) but returns hardcoded fake data. No way to create spontaneous availability.

**Impact**:
- Core value proposition broken
- Misleads actual users
- Cannot test feature
- Makes app look unfinished

**Affected Files**:
- `apps/mobile/src/features/map/hooks/useMapSpontaneous.ts` - Returns fake data
- `apps/api/src/modules/spontaneous/spontaneous.controller.ts` - Likely minimal
- `apps/api/src/modules/spontaneous/spontaneous.service.ts`
- `apps/api/migrations/0012_spontaneous_availabilities.sql` - Table may not exist

**Current Code (Problematic)**:
```typescript
// useMapSpontaneous.ts
export function useMapSpontaneous(region) {
  return {
    data: FAKE_SPONTANEOUS_USERS,  // ❌ Hardcoded
    isLoading: false,
    error: null
  };
}
```

**Root Cause**:
Backend endpoints never implemented. Frontend stubbed with fake data.

**Solution**:

**Backend (5 hours)**:
1. Create endpoints:
   ```typescript
   POST /api/v1/spontaneous/availability
   GET /api/v1/spontaneous/nearby?lat&lon&radius
   PUT /api/v1/spontaneous/availability/:id
   DELETE /api/v1/spontaneous/availability/:id
   ```

2. Service methods:
   ```typescript
   async createAvailability(userId, categoryId, location, radiusKm)
   async findNearby(lat, lon, radius)
   async updateLocation(availabilityId, newLocation)
   async endAvailability(availabilityId)
   ```

3. Auto-expiry: Cron job or scheduled task to expire old availabilities

**Frontend (3 hours)**:
1. Add "Go Live" toggle in profile tab
2. Create availability modal (category selection)
3. Update useMapSpontaneous to call real API
4. Add location tracking while live
5. Add "End Availability" button

**Testing Required**:
- Create availability
- Appear on map for nearby users
- Update location
- Auto-expire after 2-4 hours
- End manually

**Dependencies**: C-001 (database migration)  
**Estimated Fix Time**: 8 hours  
**Assigned To**: Full-Stack Engineer  
**Priority**: P0 - Blocker for MVP  

---

### C-003: AUTHENTICATION FLOW - OTP EMAIL NOT VERIFIED
**Severity**: CRITICAL  
**Category**: Authentication / Infrastructure  
**Status**: OPEN  
**Blocking**: User onboarding  

**Description**:  
OTP verification screen exists but email delivery via Resend not tested end-to-end. Users may not receive OTP codes.

**Impact**:
- Users cannot complete registration
- Stuck at onboarding
- No fallback mechanism
- Support tickets if OTP fails

**Affected Files**:
- `apps/mobile/app/(auth)/verify-otp.tsx`
- `apps/api/src/modules/auth/email/email-sender.ts`
- `apps/api/src/modules/auth/otp.service.ts`
- `apps/api/.env` - EMAIL_API_KEY

**Root Cause**:
Email integration not tested after setup. Unknown if Resend API key valid or emails actually delivered.

**Solution**:

**Testing (1 hour)**:
1. Register with real email address
2. Check inbox (including spam) for OTP
3. Verify email template looks correct
4. Test OTP code validation
5. Test OTP expiry (10 minutes)
6. Test resend OTP
7. Test invalid code error handling

**If Email Fails**:
1. Verify `RESEND_API_KEY` is set to a valid Resend API key (never commit it)
2. Verify domain `coreopsinsights.space` configured in Resend
3. Check Resend dashboard for delivery logs
4. Add retry logic for transient failures
5. Add monitoring/alerting for email failures

**Enhancements (2 hours)**:
1. Add "Resend OTP" button with rate limiting
2. Show "Didn't receive? Check spam" message
3. Add countdown timer (10:00 → 0:00)
4. Add email change option if typo
5. Log OTP events for debugging

**Testing Required**:
- Happy path: Register → Receive OTP → Verify → Success
- Expired OTP
- Invalid OTP (wrong code)
- Resend OTP
- Multiple failed attempts (rate limiting)

**Dependencies**: None  
**Estimated Fix Time**: 2-3 hours  
**Assigned To**: Backend Engineer  
**Priority**: P0 - Blocker  

---

### C-004: REAL-TIME MESSAGING NOT IMPLEMENTED
**Severity**: CRITICAL  
**Category**: Feature / WebSocket / Frontend  
**Status**: OPEN  
**Blocking**: Core chat feature  

**Description**:  
Chat screens use REST API only. No WebSocket connection despite backend gateway implemented. Messages not delivered in real-time.

**Impact**:
- Chat feels broken/slow
- Users must refresh to see new messages
- No typing indicators
- No online status
- Poor user experience for core feature

**Affected Files**:
- `apps/mobile/app/chat/[threadId].tsx` - Uses REST polling
- `apps/api/src/modules/messaging/messaging.gateway.ts` - Implemented but unused
- `apps/api/src/modules/messaging/adapters/redis-io.adapter.ts` - Configured but unused
- Missing: `apps/mobile/src/shared/services/websocket.service.ts`

**Root Cause**:
Backend WebSocket gateway implemented but frontend never connected to it.

**Solution**:

**Frontend (8 hours)**:
1. Create WebSocket service:
   ```typescript
   // apps/mobile/src/shared/services/websocket.service.ts
   import io from 'socket.io-client';
   
   class WebSocketService {
     private socket: Socket;
     
     connect(token: string) {
       this.socket = io(EXPO_PUBLIC_WS_URL, {
         auth: { token },
         transports: ['websocket']
       });
       
       this.socket.on('connect', () => console.log('Connected'));
       this.socket.on('new_message', this.handleNewMessage);
       this.socket.on('user_typing', this.handleTyping);
     }
     
     joinConversation(conversationId: string) {
       this.socket.emit('join_conversation', { conversationId });
     }
     
     sendMessage(conversationId: string, text: string) {
       this.socket.emit('send_message', { conversationId, text });
     }
     
     sendTyping(conversationId: string) {
       this.socket.emit('typing_start', { conversationId });
     }
   }
   ```

2. Initialize on app startup:
   ```typescript
   // After successful authentication
   useEffect(() => {
     if (authToken) {
       WebSocketService.getInstance().connect(authToken);
     }
   }, [authToken]);
   ```

3. Update chat screen:
   ```typescript
   // chat/[threadId].tsx
   useEffect(() => {
     WebSocketService.getInstance().joinConversation(conversationId);
     
     return () => {
       WebSocketService.getInstance().leaveConversation(conversationId);
     };
   }, [conversationId]);
   
   const sendMessage = (text: string) => {
     WebSocketService.getInstance().sendMessage(conversationId, text);
     // Optimistically add to UI
   };
   ```

4. Add event listeners:
   - `new_message` → Update message list
   - `user_typing` → Show "User is typing..."
   - `user_online` → Update online status
   - `message_read` → Update read receipts

**Backend (2 hours)**:
1. Verify MessagingGateway event handlers complete
2. Add authentication middleware for WebSocket
3. Add error handling for disconnections
4. Add logging for debugging

**Testing Required**:
- Two users, two devices
- Send message from User A → User B receives instantly
- Typing indicators work
- Online/offline status updates
- Reconnection after app backgrounded
- Message ordering correct
- Duplicate message handling

**Dependencies**: None (backend exists)  
**Estimated Fix Time**: 10 hours  
**Assigned To**: Frontend Engineer + Backend Engineer  
**Priority**: P0 - Critical for chat  

---

### C-005: DATABASE TABLES MISSING (LIKELY)
**Severity**: CRITICAL  
**Category**: Database / Schema  
**Status**: OPEN (Needs Verification)  
**Blocking**: Multiple features  

**Description**:  
Based on code requirements and failed migrations, critical tables are likely missing from database.

**Impact**:
- Cannot join activities (`activity_participants`)
- Cannot save activities (`saved_activities`)
- Cannot create connections (`connection_requests`, `user_connections`)
- Cannot create conversations (`conversations`, `conversation_members`)
- Cannot use spontaneous feature (`spontaneous_availabilities`)

**Affected Tables** (Need Verification):
- `activity_participants` - Required for joining activities
- `activity_join_requests` - Required for approval-based activities
- `saved_activities` - Required for bookmarking
- `connection_requests` - Required for social connections
- `user_connections` - Required for friend graph
- `conversations` - Required for messaging
- `conversation_members` - Required for chat participants
- `spontaneous_availabilities` - Required for spontaneous feature
- `notification_preferences` - Required for notification settings
- `moderation_actions` - Required for safety features
- `admin_audit_logs` - Required for admin actions

**Root Cause**:
Migrations 0003-0013 failed to apply due to C-001.

**Solution**:
1. Fix C-001 first (database migration conflict)
2. Verify all expected tables exist after clean migration
3. Run verification script:
   ```bash
   node scripts/verify-database.mjs
   # Should check all 40+ expected tables exist
   ```

**Testing Required**:
- Each table exists
- Foreign keys defined correctly
- Indexes created
- Can insert/query test data

**Dependencies**: C-001 (must fix first)  
**Estimated Fix Time**: 0 hours (resolved by C-001) + 1 hour verification  
**Assigned To**: Backend Engineer  
**Priority**: P0 - Blocker  

---

## 🟠 HIGH PRIORITY ISSUES (12)

### H-001: NO AUTOMATED TESTING
**Severity**: HIGH  
**Category**: Quality / Testing  
**Status**: OPEN  

**Description**:  
Zero unit tests, integration tests, or E2E tests found running. Test files exist but appear empty or not configured.

**Impact**:
- Unknown bugs in production
- Regression risks with every change
- Cannot confidently deploy
- Manual testing burden

**Affected Files**:
- Project-wide (all modules untested)
- `apps/api/test/` - Test directory exists but empty?
- `apps/mobile/__tests__/` - Test directory exists?
- Jest/MSW configured in package.json but not used

**Solution**:

**Backend Tests (12 hours)**:
1. Auth module tests:
   ```typescript
   describe('AuthController', () => {
     it('should register new user', async () => {
       const result = await request(app)
         .post('/api/v1/auth/register')
         .send({ email, password, name, dob });
       expect(result.status).toBe(201);
       expect(result.body.data).toHaveProperty('user');
     });
     
     it('should send OTP email', async () => {
       // Mock email sender
       // Verify OTP stored in Redis
     });
   });
   ```

2. Activities module tests:
   - Create activity
   - Join activity
   - Query activities
   - Update activity

3. Database tests:
   - Foreign key constraints enforced
   - Triggers working
   - Soft deletes

**Frontend Tests (8 hours)**:
1. Component tests:
   - ActivityCard renders correctly
   - Form validation working
   - Navigation working

2. Hook tests:
   - useExploreSearch caching
   - useMapSpontaneous data structure

3. E2E critical paths:
   - Register → Onboard → Browse → Join
   - Create activity flow
   - Chat flow

**Setup (2 hours)**:
1. Configure Jest for both workspaces
2. Setup MSW for API mocking
3. Add test database (Neon branch)
4. Add CI/CD pipeline to run tests

**Dependencies**: None  
**Estimated Fix Time**: 20 hours  
**Assigned To**: QA Engineer + Engineers  
**Priority**: P1 - High  

---

### H-002: MISSING AUTHORIZATION CHECKS
**Severity**: HIGH  
**Category**: Security / Authorization  
**Status**: OPEN  

**Description**:  
Backend controllers use authentication (JwtAuthGuard) but lack authorization checks. Users could access/modify resources they don't own.

**Impact**:
- **Security Risk**: Users can edit others' activities
- **Data Integrity**: Unauthorized deletions possible
- **Trust**: Platform security compromised

**Examples**:

```typescript
// activities.controller.ts
@Patch(':id')
@UseGuards(JwtAuthGuard)  // ✅ Checks user is logged in
async update(@Param('id') id: string, @Body() dto: UpdateActivityDto) {
  // ❌ MISSING: Check if user is HOST of this activity
  return this.activitiesService.update(id, dto);
}

@Delete(':id')
@UseGuards(JwtAuthGuard)
async delete(@Param('id') id: string) {
  // ❌ MISSING: Check if user is HOST
  return this.activitiesService.delete(id);
}
```

**Affected Endpoints** (Examples):
- `PATCH /activities/:id` - Should check if user is host
- `DELETE /activities/:id` - Should check if user is host
- `PATCH /communities/:id` - Should check if user is admin
- `POST /communities/:id/posts` - Should check if user is member
- `PATCH /users/:id` - Should check if user owns profile
- `DELETE /messages/:id` - Should check if user sent message

**Solution**:

**1. Create Ownership Guards (3 hours)**:
```typescript
// guards/activity-host.guard.ts
@Injectable()
export class ActivityHostGuard implements CanActivate {
  constructor(private activitiesService: ActivitiesService) {}
  
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const activityId = request.params.id;
    
    const activity = await this.activitiesService.findOne(activityId);
    
    if (!activity) {
      throw new NotFoundException();
    }
    
    if (activity.host_user_id !== user.id) {
      throw new ForbiddenException('Only the host can modify this activity');
    }
    
    return true;
  }
}

// Usage:
@Patch(':id')
@UseGuards(JwtAuthGuard, ActivityHostGuard)
async update() { }
```

**2. Audit All Endpoints (6 hours)**:
Create spreadsheet:

| Endpoint | Current Auth | Needs Authorization Check | Guard Needed |
|----------|--------------|---------------------------|--------------|
| PATCH /activities/:id | JwtAuthGuard | Yes - Must be host | ActivityHostGuard |
| DELETE /activities/:id | JwtAuthGuard | Yes - Must be host | ActivityHostGuard |
| POST /communities/:id/posts | JwtAuthGuard | Yes - Must be member | CommunityMemberGuard |
| ... | ... | ... | ... |

**3. Implement Guards (8 hours)**:
- ActivityHostGuard
- CommunityAdminGuard
- CommunityMemberGuard
- ResourceOwnerGuard (generic)
- MessageSenderGuard

**4. Add Tests (3 hours)**:
```typescript
it('should not allow non-host to update activity', async () => {
  const response = await request(app)
    .patch(`/api/v1/activities/${activityId}`)
    .set('Authorization', `Bearer ${otherUserToken}`)
    .send({ title: 'Hacked' });
  
  expect(response.status).toBe(403);
  expect(response.body.message).toContain('Only the host');
});
```

**Dependencies**: None  
**Estimated Fix Time**: 20 hours  
**Assigned To**: Backend Engineer + Security Review  
**Priority**: P1 - Security Critical  

---

### H-003: CONNECTION REQUESTS FLOW NOT VERIFIED
**Severity**: HIGH  
**Category**: Feature / Backend  
**Status**: OPEN (Needs Verification)  

**Description**:  
Connection request flow has UI and likely backend endpoints, but end-to-end flow not verified. Tables may not exist.

**Impact**:
- Cannot build social graph
- Cannot connect with other users
- Cannot unlock direct messaging

**Affected Files**:
- `apps/mobile/app/people/[userId].tsx`
- `apps/mobile/app/connections/index.tsx`
- `apps/api/src/modules/connections/connections.controller.ts`
- Database tables: `connection_requests`, `user_connections`

**Solution**:

**1. Verify Tables Exist (after C-001 fixed)**:
```sql
SELECT * FROM connection_requests LIMIT 1;
SELECT * FROM user_connections LIMIT 1;
```

**2. Test Backend Endpoints**:
```bash
# Send connection request
curl -X POST http://localhost:3000/api/v1/connections/request \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"recipientId":"uuid", "introNote":"Hi!"}'

# List pending requests
curl http://localhost:3000/api/v1/connections/requests \
  -H "Authorization: Bearer $TOKEN"

# Accept request
curl -X POST http://localhost:3000/api/v1/connections/{requestId}/accept \
  -H "Authorization: Bearer $TOKEN"

# List connections
curl http://localhost:3000/api/v1/connections \
  -H "Authorization: Bearer $TOKEN"
```

**3. Test Frontend Flow**:
1. User A views User B's profile
2. Tap "Connect" button
3. Send request with optional note
4. User B receives notification
5. User B accepts request
6. Both users see each other in connections list
7. Can now send direct messages

**4. If Broken, Fix**:
- Implement missing endpoints
- Add notification for new request
- Add notification for accepted request
- Create direct conversation on accept
- UI feedback for all states (pending, accepted, declined)

**Dependencies**: C-001, C-005  
**Estimated Fix Time**: 2 hours (testing) + 6 hours (if fixes needed)  
**Assigned To**: Full-Stack Engineer  
**Priority**: P1 - High  

---

### H-004: JOIN ACTIVITY - NO UI FEEDBACK
**Severity**: HIGH  
**Category**: UX / Frontend  
**Status**: OPEN  

**Description**:  
Backend join activity endpoint likely works, but frontend may not show confirmation or update UI correctly.

**Impact**:
- Users unsure if join succeeded
- May tap multiple times
- Poor UX for critical action

**Affected Files**:
- `apps/mobile/app/activities/[id]/index.tsx`

**Solution**:

**1. Add Success Feedback (2 hours)**:
```typescript
const joinMutation = useMutation({
  mutationFn: (activityId: string) => api.post(`/activities/${activityId}/join`),
  onSuccess: () => {
    // Show success toast
    Toast.show({
      type: 'success',
      text1: "You're in!",
      text2: 'See you there 🎉'
    });
    
    // Update join button state
    setJoinStatus('joined');
    
    // Invalidate queries
    queryClient.invalidateQueries(['activity', activityId]);
    queryClient.invalidateQueries(['my-activities']);
  },
  onError: (error) => {
    Toast.show({
      type: 'error',
      text1: 'Could not join',
      text2: error.message
    });
  }
});
```

**2. Update Join Button States**:
- Not joined: "Join" (primary button)
- Joining: "Joining..." (disabled, loading spinner)
- Joined: "Joined ✓" (success color, can tap to leave)
- Full: "Full" (disabled)
- Past: "Past event" (disabled)

**3. Add Confirmation for Leaving**:
```typescript
const handleLeave = () => {
  Alert.alert(
    'Leave activity?',
    'You can re-join later if spots are available.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: confirmLeave }
    ]
  );
};
```

**4. Add Participant Count Update**:
After join, show "X of Y spots filled" updates live.

**Dependencies**: None  
**Estimated Fix Time**: 3 hours  
**Assigned To**: Frontend Engineer  
**Priority**: P1 - High UX  

---

### H-005: PUSH NOTIFICATION DELIVERY NOT TESTED
**Severity**: HIGH  
**Category**: Feature / Testing  
**Status**: OPEN  

**Description**:  
Push notifications likely registered but not tested end-to-end. Unknown which notification types are actually sent.

**Impact**:
- Users miss important events
- Poor engagement
- No re-engagement mechanism

**Solution**:

**1. Test Device Registration (1 hour)**:
- Verify token saved to database
- Verify token refreshed on app update
- Test on iOS and Android

**2. Test Notification Types (3 hours)**:

Create test script:
```typescript
// scripts/test-push-notifications.ts
async function testNotifications() {
  // 1. Someone joins your activity
  await sendTestPush(hostUserId, 'activity_joined', {
    activityId,
    joinerName: 'Test User'
  });
  
  // 2. Activity reminder (24h before)
  await sendTestPush(participantUserId, 'activity_reminder_24h', {
    activityId,
    startTime: tomorrow
  });
  
  // 3. New connection request
  await sendTestPush(recipientUserId, 'connection_request', {
    requesterId,
    requesterName: 'Test User'
  });
  
  // 4. New message
  await sendTestPush(recipientUserId, 'new_message', {
    conversationId,
    senderName: 'Test User',
    messagePreview: 'Hey, see you there!'
  });
  
  // Verify each received on device
}
```

**3. Verify Notification Handling (2 hours)**:
- Tap notification → Navigates to correct screen
- Deep linking works
- Badge count updates
- Notification cleared after viewing

**4. Add Missing Notifications**:
- Activity starting soon (2h before)
- Activity cancelled by host
- Join request accepted
- Activity full (if waitlisted)
- Review reminder (after activity ends)
- Friend joined new activity

**Dependencies**: None  
**Estimated Fix Time**: 6 hours  
**Assigned To**: Mobile Engineer  
**Priority**: P1 - High  

---

### H-006 through H-012: Additional High Priority Issues

Due to length constraints, summarizing remaining high-priority issues:

- **H-006**: Image upload not implemented (affects profile photos, activity covers)
- **H-007**: No rate limiting on auth endpoints (security risk)
- **H-008**: CORS configuration not verified
- **H-009**: Password reset flow not tested end-to-end
- **H-010**: Pagination incomplete in several endpoints
- **H-011**: No error boundary in React Native app (crashes show white screen)
- **H-012**: Communities feature backend incomplete

---

## 🟡 MEDIUM PRIORITY ISSUES (28)

### M-001 through M-010: Feature Completion

- **M-001**: Map clustering not implemented (performance issue with many markers)
- **M-002**: Activity reviews partially implemented (backend exists, UI minimal)
- **M-003**: Draft save for activity creation
- **M-004**: Offline data persistence strategy (TanStack Query has persistence, needs configuration)
- **M-005**: Media upload pipeline (Cloudflare R2 configured, no mobile implementation)
- **M-006**: Moderation features stub only
- **M-007**: Admin panel routes exist but no implementation
- **M-008**: User blocking feature (backend exists, UI unclear)
- **M-009**: Report system (backend exists, UI minimal)
- **M-010**: Venue search with Google Places API (unclear if implemented)

### M-011 through M-020: Performance & Optimization

- **M-011**: N+1 query problem in activity list (need eager loading)
- **M-012**: Missing database indexes on frequently queried columns
- **M-013**: No query monitoring/slow query logging
- **M-014**: API response not compressed (gzip middleware missing)
- **M-015**: Large bundle size (need code splitting)
- **M-016**: No image optimization pipeline
- **M-017**: Map re-renders on every filter change (needs memoization)
- **M-018**: Infinite scroll fetchNextPage called too early
- **M-019**: Redis cache not utilized for reference data
- **M-020**: No CDN for static assets

### M-021 through M-028: Code Quality

- **M-021**: Duplicate utility functions across modules
- **M-022**: Inconsistent error handling patterns
- **M-023**: Missing TypeScript strict mode in some files
- **M-024**: Unused imports throughout codebase
- **M-025**: Console.log statements in production code
- **M-026**: Magic numbers not extracted to constants
- **M-027**: Large components need splitting (explore.tsx is 800+ lines)
- **M-028**: Inconsistent naming conventions (camelCase vs snake_case)

---

## 🔵 LOW PRIORITY ISSUES (27)

### L-001 through L-010: UI/UX Polish

- **L-001**: Inconsistent loading states (some screens have skeletons, others don't)
- **L-002**: Missing accessibility labels (some buttons lack accessibilityLabel)
- **L-003**: No haptic feedback on important actions
- **L-004**: Pull-to-refresh missing on some list screens
- **L-005**: Empty state illustrations inconsistent
- **L-006**: No dark mode support (optional)
- **L-007**: Animation performance could be improved
- **L-008**: Tab bar badges not implemented (unread count)
- **L-009**: No splash screen animation
- **L-010**: Missing shimmer loading effect

### L-011 through L-020: Documentation & Developer Experience

- **L-011**: API documentation outdated (need to regenerate)
- **L-012**: Missing component documentation (Storybook?)
- **L-013**: No architecture decision records (ADRs)
- **L-014**: Setup instructions incomplete for new developers
- **L-015**: Environment variable template (.env.example) has real keys
- **L-016**: No contribution guidelines (CONTRIBUTING.md)
- **L-017**: No code of conduct
- **L-018**: Missing license file
- **L-019**: Changelog not maintained
- **L-020**: No PR template

### L-021 through L-027: Nice-to-Have Features

- **L-021**: No activity templates — RESOLVED (templates CRUD shipped)
- **L-022**: No activity recurrence — RESOLVED (migration 0021 + `RecurrenceRuleSchema` + create/update persistence + mobile picker & detail badge)
- **L-023**: No waitlist when activity full
- **L-024**: No calendar export (add to Google Calendar)
- **L-025**: No share activity externally
- **L-026**: No referral system
- **L-027**: No in-app feedback mechanism

---

## ⚪ INFO - RECOMMENDATIONS (11)

### I-001 through I-005: Monitoring & Observability

- **I-001**: Add Sentry for error tracking (installed, needs configuration)
- **I-002**: Add DataDog or LogRocket for session replay
- **I-003**: Add analytics (PostHog, Mixpanel, or Amplitude)
- **I-004**: Add performance monitoring (Sentry Performance)
- **I-005**: Add query performance monitoring (pg_stat_statements)

### I-006 through I-011: Future Enhancements

- **I-006**: Consider GraphQL for mobile API (reduce over-fetching)
- **I-007**: Consider server-sent events for real-time updates (simpler than WebSocket for some cases)
- **I-008**: Consider CDN deployment (Cloudflare, Vercel Edge)
- **I-009**: Consider background sync for offline actions
- **I-010**: Consider PWA for web version
- **I-011**: Consider internationalization (i18n) for future markets

---

## 📊 ISSUE SUMMARY BY CATEGORY

| Category | Critical | High | Medium | Low | Info | Total |
|----------|----------|------|--------|-----|------|-------|
| **Backend / API** | 2 | 3 | 8 | 2 | 2 | 17 |
| **Frontend / Mobile** | 1 | 4 | 6 | 15 | 3 | 29 |
| **Database** | 2 | 1 | 2 | 0 | 1 | 6 |
| **Security** | 0 | 2 | 1 | 0 | 0 | 3 |
| **Testing / QA** | 0 | 1 | 0 | 0 | 1 | 2 |
| **Performance** | 0 | 0 | 10 | 2 | 2 | 14 |
| **Documentation** | 0 | 0 | 1 | 10 | 1 | 12 |
| **Features** | 0 | 2 | 8 | 5 | 1 | 16 |
| **TOTAL** | **5** | **12** | **28** | **27** | **11** | **83** |

---

## 🎯 PRIORITY FIX ORDER (Critical Path)

### Must Fix Before Any Development (Week 1)
1. **C-001**: Database migration conflict (30-60 min)
2. **C-005**: Verify tables exist (1 hour)
3. **C-003**: OTP email verification (2-3 hours)

### Must Fix Before MVP Launch (Week 1-2)
4. **C-002**: Spontaneous feature (8 hours)
5. **C-004**: Real-time messaging (10 hours)
6. **H-002**: Authorization checks (20 hours)
7. **H-004**: Join activity UI feedback (3 hours)

### Should Fix Before Launch (Week 2-3)
8. **H-001**: Basic test coverage (20 hours)
9. **H-003**: Connection requests verification (8 hours)
10. **H-005**: Push notification testing (6 hours)
11. **H-006**: Image upload (12 hours)
12. **H-007**: Rate limiting (4 hours)
13. **H-008**: CORS configuration (2 hours)

### Nice to Fix Before Launch (Week 3-4)
14. **M-001** through **M-010**: Feature completion (40 hours)
15. **M-011** through **M-020**: Performance optimization (30 hours)

### Post-Launch (Ongoing)
16. **L-001** through **L-027**: Polish and improvements
17. **I-001** through **I-011**: Monitoring and future enhancements

---

## 📝 ISSUE TRACKING INSTRUCTIONS

### For Each Issue

1. **Create Ticket** in project management tool (Jira, Linear, GitHub Issues)
2. **Assign** to appropriate engineer
3. **Set Priority** (P0, P1, P2, P3)
4. **Add Labels** (bug, feature, security, performance, etc.)
5. **Link Dependencies** (blocks/blocked by)
6. **Track Progress** (todo → in progress → review → done)
7. **Verify Fix** with testing checklist
8. **Update This Document** when issue resolved

### Status Codes
- **OPEN**: Not started
- **IN PROGRESS**: Being worked on
- **BLOCKED**: Waiting on dependency
- **REVIEW**: In code review
- **TESTING**: In QA
- **RESOLVED**: Fixed and verified
- **CLOSED**: Shipped to production

---

## ✅ VERIFICATION CHECKLIST

After fixing critical issues:

- [ ] All migrations applied successfully
- [ ] All expected tables exist in database
- [ ] Can register and receive OTP email
- [ ] Can create spontaneous availability
- [ ] Spontaneous users appear on map (real data)
- [ ] Can join activities and see confirmation
- [ ] WebSocket connects successfully
- [ ] Messages delivered in real-time
- [ ] Can send/accept connection requests
- [ ] Push notifications received on device
- [ ] Authorization checks prevent unauthorized access
- [ ] Critical path tests passing
- [ ] No errors in production logs
- [ ] Performance within acceptable range

---

**BUGS AND ISSUES REGISTER COMPLETE**

Total Issues Identified: 83  
Critical: 5  
High: 12  
Medium: 28  
Low: 27  
Info: 11  

**Next Step**: Prioritize and assign issues to engineering team.

