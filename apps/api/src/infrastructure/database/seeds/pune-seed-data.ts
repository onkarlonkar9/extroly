import type {
  ActivityStatus,
  ActivityVibeTag,
  CommunityMemberRole,
  ComfortTag,
  CostType,
  DiscoveryRadiusKm,
  FeedbackDidHappen,
  FeedbackGroupWelcoming,
  FeedbackMatchedDescription,
  HostCancellationReason,
  JoinRequestStatus,
  JoinRule,
  NotificationCategory,
  NotificationTargetType,
  PuneZone,
  ReportReason,
  ReportSeverityTier,
  ReportStatus,
  ReportTargetType,
  SkillLevel,
  SystemEventType,
  UserRole,
} from '@extroly/contracts';

/**
 * Synthetic Pune launch fixtures (BACKEND_SCHEMA_API §18). Every person is fictional; every
 * email uses the reserved `extroly.local` domain; venues are public places. Development only.
 */

/** Development-only sign-in password for every seed account. */
export const SEED_PASSWORD = 'DevSeedPass!26';

export interface SeedNeighborhood {
  key: string;
  name: string;
  zone: PuneZone;
  lat: number;
  lng: number;
}

export const NEIGHBORHOODS: SeedNeighborhood[] = [
  { key: 'koregaon-park', name: 'Koregaon Park', zone: 'EAST', lat: 18.5362, lng: 73.894 },
  { key: 'kalyani-nagar', name: 'Kalyani Nagar', zone: 'EAST', lat: 18.5476, lng: 73.9033 },
  { key: 'viman-nagar', name: 'Viman Nagar', zone: 'EAST', lat: 18.5679, lng: 73.9143 },
  { key: 'kharadi', name: 'Kharadi', zone: 'EAST', lat: 18.5515, lng: 73.9348 },
  { key: 'baner', name: 'Baner', zone: 'WEST', lat: 18.559, lng: 73.7868 },
  { key: 'balewadi', name: 'Balewadi', zone: 'WEST', lat: 18.5765, lng: 73.779 },
  { key: 'aundh', name: 'Aundh', zone: 'WEST', lat: 18.558, lng: 73.8075 },
  { key: 'pashan', name: 'Pashan', zone: 'WEST', lat: 18.5367, lng: 73.7956 },
  { key: 'wakad', name: 'Wakad', zone: 'WEST', lat: 18.5975, lng: 73.7621 },
  { key: 'kothrud', name: 'Kothrud', zone: 'WEST', lat: 18.5074, lng: 73.8077 },
  { key: 'deccan-gymkhana', name: 'Deccan Gymkhana', zone: 'CENTRAL', lat: 18.5158, lng: 73.8414 },
  { key: 'shivajinagar', name: 'Shivajinagar', zone: 'CENTRAL', lat: 18.5308, lng: 73.8475 },
];

export interface SeedCategory {
  key: string;
  name: string;
  iconName: string;
  colorToken: 'primary' | 'secondary' | 'primaryContainer';
  coverKey: string;
}

/** Slugs and cover keys match the bundled mobile illustrations (TASK-004). */
export const CATEGORIES: SeedCategory[] = [
  {
    key: 'wellness',
    name: 'Wellness',
    iconName: 'self_improvement',
    colorToken: 'secondary',
    coverKey: 'cover_wellness',
  },
  {
    key: 'cafes',
    name: 'Cafes & Food',
    iconName: 'local_cafe',
    colorToken: 'primaryContainer',
    coverKey: 'cover_cafes',
  },
  {
    key: 'sports',
    name: 'Sports & Turfs',
    iconName: 'sports_tennis',
    colorToken: 'primary',
    coverKey: 'cover_sports',
  },
  {
    key: 'outdoors',
    name: 'Outdoors & Treks',
    iconName: 'forest',
    colorToken: 'secondary',
    coverKey: 'cover_outdoors',
  },
  {
    key: 'board-games',
    name: 'Board Games',
    iconName: 'casino',
    colorToken: 'primary',
    coverKey: 'cover_board_games',
  },
  {
    key: 'creative',
    name: 'Art & Creative',
    iconName: 'palette',
    colorToken: 'primaryContainer',
    coverKey: 'cover_creative',
  },
  {
    key: 'books-film',
    name: 'Books & Cinema',
    iconName: 'menu_book',
    colorToken: 'secondary',
    coverKey: 'cover_books_film',
  },
  {
    key: 'tech-social',
    name: 'Tech & Startups',
    iconName: 'rocket_launch',
    colorToken: 'primary',
    coverKey: 'cover_tech_social',
  },
];

export interface SeedInterest {
  key: string;
  name: string;
  iconName: string;
  categoryKey: string;
}

