# Socket.IO Scaling & Real-Time Architecture

> **Document:** Technical Deep-Dive  
> **Focus:** WebSocket infrastructure, horizontal scaling, reliability  
> **Target:** 10K+ concurrent connections, 99.9% uptime

---

## Table of Contents

1. [Socket.IO Architecture Overview](#1-socketio-architecture-overview)
2. [Redis Adapter for Multi-Instance](#2-redis-adapter-for-multi-instance)
3. [Connection Management](#3-connection-management)
4. [Message Delivery Guarantees](#4-message-delivery-guarantees)
5. [Performance Optimization](#5-performance-optimization)
6. [Monitoring & Debugging](#6-monitoring--debugging)
7. [Scaling Timeline](#7-scaling-timeline)

---

## 1. Socket.IO Architecture Overview

### 1.1 Why Socket.IO?

**Requirements:**
- Real-time bidirectional communication (chat messages)
- Automatic reconnection on network drops
- Fallback to HTTP long-polling
- Room-based broadcasting (activity group chats)
- Cross-browser/mobile compatibility

**Alternatives Considered:**
- Raw WebSockets: ❌ No auto-reconnect, no rooms
- Server-Sent Events: ❌ One-way only
- GraphQL Subscriptions: ❌ Overhead for simple chat
- **Socket.IO:** ✅ Mature, battle-tested, feature-complete

### 1.2 Single-Instance Architecture (MVP)

```
┌─────────────────────────────────────────────────────┐
│ Mobile Clients (100-1000 users)                     │
│ ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐            │
│ │User 1│  │User 2│  │User 3│  │User N│            │
│ └──┬───┘  └──┬───┘  └──┬───┘  └──┬───┘            │
│    │         │         │         │                  │
│    └─────────┴─────────┴─────────┘                  │
│              │                                       │
│              │ WSS (Socket.IO)                      │
│              ▼                                       │
│    ┌─────────────────────────┐                     │
│    │ NestJS API Server       │                     │
│    │ Port 3000               │                     │
│    │ ┌─────────────────────┐ │                     │
│    │ │ MessagingGateway    │ │                     │
│    │ │ - Auth handshake    │ │                     │
│    │ │ - Room join/leave   │ │                     │
│    │ │ - Message broadcast │ │                     │
│    │ └─────────────────────┘ │                     │
│    └─────────────────────────┘                     │
│              │                                       │
│              ▼                                       │
│    ┌─────────────────────────┐                     │
│    │ In-Memory Socket Store  │                     │
│    │ Map<userId, socketId[]> │                     │
│    └─────────────────────────┘                     │
└─────────────────────────────────────────────────────┘

Limitations:
✅ Simple to implement
✅ Low latency (<50ms)
✅ Works for <1,000 concurrent users
❌ No horizontal scaling
❌ Restart drops all connections
❌ Single point of failure
```

### 1.3 Multi-Instance Architecture (Scale Phase)

```
┌──────────────────────────────────────────────────────────┐
│ Mobile Clients (10K+ users)                              │
│ ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐      │
│ │User 1│  │User 2│  │User 3│  │User 4│  │User N│      │
│ └──┬───┘  └──┬───┘  └──┬───┘  └──┬───┘  └──┬───┘      │
│    │         │         │         │         │            │
│    └─────────┴─────────┼─────────┴─────────┘            │
│              │         │         │                       │
│              │         │         │                       │
│    ┌─────────▼─────────▼─────────▼──────────┐           │
│    │ Load Balancer (nginx / ALB)            │           │
│    │ Sticky Sessions (by user_id)           │           │
│    └─────────┬─────────┬─────────┬──────────┘           │
│              │         │         │                       │
│    ┌─────────▼──┐  ┌───▼─────────▼──┐  ┌──────────┐    │
│    │ API #1     │  │ API #2         │  │ API #N   │    │
│    │ Port 3001  │  │ Port 3002      │  │ Port 300N│    │
│    │            │  │                │  │          │    │
│    │ Gateway    │  │ Gateway        │  │ Gateway  │    │
│    └────┬───────┘  └────┬───────────┘  └────┬─────┘    │
│         │               │                    │          │
│         └───────────────┼────────────────────┘          │
│                         │                               │
│                         │ Pub/Sub                       │
│                         ▼                               │
│              ┌──────────────────────┐                  │
│              │ Redis                │                  │
│              │ ┌──────────────────┐ │                  │
│              │ │ Socket.IO Adapter│ │                  │
│              │ │ Pub/Sub Channels │ │                  │
│              │ └──────────────────┘ │                  │
│              │ ┌──────────────────┐ │                  │
│              │ │ User Presence    │ │                  │
│              │ │ userId -> instId │ │                  │
│              │ └──────────────────┘ │                  │
│              └──────────────────────┘                  │
│                         │                               │
│                         ▼                               │
│              ┌──────────────────────┐                  │
│              │ PostgreSQL           │                  │
│              │ Persistent Messages  │                  │
│              └──────────────────────┘                  │
└──────────────────────────────────────────────────────────┘

Benefits:
✅ Horizontal scaling (add more instances)
✅ Zero-downtime deploys (rolling restart)
✅ High availability (instance failure OK)
✅ Load distribution
✅ 10K+ concurrent connections
```

---

## 2. Redis Adapter for Multi-Instance

### 2.1 Installation & Setup

```bash
# Install Redis adapter
npm install @socket.io/redis-adapter ioredis --workspace=@extroly/api
```

```typescript
// apps/api/src/modules/messaging/adapters/redis-io.adapter.ts

import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';

export class RedisIoAdapter extends IoAdapter {
  private adapterConstructor: ReturnType<typeof createAdapter>;

  async connectToRedis(): Promise<void> {
    const pubClient = createClient({
      url: process.env.REDIS_URL,
      // Connection pool settings
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            return new Error('Redis connection failed after 10 retries');
          }
          return Math.min(retries * 50, 500); // Exponential backoff
        },
      },
    });

    const subClient = pubClient.duplicate();

    await Promise.all([
      pubClient.connect(),
      subClient.connect(),
    ]);

    this.adapterConstructor = createAdapter(pubClient, subClient);

    console.log('Socket.IO Redis adapter connected');
  }

  createIOServer(port: number, options?: ServerOptions): any {
    const server = super.createIOServer(port, options);
    server.adapter(this.adapterConstructor);
    return server;
  }
}
```

```typescript
// apps/api/src/main.ts

import { RedisIoAdapter } from './modules/messaging/adapters/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable Redis adapter for Socket.IO
  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  await app.listen(3000);
}
```

### 2.2 How Redis Adapter Works

**Message Flow:**

```
User A (connected to API #1) sends message to room "activity-123"

1. API #1 receives message via Socket.IO
2. API #1 persists to PostgreSQL
3. API #1 publishes to Redis:
   PUBLISH "socket.io#activity-123#" '{"type":"message","data":{...}}'

4. Redis broadcasts to all subscribed instances
   - API #1 ✅ (receives own message, skips sender socket)
   - API #2 ✅ (receives, broadcasts to local clients in room)
   - API #N ✅ (receives, broadcasts to local clients in room)

5. User B (connected to API #2) receives message in real-time
```

**Redis Channels:**

```
socket.io#room-name#         → Room broadcasts
socket.io-request#           → Request/response
socket.io-response#          → Request/response
```

### 2.3 Sticky Sessions (Load Balancer)

**Why Needed:** Socket.IO requires consistent routing to same server

**nginx Configuration:**

```nginx
# /etc/nginx/nginx.conf

upstream socketio_backend {
  # Use IP hash for sticky sessions
  ip_hash;
  
  server api-1.extroly.local:3001;
  server api-2.extroly.local:3002;
  server api-3.extroly.local:3003;
}

server {
  listen 443 ssl http2;
  server_name api.extroly.com;

  # SSL certificates
  ssl_certificate /etc/ssl/certs/extroly.crt;
  ssl_certificate_key /etc/ssl/private/extroly.key;

  # WebSocket upgrade
  location /realtime {
    proxy_pass http://socketio_backend;
    
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    
    # Increase timeouts for long-lived connections
    proxy_read_timeout 86400s;
    proxy_send_timeout 86400s;
  }

  # REST API (no sticky sessions needed)
  location /api {
    proxy_pass http://socketio_backend;
    # Standard proxy headers
  }
}
```

**AWS ALB Configuration:**

```yaml
# CloudFormation / Terraform
Resources:
  TargetGroup:
    Type: AWS::ElasticLoadBalancingV2::TargetGroup
    Properties:
      Stickiness:
        Enabled: true
        Type: app_cookie
        AppCookieName: io # Socket.IO cookie
        DurationSeconds: 86400 # 24 hours
```

---

## 3. Connection Management

### 3.1 Authentication & Session Validation

```typescript
// apps/api/src/modules/messaging/messaging.gateway.ts

@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: process.env.CORS_ORIGINS?.split(',') },
  transports: ['websocket', 'polling'],
})
export class MessagingGateway 
  implements OnGatewayConnection, OnGatewayDisconnect 
{
  constructor(
    private authService: AuthService,
    private redisService: RedisService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      // 1. Extract token from handshake
      const token = client.handshake.auth.token;
      if (!token) {
        throw new UnauthorizedException('Token missing');
      }

      // 2. Verify JWT
      const payload = await this.authService.verifyAccessToken(token);

      // 3. Check if session is valid (not revoked)
      const sessionValid = await this.redisService.checkSession(
        payload.userId,
        payload.sessionId,
      );
      if (!sessionValid) {
        throw new UnauthorizedException('Session revoked');
      }

      // 4. Store user data in socket
      client.data.userId = payload.userId;
      client.data.sessionId = payload.sessionId;

      // 5. Join user's personal room
      await client.join(`user:${payload.userId}`);

      // 6. Join all conversation rooms
      const conversations = await this.getUserConversations(payload.userId);
      for (const conv of conversations) {
        await client.join(`conversation:${conv.id}`);
      }

      // 7. Track connection in Redis (for presence)
      await this.redisService.setex(
        `socket:presence:${payload.userId}`,
        180, // 3 minutes
        client.id,
      );

      // 8. Emit connection success
      client.emit('connected', {
        userId: payload.userId,
        rooms: conversations.map(c => c.id),
      });

      console.log(`✅ User ${payload.userId} connected (socket: ${client.id})`);

    } catch (error) {
      console.error('WebSocket auth failed:', error.message);
      client.emit('error', { 
        code: 'AUTH_FAILED',
        message: 'Authentication failed',
      });
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    
    if (userId) {
      // Remove presence indicator
      await this.redisService.del(`socket:presence:${userId}`);
      console.log(`❌ User ${userId} disconnected (socket: ${client.id})`);
    }
  }
}
```

### 3.2 Periodic Session Revalidation

**Problem:** User's session may be revoked (logout, password reset) while WebSocket is connected

**Solution:** Periodic revalidation

```typescript
// apps/api/src/modules/messaging/messaging.gateway.ts

@WebSocketGateway()
export class MessagingGateway {
  
  async onModuleInit() {
    // Revalidate all connections every 5 minutes
    setInterval(() => {
      this.revalidateAllConnections();
    }, 5 * 60 * 1000);
  }

  private async revalidateAllConnections() {
    const sockets = await this.server.fetchSockets();

    for (const socket of sockets) {
      const { userId, sessionId } = socket.data;

      if (!userId || !sessionId) continue;

      // Check if session still valid
      const isValid = await this.authService.isSessionValid(
        userId,
        sessionId,
      );

      if (!isValid) {
        console.log(`⚠️  Session expired for user ${userId}, disconnecting`);
        socket.emit('session_expired', {
          message: 'Your session has expired. Please log in again.',
        });
        socket.disconnect();
      }
    }
  }
}
```

### 3.3 Connection Limits & Rate Limiting

```typescript
// Prevent abuse: Max 3 concurrent connections per user

@WebSocketGateway()
export class MessagingGateway {
  
  async handleConnection(client: Socket) {
    // ... auth code ...

    // Check concurrent connections
    const userSockets = await this.server.in(`user:${userId}`).fetchSockets();
    
    if (userSockets.length > 3) {
      client.emit('error', {
        code: 'TOO_MANY_CONNECTIONS',
        message: 'Maximum 3 concurrent connections allowed',
      });
      client.disconnect();
      return;
    }

    // ... continue ...
  }

  @SubscribeMessage('send_message')
  @UseGuards(WsRateLimitGuard) // 15 messages / 10 seconds
  async handleMessage(client: Socket, payload: SendMessageDto) {
    // ... message handling ...
  }
}
```

---

## 4. Message Delivery Guarantees

### 4.1 At-Least-Once Delivery

**Strategy:** Persist to PostgreSQL first, then broadcast

```typescript
@SubscribeMessage('send_message')
async handleMessage(
  client: Socket,
  payload: { conversationId: string; text: string; clientMessageId: string },
) {
  const userId = client.data.userId;

  try {
    // 1. Verify membership
    const isMember = await this.verifyMembership(payload.conversationId, userId);
    if (!isMember) {
      client.emit('error', { code: 'NOT_MEMBER' });
      return;
    }

    // 2. ✅ PERSIST TO DATABASE FIRST (durability)
    const message = await this.messagingService.createMessage({
      conversationId: payload.conversationId,
      senderUserId: userId,
      text: payload.text,
      clientMessageId: payload.clientMessageId,
    });

    // 3. Acknowledge to sender ASAP
    client.emit('message_ack', {
      clientMessageId: payload.clientMessageId,
      serverMessageId: message.id,
      timestamp: message.createdAt,
    });

    // 4. Broadcast to room (all instances via Redis)
    this.server
      .to(`conversation:${payload.conversationId}`)
      .except(client.id) // Don't send back to sender
      .emit('new_message', {
        messageId: message.id,
        conversationId: payload.conversationId,
        senderId: userId,
        senderName: message.senderName,
        senderAvatar: message.senderAvatar,
        text: message.text,
        timestamp: message.createdAt,
      });

    // 5. Send push notification to offline users
    this.sendPushToOfflineMembers(payload.conversationId, userId, message);

  } catch (error) {
    // If anything fails, sender knows via error event
    client.emit('error', {
      code: 'MESSAGE_FAILED',
      clientMessageId: payload.clientMessageId,
      message: error.message,
    });
  }
}
```

### 4.2 Idempotency (Prevent Duplicates)

**Problem:** Network glitch causes client to resend same message

**Solution:** Use `clientMessageId` as idempotency key

```typescript
// apps/api/src/modules/messaging/messaging.service.ts

async createMessage(dto: CreateMessageDto) {
  // Check if message already exists (idempotency)
  const existing = await this.db
    .select()
    .from(messagesSchema)
    .where(
      and(
        eq(messagesSchema.conversationId, dto.conversationId),
        eq(messagesSchema.senderUserId, dto.senderUserId),
        eq(messagesSchema.clientMessageId, dto.clientMessageId),
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    // Message already exists, return it (idempotent)
    return existing[0];
  }

  // Insert new message
  const [message] = await this.db
    .insert(messagesSchema)
    .values({
      id: generateUuid(),
      conversationId: dto.conversationId,
      senderUserId: dto.senderUserId,
      messageType: 'TEXT',
      text: dto.text,
      clientMessageId: dto.clientMessageId,
      deliveryStatus: 'SENT',
      createdAt: new Date(),
    })
    .returning();

  return message;
}
```

### 4.3 Offline Message Queue

**Problem:** User is offline when message is sent

**Solution:** Push notification + pull on reconnect

```typescript
// When user reconnects, send missed messages

@SubscribeMessage('sync')
async handleSync(
  client: Socket,
  payload: { lastSeenMessageId?: string },
) {
  const userId = client.data.userId;

  // Get all conversations user is in
  const conversations = await this.getUserConversations(userId);

  // For each conversation, send new messages
  for (const conv of conversations) {
    const newMessages = await this.getMessagesAfter(
      conv.id,
      payload.lastSeenMessageId,
    );

    if (newMessages.length > 0) {
      client.emit('sync_messages', {
        conversationId: conv.id,
        messages: newMessages,
      });
    }
  }
}
```

---

## 5. Performance Optimization

### 5.1 Connection Pooling

```typescript
// Limit concurrent connections per server

const io = new Server(httpServer, {
  maxHttpBufferSize: 1e6, // 1MB max message size
  pingTimeout: 60000, // 60s ping timeout
  pingInterval: 25000, // 25s ping interval
  
  // Increase concurrent connections
  transports: ['websocket', 'polling'],
  allowUpgrades: true,
  
  // Connection limits
  perMessageDeflate: false, // Disable compression (CPU expensive)
});
```

### 5.2 Room Join/Leave Optimization

**Problem:** User joins 50 conversations, slow to join all rooms

**Solution:** Lazy join rooms on first message

```typescript
// Join conversation room on-demand

@SubscribeMessage('send_message')
async handleMessage(client: Socket, payload: SendMessageDto) {
  const roomName = `conversation:${payload.conversationId}`;

  // Check if already in room
  const rooms = Array.from(client.rooms);
  if (!rooms.includes(roomName)) {
    // Verify membership first
    const isMember = await this.verifyMembership(...);
    if (!isMember) {
      client.emit('error', { code: 'NOT_MEMBER' });
      return;
    }

    // Join room lazily
    await client.join(roomName);
  }

  // ... send message ...
}
```

### 5.3 Message Batching (Future Optimization)

**Problem:** High message rate (typing indicators, presence)

**Solution:** Batch non-critical events

```typescript
// Batch typing indicators (send every 500ms, not every keystroke)

private typingBuffer = new Map<string, Set<string>>();

@SubscribeMessage('typing')
handleTyping(client: Socket, payload: { conversationId: string }) {
  const userId = client.data.userId;
  const roomId = payload.conversationId;

  // Add to buffer
  if (!this.typingBuffer.has(roomId)) {
    this.typingBuffer.set(roomId, new Set());
  }
  this.typingBuffer.get(roomId)!.add(userId);
}

// Flush buffer every 500ms
async onModuleInit() {
  setInterval(() => {
    this.flushTypingIndicators();
  }, 500);
}

private flushTypingIndicators() {
  for (const [roomId, userIds] of this.typingBuffer.entries()) {
    if (userIds.size > 0) {
      this.server.to(`conversation:${roomId}`).emit('typing_users', {
        conversationId: roomId,
        userIds: Array.from(userIds),
      });
    }
  }
  this.typingBuffer.clear();
}
```

---

## 6. Monitoring & Debugging

### 6.1 Key Metrics to Track

```typescript
// Add Prometheus metrics

import { Counter, Gauge, Histogram } from 'prom-client';

export class MessagingGateway {
  private connectedClients = new Gauge({
    name: 'socketio_connected_clients',
    help: 'Number of currently connected WebSocket clients',
  });

  private messagesReceived = new Counter({
    name: 'socketio_messages_received_total',
    help: 'Total messages received',
    labelNames: ['conversation_id'],
  });

  private messageLatency = new Histogram({
    name: 'socketio_message_latency_seconds',
    help: 'Message round-trip latency',
    buckets: [0.01, 0.05, 0.1, 0.5, 1],
  });

  async handleConnection(client: Socket) {
    this.connectedClients.inc();
    // ... auth ...
  }

  async handleDisconnect(client: Socket) {
    this.connectedClients.dec();
  }

  @SubscribeMessage('send_message')
  async handleMessage(client: Socket, payload: any) {
    const start = Date.now();

    this.messagesReceived.inc({ conversation_id: payload.conversationId });

    // ... handle message ...

    const duration = (Date.now() - start) / 1000;
    this.messageLatency.observe(duration);
  }
}
```

### 6.2 Grafana Dashboard

```yaml
# Grafana dashboard metrics
panels:
  - title: "WebSocket Connections"
    metric: socketio_connected_clients
    target: 1000 (MVP), 10000 (Scale)

  - title: "Messages/Second"
    metric: rate(socketio_messages_received_total[1m])
    target: 10/sec (MVP), 100/sec (Scale)

  - title: "Message Latency P95"
    metric: histogram_quantile(0.95, socketio_message_latency_seconds)
    target: <100ms

  - title: "Redis Pub/Sub Lag"
    metric: redis_pubsub_channels_lag_seconds
    alert: >500ms
```

### 6.3 Debug Logging

```typescript
// Enable Socket.IO debug logs

// Local development
localStorage.debug = 'socket.io-client:*';

// Server-side
DEBUG=socket.io:* npm run start:dev

// Or programmatically
import Debug from 'debug';
const debug = Debug('extroly:socketio');

debug('User %s connected to room %s', userId, roomId);
```

---

## 7. Scaling Timeline

### Phase 1: MVP (0-1K users) - Single Instance
```
Infrastructure:
├─ 1 API server (Render Web Service, $7/month)
├─ Redis (Render, $3/month)
├─ No load balancer needed
└─ Total: $10/month

Capacity:
├─ 1,000 concurrent WebSocket connections
├─ 10 messages/second
├─ <50ms latency
```

### Phase 2: Growth (1K-10K users) - Multi-Instance
```
Infrastructure:
├─ 3 API servers (AWS ECS Fargate, $200/month)
├─ Redis (ElastiCache, $50/month)
├─ ALB with sticky sessions ($20/month)
└─ Total: $270/month

Capacity:
├─ 10,000 concurrent WebSocket connections
├─ 100 messages/second
├─ <100ms latency
```

### Phase 3: Scale (10K-100K users) - Dedicated WS Servers
```
Infrastructure:
├─ 3 REST API servers (stateless)
├─ 5 WebSocket-only servers (Socket.IO)
├─ Redis Cluster (3 nodes, $200/month)
├─ ALB ($50/month)
└─ Total: $700/month

Capacity:
├─ 100,000 concurrent WebSocket connections
├─ 1,000 messages/second
├─ <150ms latency
```

---

## 8. Implementation Checklist

### Week 7-8: Basic Socket.IO (MVP)
- [x] Install Socket.IO + Redis adapter *(done per TASK-032)*
- [x] Implement JWT handshake auth *(done)*
- [x] Handle connection/disconnection *(done)*
- [x] Implement send_message event *(done)*
- [x] PostgreSQL persistence first *(done)*
- [ ] Test with 2 real devices
- [ ] Verify reconnection works

### Week 9: Reliability
- [ ] Add idempotency (clientMessageId)
- [ ] Implement sync on reconnect
- [ ] Add offline push notifications
- [ ] Test message delivery after network drop
- [ ] Add rate limiting (15 msgs/10sec)

### Week 10: Monitoring
- [ ] Add Prometheus metrics
- [ ] Set up Grafana dashboard
- [ ] Configure alerts (latency >100ms)
- [ ] Load test (100 concurrent users)
- [ ] Measure P95 latency

### Month 3-6: Scale Prep
- [ ] Deploy Redis adapter
- [ ] Configure nginx sticky sessions
- [ ] Test multi-instance broadcasting
- [ ] Deploy 2nd API instance
- [ ] Verify cross-instance messages

---

## 9. Troubleshooting

### Issue: Messages not delivered across instances

**Check:**
```bash
# Verify Redis Pub/Sub working
redis-cli
> SUBSCRIBE socket.io#*

# Should see messages when users send chat
```

**Fix:** Ensure Redis adapter connected before server starts

### Issue: High latency (>200ms)

**Check:**
1. Redis round-trip time: `redis-cli --latency`
2. Database query time: Enable slow query log
3. Network latency: Check client <-> server ping

**Fix:** Add Redis caching for user presence, optimize DB queries

### Issue: Connections drop frequently

**Check:**
1. nginx timeout too short (should be 86400s)
2. Load balancer health checks killing connections
3. Ping timeout too aggressive (increase to 60s)

**Fix:**
```typescript
const io = new Server(httpServer, {
  pingTimeout: 60000, // Increase from default 20s
  pingInterval: 25000,
});
```

---

## 10. References

- **Socket.IO Docs:** https://socket.io/docs/v4/
- **Redis Adapter:** https://socket.io/docs/v4/redis-adapter/
- **Scaling Guide:** https://socket.io/docs/v4/performance-tuning/
- **NestJS WebSockets:** https://docs.nestjs.com/websockets/gateways

---

**Next:** Test Socket.IO with 2 devices, verify message delivery

**Reference:** `IMMEDIATE_ACTION_PLAN.md` § Phase 3 (Real-time Messaging)

---

*Real-time is hard. Plan for failure, test thoroughly.* 🚀
