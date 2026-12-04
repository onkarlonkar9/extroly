# EXTROLY — Immediate Action Plan

> **Priority:** CRITICAL - Launch Blockers & High-Impact Features  
> **Timeline:** Next 20 Weeks to MVP Launch  
> **Status:** Actionable Implementation Guide

---

## Critical Path: 20 Weeks to Launch

### Phase 1: Safety Foundation (Weeks 1-2) ⚠️ BLOCKER

**Why This First:** Legal requirement for India launch (DPDP Act 2023), user safety prerequisite

#### Week 1: Block & Report Infrastructure

**Backend Implementation:**

```bash
# TASK-039: Safety Center Backend

## 1. Block Management (Day 1-2)
apps/api/src/modules/safety/
  ├── safety.controller.ts
  │   ├── POST /safety/block (userId)
  │   ├── DELETE /safety/block/:userId
  │   └── GET /safety/blocked-users
  ├── block.service.ts
  │   ├── blockUser() - bidirectional block
  │   ├── unblockUser()
  │   └── isBlocked() - query helper
  └── block.repository.ts
      └── Use existing user_blocks table

## Database: Already exists (Table 23)
CREATE TABLE user_blocks (
  blocker_id UUID REFERENCES users ON DELETE CASCADE,
  blocked_id UUID REFERENCES users ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT no_self_block CHECK (blocker_id != blocked_id)
);

## 2. Reporting System (Day 3-4)
apps/api/src/modules/safety/
  ├── report.service.ts
  │   ├── createReport() - capture evidence snapshot
  │   ├── Auto-hide after 3 unique reports
  │   └── Notify moderation queue
  └── report.repository.ts

CREATE TABLE reports (
  id UUID PRIMARY KEY,
  reporter_user_id UUID, -- nullable after user deletion
  report_type TEXT CHECK (IN ('USER', 'ACTIVITY', 'MESSAGE', 'COMMUNITY')),
  target_user_id UUID,
  target_activity_id UUID,
  target_message_id UUID,
  target_community_id UUID,
  reason TEXT CHECK (IN ('HARASSMENT', 'INAPPROPRIATE', ...)),
  description TEXT,
  evidence_snapshot JSONB NOT NULL, -- immutable
  status TEXT DEFAULT 'PENDING',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

## Integration Tests (Day 5)
test/integration/safety.int-spec.ts:
  ✓ Block user → activities/messages/profiles hidden
  ✓ Bidirectional block enforcement
  ✓ Cannot join activity with blocked user
  ✓ Report creates evidence snapshot
  ✓ 3 reports → auto-hide
  ✓ Cannot re-report same target
```

**Mobile Implementation:**

```bash
# Day 6-7: Safety UI

apps/mobile/src/features/safety/
  ├── components/
  │   ├── BlockUserModal.tsx
  │   ├── ReportBottomSheet.tsx (reason picker)
  │   └── SafetyActionMenu.tsx (3-dot menu)
  ├── api/safetyApi.ts
  │   ├── blockUser()
  │   ├── unblockUser()
  │   ├── reportUser/Activity/Message()
  │   └── getBlockedUsers()
  └── hooks/
      └── useSafetyActions.ts

apps/mobile/app/safety/
  ├── index.tsx (Safety Center landing)
  ├── meet-safely.tsx (Guide + checklist)
  ├── blocked-users.tsx (Manage blocks)
  └── helplines.tsx (Pune emergency numbers)

## Safety Center Content (Markdown)
apps/mobile/src/features/safety/content/
  ├── meet-safely-guide.md
  │   ├── Before the Meetup
  │   ├── During the Activity
  │   └── After the Activity
  ├── helplines.ts
  │   ├── National Emergency: 112
  │   ├── Police: 100
  │   ├── Women's Helpline: 1091
  │   └── Ambulance: 108
  └── community-guidelines.md

## Add to Activity Detail (SCR-ACT-01)
<SafetyActionMenu
  targetType="ACTIVITY"
  targetId={activityId}
  hostUserId={hostId}
  onBlock={() => navigate('/(auth)/welcome')} // Boot to login
  onReport={() => toast('Report submitted')}
/>

## Add to Profile View (SCR-PRO-02)
<SafetyActionMenu
  targetType="USER"
  targetId={userId}
  onBlock={...}
/>

## Add to Chat Message (SCR-MSG-02)
Long-press message → Report Message
```