/** Level-1 onboarding pills: one per category plus four popular hobbies. */
export const INTERESTS: SeedInterest[] = [
  {
    key: 'wellness-yoga',
    name: 'Wellness & Yoga',
    iconName: 'self_improvement',
    categoryKey: 'wellness',
  },
  { key: 'cafes-food', name: 'Cafes & Food', iconName: 'local_cafe', categoryKey: 'cafes' },
  {
    key: 'sports-fitness',
    name: 'Sports & Fitness',
    iconName: 'sports_tennis',
    categoryKey: 'sports',
  },
  { key: 'outdoors-treks', name: 'Outdoors & Treks', iconName: 'forest', categoryKey: 'outdoors' },
  { key: 'board-games', name: 'Board Games', iconName: 'casino', categoryKey: 'board-games' },
  { key: 'art-creative', name: 'Art & Sketching', iconName: 'palette', categoryKey: 'creative' },
  { key: 'books-cinema', name: 'Books & Cinema', iconName: 'menu_book', categoryKey: 'books-film' },
  {
    key: 'tech-startups',
    name: 'Tech & Startups',
    iconName: 'rocket_launch',
    categoryKey: 'tech-social',
  },
  { key: 'running', name: 'Running', iconName: 'directions_run', categoryKey: 'sports' },
  { key: 'cycling', name: 'Cycling', iconName: 'directions_bike', categoryKey: 'outdoors' },
  { key: 'photography', name: 'Photography', iconName: 'photo_camera', categoryKey: 'creative' },
  { key: 'music-indie', name: 'Music & Indie', iconName: 'music_note', categoryKey: 'creative' },
];

export type SeedUserKey =
  | 'aarav'
  | 'priya'
  | 'rohan'
  | 'meera'
  | 'kabir'
  | 'ananya'
  | 'vikram'
  | 'devika'
  | 'circles'
  | 'moderator';

export interface SeedUser {
  key: SeedUserKey;
  email: string;
  displayName: string;
  role: UserRole;
  dob: string;
  neighborhoodKey: string;
  bio: string;
  interests: string[];
  comfortTags: ComfortTag[];
  radiusKm: DiscoveryRadiusKm;
}

export const USERS: SeedUser[] = [
  {
    key: 'aarav',
    email: 'aarav.mehta@extroly.local',
    displayName: 'Aarav Mehta',
    role: 'MEMBER',
    dob: '1994-03-14',
    neighborhoodKey: 'baner',
    radiusKm: 10,
    comfortTags: ['beginner_friendly'],
    bio: 'Product engineer in Baner. Weekend treks, badminton, and startup coffee chats.',
    interests: ['sports-fitness', 'outdoors-treks', 'tech-startups', 'board-games'],
  },
  {
    key: 'priya',
    email: 'priya.deshmukh@extroly.local',
    displayName: 'Priya Deshmukh',
    role: 'MEMBER',
    dob: '1997-08-02',
    neighborhoodKey: 'shivajinagar',
    radiusKm: 5,
    comfortTags: ['alcohol_free'],
    bio: 'Urban sketcher around FC Road. Always carrying a pocket watercolour set.',
    interests: ['art-creative', 'cafes-food', 'books-cinema', 'photography'],
  },
  {
    key: 'rohan',
    email: 'rohan.patil@extroly.local',
    displayName: 'Rohan Patil',
    role: 'MEMBER',
    dob: '1992-11-21',
    neighborhoodKey: 'koregaon-park',
    radiusKm: 5,
    comfortTags: ['early_morning'],
    bio: 'Easy-pace runner. You will find me on the Osho Teerth loop most mornings.',
    interests: ['running', 'sports-fitness', 'outdoors-treks', 'cycling'],
  },
  {
    key: 'meera',
    email: 'meera.joshi@extroly.local',
    displayName: 'Meera Joshi',
    role: 'MEMBER',
    dob: '1990-05-09',
    neighborhoodKey: 'kothrud',
    radiusKm: 10,
    comfortTags: ['early_morning', 'alcohol_free'],
    bio: 'Birding and breathwork. Happiest by Pashan Lake at sunrise.',
    interests: ['wellness-yoga', 'outdoors-treks', 'photography'],
  },
  {
    key: 'kabir',
    email: 'kabir.sharma@extroly.local',
    displayName: 'Kabir Sharma',
    role: 'MEMBER',
    dob: '1996-01-30',
    neighborhoodKey: 'viman-nagar',
    radiusKm: 20,
    comfortTags: ['beginner_friendly'],
    bio: 'Board game collector and weekend badminton regular.',
    interests: ['board-games', 'tech-startups', 'sports-fitness'],
  },
  {
    key: 'ananya',
    email: 'ananya.kulkarni@extroly.local',
    displayName: 'Ananya Kulkarni',
    role: 'MEMBER',
    dob: '1999-07-17',
    neighborhoodKey: 'aundh',
    radiusKm: 5,
    comfortTags: ['pet_friendly'],
    bio: 'Book swaps, filter coffee, and slow Sunday walks.',
    interests: ['books-cinema', 'cafes-food', 'wellness-yoga'],
  },
  {
    key: 'vikram',
    email: 'vikram.more@extroly.local',
    displayName: 'Vikram More',
    role: 'MEMBER',
    dob: '1993-09-05',
    neighborhoodKey: 'deccan-gymkhana',
    radiusKm: 10,
    comfortTags: [],
    bio: 'Badminton doubles organiser at Deccan. Turf football when the rain allows.',
    interests: ['sports-fitness', 'outdoors-treks', 'music-indie'],
  },
  {
    key: 'devika',
    email: 'devika.nair@extroly.local',
    displayName: 'Devika Nair',
    role: 'MEMBER',
    dob: '1995-12-12',
    neighborhoodKey: 'kalyani-nagar',
    radiusKm: 10,
    comfortTags: ['alcohol_free'],
    bio: 'Street photographer and cafe hopper in Kalyani Nagar.',
    interests: ['photography', 'cafes-food', 'art-creative', 'running'],
  },
  {
    key: 'circles',
    email: 'circles@extroly.local',
    displayName: 'Sanika Bhosale',
    role: 'COMMUNITY_ADMIN',
    dob: '1991-04-25',
    neighborhoodKey: 'deccan-gymkhana',
    radiusKm: 20,
    comfortTags: [],
    bio: 'Looks after the curated EXTROLY Pune communities.',
    interests: ['wellness-yoga', 'running', 'board-games'],
  },
  {
    key: 'moderator',
    email: 'moderator@extroly.local',
    displayName: 'Ops Moderator',
    role: 'MODERATOR',
    dob: '1989-02-18',
    neighborhoodKey: 'shivajinagar',
    radiusKm: 20,
    comfortTags: [],
    bio: 'Internal trust and safety account.',
    interests: ['books-cinema', 'cafes-food', 'tech-startups'],
  },
];

