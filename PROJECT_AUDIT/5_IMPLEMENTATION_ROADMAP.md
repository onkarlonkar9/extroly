# IMPLEMENTATION ROADMAP - EXTROLY

**Project Health Score**: 62/100  
**Estimated Time to Production**: 4-5 weeks (with team) or 8-10 weeks (solo)  
**Last Updated**: December 5, 2026

---

## ROADMAP OVERVIEW

This roadmap prioritizes fixes and features to bring EXTROLY from **62/100 to 85+/100** (production-ready).

### Success Criteria for Production Launch
- ✅ All critical bugs fixed (C-001 through C-005)
- ✅ Core features functional (spontaneous, messaging, connections)
- ✅ Authentication flow verified end-to-end
- ✅ Security audit complete (authorization, rate limiting)
- ✅ Basic test coverage (> 60% for critical paths)
- ✅ Performance optimized (API < 200ms, no N+1 queries)
- ✅ Beta tested with 20+ real users

---

## PHASE 1: CRITICAL FIXES (BLOCKERS)
**Timeline**: Week 1 (Days 1-5)  
**Team**: 1 Backend Engineer, 1 Mobile Engineer  
**Goal**: Remove all blockers for development and testing

### Day 1: Database Foundation
**Duration**: 4 hours  
**Engineer**: Backend  
**Priority**: P0 - BLOCKER

#### Tasks

**1.1 Fix Database Migration Conflict (C-001)**
- [ ] Backup current database (if any prod data valuable)
- [ ] Choose migration strategy (Option A: Clean slate recommended)
- [ ] Execute database reset:
  ```sql
  DROP SCHEMA public CASCADE;
  CREATE SCHEMA public;
  GRANT ALL ON SCHEMA public TO neondb_owner;
  ```
- [ ] Run all migrations clean:
  ```bash
  npm run db:migrate --workspace=@extroly/api
  ```
- [ ] Verify all 40+ tables created
- [ ] Run seed script:
  ```bash
  npm run db:seed --workspace=@extroly/api
  ```

**Verification**:
- [ ] All 13 migrations applied successfully
- [ ] `schema_migrations` table has 13 rows
- [ ] Can query all expected tables
- [ ] Foreign keys enforced
- [ ] Seed data populated (activities, users, communities)

**Files Modified**:
- None (database only)

**Estimated**: 1 hour

---

**1.2 Verify Critical Tables Exist (C-005)**
- [ ] Create verification script: `scripts/verify-database.mjs`
- [ ] Check all critical tables:
  - users, user_profiles, user_sessions
  - activities, activity_participants, activity_join_requests
  - communities, community_members
  - conversations, conversation_members, messages
  - connection_requests, user_connections
  - spontaneous_availabilities
  - notifications, user_device_tokens
  - saved_activities
- [ ] Verify foreign keys defined
- [ ] Verify indexes created
- [ ] Test insert/query on each table

**Verification**:
- [ ] All tables exist
- [ ] Can INSERT test record
- [ ] Foreign keys work (try inserting invalid FK)
- [ ] Indexes present (check pg_indexes)

**Files Created**:
- `scripts/verify-database.mjs`

**Estimated**: 1 hour

---

**1.3 Document Database Schema**
- [ ] Generate ERD diagram (Mermaid or dbdiagram.io)
- [ ] Update `DATABASE_AUDIT.md` with actual schema
- [ ] Document all tables, columns, relationships
- [ ] Add to `README.md`

**Files Modified**:
- `PROJECT_AUDIT/2_DATABASE_AUDIT.md`
- `docs/database-schema.md` (new)
- `README.md`

**Estimated**: 2 hours

---

### Day 2: Authentication Verification
**Duration**: 3 hours  
**Engineer**: Backend + Mobile  
**Priority**: P0 - BLOCKER

#### Tasks

**1.4 Verify OTP Email Delivery (C-003)**
- [ ] Test registration with real email
- [ ] Verify OTP received in inbox (check spam)
- [ ] Verify email template renders correctly
- [ ] Test OTP validation (valid code)
- [ ] Test expired OTP (wait 10 minutes or mock time)
- [ ] Test invalid OTP (wrong code)
- [ ] Check Resend dashboard for delivery logs

**If Email Fails**:
- [ ] Verify Resend API key valid
- [ ] Check domain `coreopsinsights.space` configured
- [ ] Add retry logic for transient failures
- [ ] Add monitoring for email failures

