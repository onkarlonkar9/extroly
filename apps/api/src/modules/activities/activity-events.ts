export interface ActivityJoinedEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  userId: string;
  conversationId: string;
  joinedCount: number;
}

export interface ActivityJoinRequestedEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  requesterUserId: string;
  requestId: string;
}

export interface ActivityLeftEvent {
  activityId: string;
  activityTitle: string;
  hostUserId: string;
  userId: string;
  promotedUserId: string | null;
  joinedCount: number;
  isLateCancel: boolean;
}

export interface ActivitySystemChatEvent {
  activityId: string;
  activityTitle: string;
  conversationId: string;
  messageId: string;
  eventType: 'JOINED' | 'LEFT' | 'REMOVED' | 'SCHEDULE_UPDATED' | 'VENUE_UPDATED' | 'CANCELLED';
  body: string;
  createdAt: Date | string;
  affectedUserId?: string;
  activityUpdatedFields?: string[];
}