**Testing Checklist:**
- [ ] Block user → cannot see their activities in Home/Explore
- [ ] Block user → cannot send connection request
- [ ] Blocked user → cannot join my activities
- [ ] Report with 500-char description submits
- [ ] Safety Center loads emergency helplines
- [ ] Meet Safely guide displays checklist

#### Week 2: Moderation Queue & Admin Tools

**Backend:**

```bash
# apps/api/src/modules/moderation/

POST /admin/moderation/reports
  - Paginated pending reports
  - Filter by type/status
  - Sort by report count desc

POST /admin/moderation/resolve/:reportId
  Body: {
    action: 'DISMISS' | 'WARN' | 'SUSPEND' | 'BAN',
    reason: string,
    duration?: '7d' | '30d' | 'permanent'
  }

## Admin Guard
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'MODERATOR')

## Admin Audit Log
Every moderation action → admin_audit_logs table
```

**Admin Web Panel (Optional for MVP):**
```bash
# Simple React admin panel
apps/admin/ (separate Next.js app)
  ├── /reports (table with filters)
  ├── /users/:id (user detail + actions)
  └── /audit-log (read-only)

OR use Retool / Forest Admin (faster for MVP)
```

---

### Phase 2: Map Discovery (Weeks 3-6) 🗺️ CORE DIFFERENTIATOR

**Why This Next:** Killer feature, competitive moat, technically complex

#### Week 3-4: Mapbox Integration

**Setup:**

```bash
# 1. Get Mapbox Tokens
# Sign up: https://account.mapbox.com/
# Public token: pk.xxxxx (safe to expose)
# Download token: sk.xxxxx (SECRET - for builds only)

# apps/mobile/.env
EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN=pk.ey...
MAPBOX_DOWNLOADS_TOKEN=sk.ey... # Build-time only

# 2. Install Mapbox
cd apps/mobile
npx expo install @rnmapbox/maps

# 3. Configure app.config.ts
export default {
  plugins: [
    [
      '@rnmapbox/maps',
      {
        RNMapboxMapsDownloadToken: process.env.MAPBOX_DOWNLOADS_TOKEN,
      },
    ],
  ],
};

# 4. Build Development Client
npx expo prebuild --clean
npx expo run:android
npx expo run:ios
```

**Basic Map Implementation:**

```typescript
// apps/mobile/app/(tabs)/explore.tsx

import Mapbox from '@rnmapbox/maps';

Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_PUBLIC_TOKEN!);

export default function ExploreScreen() {
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  return (
    <View style={{ flex: 1 }}>
      {/* Toggle Buttons */}
      <SegmentedControl
        values={['List', 'Map']}
        selectedIndex={viewMode === 'list' ? 0 : 1}
        onChange={(idx) => setViewMode(idx === 0 ? 'list' : 'map')}
      />

      {viewMode === 'map' ? (
        <MapView />
      ) : (
        <ExploreList />
      )}
    </View>
  );
}

// apps/mobile/src/features/map/components/MapView.tsx

export function MapView() {
  const [region, setRegion] = useState({
    longitude: 73.8567, // Pune center
    latitude: 18.5204,
    zoom: 11,
  });

  return (
    <Mapbox.MapView
      style={{ flex: 1 }}
      styleURL={Mapbox.StyleURL.Street}
    >
      <Mapbox.Camera
        centerCoordinate={[region.longitude, region.latitude]}
        zoomLevel={region.zoom}
      />

      {/* Activity Markers - Week 4 */}
    </Mapbox.MapView>
  );
}
```

**Backend: Spatial Queries:**

