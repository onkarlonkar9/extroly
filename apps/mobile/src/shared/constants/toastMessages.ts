/**
 * Standardized toast notification messages for EXTROLY mobile app.
 * Provides consistent, user-friendly messaging across all features.
 */

export const TOAST_MESSAGES = {
  // Network errors
  OFFLINE: "You're offline. Reconnect to continue.",
  CONNECTION_ERROR: 'Connection lost. Check your network and try again.',
  REQUEST_TIMEOUT: 'Request timed out. Please try again.',

  // Activity actions
  ACTIVITY_SAVED: 'Plan saved for later',
  ACTIVITY_UNSAVED: 'Removed from saved plans',
  ACTIVITY_SAVE_ERROR: "Couldn't save plan",
  ACTIVITY_UNSAVE_ERROR: "Couldn't remove saved plan",
  ACTIVITY_JOIN_SUCCESS: "You're in! Check your Inbox for the group chat.",
  ACTIVITY_JOIN_ERROR: "Couldn't join this plan. Try again.",
  ACTIVITY_LEFT: 'You left the plan',
  ACTIVITY_LEAVE_ERROR: "Couldn't leave the plan. Try again.",
  ACTIVITY_CREATE_SUCCESS: 'Plan created! Share it to get your first join.',
  ACTIVITY_CREATE_ERROR: "Couldn't create your plan. Try again.",
  ACTIVITY_UPDATE_SUCCESS: 'Plan updated',
  ACTIVITY_UPDATE_ERROR: "Couldn't update the plan. Try again.",
  ACTIVITY_CANCEL_SUCCESS: 'Plan cancelled. Participants were notified.',
  ACTIVITY_CANCEL_ERROR: "Couldn't cancel the plan. Try again.",
  ACTIVITY_DELETE_SUCCESS: 'Plan deleted',

  // Connection requests
  CONNECTION_SENT: 'Connection request sent',
  CONNECTION_ACCEPTED: "You're now connected",
  CONNECTION_DECLINED: 'Request declined',
  CONNECTION_REMOVED: 'Connection removed',
  CONNECTION_REQUEST_ERROR: "Couldn't send connection request. Try again.",
  BLOCK_SUCCESS: 'User blocked',
  UNBLOCK_SUCCESS: 'User unblocked',

  // Community actions
  COMMUNITY_JOINED: "Joined! You'll see this circle's plans.",
  COMMUNITY_LEFT: 'You left the community',
  COMMUNITY_JOIN_ERROR: "Couldn't join community. Try again.",
  COMMUNITY_LEAVE_ERROR: "Couldn't leave community. Try again.",

  // Feedback and reports
  FEEDBACK_SENT: 'Thanks. Your private feedback was sent.',
  FEEDBACK_ERROR: "Couldn't save feedback. Your answers are still here—retry when ready.",
  REPORT_SENT: "Report submitted. We'll review it promptly.",
  REPORT_ERROR: "Couldn't submit report. Try again.",

  // Profile updates
  PROFILE_UPDATE_SUCCESS: 'Profile updated',
  PROFILE_UPDATE_ERROR: "Couldn't save changes. Try again.",
  AVATAR_UPLOAD_SUCCESS: 'Profile photo updated',
  AVATAR_UPLOAD_ERROR: "Couldn't upload photo. Try again.",

  // Messaging
  MESSAGE_SENT: 'Message sent',
  MESSAGE_ERROR: "Couldn't send message. Try again.",

  // Notifications
  NOTIFICATIONS_MARKED_READ: 'All caught up',
  PUSH_TOKEN_ERROR: "Couldn't register push notifications",

  // Generic
  SAVE_ERROR: "Changes couldn't be saved. Try again.",
  LOAD_ERROR: "Couldn't load content. Check your connection.",
  GENERIC_ERROR: 'Something went wrong. Please try again.',
  COPIED_TO_CLIPBOARD: 'Copied to clipboard',
  SHARE_ERROR: "Couldn't open share sheet. Try again.",
} as const;

export type ToastMessage = (typeof TOAST_MESSAGES)[keyof typeof TOAST_MESSAGES];
