import { Logger } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import type { AppConfig } from '../../../config/env.config';
import { isCorsOriginAllowed } from '../../../bootstrap';

/** Socket.IO Redis Pub/Sub adapter. The two duplicated ioredis clients are owned here. */
export class RedisIoAdapter extends IoAdapter {
  private readonly adapterLogger = new Logger(RedisIoAdapter.name);
  private readonly pubClient: Redis;
  private readonly subClient: Redis;
  private adapterConstructor?: ReturnType<typeof createAdapter>;
  private closed = false;

  constructor(
    app: INestApplication,
    redis: Redis,
    private readonly config: AppConfig,
  ) {
    super(app);
    // Create duplicated clients with enableOfflineQueue: true for Socket.IO adapter
    // The adapter needs to queue commands until Redis is ready
    this.pubClient = redis.duplicate({ 
      connectionName: 'extroly-socket-pub',
      enableOfflineQueue: true,
    });
    this.subClient = redis.duplicate({ 
      connectionName: 'extroly-socket-sub',
      enableOfflineQueue: true,
    });
    this.pubClient.on('error', (error) =>
      this.adapterLogger.warn({ err: error }, 'Socket.IO Redis publisher connection error'),
    );
    this.subClient.on('error', (error) =>
      this.adapterLogger.warn({ err: error }, 'Socket.IO Redis subscriber connection error'),
    );
  }

  async connectToRedis(): Promise<void> {
    // Wait for Redis clients to be ready before creating adapter
    await Promise.all([
      this.waitUntilReady(this.pubClient),
      this.waitUntilReady(this.subClient),
    ]).catch((error: unknown) => {
      // Keep the REST API available while Redis reconnects. Socket handshakes still fail
      // closed if presence/revocation checks cannot safely initialize.
      this.adapterLogger.warn({ err: error }, 'Socket.IO Redis adapter is waiting for Redis');
    });

    // Now create the adapter after clients are ready
    this.adapterConstructor = createAdapter(this.pubClient, this.subClient, {
      key: 'extroly:realtime',
    });
  }

  override createIOServer(port: number | undefined, options?: ServerOptions): Server {
    const adapterConstructor = this.adapterConstructor;
    if (!adapterConstructor) {
      throw new Error('Socket.IO Redis adapter has not connected.');
    }
    const serverOptions = {
      ...options,
      path: options?.path ?? '/socket.io',
      serveClient: options?.serveClient ?? true,
      adapter: adapterConstructor,
      transports: ['websocket', 'polling'],
      cors: {
        ...options?.cors,
        origin: (origin, callback) => callback(null, isCorsOriginAllowed(origin, this.config)),
      },
    } as ServerOptions;
    const server = super.createIOServer(port, serverOptions);
    return server;
  }

  override async close(server: Server): Promise<void> {
    await super.close(server);
    if (this.closed) return;
    this.closed = true;
    await Promise.all([this.quit(this.pubClient), this.quit(this.subClient)]);
  }

  private async waitUntilReady(client: Redis): Promise<void> {
    if (client.status === 'ready') return;
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('Socket.IO Redis clients did not become ready in time.'));
      }, 5_000);
      const onReady = () => {
        cleanup();
        resolve();
      };
      const cleanup = () => {
        clearTimeout(timeout);
        client.off('ready', onReady);
      };
      client.once('ready', onReady);
    });
  }

  private async quit(client: Redis): Promise<void> {
    if (client.status === 'ready') await client.quit().catch(() => client.disconnect());
    else client.disconnect();
  }
}
