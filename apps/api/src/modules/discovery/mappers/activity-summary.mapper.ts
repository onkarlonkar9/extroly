export interface ActivitySummaryRow extends Record<string, unknown> {
  id: string;
  title: string;
  description: string;
  createdAt?: Date | string;
  popularityScore?: number;
  startTime: Date | string;
  endTime: Date | string;
  status: string;
  joinRule: string;
  costType: string;
  costAmountInr: number | null;
  costNote: string | null;
  vibeTags: string[];
  joinedCount: number;
  maxParticipants: number;
  hostUserId: string;
  hostDisplayName: string;
  hostAvatarUrl: string | null;
  hostedCompletedCount: number;
  lateCancelCount30d: number;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  categoryIconName: string;
  categoryColorToken: string;
  defaultCoverKey: string;
  coverUrl: string;
  neighborhoodId: string;
  neighborhoodName: string;
  venueName: string;
  isFull: boolean;
  spotsLeft: number;
  roundedDistanceKm: number | null;
  distanceMeters: number | null;
  withinProfileRadius: boolean;
  viewerRadiusKm: number;
  viewerNeighborhoodId: string | null;
  sharedInterestMatches: number;
  proximityScore: number;
  timeUrgencyScore: number;
  availabilityBonus: number;
  hostTrustBonus: number;
  isSaved: boolean;
  viewerStatus: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
  recommendationScore: number;
}

export interface ActivitySummaryDto {
  id: string;
  title: string;
  description: string;
  category: {
    id: string;
    slug: string;
    name: string;
    iconName: string;
    colorToken: string;
  };
  neighborhood: { id: string; name: string };
  venueName: string;
  startTime: string;
  endTime: string;
  status: string;
  joinRule: string;
  costType: string;
  costAmountInr: number | null;
  costNote: string | null;
  costLabel: string;
  vibeTags: string[];
  joinedCount: number;
  maxParticipants: number;
  spotsLeft: number;
  isFull: boolean;
  coverUrl: string;
  host: { displayName: string; avatarUrl: string | null };
  viewerStatus: ActivitySummaryRow['viewerStatus'];
  isSaved: boolean;
  roundedDistanceKm: number | null;
  sharedInterestMatches: number;
  recommendationScore: number;
}

function asIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function mapActivitySummary(row: ActivitySummaryRow): ActivitySummaryDto {
  const costLabel =
    row.costType === 'FREE'
      ? 'Free'
      : row.costAmountInr === null
        ? 'Shared cost'
        : `Est. ₹${row.costAmountInr} split`;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: {
      id: row.categoryId,
      slug: row.categorySlug,
      name: row.categoryName,
      iconName: row.categoryIconName,
      colorToken: row.categoryColorToken,
    },
    neighborhood: { id: row.neighborhoodId, name: row.neighborhoodName },
    venueName: row.venueName,
    startTime: asIsoString(row.startTime),
    endTime: asIsoString(row.endTime),
    status: row.status,
    joinRule: row.joinRule,
    costType: row.costType,
    costAmountInr: row.costAmountInr,
    costNote: row.costNote,
    costLabel,
    vibeTags: row.vibeTags,
    joinedCount: row.joinedCount,
    maxParticipants: row.maxParticipants,
    spotsLeft: row.spotsLeft,
    isFull: row.isFull,
    coverUrl: row.coverUrl || row.defaultCoverKey,
    host: { displayName: row.hostDisplayName, avatarUrl: row.hostAvatarUrl },
    viewerStatus: row.viewerStatus,
    isSaved: row.isSaved,
    roundedDistanceKm: row.roundedDistanceKm,
    sharedInterestMatches: row.sharedInterestMatches,
    recommendationScore: row.recommendationScore,
  };
}
