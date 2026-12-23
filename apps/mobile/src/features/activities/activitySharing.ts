export function createActivityDeepLink(activityId: string): string {
  return `extroly://activities/${encodeURIComponent(activityId)}`;
}

export function createActivityShareMessage(
  activityId: string,
  title: string,
  neighborhoodName?: string | null,
  shareUrl?: string | null,
): string {
  const activityTitle = title.trim() || 'a meetup';
  const neighborhood = neighborhoodName?.trim();
  const location = neighborhood ? ` in ${neighborhood}` : '';

  return [
    `Join me for "${activityTitle}"${location} on EXTROLY Pune.`,
    shareUrl?.trim() || createActivityDeepLink(activityId),
  ].join('\n');
}