**Verification**:
- [ ] OTP email received within 30 seconds
- [ ] Email looks professional (not spam-like)
- [ ] Valid OTP code grants access
- [ ] Expired OTP rejected
- [ ] Invalid OTP shows error

**Files Modified**:
- `apps/api/src/modules/auth/email/email-sender.ts` (if fixes needed)
- `apps/api/src/modules/auth/otp.service.ts` (if fixes needed)

**Estimated**: 2 hours

---

**1.5 Add Resend OTP Button**
- [ ] Add "Resend OTP" button to verify-otp screen
- [ ] Implement rate limiting (1 request per 60 seconds)
- [ ] Show countdown timer (60 → 0)
- [ ] Show success message on resend
- [ ] Log resend events for debugging

**Verification**:
- [ ] Can resend OTP after 60 seconds
- [ ] Cannot spam resend button
- [ ] New OTP received and works
- [ ] Old OTP invalidated

**Files Modified**:
- `apps/mobile/app/(auth)/verify-otp.tsx`
- `apps/api/src/modules/auth/auth.controller.ts` (add POST /auth/resend-otp endpoint)

**Estimated**: 1 hour

---

### Day 3-4: Core Feature Implementation
**Duration**: 16 hours  
**Engineers**: Backend (8h) + Mobile (8h)  
**Priority**: P0 - BLOCKER

#### Tasks

**1.6 Implement Spontaneous Feature Backend (C-002)**
**Duration**: 5 hours  
**Engineer**: Backend

- [ ] Create endpoints:
  - POST `/api/v1/spontaneous/availability`
  - GET `/api/v1/spontaneous/nearby?lat&lon&radius`
  - PUT `/api/v1/spontaneous/availability/:id`
  - DELETE `/api/v1/spontaneous/availability/:id`

- [ ] Implement service methods:
  ```typescript
  async createAvailability(userId, dto: CreateAvailabilityDto) {
    // Insert into spontaneous_availabilities
    // Set available_until to 2-4 hours from now
    // Return availability record
  }
  
  async findNearby(lat, lon, radiusKm) {
    // Query with PostGIS ST_DWithin
    // Join with user_profiles for name, photo
    // Filter by status = 'ACTIVE' and available_until > NOW()
    // Return nearby users
  }
  
  async updateLocation(availabilityId, newLocation) {
    // Update location field
  }
  
  async endAvailability(availabilityId, userId) {
    // Verify ownership
    // Set status = 'ENDED'
  }
  ```

- [ ] Add DTOs:
  ```typescript
  class CreateAvailabilityDto {
    categoryId: string;
    location: { lat: number; lon: number };
    radiusKm: number;
  }
  ```

- [ ] Add authorization checks (user can only end their own availability)

- [ ] Add scheduled task to auto-expire old availabilities:
  ```typescript
  @Cron('*/5 * * * *') // Every 5 minutes
  async expireOldAvailabilities() {
    await db.update(spontaneous_availabilities)
      .set({ status: 'EXPIRED' })
      .where(and(
        eq(status, 'ACTIVE'),
        lt(available_until, new Date())
      ));
  }
  ```

**Verification**:
- [ ] Can create availability (returns 201)
- [ ] Appears in nearby query within radius
- [ ] Cannot see availabilities outside radius
- [ ] Can update location
- [ ] Can end availability manually
- [ ] Auto-expires after available_until time
- [ ] Authorization prevents ending others' availability

**Files Modified**:
- `apps/api/src/modules/spontaneous/spontaneous.controller.ts`
- `apps/api/src/modules/spontaneous/spontaneous.service.ts`
- `apps/api/src/modules/spontaneous/dto/` (new)
- `apps/api/src/modules/spontaneous/spontaneous.module.ts`

**Estimated**: 5 hours

---

**1.7 Implement Spontaneous Feature Frontend (C-002)**
**Duration**: 3 hours  
**Engineer**: Mobile

- [ ] Create "Go Live" button in profile tab
- [ ] Create availability modal:
  - Category selection (sports, cafes, outdoors, wellness)
  - Radius selection (2km, 5km, 10km)
  - Confirm current location
  - Submit button

- [ ] Update `useMapSpontaneous` hook to call real API:
  ```typescript
  export function useMapSpontaneous(region: MapRegion) {
    return useQuery({
      queryKey: ['spontaneous', 'nearby', region],
      queryFn: async () => {
        const response = await api.get('/spontaneous/nearby', {
          params: {
            lat: region.latitude,
            lon: region.longitude,
            radius: calculateRadiusKm(region)
          }
        });
        return response.data;
      },
      enabled: !!region,
      refetchInterval: 30000, // Refresh every 30s
    });
  }
  ```