export interface SeedCommunity {
  key: string;
  name: string;
  description: string;
  rules: string;
  categoryKey: string;
  neighborhoodKey: string | null;
  /** The community admin account is added as ADMIN and creator automatically. */
  members: { user: SeedUserKey; role: CommunityMemberRole }[];
}

const STANDARD_RULES =
  'Meet only at public venues. Be on time or tell the group early. Keep chats friendly and on topic. No selling or promotions.';

export const COMMUNITIES: SeedCommunity[] = [
  {
    key: 'kp-morning-runners',
    name: 'KP Morning Runners',
    categoryKey: 'sports',
    neighborhoodKey: 'koregaon-park',
    description:
      'Easy-paced 5K loops around Osho Teerth Park every weekend morning, followed by chai. All paces welcome.',
    rules: `${STANDARD_RULES} Run at a conversational pace and wait for the group at each turn.`,
    members: [
      { user: 'rohan', role: 'MODERATOR' },
      { user: 'aarav', role: 'MEMBER' },
      { user: 'meera', role: 'MEMBER' },
      { user: 'vikram', role: 'MEMBER' },
      { user: 'devika', role: 'MEMBER' },
    ],
  },
  {
    key: 'pune-board-gamers',
    name: 'Pune Board Gamers',
    categoryKey: 'board-games',
    neighborhoodKey: null,
    description:
      'Weekly game nights across Baner and Kothrud cafes. Strategy, party games, and patient teachers for new players.',
    rules: `${STANDARD_RULES} Bring games you are happy to teach.`,
    members: [
      { user: 'kabir', role: 'MEMBER' },
      { user: 'aarav', role: 'MEMBER' },
      { user: 'ananya', role: 'MEMBER' },
    ],
  },
  {
    key: 'pune-urban-sketchers',
    name: 'Pune Urban Sketchers',
    categoryKey: 'creative',
    neighborhoodKey: 'shivajinagar',
    description:
      'We draw the city on location: FC Road cafes, old wadas, and markets. Any medium, any skill level.',
    rules: `${STANDARD_RULES} Ask before sketching people up close.`,
    members: [
      { user: 'priya', role: 'MEMBER' },
      { user: 'devika', role: 'MEMBER' },
      { user: 'ananya', role: 'MEMBER' },
    ],
  },
  {
    key: 'sahyadri-weekend-trekkers',
    name: 'Sahyadri Weekend Trekkers',
    categoryKey: 'outdoors',
    neighborhoodKey: null,
    description:
      'Sunrise treks to Sinhagad, Rajgad, and nearby Sahyadri forts. We share rides from Kothrud and Baner.',
    rules: `${STANDARD_RULES} Carry two litres of water and follow the trek lead.`,
    members: [
      { user: 'aarav', role: 'MEMBER' },
      { user: 'rohan', role: 'MEMBER' },
      { user: 'meera', role: 'MEMBER' },
      { user: 'vikram', role: 'MEMBER' },
      { user: 'kabir', role: 'MEMBER' },
    ],
  },
  {
    key: 'deccan-badminton-collective',
    name: 'Deccan Badminton Collective',
    categoryKey: 'sports',
    neighborhoodKey: 'deccan-gymkhana',
    description:
      'Friendly doubles at Deccan courts on weekday evenings. Court costs are split at the venue.',
    rules: `${STANDARD_RULES} Rotate partners every game.`,
    members: [
      { user: 'vikram', role: 'MEMBER' },
      { user: 'aarav', role: 'MEMBER' },
      { user: 'rohan', role: 'MEMBER' },
      { user: 'kabir', role: 'MEMBER' },
    ],
  },
];