```typescript
// apps/api/src/modules/discovery/map-discovery.service.ts

export class MapDiscoveryService {
  async getActivitiesInBounds(
    swLng: number,
    swLat: number,
    neLng: number,
    neLat: number,
    userId: string,
  ) {
    // Use PostGIS ST_MakeEnvelope
    const query = sql`
      SELECT 
        a.id,
        a.title,
        a.start_time,
        ST_X(a.venue_location::geometry) as longitude,
        ST_Y(a.venue_location::geometry) as latitude,
        c.name as category_name,
        c.color as category_color,
        COUNT(ap.user_id) as participant_count,
        a.max_participants
      FROM activities a
      JOIN activity_categories c ON a.category_id = c.id
      LEFT JOIN activity_participants ap ON a.id = ap.activity_id
        AND ap.status = 'JOINED'
      WHERE a.status = 'PUBLISHED'
        AND a.start_time > NOW()
        AND a.venue_location && ST_MakeEnvelope(
          ${swLng}, ${swLat}, ${neLng}, ${neLat}, 4326
        )
        AND NOT EXISTS (
          SELECT 1 FROM user_blocks b
          WHERE (b.blocker_id = ${userId} AND b.blocked_id = a.host_user_id)
             OR (b.blocker_id = a.host_user_id AND b.blocked_id = ${userId})
        )
      GROUP BY a.id, c.id
      LIMIT 500
    `;

    return this.db.execute(query);
  }

  async getClusters(
    swLng: number,
    swLat: number,
    neLng: number,
    neLat: number,
    zoom: number,
  ) {
    // Server-side clustering for zoom < 13
    // Return grid cells with count
    const gridSize = this.getGridSize(zoom); // 0.01 at zoom 11

    const query = sql`
      SELECT 
        FLOOR(ST_X(venue_location::geometry) / ${gridSize}) * ${gridSize} as cluster_lng,
        FLOOR(ST_Y(venue_location::geometry) / ${gridSize}) * ${gridSize} as cluster_lat,
        COUNT(*) as activity_count,
        ARRAY_AGG(category_id) as category_ids
      FROM activities
      WHERE status = 'PUBLISHED'
        AND start_time > NOW()
        AND venue_location && ST_MakeEnvelope(...)
      GROUP BY cluster_lng, cluster_lat
    `;

    return this.db.execute(query);
  }
}

// apps/api/src/modules/discovery/discovery.controller.ts

@Get('map')
async getMapActivities(
  @Query() dto: MapBoundsQueryDto,
  @CurrentUser() user: AuthenticatedUser,
) {
  const { swLng, swLat, neLng, neLat, zoom } = dto;

  if (zoom < 13) {
    // Return clusters
    return this.mapService.getClusters(swLng, swLat, neLng, neLat, zoom);
  } else {
    // Return individual markers
    return this.mapService.getActivitiesInBounds(swLng, swLat, neLng, neLat, user.userId);
  }
}
```

#### Week 5-6: Map UI Polish

**Activity Markers:**

```typescript
// apps/mobile/src/features/map/components/ActivityMarker.tsx

export function ActivityMarker({ activity }: { activity: MapActivity }) {
  const categoryColor = getCategoryColor(activity.categoryId);

  return (
    <Mapbox.MarkerView
      coordinate={[activity.longitude, activity.latitude]}
      id={activity.id}
    >
      <Pressable
        onPress={() => handleMarkerTap(activity.id)}
        style={styles.marker}
      >
        {/* Category Icon */}
        <View style={[styles.markerCircle, { backgroundColor: categoryColor }]}>
          <AppIcon name={getCategoryIcon(activity.categoryId)} size={20} color="#FFF" />
        </View>

        {/* Participant Count Badge */}
        {activity.participantCount > 0 && (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{activity.participantCount}</Text>
          </View>
        )}
      </Pressable>
    </Mapbox.MarkerView>
  );
}

const styles = StyleSheet.create({
  marker: {
    alignItems: 'center',
  },
  markerCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  countBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#0037B0',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
```

**Cluster Markers:**