- [ ] Add location tracking while live:
  ```typescript
  useEffect(() => {
    if (isLive) {
      const locationSubscription = Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced },
        (location) => {
          updateLocationMutation.mutate({
            availabilityId,
            location: {
              lat: location.coords.latitude,
              lon: location.coords.longitude
            }
          });
        }
      );
      
      return () => locationSubscription.remove();
    }
  }, [isLive]);
  ```

- [ ] Add "End Availability" button (shows when live)
- [ ] Add badge/indicator showing "Live now" on profile

**Verification**:
- [ ] Can tap "Go Live" and create availability
- [ ] Appears on map for other users
- [ ] Location updates as user moves
- [ ] Can end availability manually
- [ ] Badge shows on profile when live
- [ ] No longer appears after ending

**Files Modified**:
- `apps/mobile/app/(tabs)/profile.tsx` - Add "Go Live" button
- `apps/mobile/src/features/map/hooks/useMapSpontaneous.ts` - Remove fake data, call API
- `apps/mobile/src/features/spontaneous/` - New feature module
- `apps/mobile/src/features/spontaneous/components/CreateAvailabilityModal.tsx` - New
- `apps/mobile/src/features/spontaneous/hooks/useCreateAvailability.ts` - New
- `apps/mobile/src/features/spontaneous/hooks/useEndAvailability.ts` - New

**Estimated**: 3 hours

---

### Day 5: Real-Time Messaging Setup
**Duration**: 10 hours  
**Engineers**: Mobile (6h) + Backend (4h)  
**Priority**: P0 - CRITICAL

#### Tasks

**1.8 Implement WebSocket Service (C-004)**
**Duration**: 6 hours  
**Engineer**: Mobile

- [ ] Create WebSocket service:
  ```typescript
  // apps/mobile/src/shared/services/websocket.service.ts
  import io, { Socket } from 'socket.io-client';
  import { EXPO_PUBLIC_WS_URL } from '@env';
  
  class WebSocketService {
    private static instance: WebSocketService;
    private socket: Socket | null = null;
    private listeners: Map<string, Set<Function>> = new Map();
    
    static getInstance(): WebSocketService {
      if (!WebSocketService.instance) {
        WebSocketService.instance = new WebSocketService();
      }
      return WebSocketService.instance;
    }
    
    connect(token: string) {
      if (this.socket?.connected) return;
      
      this.socket = io(EXPO_PUBLIC_WS_URL, {
        auth: { token },
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5
      });
      
      this.socket.on('connect', () => {
        console.log('[WS] Connected');
      });
      
      this.socket.on('disconnect', () => {
        console.log('[WS] Disconnected');
      });
      
      this.socket.on('new_message', (data) => {
        this.emit('new_message', data);
      });
      
      this.socket.on('user_typing', (data) => {
        this.emit('user_typing', data);
      });
    }
    
    disconnect() {
      this.socket?.disconnect();
      this.socket = null;
    }
    
    joinConversation(conversationId: string) {
      this.socket?.emit('join_conversation', { conversationId });
    }
    
    leaveConversation(conversationId: string) {
      this.socket?.emit('leave_conversation', { conversationId });
    }
    
    sendMessage(conversationId: string, text: string) {
      this.socket?.emit('send_message', { conversationId, text });
    }
    
    sendTyping(conversationId: string) {
      this.socket?.emit('typing_start', { conversationId });
    }
    
    on(event: string, callback: Function) {
      if (!this.listeners.has(event)) {
        this.listeners.set(event, new Set());
      }
      this.listeners.get(event)!.add(callback);
    }
    
    off(event: string, callback: Function) {
      this.listeners.get(event)?.delete(callback);
    }
    
    private emit(event: string, data: any) {
      this.listeners.get(event)?.forEach(callback => callback(data));
    }
  }
  
  export default WebSocketService;
  ```

- [ ] Initialize on app startup:
  ```typescript
  // App.tsx or root layout
  useEffect(() => {
    if (authToken) {
      WebSocketService.getInstance().connect(authToken);
    }
    
    return () => {
      WebSocketService.getInstance().disconnect();
    };
  }, [authToken]);
  ```

