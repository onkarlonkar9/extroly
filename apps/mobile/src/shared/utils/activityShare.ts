/**
 * Share utilities for activity plans.
 * Generates shareable text and deep links for activities.
 */

export interface ShareableActivity {
  title: string;
  startTime: string;
  venueName?: string;
  joinUrl?: string;
}

/**
 * Build shareable text for an activity plan.
 * Used with React Native's Share API.
 */
export function buildActivityShareText(activity: ShareableActivity): string {
  const date = new Date(activity.startTime).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  const parts = [activity.title, date];
  if (activity.venueName) parts.push(`📍 ${activity.venueName}`);
  parts.push('');
  parts.push('Join me on EXTROLY — create your own circle!');
  if (activity.joinUrl) parts.push(activity.joinUrl);

  return parts.join('\n');
}