```typescript
export function ClusterMarker({ cluster }: { cluster: Cluster }) {
  return (
    <Mapbox.MarkerView coordinate={[cluster.lng, cluster.lat]} id={cluster.id}>
      <Pressable
        onPress={() => handleClusterTap(cluster)}
        style={styles.clusterMarker}
      >
        <LinearGradient
          colors={['#0037B0', '#00677F']}
          style={styles.clusterCircle}
        >
          <Text style={styles.clusterCount}>{cluster.count}</Text>
          <Text style={styles.clusterLabel}>plans</Text>
        </LinearGradient>
      </Pressable>
    </Mapbox.MarkerView>
  );
}
```

**Preview Bottom Sheet:**

```typescript
// When marker tapped, show preview card

const [selectedActivity, setSelectedActivity] = useState<string | null>(null);

{selectedActivity && (
  <BottomSheet
    snapPoints={[280]}
    onClose={() => setSelectedActivity(null)}
  >
    <ActivityPreviewCard
      activityId={selectedActivity}
      onViewDetails={() => {
        navigate(`/activities/${selectedActivity}`);
      }}
      onJoin={() => {
        // Quick join from map
      }}
    />
  </BottomSheet>
)}
```

**Map Filters:**

```typescript
// Add floating filter chips over map

<View style={styles.filterOverlay}>
  <FilterChip
    label="Today"
    selected={dateFilter === 'today'}
    onPress={() => setDateFilter('today')}
  />
  <FilterChip
    label="This Weekend"
    selected={dateFilter === 'weekend'}
    onPress={() => setDateFilter('weekend')}
  />
  <Pressable
    style={styles.categoryFilterButton}
    onPress={() => setCategorySheetOpen(true)}
  >
    <AppIcon name="filter_list" />
    <Text>Categories</Text>
  </Pressable>
</View>
```

**Performance Optimization:**

```typescript
// Debounce region changes
const debouncedRegionChange = useDebouncedCallback(
  (region) => {
    fetchActivitiesInBounds(region);
  },
  300, // 300ms delay
);

<Mapbox.MapView
  onRegionDidChange={(region) => {
    setRegion(region);
    debouncedRegionChange(region);
  }}
>
```

**Testing:**
- [ ] Map loads in Pune (18.5204, 73.8567)
- [ ] Markers appear for seeded activities
- [ ] Clusters appear at zoom < 13
- [ ] Tap marker → preview bottom sheet
- [ ] Tap cluster → zoom in
- [ ] Filters update markers in real-time
- [ ] Region change triggers new query
- [ ] Performance: 60fps panning/zooming

---

### Phase 3: Real-time Messaging (Weeks 7-9) 💬 MVP BLOCKER

**Why This Next:** Essential for activity coordination

#### Week 7: Socket.IO Infrastructure

**Backend Setup:**

```bash
# apps/api/src/modules/messaging/messaging.gateway.ts

import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: { origin: '*' }, // Tighten in production
  namespace: '/realtime',
})
export class MessagingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private messagingService: MessagingService,
    private authService: AuthService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      // Authenticate via handshake query token
      const token = client.handshake.auth.token;
      const user = await this.authService.verifyAccessToken(token);

      // Store user ID in socket data
      client.data.userId = user.userId;

      // Join user's personal room
      client.join(`user:${user.userId}`);

      // Join all conversation rooms user is member of
      const conversations = await this.messagingService.getUserConversations(user.userId);
      conversations.forEach((conv) => {
        client.join(`conversation:${conv.id}`);
      });

      console.log(`User ${user.userId} connected to WebSocket`);
    } catch (error) {
      console.error('WebSocket auth failed:', error);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('send_message')
  async handleMessage(
    client: Socket,
    payload: {
      conversationId: string;
      text: string;
      clientMessageId: string;
    },
  ) {
    const userId = client.data.userId;

    // 1. Verify user is member of conversation
    const isMember = await this.messagingService.verifyMember(
      payload.conversationId,
      userId,
    );
    if (!isMember) {
      client.emit('error', { code: 'NOT_MEMBER' });
      return;
    }

    // 2. Persist to PostgreSQL FIRST (durability)
    const message = await this.messagingService.createMessage({
      conversationId: payload.conversationId,
      senderUserId: userId,
      text: payload.text,
      clientMessageId: payload.clientMessageId,
    });

    // 3. Acknowledge to sender
    client.emit('message_ack', {
      clientMessageId: payload.clientMessageId,
      serverMessageId: message.id,
      timestamp: message.createdAt,
    });

    // 4. Broadcast to other members in room
    this.server
      .to(`conversation:${payload.conversationId}`)
      .except(client.id)
      .emit('new_message', {
        messageId: message.id,
        conversationId: payload.conversationId,
        senderId: userId,
        senderName: message.senderName,
        senderAvatar: message.senderAvatar,
        text: message.text,
        timestamp: message.createdAt,
      });

    // 5. Send push notification to offline members
    await this.messagingService.sendPushToOfflineMembers(
      payload.conversationId,
      userId,
      message,
    );
  }

  @SubscribeMessage('typing')
  handleTyping(
    client: Socket,
    payload: { conversationId: string; isTyping: boolean },
  ) {
    // Broadcast typing indicator (ephemeral, don't persist)
    client
      .to(`conversation:${payload.conversationId}`)
      .emit('user_typing', {
        conversationId: payload.conversationId,
        userId: client.data.userId,
        isTyping: payload.isTyping,
      });
  }
}
```