- [ ] Update chat screen to use WebSocket:
  ```typescript
  // apps/mobile/app/chat/[threadId].tsx
  
  const ws = WebSocketService.getInstance();
  
  useEffect(() => {
    ws.joinConversation(conversationId);
    
    const handleNewMessage = (data: any) => {
      if (data.conversationId === conversationId) {
        queryClient.setQueryData(['messages', conversationId], (old: any) => {
          return {
            ...old,
            pages: old.pages.map((page: any, index: number) => 
              index === 0 
                ? { ...page, items: [data.message, ...page.items] }
                : page
            )
          };
        });
      }
    };
    
    ws.on('new_message', handleNewMessage);
    
    return () => {
      ws.off('new_message', handleNewMessage);
      ws.leaveConversation(conversationId);
    };
  }, [conversationId]);
  
  const sendMessage = (text: string) => {
    ws.sendMessage(conversationId, text);
    // Optimistically add to UI
  };
  
  const handleTyping = debounce(() => {
    ws.sendTyping(conversationId);
  }, 300);
  ```

- [ ] Add typing indicators:
  ```typescript
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  
  useEffect(() => {
    const handleTyping = (data: any) => {
      if (data.conversationId === conversationId) {
        setTypingUsers(prev => [...prev, data.userName]);
        setTimeout(() => {
          setTypingUsers(prev => prev.filter(name => name !== data.userName));
        }, 3000);
      }
    };
    
    ws.on('user_typing', handleTyping);
    return () => ws.off('user_typing', handleTyping);
  }, [conversationId]);
  ```

**Verification**:
- [ ] WebSocket connects on app startup
- [ ] Can join conversation room
- [ ] Send message via WebSocket (not REST)
- [ ] Receive message in real-time (other device)
- [ ] Typing indicators work
- [ ] Reconnects after disconnect
- [ ] No duplicate messages

**Files Created**:
- `apps/mobile/src/shared/services/websocket.service.ts`
- `apps/mobile/src/shared/hooks/useWebSocket.ts`

**Files Modified**:
- `apps/mobile/app/_layout.tsx` - Initialize WebSocket
- `apps/mobile/app/chat/[threadId].tsx` - Use WebSocket instead of REST

**Estimated**: 6 hours

---

**1.9 Verify Backend WebSocket Gateway (C-004)**
**Duration**: 4 hours  
**Engineer**: Backend

- [ ] Review MessagingGateway implementation
- [ ] Add authentication middleware:
  ```typescript
  @WebSocketGateway({ cors: true, namespace: '/realtime' })
  export class MessagingGateway {
    @UseGuards(WsJwtGuard)
    @SubscribeMessage('join_conversation')
    async handleJoinConversation(
      @ConnectedSocket() client: Socket,
      @MessageBody() data: { conversationId: string }
    ) {
      // Verify user is member of conversation
      const isMember = await this.messagingService.isConversationMember(
        client.data.userId,
        data.conversationId
      );
      
      if (!isMember) {
        throw new WsException('Unauthorized');
      }
      
      await client.join(data.conversationId);
      console.log(`User ${client.data.userId} joined conversation ${data.conversationId}`);
    }
    
    @SubscribeMessage('send_message')
    async handleSendMessage(
      @ConnectedSocket() client: Socket,
      @MessageBody() data: { conversationId: string; text: string }
    ) {
      // Save message to database
      const message = await this.messagingService.createMessage({
        conversationId: data.conversationId,
        senderId: client.data.userId,
        text: data.text
      });
      
      // Broadcast to conversation room
      this.server.to(data.conversationId).emit('new_message', {
        conversationId: data.conversationId,
        message
      });
    }
    
    @SubscribeMessage('typing_start')
    async handleTypingStart(
      @ConnectedSocket() client: Socket,
      @MessageBody() data: { conversationId: string }
    ) {
      // Broadcast to room (except sender)
      client.to(data.conversationId).emit('user_typing', {
        conversationId: data.conversationId,
        userId: client.data.userId,
        userName: client.data.userName
      });
    }
  }
  ```

- [ ] Add WsJwtGuard for WebSocket authentication
- [ ] Add error handling for disconnections
- [ ] Add logging for debugging
- [ ] Test with two clients (Postman or ws client)

**Verification**:
- [ ] Can authenticate WebSocket connection with JWT
- [ ] Can join conversation room
- [ ] Send message broadcasts to room
- [ ] Typing indicator broadcasts correctly
- [ ] Unauthorized users cannot join rooms
- [ ] Disconnections handled gracefully

