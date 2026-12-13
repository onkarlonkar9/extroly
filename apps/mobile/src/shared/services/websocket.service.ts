/**
 * WebSocket Service for Real-Time Messaging
 * 
 * Connects to the backend /realtime namespace for:
 * - Real-time message delivery
 * - Typing indicators
 * - Read receipts
 * - Presence/online status
 * 
 * Uses Socket.IO client with automatic reconnection and event handling.
 */

import { io, Socket } from 'socket.io-client';
import { mobileEnv } from '../config/env';

export interface MessageEvent {
  id: string;
  conversationId: string;
  kind: 'TEXT' | 'SYSTEM';
  sender: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
  } | null;
  body: string | null;
  clientMessageId?: string;
  createdAt: string;
  isHiddenBlockedUser?: boolean;
}

export interface TypingEvent {
  conversationId: string;
  userId: string;
  displayName: string;
  isTyping: boolean;
}

export interface ReadEvent {
  conversationId: string;
  unreadCount: number;
  lastReadMessageId: string;
  lastReadAt: string;
}

export interface SystemEvent {
  messageId: string;
  conversationId: string;
  eventType: 'JOINED' | 'LEFT' | 'REMOVED' | 'SCHEDULE_UPDATED' | 'VENUE_UPDATED' | 'CANCELLED' | 'CONNECTED';
  body: string;
  activityUpdatedFields?: Record<string, unknown>;
  createdAt: string;
}

export interface MessageAck {
  clientMessageId: string;
  messageId: string;
  status: 'SENT';
  createdAt: string;
  idempotent?: boolean;
}

export interface JoinAck {
  joined: boolean;
  conversationId: string;
  roomStatus: string;
}

export interface ErrorEvent {
  code: string;
  message: string;
  conversationId?: string;
  clientMessageId?: string | null;
}

type EventCallback<T> = (data: T) => void;

/**
 * Singleton WebSocket service for real-time messaging
 */
class WebSocketService {
  private static instance: WebSocketService;
  private socket: Socket | null = null;
  private isConnecting = false;
  private authToken: string | null = null;

  // Event listeners storage
  private messageListeners: Set<EventCallback<MessageEvent>> = new Set();
  private typingStartListeners: Set<EventCallback<TypingEvent>> = new Set();
  private typingStopListeners: Set<EventCallback<TypingEvent>> = new Set();
  private readListeners: Set<EventCallback<ReadEvent>> = new Set();
  private systemEventListeners: Set<EventCallback<SystemEvent>> = new Set();
  private messageAckListeners: Set<EventCallback<MessageAck>> = new Set();
  private messageErrorListeners: Set<EventCallback<ErrorEvent>> = new Set();
  private conversationErrorListeners: Set<EventCallback<ErrorEvent>> = new Set();
  private connectionListeners: Set<EventCallback<boolean>> = new Set();

  private constructor() {}

  static getInstance(): WebSocketService {
    if (!WebSocketService.instance) {
      WebSocketService.instance = new WebSocketService();
    }
    return WebSocketService.instance;
  }

  /**
   * Connect to WebSocket server with authentication token
   */
  connect(token: string): void {
    if (this.socket?.connected) {
      console.log('[WebSocket] Already connected');
      return;
    }

    if (this.isConnecting) {
      console.log('[WebSocket] Connection already in progress');
      return;
    }

    this.authToken = token;
    this.isConnecting = true;

    const wsUrl = mobileEnv.wsUrl;

    console.log('[WebSocket] Connecting to:', wsUrl);

    this.socket = io(wsUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity,
      timeout: 20000,
    });

    this.setupEventListeners();
    this.isConnecting = false;
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    console.log('[WebSocket] Disconnecting...');
    this.socket?.disconnect();
    this.socket = null;
    this.authToken = null;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  /**
   * Join a conversation room to receive real-time events
   */
  joinConversation(conversationId: string): void {
    if (!this.socket?.connected) {
      console.warn('[WebSocket] Cannot join conversation - not connected');
      return;
    }

    console.log('[WebSocket] Joining conversation:', conversationId);
    this.socket.emit('conversation:join', { conversationId });
  }

  /**
   * Leave a conversation room
   */
  leaveConversation(conversationId: string): void {
    if (!this.socket?.connected) {
      return;
    }

    console.log('[WebSocket] Leaving conversation:', conversationId);
    this.socket.emit('conversation:leave', { conversationId });
  }

  /**
   * Send a text message
   */
  sendMessage(conversationId: string, body: string, clientMessageId: string): void {
    if (!this.socket?.connected) {
      console.warn('[WebSocket] Cannot send message - not connected');
      return;
    }

    this.socket.emit('message:send', {
      conversationId,
      body,
      clientMessageId,
    });
  }

  /**
   * Mark conversation as read up to a specific message
   */
  markAsRead(conversationId: string, lastReadMessageId: string): void {
    if (!this.socket?.connected) {
      return;
    }

    this.socket.emit('conversation:read', {
      conversationId,
      lastReadMessageId,
    });
  }