export interface SeedJoinRequest {
  user: SeedUserKey;
  status: JoinRequestStatus;
  note?: string;
}

export interface SeedActivity {
  key: string;
  title: string;
  description: string;
  guidelines?: string;
  categoryKey: string;
  neighborhoodKey: string;
  communityKey?: string;
  host: SeedUserKey;
  joinRule: JoinRule;
  skillLevel: SkillLevel;
  costType: CostType;
  costAmountInr?: number;
  costNote?: string;
  vibeTags: ActivityVibeTag[];
  /** Days from "now" and Asia/Kolkata start time; negative days are in the past. */
  schedule: { dayOffset: number; hour: number; minute?: number; durationMin: number };
  venue: { name: string; address: string; lat: number; lng: number };
  meetingPoint: string;
  maxParticipants: number;
  status: ActivityStatus;
  /** Confirmed participants besides the host. */
  participants: SeedUserKey[];
  noShows?: SeedUserKey[];
  joinRequests?: SeedJoinRequest[];
  cancellation?: { reason: HostCancellationReason; note: string; hoursAgo: number };
}

export const ACTIVITIES: SeedActivity[] = [
  {
    key: 'sunrise-breathwork',
    title: 'Sunrise Breathwork at Osho Teerth Park',
    description:
      'A gentle 45-minute guided breathwork and stretching session under the trees, followed by an optional chai walk.',
    guidelines: 'Bring a mat or towel. Arrive five minutes early.',
    categoryKey: 'wellness',
    neighborhoodKey: 'koregaon-park',
    host: 'meera',
    joinRule: 'OPEN',
    skillLevel: 'BEGINNER',
    costType: 'FREE',
    vibeTags: ['beginner_friendly', 'alcohol_free'],
    schedule: { dayOffset: 2, hour: 6, minute: 30, durationMin: 75 },
    venue: {
      name: 'Osho Teerth Park',
      address: 'North Main Road, Koregaon Park, Pune 411001',
      lat: 18.5385,
      lng: 73.8902,
    },
    meetingPoint: 'Main gate, next to the bamboo grove sign.',
    maxParticipants: 10,
    status: 'PUBLISHED',
    participants: ['rohan', 'devika', 'ananya', 'priya', 'kabir'],
  },
  {
    key: 'filter-coffee-sketch-walk',
    title: 'Filter Coffee & Sketch Walk at Vaishali Café',
    description:
      'Start with filter coffee at Vaishali, then sketch the FC Road street scene together. Beginners get a quick perspective tip sheet.',
    categoryKey: 'creative',
    neighborhoodKey: 'shivajinagar',
    communityKey: 'pune-urban-sketchers',
    host: 'priya',
    joinRule: 'APPROVAL_REQUIRED',
    skillLevel: 'ALL_LEVELS',
    costType: 'SHARED_VENUE',
    costAmountInr: 150,
    costNote: 'Coffee and snacks, paid at the café',
    vibeTags: ['alcohol_free'],
    schedule: { dayOffset: 3, hour: 8, durationMin: 120 },
    venue: {
      name: 'Vaishali Café, FC Road',
      address: 'Fergusson College Road, Shivajinagar, Pune 411004',
      lat: 18.5204,
      lng: 73.841,
    },
    meetingPoint: 'Vaishali main gate, by the newspaper stand.',
    maxParticipants: 8,
    status: 'PUBLISHED',
    participants: ['devika', 'ananya'],
    joinRequests: [
      {
        user: 'devika',
        status: 'APPROVED',
        note: 'I mostly do ink sketches, happy to share pens.',
      },
      { user: 'ananya', status: 'APPROVED' },
      { user: 'kabir', status: 'PENDING', note: 'Total beginner but keen to try!' },
      { user: 'vikram', status: 'DECLINED' },
    ],
  },
  {
    key: 'badminton-doubles-deccan',
    title: 'Badminton Doubles at Deccan Courts',
    description:
      'Friendly rotating doubles for intermediate players. Shuttles provided; bring your own racquet if you have one.',
    categoryKey: 'sports',
    neighborhoodKey: 'deccan-gymkhana',
    communityKey: 'deccan-badminton-collective',
    host: 'vikram',
    joinRule: 'OPEN',
    skillLevel: 'INTERMEDIATE',
    costType: 'SHARED_VENUE',
    costAmountInr: 220,
    costNote: 'Court + shuttle split paid at venue',
    vibeTags: [],
    schedule: { dayOffset: 1, hour: 19, durationMin: 90 },
    venue: {
      name: 'Deccan Gymkhana Badminton Courts',
      address: 'Deccan Gymkhana Club, Bhandarkar Road, Pune 411004',
      lat: 18.5165,
      lng: 73.8389,
    },
    meetingPoint: 'Court 3 entrance, inside the club gate.',
    maxParticipants: 6,
    status: 'PUBLISHED',
    participants: ['aarav', 'rohan', 'kabir', 'meera'],
  },
  {
    key: 'pashan-lake-birding',
    title: 'Sunday Pashan Lake Birding Walk',
    description:
      'A slow two-hour walk around Pashan Lake spotting kingfishers, egrets, and migratory ducks. Binoculars to share.',
    categoryKey: 'outdoors',
    neighborhoodKey: 'pashan',
    host: 'meera',
    joinRule: 'OPEN',
    skillLevel: 'ALL_LEVELS',
    costType: 'FREE',
    vibeTags: ['beginner_friendly'],
    schedule: { dayOffset: 5, hour: 7, durationMin: 120 },
    venue: {
      name: 'Pashan Lake',
      address: 'Pashan-Sus Road, Pashan, Pune 411021',
      lat: 18.5355,
      lng: 73.7833,
    },
    meetingPoint: 'Lake entrance near the watch tower.',
    maxParticipants: 12,
    status: 'PUBLISHED',
    participants: ['aarav', 'ananya', 'devika', 'priya', 'rohan', 'vikram', 'kabir'],
  },
  {
    key: 'kp-morning-run',
    title: 'KP Morning Run: Osho Teerth 5K Loop',
    description:
      'Conversational-pace 5K around Koregaon Park lanes, ending with cutting chai. No one gets left behind.',
    categoryKey: 'sports',
    neighborhoodKey: 'koregaon-park',
    communityKey: 'kp-morning-runners',
    host: 'rohan',
    joinRule: 'OPEN',
    skillLevel: 'ALL_LEVELS',
    costType: 'FREE',
    vibeTags: ['beginner_friendly'],
    schedule: { dayOffset: 4, hour: 6, durationMin: 60 },
    venue: {
      name: 'Osho Teerth Park Gate',
      address: 'Lane 1, Koregaon Park, Pune 411001',
      lat: 18.5381,
      lng: 73.8915,
    },
    meetingPoint: 'Outside the park gate under the street lamp.',
    maxParticipants: 6,
    status: 'FULL',
    participants: ['aarav', 'meera', 'vikram', 'devika', 'circles'],
    joinRequests: [{ user: 'kabir', status: 'EXPIRED_FULL' }],
  },
  {
    key: 'board-game-night-baner',
    title: 'Board Game Night in Baner',
    description:
      'Catan, Codenames, and a couple of quick party games. New players welcome; the host teaches every game.',
    categoryKey: 'board-games',
    neighborhoodKey: 'baner',
    communityKey: 'pune-board-gamers',
    host: 'kabir',
    joinRule: 'APPROVAL_REQUIRED',
    skillLevel: 'ALL_LEVELS',
    costType: 'SHARED_VENUE',
    costAmountInr: 200,
    costNote: 'Table cover charge, includes one drink',
    vibeTags: ['beginner_friendly'],
    schedule: { dayOffset: 6, hour: 19, minute: 30, durationMin: 180 },
    venue: {
      name: 'The Dice Room Café',
      address: 'Baner Road, near Baner Gaon, Pune 411045',
      lat: 18.5596,
      lng: 73.7906,
    },
    meetingPoint: 'Upstairs corner tables; ask for the EXTROLY booking.',
    maxParticipants: 8,
    status: 'PUBLISHED',
    participants: ['aarav'],
    joinRequests: [
      { user: 'aarav', status: 'APPROVED' },
      { user: 'ananya', status: 'PENDING', note: 'Love Codenames!' },
      { user: 'rohan', status: 'PENDING' },
    ],
  },
  {
    key: 'founders-coffee-kalyani',
    title: 'Startup Builders Coffee in Kalyani Nagar',
    description:
      'An informal Saturday chat for people building products in Pune. Share what you are working on; no pitches.',
    categoryKey: 'tech-social',
    neighborhoodKey: 'kalyani-nagar',
    host: 'aarav',
    joinRule: 'OPEN',
    skillLevel: 'ALL_LEVELS',
    costType: 'FREE',
    vibeTags: [],
    schedule: { dayOffset: 7, hour: 10, durationMin: 90 },
    venue: {
      name: 'Central Avenue Café',
      address: 'Central Avenue, Kalyani Nagar, Pune 411006',
      lat: 18.5463,
      lng: 73.9031,
    },
    meetingPoint: 'Garden seating at the back.',
    maxParticipants: 10,
    status: 'PUBLISHED',
    participants: ['kabir', 'devika'],
  },
  {
    key: 'aundh-book-swap',
    title: 'Aundh Book Swap & Chai',
    description:
      'Bring one or two books you have finished and leave with something new. Short recommendations round over chai.',
    categoryKey: 'books-film',
    neighborhoodKey: 'aundh',
    host: 'ananya',
    joinRule: 'OPEN',
    skillLevel: 'ALL_LEVELS',
    costType: 'FREE',
    vibeTags: ['pet_friendly'],
    schedule: { dayOffset: 9, hour: 17, durationMin: 90 },
    venue: {
      name: 'Aundh Community Reading Garden',
      address: 'ITI Road, Aundh, Pune 411007',
      lat: 18.56,
      lng: 73.8085,
    },
    meetingPoint: 'Benches near the fountain.',
    maxParticipants: 10,
    status: 'PUBLISHED',
    participants: ['priya', 'meera', 'devika'],
  },
  {
    key: 'sinhagad-sunrise-trek',
    title: 'Sinhagad Sunrise Trek',
    description:
      'Early start from Kothrud, sunrise at the fort, kanda bhaji at the top. Moderate climb of about two hours.',
    categoryKey: 'outdoors',
    neighborhoodKey: 'kothrud',
    communityKey: 'sahyadri-weekend-trekkers',
    host: 'aarav',
    joinRule: 'OPEN',
    skillLevel: 'INTERMEDIATE',
    costType: 'FREE',
    vibeTags: [],
    schedule: { dayOffset: -6, hour: 5, minute: 30, durationMin: 300 },
    venue: {
      name: 'Sinhagad Fort Base Parking',
      address: 'Ghera Sinhagad, Pune 411025',
      lat: 18.3663,
      lng: 73.7559,
    },
    meetingPoint: 'Parking lot near the forest checkpost.',
    maxParticipants: 8,
    status: 'COMPLETED',
    participants: ['rohan', 'meera', 'vikram', 'kabir'],
    noShows: ['kabir'],
  },
  {
    key: 'shaniwar-wada-photo-walk',
    title: 'Old City Photo Walk at Shaniwar Wada',
    description:
      'Golden-hour photo walk from Shaniwar Wada through the old peths. Phones and cameras equally welcome.',
    categoryKey: 'creative',
    neighborhoodKey: 'shivajinagar',
    host: 'devika',
    joinRule: 'OPEN',
    skillLevel: 'ALL_LEVELS',
    costType: 'FREE',
    vibeTags: ['beginner_friendly'],
    schedule: { dayOffset: -10, hour: 17, durationMin: 120 },
    venue: {
      name: 'Shaniwar Wada Main Gate',
      address: 'Shaniwar Peth, Pune 411030',
      lat: 18.5195,
      lng: 73.8553,
    },
    meetingPoint: 'Delhi Darwaza, facing the statue.',
    maxParticipants: 6,
    status: 'COMPLETED',
    participants: ['priya', 'ananya'],
  },
  {
    key: 'balewadi-turf-football',
    title: 'Monsoon Turf Football in Balewadi',
    description:
      'Seven-a-side casual football on a covered turf. Mixed skill levels, teams shuffled every twenty minutes.',
    categoryKey: 'sports',
    neighborhoodKey: 'balewadi',
    host: 'vikram',
    joinRule: 'OPEN',
    skillLevel: 'ALL_LEVELS',
    costType: 'SHARED_VENUE',
    costAmountInr: 180,
    costNote: 'Turf booking split',
    vibeTags: [],
    schedule: { dayOffset: 2, hour: 20, durationMin: 90 },
    venue: {
      name: 'Balewadi Sports Turf',
      address: 'Balewadi High Street, Pune 411045',
      lat: 18.573,
      lng: 73.7745,
    },
    meetingPoint: 'Turf reception desk.',
    maxParticipants: 10,
    status: 'CANCELLED',
    participants: ['aarav', 'rohan', 'kabir'],
    cancellation: {
      reason: 'WEATHER',
      note: 'Heavy rain warning for tonight. Rescheduling next week!',
      hoursAgo: 5,
    },
  },
  {
    key: 'pashan-hill-cycling',
    title: 'Weekend Cycling up Pashan Hill',
    description:
      'Draft plan: an easy climb up the Pashan-NDA road and back, with a breakfast stop. Route still being finalised.',
    categoryKey: 'outdoors',
    neighborhoodKey: 'pashan',
    host: 'rohan',
    joinRule: 'OPEN',
    skillLevel: 'INTERMEDIATE',
    costType: 'FREE',
    vibeTags: [],
    schedule: { dayOffset: 12, hour: 6, durationMin: 150 },
    venue: {
      name: 'Pashan-NDA Road Start',
      address: 'Pashan-NDA Road, Pashan, Pune 411021',
      lat: 18.524,
      lng: 73.788,
    },
    meetingPoint: 'Petrol pump at the start of the climb.',
    maxParticipants: 8,
    status: 'DRAFT',
    participants: [],
  },
  {
    key: 'sambhaji-park-yoga',
    title: 'Beginner Yoga at Sambhaji Park',
    description:
      'A calm hour of beginner yoga on the lawns, focused on breathing and basic flows. Mats available to borrow.',
    categoryKey: 'wellness',
    neighborhoodKey: 'deccan-gymkhana',
    host: 'circles',
    joinRule: 'OPEN',
    skillLevel: 'BEGINNER',
    costType: 'FREE',
    vibeTags: ['beginner_friendly', 'alcohol_free'],
    schedule: { dayOffset: 3, hour: 7, durationMin: 60 },
    venue: {
      name: 'Sambhaji Park',
      address: 'Jangali Maharaj Road, Deccan Gymkhana, Pune 411004',
      lat: 18.5193,
      lng: 73.8465,
    },
    meetingPoint: 'Lawn beside the aquarium building.',
    maxParticipants: 15,
    status: 'PUBLISHED',
    participants: ['meera'],
  },
];