**Files Modified**:
- `apps/api/src/modules/messaging/messaging.gateway.ts`
- `apps/api/src/modules/messaging/guards/ws-jwt.guard.ts` - New

**Estimated**: 4 hours

---

### PHASE 1 DELIVERABLES

**By End of Week 1**:
- ✅ Database migrations fixed and applied
- ✅ All critical tables exist and verified
- ✅ Authentication flow tested end-to-end (OTP working)
- ✅ Spontaneous feature fully functional (backend + frontend)
- ✅ Real-time messaging implemented (WebSocket working)

**Blockers Removed**: 5 critical issues resolved

**Testing Checklist**:
- [ ] Can register and receive OTP
- [ ] Can create spontaneous availability
- [ ] Spontaneous users appear on map (real data, not fake)
- [ ] Can send messages in real-time (two devices)
- [ ] Typing indicators work
- [ ] Database has all expected tables
- [ ] No critical errors in logs

---

## PHASE 2: HIGH-PRIORITY FEATURES & SECURITY
**Timeline**: Week 2 (Days 6-12)  
**Team**: 2 Backend Engineers, 1 Mobile Engineer, 1 QA Engineer  
**Goal**: Complete core features and security audit

### Day 6-7: Authorization & Security
**Duration**: 20 hours  
**Engineers**: Backend (16h) + Security Review (4h)  
**Priority**: P1 - SECURITY CRITICAL

#### Tasks

**2.1 Implement Authorization Guards (H-002)**
- [ ] Create ownership guards (see H-002 in bugs register)
- [ ] Audit all endpoints for authorization needs
- [ ] Implement ActivityHostGuard
- [ ] Implement CommunityAdminGuard
- [ ] Implement ResourceOwnerGuard
- [ ] Add guards to all mutation endpoints
- [ ] Write tests for authorization (unauthorized should get 403)

**Verification**:
- [ ] Non-host cannot edit activity
- [ ] Non-admin cannot modify community
- [ ] User cannot edit another's profile
- [ ] User cannot delete others' messages
- [ ] All tests passing

**Estimated**: 16 hours

---

**2.2 Add Rate Limiting (H-007)**
- [ ] Install @nestjs/throttler
- [ ] Configure rate limits:
  - Auth endpoints: 5 requests/15min per IP
  - API endpoints: 100 requests/15min per user
  - WebSocket events: 60 messages/min per conversation
- [ ] Add custom rate limit decorators
- [ ] Test rate limiting enforcement

**Verification**:
- [ ] Excessive login attempts blocked
- [ ] API requests rate limited
- [ ] Returns 429 Too Many Requests

**Files Modified**:
- `apps/api/src/app.module.ts`
- `apps/api/src/modules/auth/auth.controller.ts`

**Estimated**: 4 hours

---

**2.3 Configure CORS (H-008)**
- [ ] Add CORS middleware with explicit origins
- [ ] Configure for development (localhost)
- [ ] Configure for production (Render + Expo)
- [ ] Test from web browser
- [ ] Test from mobile app

**Files Modified**:
- `apps/api/src/main.ts`

**Estimated**: 2 hours

---

### Day 8-9: Connection Requests & Join Activity
**Duration**: 11 hours  
**Engineers**: Backend (3h) + Mobile (8h)  
**Priority**: P1 - HIGH

#### Tasks

**2.4 Verify Connection Requests Flow (H-003)**
- [ ] Test backend endpoints (see H-003 checklist)
- [ ] Fix any issues found
- [ ] Add notifications for requests
- [ ] Test frontend flow end-to-end

**Estimated**: 8 hours

---

**2.5 Add Join Activity UI Feedback (H-004)**
- [ ] Implement success toast
- [ ] Update button states
- [ ] Add confirmation for leaving
- [ ] Update participant count

**Estimated**: 3 hours

---

### Day 10: Push Notifications
**Duration**: 6 hours  
**Engineer**: Mobile  
**Priority**: P1 - HIGH

#### Tasks

**2.6 Test Push Notifications End-to-End (H-005)**
- [ ] Verify device registration
- [ ] Test each notification type
- [ ] Verify navigation from notification
- [ ] Test on iOS and Android

**Estimated**: 6 hours

---

### Day 11-12: Testing Infrastructure
**Duration**: 20 hours  
**Engineers**: QA (12h) + Engineers (8h)  
**Priority**: P1 - HIGH

#### Tasks

**2.7 Implement Basic Test Coverage (H-001)**