**Message Service:**

```typescript
// apps/api/src/modules/messaging/messaging.service.ts

export class MessagingService {
  async createMessage(dto: CreateMessageDto) {
    // Insert into messages table
    const message = await this.db.insert(messagesSchema).values({
      id: generateUuid(),
      conversationId: dto.conversationId,
      senderUserId: dto.senderUserId,
      messageType: 'TEXT',
      text: dto.text,
      clientMessageId: dto.clientMessageId,
      deliveryStatus: 'SENT',
      createdAt: new Date(),
    }).returning();

    // Update conversation.last_message_id
    await this.db.update(conversationsSchema)
      .set({
        lastMessageId: message.id,
        lastActivityAt: new Date(),
      })
      .where(eq(conversationsSchema.id, dto.conversationId));

    // Increment unread count for other members
    await this.db.update(conversationMembersSchema)
      .set({
        unreadCount: sql`${conversationMembersSchema.unreadCount} + 1`,
      })
      .where(
        and(
          eq(conversationMembersSchema.conversationId, dto.conversationId),
          not(eq(conversationMembersSchema.userId, dto.senderUserId)),
        ),
      );

    return message;
  }

  async getUserConversations(userId: string) {
    return this.db
      .select()
      .from(conversationsSchema)
      .innerJoin(
        conversationMembersSchema,
        eq(conversationsSchema.id, conversationMembersSchema.conversationId),
      )
      .where(eq(conversationMembersSchema.userId, userId));
  }

  async sendPushToOfflineMembers(
    conversationId: string,
    senderUserId: string,
    message: Message,
  ) {
    // Get members who are NOT currently connected to Socket.IO
    // (Check Redis for active socket sessions)
    const offlineMembers = await this.getOfflineMembers(conversationId, senderUserId);

    for (const member of offlineMembers) {
      await this.pushService.sendNotification({
        userId: member.userId,
        title: `${message.senderName} in ${message.conversationName}`,
        body: message.text,
        data: {
          type: 'MESSAGE',
          conversationId,
          messageId: message.id,
        },
      });
    }
  }
}
```

#### Week 8-9: Mobile Chat UI

**Socket Client Setup:**