export const CONNECTIONS: { a: SeedUserKey; b: SeedUserKey; activityKey: string }[] = [
  { a: 'aarav', b: 'rohan', activityKey: 'sinhagad-sunrise-trek' },
  { a: 'priya', b: 'devika', activityKey: 'shaniwar-wada-photo-walk' },
  { a: 'meera', b: 'ananya', activityKey: 'sunrise-breathwork' },
  { a: 'vikram', b: 'kabir', activityKey: 'badminton-doubles-deccan' },
];

export const PENDING_CONNECTION_REQUESTS: {
  from: SeedUserKey;
  to: SeedUserKey;
  activityKey: string;
  note?: string;
}[] = [
  {
    from: 'rohan',
    to: 'devika',
    activityKey: 'sunrise-breathwork',
    note: 'Great session! Up for a run sometime?',
  },
  { from: 'aarav', to: 'vikram', activityKey: 'badminton-doubles-deccan' },
  {
    from: 'ananya',
    to: 'priya',
    activityKey: 'shaniwar-wada-photo-walk',
    note: 'Loved your sketches of the wada.',
  },
];

export const DIRECT_CONVERSATIONS: { a: SeedUserKey; b: SeedUserKey }[] = [
  { a: 'aarav', b: 'rohan' },
];

export interface SeedMessage {
  key: string;
  /** Activity key for group chats, or `dm:{a}:{b}` for direct conversations. */
  conversation: string;
  sender: SeedUserKey | null;
  body: string;
  minutesAgo: number;
  systemEvent?: SystemEventType;
}