**Backend Tests (12 hours)**:
- [ ] Auth module: register, login, OTP
- [ ] Activities module: create, join, query
- [ ] Spontaneous module: create, nearby
- [ ] Messaging module: send, receive
- [ ] Integration tests for critical flows

**Frontend Tests (8 hours)**:
- [ ] Component tests: ActivityCard, FilterChip
- [ ] Hook tests: useExploreSearch, useMapSpontaneous
- [ ] E2E critical path: Register → Browse → Join

**Setup**:
- [ ] Configure Jest for both workspaces
- [ ] Setup MSW for API mocking
- [ ] Add test database (Neon branch)
- [ ] Add CI/CD pipeline

**Goal**: >60% coverage for critical paths

**Estimated**: 20 hours

---

### PHASE 2 DELIVERABLES

**By End of Week 2**:
- ✅ Authorization checks on all mutation endpoints
- ✅ Rate limiting enforced
- ✅ CORS configured correctly
- ✅ Connection requests verified working
- ✅ Join activity has proper UI feedback
- ✅ Push notifications tested on devices
- ✅ Test coverage >60% for critical paths
- ✅ Security audit passed

**Testing Checklist**:
- [ ] Cannot edit others' resources (403 Forbidden)
- [ ] Rate limiting blocks excessive requests
- [ ] Can send/accept connection requests
- [ ] Join activity shows success confirmation
- [ ] Push notifications received and navigate correctly
- [ ] Critical tests passing in CI

---

## PHASE 3: FEATURE COMPLETION
**Timeline**: Week 3-4 (Days 13-19)  
**Team**: Full Team  
**Goal**: Complete remaining MVP features

### Day 13-14: Image Upload Pipeline
**Duration**: 12 hours  
**Engineers**: Backend (4h) + Mobile (8h)  
**Priority**: P1 - HIGH

#### Tasks

**3.1 Implement Image Upload (H-006)**

**Backend**:
- [ ] Add multer for file upload
- [ ] Implement Cloudflare R2 upload service
- [ ] Add image optimization (sharp)
- [ ] Create upload endpoint: POST /api/v1/media/upload
- [ ] Return signed URLs

**Mobile**:
- [ ] Add image picker (expo-image-picker)
- [ ] Implement profile photo upload
- [ ] Implement activity cover photo upload
- [ ] Add image cropping
- [ ] Show upload progress

**Verification**:
- [ ] Can upload profile photo
- [ ] Can upload activity cover
- [ ] Images optimized (< 500KB)
- [ ] Stored in R2 bucket
- [ ] URLs work and display correctly

**Estimated**: 12 hours

---

### Day 15-16: Performance Optimization
**Duration**: 10 hours  
**Engineers**: Backend (6h) + Frontend (4h)  
**Priority**: P2 - MEDIUM

#### Tasks

**3.2 Fix N+1 Query Problems (M-011)**
- [ ] Add eager loading for activities list
- [ ] Optimize participant queries
- [ ] Add database query logging
- [ ] Identify slow queries
- [ ] Add missing indexes

**Estimated**: 6 hours

---

**3.3 Frontend Performance (M-017, M-018)**
- [ ] Memoize map components
- [ ] Optimize infinite scroll
- [ ] Add code splitting
- [ ] Analyze bundle size

**Estimated**: 4 hours

---

### Day 17-18: Communities Feature
**Duration**: 12 hours  
**Engineers**: Backend (6h) + Mobile (6h)  
**Priority**: P2 - MEDIUM

#### Tasks

**3.4 Complete Communities Backend (H-012)**
- [ ] Implement all endpoints
- [ ] Add community posts
- [ ] Add member management
- [ ] Add community activities feed

**Estimated**: 6 hours

---

**3.5 Complete Communities Frontend**
- [ ] Wire all screens to backend
- [ ] Add post creation
- [ ] Add member list
- [ ] Add activity feed

**Estimated**: 6 hours

---

### Day 19: Password Reset & Account Management
**Duration**: 6 hours  
**Engineer**: Backend + Mobile  
**Priority**: P2 - MEDIUM

#### Tasks

**3.6 Test Password Reset Flow (H-009)**
- [ ] Test forgot password
- [ ] Test reset email delivery
- [ ] Test password change
- [ ] Add validation

**Estimated**: 3 hours

---

**3.7 Implement Active Sessions (from spec)**
- [ ] Add session management UI
- [ ] Add "Log out all devices"
- [ ] Show device info

**Estimated**: 3 hours

---

### PHASE 3 DELIVERABLES