```typescript
// apps/mobile/src/shared/api/socketClient.ts

import io, { Socket } from 'socket.io-client';
import { getAccessToken } from './tokenStorage';

class SocketClient {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;

  connect() {
    if (this.socket?.connected) return;

    const token = getAccessToken();
    if (!token) return;

    this.socket = io('http://localhost:3000/realtime', {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.log('Socket connected');
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    this.socket.on('new_message', (message) => {
      // Update TanStack Query cache
      queryClient.setQueryData(
        ['messages', message.conversationId],
        (old) => [...old, message],
      );

      // Show toast notification if not in conversation
      if (currentRoute !== `/chat/${message.conversationId}`) {
        showToast(`${message.senderName}: ${message.text}`);
      }
    });

    this.socket.on('message_ack', (ack) => {
      // Update optimistic message status
      queryClient.setQueryData(
        ['messages', ack.conversationId],
        (old) => old.map((msg) =>
          msg.clientMessageId === ack.clientMessageId
            ? { ...msg, id: ack.serverMessageId, status: 'SENT' }
            : msg
        ),
      );
    });
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }

  sendMessage(conversationId: string, text: string, clientMessageId: string) {
    this.socket?.emit('send_message', {
      conversationId,
      text,
      clientMessageId,
    });
  }

  sendTyping(conversationId: string, isTyping: boolean) {
    this.socket?.emit('typing', { conversationId, isTyping });
  }
}

export const socketClient = new SocketClient();
```

**Chat Screen:**

```typescript
// apps/mobile/app/chat/[threadId].tsx

export default function ChatScreen() {
  const { threadId } = useLocalSearchParams();
  const [inputText, setInputText] = useState('');
  const flatListRef = useRef<FlatList>(null);

  // Connect to Socket.IO on mount
  useEffect(() => {
    socketClient.connect();
    return () => socketClient.disconnect();
  }, []);

  // Fetch messages (paginated, oldest first)
  const { data: messages, fetchNextPage } = useInfiniteQuery({
    queryKey: ['messages', threadId],
    queryFn: ({ pageParam = 0 }) =>
      apiClient.get(`/conversations/${threadId}/messages`, {
        params: { cursor: pageParam, limit: 50 },
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: 0,
  });

  // Send message with optimistic update
  const sendMutation = useMutation({
    mutationFn: (text: string) => {
      const clientMessageId = generateUuid();

      // Optimistic update
      queryClient.setQueryData(
        ['messages', threadId],
        (old) => [
          ...old,
          {
            id: clientMessageId,
            clientMessageId,
            text,
            senderUserId: currentUserId,
            status: 'SENDING',
            createdAt: new Date(),
          },
        ],
      );

      // Emit via Socket.IO
      socketClient.sendMessage(threadId, text, clientMessageId);

      return { clientMessageId };
    },
  });

  const handleSend = () => {
    if (!inputText.trim()) return;
    sendMutation.mutate(inputText);
    setInputText('');
  };

  // Typing indicator
  const typingTimeout = useRef<NodeJS.Timeout>();
  const handleTextChange = (text: string) => {
    setInputText(text);

    socketClient.sendTyping(threadId, true);

    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socketClient.sendTyping(threadId, false);
    }, 1000);
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Messages List */}
      <FlatList
        ref={flatListRef}
        data={messages?.pages.flatMap((p) => p.data) ?? []}
        renderItem={({ item }) => <MessageBubble message={item} />}
        keyExtractor={(item) => item.id}
        inverted
        onEndReached={() => fetchNextPage()}
        onEndReachedThreshold={0.5}
      />

      {/* Typing Indicator */}
      {typingUsers.length > 0 && (
        <TypingIndicator users={typingUsers} />
      )}

      {/* Input Bar */}
      <View style={styles.inputContainer}>
        <TextInput
          value={inputText}
          onChangeText={handleTextChange}
          placeholder="Message..."
          style={styles.input}
          multiline
          maxLength={1000}
        />
        <IconButton
          icon="send"
          onPress={handleSend}
          disabled={!inputText.trim()}
        />
      </View>
    </View>
  );
}
```

**Testing:**
- [ ] Connect to Socket.IO with valid JWT
- [ ] Send message → appears instantly in sender's UI
- [ ] Other user receives message in real-time
- [ ] Offline user gets push notification
- [ ] Optimistic UI updates on send
- [ ] Typing indicator works
- [ ] Message persists after app restart
- [ ] Reconnect after network drop

---

### Phase 4: Notifications & Communities (Weeks 10-12)

**Week 10: Push Notifications**