export const MESSAGES: SeedMessage[] = [
  {
    key: 'breathwork-1',
    conversation: 'sunrise-breathwork',
    sender: 'meera',
    minutesAgo: 600,
    body: 'Hi all! We start at 6:30 sharp. Main gate, I will be holding a green mat.',
  },
  {
    key: 'breathwork-2',
    conversation: 'sunrise-breathwork',
    sender: 'devika',
    minutesAgo: 540,
    body: 'Is parking easy near the gate?',
  },
  {
    key: 'breathwork-3',
    conversation: 'sunrise-breathwork',
    sender: 'rohan',
    minutesAgo: 520,
    body: 'Lane 1 has two-wheeler parking. Cars better on North Main Road.',
  },
  {
    key: 'badminton-joined',
    conversation: 'badminton-doubles-deccan',
    sender: null,
    systemEvent: 'JOINED',
    minutesAgo: 900,
    body: 'Meera joined',
  },
  {
    key: 'badminton-1',
    conversation: 'badminton-doubles-deccan',
    sender: 'vikram',
    minutesAgo: 480,
    body: 'Court 3 is booked. Shuttles on me, court split is ₹220 each.',
  },
  {
    key: 'badminton-2',
    conversation: 'badminton-doubles-deccan',
    sender: 'aarav',
    minutesAgo: 470,
    body: 'Bringing a spare racquet if anyone needs one.',
  },
  {
    key: 'badminton-spam',
    conversation: 'badminton-doubles-deccan',
    sender: 'kabir',
    minutesAgo: 460,
    body: 'DM me for bulk shuttle deals, best price in Pune, offer ends today!',
  },
  {
    key: 'kp-run-1',
    conversation: 'kp-morning-run',
    sender: 'rohan',
    minutesAgo: 300,
    body: 'We are full! Meet under the street lamp at 5:55.',
  },
  {
    key: 'kp-run-2',
    conversation: 'kp-morning-run',
    sender: 'circles',
    minutesAgo: 280,
    body: 'Chai at the corner stall afterwards is on the community this week.',
  },
  {
    key: 'turf-cancelled',
    conversation: 'balewadi-turf-football',
    sender: null,
    systemEvent: 'CANCELLED',
    minutesAgo: 300,
    body: 'Vikram cancelled this plan: Heavy rain warning for tonight.',
  },
  {
    key: 'dm-1',
    conversation: 'dm:aarav:rohan',
    sender: 'aarav',
    minutesAgo: 200,
    body: 'That Sinhagad climb was great. Rajgad next month?',
  },
  {
    key: 'dm-2',
    conversation: 'dm:aarav:rohan',
    sender: 'rohan',
    minutesAgo: 150,
    body: 'In! Let us post it in Sahyadri Weekend Trekkers.',
  },
];