  /**
   * Send typing started indicator
   */
  startTyping(conversationId: string): void {
    if (!this.socket?.connected) {
      return;
    }

    this.socket.emit('typing:start', { conversationId });
  }

  /**
   * Send typing stopped indicator
   */
  stopTyping(conversationId: string): void {
    if (!this.socket?.connected) {
      return;
    }

    this.socket.emit('typing:stop', { conversationId });
  }

  /**
   * Register listener for new messages
   */
  onMessage(callback: EventCallback<MessageEvent>): () => void {
    this.messageListeners.add(callback);
    return () => this.messageListeners.delete(callback);
  }

  /**
   * Register listener for typing started events
   */
  onTypingStart(callback: EventCallback<TypingEvent>): () => void {
    this.typingStartListeners.add(callback);
    return () => this.typingStartListeners.delete(callback);
  }

  /**
   * Register listener for typing stopped events
   */
  onTypingStop(callback: EventCallback<TypingEvent>): () => void {
    this.typingStopListeners.add(callback);
    return () => this.typingStopListeners.delete(callback);
  }

  /**
   * Register listener for read receipt events
   */
  onRead(callback: EventCallback<ReadEvent>): () => void {
    this.readListeners.add(callback);
    return () => this.readListeners.delete(callback);
  }

  /**
   * Register listener for system events (activity updates, etc)
   */
  onSystemEvent(callback: EventCallback<SystemEvent>): () => void {
    this.systemEventListeners.add(callback);
    return () => this.systemEventListeners.delete(callback);
  }

  /**
   * Register listener for message acknowledgements
   */
  onMessageAck(callback: EventCallback<MessageAck>): () => void {
    this.messageAckListeners.add(callback);
    return () => this.messageAckListeners.delete(callback);
  }

  /**
   * Register listener for message errors
   */
  onMessageError(callback: EventCallback<ErrorEvent>): () => void {
    this.messageErrorListeners.add(callback);
    return () => this.messageErrorListeners.delete(callback);
  }

  /**
   * Register listener for conversation errors
   */
  onConversationError(callback: EventCallback<ErrorEvent>): () => void {
    this.conversationErrorListeners.add(callback);
    return () => this.conversationErrorListeners.delete(callback);
  }

  /**
   * Register listener for connection status changes
   */
  onConnectionChange(callback: EventCallback<boolean>): () => void {
    this.connectionListeners.add(callback);
    // Immediately call with current status
    if (this.socket) {
      callback(this.socket.connected);
    }
    return () => this.connectionListeners.delete(callback);
  }

  /**
   * Setup all Socket.IO event listeners
   */
  private setupEventListeners(): void {
    if (!this.socket) return;

    // Connection events
    this.socket.on('connect', () => {
      console.log('[WebSocket] Connected');
      this.connectionListeners.forEach((cb) => cb(true));
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[WebSocket] Disconnected:', reason);
      this.connectionListeners.forEach((cb) => cb(false));
    });

    this.socket.on('connect_error', (error) => {
      console.error('[WebSocket] Connection error:', error.message);
    });

    // Message events
    this.socket.on('message:new', (data: MessageEvent) => {
      console.log('[WebSocket] New message:', data.id);
      this.messageListeners.forEach((cb) => cb(data));
    });

    this.socket.on('message:ack', (data: MessageAck) => {
      console.log('[WebSocket] Message ack:', data.clientMessageId);
      this.messageAckListeners.forEach((cb) => cb(data));
    });

    this.socket.on('message:error', (data: ErrorEvent) => {
      console.error('[WebSocket] Message error:', data);
      this.messageErrorListeners.forEach((cb) => cb(data));
    });

    // Typing events
    this.socket.on('typing:start', (data: TypingEvent) => {
      console.log('[WebSocket] Typing start:', data.userId);
      this.typingStartListeners.forEach((cb) => cb(data));
    });

    this.socket.on('typing:stop', (data: TypingEvent) => {
      console.log('[WebSocket] Typing stop:', data.userId);
      this.typingStopListeners.forEach((cb) => cb(data));
    });

    // Read receipt events
    this.socket.on('conversation:read', (data: ReadEvent) => {
      console.log('[WebSocket] Read receipt:', data.conversationId);
      this.readListeners.forEach((cb) => cb(data));
    });

    // System events
    this.socket.on('conversation:system_event', (data: SystemEvent) => {
      console.log('[WebSocket] System event:', data.eventType);
      this.systemEventListeners.forEach((cb) => cb(data));
    });

    // Error events
    this.socket.on('conversation:error', (data: ErrorEvent) => {
      console.error('[WebSocket] Conversation error:', data);
      this.conversationErrorListeners.forEach((cb) => cb(data));
    });

    // Reconnection
    this.socket.on('reconnect', (attemptNumber) => {
      console.log('[WebSocket] Reconnected after', attemptNumber, 'attempts');
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('[WebSocket] Reconnection attempt', attemptNumber);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('[WebSocket] Reconnection failed');
    });
  }
}

export const websocketService = WebSocketService.getInstance();
export default websocketService;