```bash
# 1. Expo Push Setup
cd apps/mobile
npx expo install expo-notifications expo-device

# 2. Request permissions
apps/mobile/src/shared/hooks/usePushNotifications.ts

export function usePushNotifications() {
  useEffect(() => {
    registerForPushNotifications();
  }, []);

  async function registerForPushNotifications() {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;

    const token = await Notifications.getExpoPushTokenAsync({
      projectId: 'your-project-id',
    });

    // Send to backend
    await apiClient.post('/notifications/register-device', {
      pushToken: token.data,
      platform: Platform.OS,
    });
  }
}

# 3. Backend: Send push
apps/api/src/modules/notifications/push-dispatcher.service.ts

export class PushDispatcherService {
  async sendPush(userId: string, notification: PushPayload) {
    // Get user's push tokens
    const tokens = await this.getActivePushTokens(userId);

    // Send via Expo Push API
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: tokens,
        title: notification.title,
        body: notification.body,
        data: notification.data,
        sound: 'default',
        badge: 1,
      }),
    });
  }
}
```

**Week 11-12: Communities Discovery**

```bash
# Already seeded in TASK-008
# Just need UI

apps/mobile/app/communities/index.tsx
  - Browse curated communities
  - Search communities
  - Filter by category

apps/mobile/app/communities/[id].tsx
  - Community detail
  - Join/leave button
  - Linked activities
  - Member list
```

---

### Phase 5: DevOps & Deployment (Weeks 13-14) 🚀 LAUNCH BLOCKER

**Docker Setup:**

```dockerfile
# apps/api/Dockerfile

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
COPY packages/contracts/ ./packages/contracts/
RUN npm ci
COPY apps/api/ ./apps/api/
RUN npm run build --workspace=@extroly/api

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/migrations ./migrations
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

```yaml
# docker-compose.yml

version: '3.8'
services:
  postgres:
    image: postgis/postgis:18-3.6
    environment:
      POSTGRES_DB: extroly_prod
      POSTGRES_USER: extroly
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:8-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  api:
    build: ./apps/api
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://extroly:${DB_PASSWORD}@postgres:5432/extroly_prod
      REDIS_URL: redis://redis:6379
      JWT_ACCESS_SECRET: ${JWT_ACCESS_SECRET}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET}
      R2_ACCOUNT_ID: ${R2_ACCOUNT_ID}
      R2_ACCESS_KEY: ${R2_ACCESS_KEY}
      R2_SECRET_KEY: ${R2_SECRET_KEY}
    depends_on:
      - postgres
      - redis

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/ssl
    depends_on:
      - api

volumes:
  postgres_data:
  redis_data:
```

**CI/CD (GitHub Actions):**

```yaml
# .github/workflows/deploy.yml

name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm test

  build-and-deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      # Build Docker image
      - name: Build API
        run: |
          docker build -t extroly-api:${{ github.sha }} ./apps/api
          docker tag extroly-api:${{ github.sha }} extroly-api:latest
      
      # Push to container registry
      - name: Push to ECR
        run: |
          aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin ${{ secrets.AWS_ACCOUNT_ID }}.dkr.ecr.us-east-1.amazonaws.com
          docker push extroly-api:latest
      
      # Deploy to ECS/Fargate
      - name: Deploy to AWS
        run: |
          aws ecs update-service --cluster extroly-prod --service api --force-new-deployment
```

**Hosting Recommendation:**

**Start with Render (Easiest):**
1. Create account at https://render.com
2. Connect GitHub repo
3. Create services:
   - Web Service (API) - $7/month
   - PostgreSQL - $7/month
   - Redis - $3/month
4. Set environment variables in dashboard
5. Deploy with one click

**Scale to AWS Later:**
- AWS ECS Fargate (API containers)
- RDS PostgreSQL + PostGIS
- ElastiCache Redis
- CloudFront CDN
- Route 53 DNS
- Target: $200-500/month at 10K users

---

### Phase 6: Testing & Launch (Weeks 15-20)

**Week 15-16: E2E Testing**

```bash
# Maestro E2E Tests (TASK-044-046)