export const FEEDBACK: {
  activityKey: string;
  user: SeedUserKey;
  didHappen: FeedbackDidHappen;
  matched: FeedbackMatchedDescription;
  welcoming: FeedbackGroupWelcoming;
  comment?: string;
}[] = [
  {
    activityKey: 'sinhagad-sunrise-trek',
    user: 'rohan',
    didHappen: 'YES',
    matched: 'YES',
    welcoming: 'YES',
  },
  {
    activityKey: 'sinhagad-sunrise-trek',
    user: 'meera',
    didHappen: 'YES',
    matched: 'SOMEWHAT',
    welcoming: 'YES',
    comment: 'Great pace. Sharing the route a day earlier would help.',
  },
  {
    activityKey: 'shaniwar-wada-photo-walk',
    user: 'priya',
    didHappen: 'YES',
    matched: 'YES',
    welcoming: 'YES',
  },
];

export const SAVED: { user: SeedUserKey; activityKey: string }[] = [
  { user: 'aarav', activityKey: 'filter-coffee-sketch-walk' },
  { user: 'aarav', activityKey: 'aundh-book-swap' },
  { user: 'ananya', activityKey: 'badminton-doubles-deccan' },
  { user: 'devika', activityKey: 'pashan-lake-birding' },
];

export interface SeedNotification {
  key: string;
  recipient: SeedUserKey;
  actor: SeedUserKey | null;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  target?: { type: NotificationTargetType; key: string };
  minutesAgo: number;
  read?: boolean;
}