**By End of Week 4**:
- ✅ Image upload working (profiles, activities)
- ✅ Performance optimized (no N+1 queries)
- ✅ Communities feature complete
- ✅ Password reset tested and working
- ✅ Session management implemented

---

## PHASE 4: POLISH & PRODUCTION PREP
**Timeline**: Week 5 (Days 20-24)  
**Team**: Full Team  
**Goal**: Polish, documentation, production deployment

### Day 20-21: UI/UX Polish
**Duration**: 10 hours  
**Engineer**: Mobile  
**Priority**: P2 - MEDIUM

#### Tasks

**4.1 Fix UI Inconsistencies (L-001 through L-010)**
- [ ] Add consistent loading states
- [ ] Add accessibility labels
- [ ] Add haptic feedback
- [ ] Fix pull-to-refresh everywhere
- [ ] Polish animations

**Estimated**: 10 hours

---

### Day 22: Monitoring & Observability
**Duration**: 6 hours  
**Engineer**: Backend  
**Priority**: P1 - HIGH

#### Tasks

**4.2 Configure Sentry (I-001)**
- [ ] Add Sentry to backend
- [ ] Add Sentry to mobile
- [ ] Configure error tracking
- [ ] Add performance monitoring
- [ ] Test error reporting

**Estimated**: 4 hours

---

**4.3 Add Analytics (I-003)**
- [ ] Choose analytics provider (PostHog, Mixpanel)
- [ ] Add tracking for key events
- [ ] Configure funnels
- [ ] Test analytics

**Estimated**: 2 hours

---

### Day 23: Documentation
**Duration**: 6 hours  
**Engineers**: Team  
**Priority**: P2 - MEDIUM

#### Tasks

**4.4 Update Documentation**
- [ ] Update README.md with setup instructions
- [ ] Document API endpoints (Swagger/OpenAPI)
- [ ] Add architecture diagrams
- [ ] Add contribution guidelines
- [ ] Update environment variable template

**Estimated**: 6 hours

---

### Day 24: Production Deployment
**Duration**: 8 hours  
**Engineers**: Backend + DevOps  
**Priority**: P0 - CRITICAL

#### Tasks

**4.5 Deploy Backend to Render**
- [ ] Configure environment variables
- [ ] Run migrations on production database
- [ ] Deploy API service
- [ ] Verify health check
- [ ] Configure custom domain (if any)

**Verification**:
- [ ] API accessible at production URL
- [ ] Health check returns 200
- [ ] Database connected
- [ ] Redis connected
- [ ] Logs streaming correctly

**Estimated**: 4 hours

---

**4.6 Build Production Mobile App**
- [ ] Update EXPO_PUBLIC_API_URL to production
- [ ] Build production APK: `eas build --platform android --profile production`
- [ ] Test production build
- [ ] Submit to Google Play (internal testing)

**Estimated**: 4 hours

---

### PHASE 4 DELIVERABLES

**By End of Week 5**:
- ✅ UI polished and consistent
- ✅ Monitoring configured (Sentry, analytics)
- ✅ Documentation complete
- ✅ Backend deployed to production
- ✅ Mobile app in internal testing

**Production Checklist**:
- [ ] All environment variables set
- [ ] Database migrations run
- [ ] Health check passing
- [ ] Error tracking working
- [ ] Analytics sending events
- [ ] Mobile app installable
- [ ] No critical errors in logs

---

## BETA TESTING PHASE
**Timeline**: Week 6 (Days 25-30)  
**Team**: Full Team + 20 Beta Testers  
**Goal**: Real-world testing and bug fixes

### Beta Test Plan

**Recruit Beta Testers**:
- 20 users from Pune
- Mix of ages, interests
- Active social media users

**Key Flows to Test**:
1. Registration and onboarding
2. Browse and join activities
3. Create and host activities
4. Use spontaneous feature (go live)
5. Connect with other users
6. Real-time messaging
7. Push notifications
8. Report bugs via in-app feedback

**Success Metrics**:
- Registration completion rate > 80%
- Activity join success rate > 95%
- Message delivery success rate > 99%
- Push notification delivery rate > 90%
- Average session time > 5 minutes
- Crash rate < 1%

**Bug Fixes**:
- Address all critical/high bugs within 24 hours
- Address medium bugs within week
- Track low-priority bugs for post-launch

---

## POST-LAUNCH (ONGOING)

### Week 7-8: Bug Fixes & Optimization
- Fix all beta test bugs
- Optimize based on user feedback
- Add requested features (prioritized)
- Monitor crash rates, API latency
- Improve onboarding flow