apps/mobile/.maestro/
  ├── auth-flow.yaml
  │   - Launch app
  │   - Sign up with test email
  │   - Verify OTP
  │   - Complete onboarding
  │   - Assert Home screen visible
  │
  ├── activity-flow.yaml
  │   - Browse Home feed
  │   - Tap activity card
  │   - Join activity
  │   - Assert "You're going" badge
  │
  ├── map-flow.yaml
  │   - Switch to Explore → Map
  │   - Tap marker
  │   - View preview
  │   - Join from preview
  │
  └── messaging-flow.yaml
      - Join activity
      - Open activity chat
      - Send message
      - Assert message appears

# Run tests
maestro test apps/mobile/.maestro/
```

**Week 17-18: Beta Testing**

```bash
# TestFlight (iOS) + Internal Track (Android)

1. Recruit 100 Pune beta testers
   - 50 from your network
   - 30 university students (Symbiosis, COEP, Fergusson)
   - 20 from Pune Reddit/Facebook groups

2. Beta testing goals:
   - 50+ activities created
   - 200+ joins
   - 500+ messages sent
   - Critical bug discovery
   - UX feedback collection

3. Metrics dashboard:
   - Mixpanel / Amplitude
   - Crash reporting (Sentry)
   - User feedback (Typeform)

4. Weekly iterations based on feedback
```

**Week 19-20: Launch Preparation**

```bash
# Pre-launch Checklist

Backend:
 [x] All APIs functional
 [x] Database migrations complete
 [x] Redis caching working
 [x] Push notifications enabled
 [x] Error logging (Sentry)
 [x] Performance monitoring
 [x] Backup system
 [x] Rate limiting tuned
 [x] Security audit passed

Mobile:
 [x] All screens implemented
 [x] Offline mode working
 [x] Error states graceful
 [x] Loading states smooth
 [x] Animations polished
 [x] Accessibility validated
 [x] App Store assets ready
 [x] Privacy policy linked

Legal:
 [x] Terms of Service
 [x] Privacy Policy
 [x] DPDP Act compliance
 [x] Cookie policy
 [x] Content guidelines
 [x] Moderation procedures

Marketing:
 [x] Landing page (extroly.com)
 [x] Social media accounts
 [x] Press kit
 [x] Launch announcement
 [x] University partnerships
 [x] Influencer outreach
```

---

## Critical Decisions Needed

### 1. R2 Credential Rotation (URGENT)
**Issue:** R2 credentials exposed in earlier tool output
**Action:** Rotate immediately, update `.env`, restart API
**Owner:** You
**Deadline:** Today

### 2. Hosting Provider Selection
**Options:**
- Render (easiest, $20/month, good for MVP)
- AWS (scalable, $200+/month, complex setup)
**Recommendation:** Start with Render, migrate to AWS at 10K users
**Decision needed:** This week

### 3. Mapbox Budget
**Costs:**
- Free tier: 50K map loads/month
- Beyond: $0.50 per 1,000 loads
**Estimated:** $0-50/month for MVP, $200-500/month at scale
**Decision needed:** Before Week 3

### 4. Launch Date
**Target:** March 15, 2027 (20 weeks from now)
**Gate:** All safety features + map + messaging working
**Backup:** April 15, 2027 (if critical issues)
**Decision needed:** Next sprint planning

---

## Daily Standup Template

```markdown
## Today's Goals
- [ ] Task 1
- [ ] Task 2
- [ ] Task 3

## Blockers
- None / [Issue description]

## Questions
- [Question for review]

## Progress Metrics
- Tests passing: X/Y
- Features complete: Z%
- Known bugs: N
```

---

## Success Criteria

### MVP Launch Ready When:
✅ All 47 MVP screens implemented  
✅ Safety center operational  
✅ Map discovery working  
✅ Real-time chat functional  
✅ 60+ integration tests passing  
✅ <100ms API latency P95  
✅ 99%+ crash-free rate  
✅ 50+ seed activities in Pune  
✅ 100 beta testers recruited  
✅ Legal docs published  
✅ Monitoring & alerting live  
✅ Backup system operational  

---

**Next Step:** Start Week 1 → Safety Center (TASK-039) 🛡️

Good luck! You're building something special. 🚀