export const NOTIFICATIONS: SeedNotification[] = [
  {
    key: 'join-request-sketch',
    recipient: 'priya',
    actor: 'kabir',
    category: 'REQUESTS',
    type: 'JOIN_REQUEST',
    title: 'New join request',
    body: 'Kabir asked to join Filter Coffee & Sketch Walk.',
    target: { type: 'ACTIVITY', key: 'filter-coffee-sketch-walk' },
    minutesAgo: 240,
  },
  {
    key: 'join-request-boardgames',
    recipient: 'kabir',
    actor: 'ananya',
    category: 'REQUESTS',
    type: 'JOIN_REQUEST',
    title: 'New join request',
    body: 'Ananya asked to join Board Game Night in Baner.',
    target: { type: 'ACTIVITY', key: 'board-game-night-baner' },
    minutesAgo: 180,
  },
  {
    key: 'connection-request-devika',
    recipient: 'devika',
    actor: 'rohan',
    category: 'SOCIAL',
    type: 'CONNECTION_REQUEST',
    title: 'Connection request',
    body: 'Rohan, who you met at Sunrise Breathwork, wants to connect.',
    target: { type: 'PROFILE', key: 'rohan' },
    minutesAgo: 120,
  },
  {
    key: 'reminder-badminton',
    recipient: 'aarav',
    actor: null,
    category: 'ACTIVITIES',
    type: 'REMINDER_24H',
    title: 'Tomorrow: Badminton Doubles',
    body: 'Badminton Doubles at Deccan Courts starts tomorrow at 7:00 PM.',
    target: { type: 'ACTIVITY', key: 'badminton-doubles-deccan' },
    minutesAgo: 60,
  },
  {
    key: 'cancelled-turf',
    recipient: 'rohan',
    actor: 'vikram',
    category: 'ACTIVITIES',
    type: 'ACTIVITY_CANCELLED',
    title: 'Plan cancelled',
    body: 'Monsoon Turf Football in Balewadi was cancelled because of the weather.',
    target: { type: 'ACTIVITY', key: 'balewadi-turf-football' },
    minutesAgo: 300,
    read: true,
  },
  {
    key: 'report-closed',
    recipient: 'vikram',
    actor: null,
    category: 'SAFETY',
    type: 'REPORT_UPDATE',
    title: 'Report reviewed',
    body: 'We reviewed your report. Thank you for helping keep EXTROLY safe.',
    target: { type: 'REPORT', key: 'trek-meeting-point' },
    minutesAgo: 1440,
    read: true,
  },
];

export interface SeedReport {
  key: string;
  reporter: SeedUserKey;
  target: { type: ReportTargetType; key: string };
  reportedUser: SeedUserKey;
  reason: ReportReason;
  details: string;
  severity: ReportSeverityTier;
  status: ReportStatus;
  minutesAgo: number;
  resolution?: { moderator: SeedUserKey; note: string; minutesAgo: number };
}

export const REPORTS: SeedReport[] = [
  {
    key: 'badminton-spam',
    reporter: 'aarav',
    target: { type: 'MESSAGE', key: 'badminton-spam' },
    reportedUser: 'kabir',
    reason: 'COMMERCIAL_SPAM',
    details: 'Selling shuttles in the activity chat.',
    severity: 'P1',
    status: 'SUBMITTED',
    minutesAgo: 450,
  },
  {
    key: 'trek-meeting-point',
    reporter: 'vikram',
    target: { type: 'ACTIVITY', key: 'sinhagad-sunrise-trek' },
    reportedUser: 'aarav',
    reason: 'NO_SHOW_MISLEADING',
    details: 'Meeting point changed at the last minute and we waited twenty minutes.',
    severity: 'P2',
    status: 'CLOSED_NO_VIOLATION',
    minutesAgo: 4000,
    resolution: {
      moderator: 'moderator',
      minutesAgo: 1500,
      note: 'We reviewed this plan and found no policy violation. The host shared the change in the group chat.',
    },
  },
];