### Week 9-10: Growth Features
- Activity templates
- Activity recurrence (weekly events)
- Waitlist when activity full
- Calendar export
- Share activity externally
- Referral system

### Week 11-12: Advanced Features
- Payments integration (Razorpay for India)
- Paid activities
- Reviews and ratings
- Admin moderation dashboard
- In-app feedback mechanism
- Dark mode

---

## RESOURCE REQUIREMENTS

### Team Composition
- **1 Backend Engineer** (NestJS, PostgreSQL) - Full-time
- **1 Mobile Engineer** (React Native, Expo) - Full-time
- **1 Full-Stack Engineer** (Both stacks) - Full-time
- **1 QA Engineer** (Testing, E2E) - Full-time
- **1 UI/UX Designer** (Optional, polish phase) - Part-time
- **1 DevOps/Infrastructure** (Deployment, monitoring) - Part-time

### Time Estimates

**With Full Team (4 engineers)**:
- Phase 1 (Critical): 1 week
- Phase 2 (High Priority): 1 week
- Phase 3 (Features): 2 weeks
- Phase 4 (Production): 1 week
- Beta Testing: 1 week
- **Total**: 6 weeks to public launch

**With Solo Developer**:
- Phase 1: 2 weeks
- Phase 2: 2 weeks
- Phase 3: 3 weeks
- Phase 4: 1.5 weeks
- Beta Testing: 1.5 weeks
- **Total**: 10 weeks to public launch

### Budget Estimates

**Infrastructure (Monthly)**:
- Neon Postgres: $19 (Paid tier for production)
- Upstash Redis: $0 (Free tier sufficient for MVP)
- Cloudflare R2 Storage: $5 (10GB storage)
- Render API Hosting: $7 (Starter plan)
- Sentry: $0 (Free tier)
- Analytics: $0 (PostHog free tier)
- **Total**: ~$35/month

**Development (One-time)**:
- EAS Build & Submit: $0 (using free tier)
- Domain name: $10/year
- SSL Certificate: $0 (Render includes)
- **Total**: ~$10

**Team Salaries** (4 weeks, India rates):
- 4 Engineers @ $3000/month each: $12,000
- **Total**: ~$12,000

**Grand Total for 4-Week MVP**: $12,045

---

## RISK MITIGATION

### Technical Risks

**Risk**: Database migration fails in production  
**Mitigation**: Test on staging branch, have rollback plan

**Risk**: WebSocket doesn't scale  
**Mitigation**: Redis adapter configured for horizontal scaling

**Risk**: Mapbox usage exceeds free tier  
**Mitigation**: Monitor usage, optimize API calls, cache tiles

**Risk**: Email delivery issues  
**Mitigation**: Monitor Resend dashboard, add retry logic, have support email

### Product Risks

**Risk**: Low user adoption  
**Mitigation**: Beta test with real users, gather feedback, iterate

**Risk**: Safety/moderation issues  
**Mitigation**: Implement reporting, blocking, manual review for first activities

**Risk**: Spam or abuse  
**Mitigation**: Rate limiting, email verification, activity approval for new users

---

## SUCCESS METRICS

### Technical Health
- API response time p95 < 200ms
- Database query time p95 < 50ms
- Mobile app crash rate < 1%
- WebSocket connection success rate > 99%
- Push notification delivery rate > 90%

### User Engagement
- Registration completion rate > 70%
- Activity join success rate > 90%
- Average session time > 5 minutes
- DAU/MAU ratio > 20% (daily active / monthly active)
- Spontaneous feature usage > 15% of users

### Business Goals
- 100 registered users in Week 1
- 500 registered users in Month 1
- 2000 registered users in Month 3
- 50+ activities created per week
- 80% of activities have >2 participants

---

## CONCLUSION

This roadmap provides a **clear path from 62/100 to 85+/100** (production-ready) in **4-6 weeks with a team** or **8-10 weeks solo**.

### Key Milestones
1. ✅ **Week 1**: All critical blockers fixed
2. ✅ **Week 2**: Security and high-priority features done
3. ✅ **Week 3-4**: Feature completion and polish
4. ✅ **Week 5**: Production deployment
5. ✅ **Week 6**: Beta testing with real users

### Next Step
**APPROVE THIS ROADMAP** and begin Phase 1 implementation immediately.

**Start with**: C-001 (Fix database migrations) - 1 hour

