export interface ActivityCategorySummary {
  id: string;
  slug: string;
  name: string;
  iconName: string;
  colorToken: string;
}

export interface ActivitySummary {
  id: string;
  title: string;
  description: string;
  category: ActivityCategorySummary;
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
  host: {
    displayName: string;
    avatarUrl: string | null;
    emailVerified?: boolean;
    ratingAvg?: number | null;
    reviewCount?: number;
  };
  viewerStatus: 'HOST' | 'JOINED' | 'PENDING' | 'NONE';
  isSaved: boolean;
  roundedDistanceKm: number | null;
  sharedInterestMatches: number;
  recommendationScore: number;
}

export interface CommunitySummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  categoryIconName: string;
  neighborhoodName: string | null;
  coverUrl: string;
  memberCount: number;
  isJoined: boolean;
  visibility?: 'PUBLIC' | 'PRIVATE' | 'CLOSE_FRIENDS';
  joinPolicy?: 'OPEN' | 'APPROVAL_REQUIRED';
  maxMembers?: number | null;
  isOpenForJoining?: boolean;
  isFull?: boolean;
  creatorUserId?: string;
  hostName?: string | null;
  viewerRole?: 'MEMBER' | 'MODERATOR' | 'ADMIN' | null;
  viewerRequestStatus?: string | null;
}
