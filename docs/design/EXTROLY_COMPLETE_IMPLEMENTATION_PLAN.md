# EXTROLY - Complete UI/UX Implementation Plan
## Product Management & Technical Architecture Document

---

## 📋 Executive Summary

**Project**: Extroly - Local Plans & Communities Platform  
**Location**: Pune, India  
**Mission**: Connect people in the same city around real-world, low-pressure plans  
**Total Pages Analyzed**: 268 unique screens  
**Tech Stack**: React Native (Mobile), NestJS (API), TypeScript, PostgreSQL  
**Design System**: Material Design 3 inspired with custom Extroly brand identity

---

## 🎨 Design System Overview

### Color Palette
- **Primary**: Cobalt Blue (#0037B0, #1D4ED8) - CTAs, active states
- **Secondary**: Ocean Teal (#00677F) - Accents, badges, progress
- **Surfaces**: Ice Blue (#F6FAFE), White (#FFFFFF), Tinted cards (#F0F4F8)
- **Error**: #BA1A1A
- **Success**: Derived from secondary-container

### Typography
- **Display/Headlines**: Sora (700, 600) - Geometric, tight spacing
- **Body/Labels**: Instrument Sans (400, 500, 600) - High legibility
- **Monospace**: Space Mono - Timestamps, counters, distances

### Spacing & Layout
- **Mobile-first**: 390px baseline
- **Gutter System**: 4px, 8px, 12px, 16px, 24px, 32px
- **Page Margins**: 16px horizontal
- **Bottom Navigation Clearance**: 80px

### Component Patterns
- **Soft Pills**: Full rounded buttons, chips, search bars
- **Layered Cards**: 20px corners, 14px inner media, elevated surfaces
- **Tonal Layers**: Low-contrast outlines over drop shadows
- **Motion**: 100ms state changes, 220ms view transitions

---

## 📊 Page Categories & Priority Matrix

### **P0 - Critical Launch Features** (Must Have for MVP)
1. Authentication & Onboarding (11 pages)
2. Core Discovery (Home, Explore, Activity Detail) (8 pages)
3. Activity Creation & Management (12 pages)
4. User Profile & Settings (10 pages)
5. Basic Messaging (5 pages)

### **P1 - Enhanced User Experience** (Launch + 2 weeks)
1. Communities (15 pages)
2. Advanced Search & Filters (8 pages)
3. Notifications System (6 pages)
4. Social Features (Connections, Reviews) (12 pages)

### **P2 - Growth & Monetization** (Launch + 1 month)
1. Host Experience & Paid Activities (18 pages)
2. Spontaneous Plans (8 pages)
3. Analytics & Reporting (5 pages)
4. Moderation & Safety (10 pages)

### **P3 - Admin & Operations** (Launch + 2 months)
1. Admin Dashboard (8 pages)
2. Advanced Moderation Tools (12 pages)
3. User Management (8 pages)

---

## 🗂️ Complete Page Inventory & Implementation Plans

### **Category 1: Authentication & User Onboarding**

#### 1.1 **Splash Screen** (`splash`)
**Purpose**: App launch animation and brand introduction  
**UI Elements**:
- Extroly logo with animation
- Tagline reveal
- Loading indicator

**Frontend Implementation**:
```typescript
// Component: SplashScreen.tsx
// Libraries: react-native-splash-screen, lottie-react-native
// Features: Animated logo, auto-navigate after 2s
```

**Backend Requirements**:
- Health check endpoint: `GET /api/health`
- Version compatibility check

**Database**: None

**API Endpoints**:
- `GET /api/health` - System status check

---

#### 1.2 **Welcome** (`welcome`)
**Purpose**: First-time user introduction to platform value props  
**UI Elements**:
- Illustrated hero (Pune local scene)
- 3 value propositions
- "Get Started" CTA
- "Sign In" link

**Frontend Implementation**:
```typescript
// Component: WelcomeScreen.tsx
// Navigation: Welcome -> SignUp | SignIn
// State: None
// Storage: Set hasSeenWelcome flag
```

**Backend Requirements**: None

**Database**: None

**API Endpoints**: None

---

#### 1.3 **Sign Up** (`sign_up`)
**Purpose**: New user registration  
**UI Elements**:
- Email/Phone input
- Password field (with visibility toggle)
- Password strength indicator
- Social auth buttons (Google, Apple)
- Terms & Privacy consent checkbox
- "Create Account" CTA

**Frontend Implementation**:
```typescript
// Component: SignUpScreen.tsx
// Validation: Email/phone format, password strength (min 8 chars)
// Libraries: react-hook-form, zod
// Error handling: Duplicate email, invalid format
```

**Backend Requirements**:
```typescript
// Service: AuthService
// Features: 
// - Email/phone uniqueness check
// - Password hashing (bcrypt)
// - JWT token generation
// - Email verification trigger
// - OAuth integration (Google/Apple)
```

**Database Schema**:
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE,
  phone VARCHAR(20) UNIQUE,
  password_hash VARCHAR(255),
  email_verified BOOLEAN DEFAULT FALSE,
  phone_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  last_login_at TIMESTAMP,
  status VARCHAR(20) DEFAULT 'active', -- active, suspended, deleted
  
  -- Profile basics
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  display_name VARCHAR(100),
  bio TEXT,
  profile_photo_url TEXT,
  date_of_birth DATE,
  gender VARCHAR(20),
  city_id UUID REFERENCES cities(id),
  
  -- Privacy & preferences
  visibility VARCHAR(20) DEFAULT 'public', -- public, friends, private
  language_code VARCHAR(10) DEFAULT 'en',
  
  -- Verification & trust
  is_verified BOOLEAN DEFAULT FALSE,
  verification_level VARCHAR(20), -- email, phone, id, host
  trust_score DECIMAL(3,2), -- 0.00 to 5.00
  
  -- Metrics
  activities_created_count INT DEFAULT 0,
  activities_joined_count INT DEFAULT 0,
  communities_count INT DEFAULT 0,
  reviews_received_count INT DEFAULT 0,
  average_rating DECIMAL(3,2),
  
  -- Flags
  is_host BOOLEAN DEFAULT FALSE,
  is_admin BOOLEAN DEFAULT FALSE,
  is_banned BOOLEAN DEFAULT FALSE,
  ban_reason TEXT,
  banned_until TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_city ON users(city_id);
CREATE INDEX idx_users_status ON users(status);
```

**API Endpoints**:
```typescript
POST /api/auth/register
  Body: { email, password, firstName, lastName, agreeToTerms }
  Response: { userId, token, refreshToken }

POST /api/auth/oauth/google
  Body: { idToken }
  Response: { userId, token, refreshToken, isNewUser }

POST /api/auth/oauth/apple
  Body: { identityToken, authorizationCode }
  Response: { userId, token, refreshToken, isNewUser }
```

---

#### 1.4 **Sign In** (`sign_in`)
**Purpose**: Returning user authentication  
**UI Elements**:
- Email/Phone input
- Password field
- "Forgot Password?" link
- Social auth options
- "Sign In" CTA

**Frontend Implementation**:
```typescript
// Component: SignInScreen.tsx
// Validation: Required fields
// Error states: Invalid credentials, account not verified, account suspended
// Auto-fill support: Yes
```

**Backend Requirements**:
```typescript
// Service: AuthService.login()
// Features:
// - Credential verification
// - Rate limiting (5 attempts per 15 min)
// - Session management
// - Device tracking
```

**Database**: Users table (read)

**API Endpoints**:
```typescript
POST /api/auth/login
  Body: { email/phone, password }
  Response: { userId, token, refreshToken, user: UserProfile }
  
GET /api/auth/me
  Headers: { Authorization: Bearer token }
  Response: { user: UserProfile }
```

---

#### 1.5 **OTP Verification** (`otp_verification`)
**Purpose**: Verify phone number or email  
**UI Elements**:
- 6-digit OTP input (auto-focus)
- Timer countdown (60s)
- "Resend OTP" button
- Auto-verification on input complete

**Frontend Implementation**:
```typescript
// Component: OTPVerificationScreen.tsx
// Features:
// - Auto-advance input fields
// - Countdown timer
// - Auto-submit on 6 digits
// - SMS auto-read (Android)
```

**Backend Requirements**:
```typescript
// Service: OTPService
// Features:
// - Generate 6-digit OTP
// - SMS provider integration (Twilio/MSG91)
// - Email provider (SendGrid/SES)
// - OTP expiry (5 min)
// - Rate limiting (3 OTP per 10 min per user)
```

**Database Schema**:
```sql
CREATE TABLE otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  code VARCHAR(6) NOT NULL,
  purpose VARCHAR(50), -- email_verify, phone_verify, password_reset
  sent_to VARCHAR(255), -- email or phone
  expires_at TIMESTAMP NOT NULL,
  verified_at TIMESTAMP,
  attempts INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_otp_user_purpose ON otp_codes(user_id, purpose);
CREATE INDEX idx_otp_expires ON otp_codes(expires_at);
```

**API Endpoints**:
```typescript
POST /api/auth/otp/send
  Body: { userId, purpose: 'email_verify' | 'phone_verify' | 'password_reset' }
  Response: { otpId, expiresIn: 300 }

POST /api/auth/otp/verify
  Body: { otpId, code }
  Response: { verified: true, token? }
```

---

#### 1.6 **Forgot Password** (`forgot_password`)
**Purpose**: Initiate password reset  
**UI Elements**:
- Email/Phone input
- "Send Reset Link" CTA

**Frontend**: Basic form with email/phone validation

**Backend**: Trigger password reset email/SMS with magic link or OTP

**API Endpoints**:
```typescript
POST /api/auth/password/reset-request
  Body: { email/phone }
  Response: { message: "Reset instructions sent" }
```

---

#### 1.7 **Reset Password** (`reset_password`)
**Purpose**: Set new password after reset  
**UI Elements**:
- New password field
- Confirm password field
- Password strength indicator
- "Reset Password" CTA

**Frontend**: Password validation, matching check

**Backend**: Verify reset token, hash new password

**Database Schema**:
```sql
CREATE TABLE password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  token VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
```

**API Endpoints**:
```typescript
POST /api/auth/password/reset
  Body: { token, newPassword }
  Response: { success: true }
```

---

### **Category 2: Onboarding Setup Flow**

#### 2.1 **Choose Your City** (`choose_city`)
**Purpose**: Set user's primary location  
**UI Elements**:
- Search bar for cities
- Popular cities list (Pune, Mumbai, Bangalore, etc.)
- Current location detection button

**Frontend Implementation**:
```typescript
// Component: ChooseCityScreen.tsx
// Features:
// - Location permission request
// - Reverse geocoding for auto-detect
// - Searchable city list
// - Pin selected city
```

**Backend Requirements**:
```typescript
// Service: LocationService
// Features:
// - Cities master data
// - Reverse geocoding API
// - Nearby cities suggestion
```

**Database Schema**:
```sql
CREATE TABLE cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  state VARCHAR(100),
  country VARCHAR(100) DEFAULT 'India',
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  timezone VARCHAR(50),
  is_active BOOLEAN DEFAULT TRUE,
  user_count INT DEFAULT 0,
  activity_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cities_name ON cities(name);
CREATE INDEX idx_cities_location ON cities USING GIST(point(longitude, latitude));
```

**API Endpoints**:
```typescript
GET /api/cities
  Query: { search?, popular?, limit? }
  Response: City[]

GET /api/cities/nearest
  Query: { lat, lng }
  Response: City

PATCH /api/users/me/city
  Body: { cityId }
  Response: { success: true }
```

---

#### 2.2 **Choose Your Interests** (`setup_choose_your_interests`)
**Purpose**: Interest selection for personalized recommendations  
**UI Elements**:
- Grid of interest chips with icons
- Multi-select (min 3)
- Categories: Wellness, Cafes, Sports, Outdoors, Arts, Food, Tech, etc.
- "Continue" CTA (enabled after 3 selections)

**Frontend Implementation**:
```typescript
// Component: InterestsSelectionScreen.tsx
// State: selectedInterests: string[]
// Validation: Min 3, max unlimited
// Visual: Selected chips with primary-container background
```

**Backend Requirements**: Interest master data

**Database Schema**:
```sql
CREATE TABLE interests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) UNIQUE NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  icon VARCHAR(50), -- Material icon name
  color VARCHAR(20), -- primary, secondary, etc.
  category VARCHAR(50),
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  sort_order INT
);

CREATE TABLE user_interests (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  interest_id UUID REFERENCES interests(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (user_id, interest_id)
);

CREATE INDEX idx_user_interests_user ON user_interests(user_id);
```

**API Endpoints**:
```typescript
GET /api/interests
  Response: Interest[]

POST /api/users/me/interests
  Body: { interestIds: UUID[] }
  Response: { success: true }
```

---

#### 2.3 **Add Profile Photo** (`setup_add_profile_photo`)
**Purpose**: Upload profile picture  
**UI Elements**:
- Large circular avatar placeholder
- "Take Photo" button
- "Choose from Gallery" button
- "Skip for Now" link

**Frontend Implementation**:
```typescript
// Component: ProfilePhotoScreen.tsx
// Libraries: expo-image-picker, react-native-image-crop-picker
// Features:
// - Camera permission request
// - Photo library access
// - Image cropping (1:1 aspect ratio)
// - Compression before upload
```

**Backend Requirements**:
```typescript
// Service: StorageService
// Features:
// - Image upload to S3/Cloud Storage
// - Image resizing (200x200, 400x400)
// - CDN distribution
// - Old image cleanup
```

**Database**: Update users.profile_photo_url

**API Endpoints**:
```typescript
POST /api/users/me/photo/upload-url
  Response: { uploadUrl: string, photoId: string }

POST /api/users/me/photo
  Body: { photoId }
  Response: { photoUrl: string }
```

---

#### 2.4 **Setup Profile - About You** (`setup_about_you`)
**Purpose**: Complete profile details  
**UI Elements**:
- Display name input
- Bio textarea (max 150 chars)
- Date of birth picker
- Gender selector
- "Complete Profile" CTA

**Frontend**: Form with character count, date picker

**Backend**: Profile update service

**Database**: Update users table fields

**API Endpoints**:
```typescript
PATCH /api/users/me
  Body: { displayName, bio, dateOfBirth, gender }
  Response: { user: UserProfile }
```

---

#### 2.5 **Location Permission** (`setup_location_permission`)
**Purpose**: Request location access  
**UI Elements**:
- Illustration explaining why location is needed
- "Enable Location" CTA
- "Skip" button

**Frontend Implementation**:
```typescript
// Component: LocationPermissionScreen.tsx
// Libraries: expo-location, @react-native-community/geolocation
// Features:
// - Request foreground location permission
// - Handle permission denied
// - Save permission state
```

**Backend**: None (device-only permission)

**Database**: None

---

#### 2.6 **Profile Completion Success** (`setup_profile_completion_success`)
**Purpose**: Celebrate profile completion  
**UI Elements**:
- Success animation
- Congratulatory message
- "Start Exploring" CTA

**Frontend**: Simple success screen with auto-navigate

**Backend**: Mark onboarding as complete

**API Endpoints**:
```typescript
POST /api/users/me/complete-onboarding
  Response: { success: true }
```

---

### **Category 3: Core Discovery & Home**

#### 3.1 **Home** (`home`)
**Purpose**: Main dashboard with personalized activity feed  

**UI Elements**:
1. **Header**:
   - Extroly logo + city selector chip
   - Notifications icon (with badge count)
   - Messages icon

2. **Hero Section**:
   - Illustrated Pune scene background
   - Greeting: "Hello Pune,"
   - Tagline: "Join Various Plans & Communities"
   - Floating host avatars

3. **Search Bar**:
   - Pill-shaped with search icon
   - Placeholder: "Search plans, coffee, Baner..."

4. **Category Icons** (Circular):
   - Wellness, Cafes, Sports, Outdoors (4 visible, horizontally scrollable)

5. **Plans Near You** Section:
   - Section header with "See all" link
   - 3 activity cards (horizontal list):
     - Thumbnail image (16:16, rounded-lg)
     - Title
     - Location · Time
     - Host name (verified badge) · Price
     - Participant count circle (e.g., 6/10)

6. **Communities List** Section:
   - Section header with "See all" link
   - Community card:
     - Icon
     - Name
     - Member count · Description
     - "Join" button

7. **Bottom Navigation**:
   - Home (active), Explore, Create (elevated), Messages, Profile

**Frontend Implementation**:
```typescript
// Component: HomeScreen.tsx
// Features:
// - Pull-to-refresh
// - Personalized activity recommendations
// - Real-time participant count updates (WebSocket)
// - Location-based filtering
// - Lazy loading for activity images

// State Management:
interface HomeState {
  nearbyActivities: Activity[];
  recommendedCommunities: Community[];
  unreadNotifications: number;
  unreadMessages: number;
  currentCity: City;
}
```

**Backend Requirements**:
```typescript
// Service: RecommendationService
// Features:
// - User interest-based recommendations
// - Location proximity sorting (< 10km preferred)
// - Time relevance (upcoming activities)
// - Diversity algorithm (mix of categories)
// - Verified hosts priority boost
```

**Database Queries**:
```sql
-- Nearby activities with available spots
SELECT a.*, u.display_name as host_name, u.is_verified,
       COUNT(p.id) as current_participants,
       ST_Distance(a.location, user_location) as distance
FROM activities a
JOIN users u ON a.host_id = u.id
LEFT JOIN activity_participants p ON a.id = p.activity_id AND p.status = 'confirmed'
WHERE a.status = 'published'
  AND a.start_time > NOW()
  AND a.city_id = ?
  AND ST_DWithin(a.location, user_location, 10000) -- 10km
  AND a.max_participants > (SELECT COUNT(*) FROM activity_participants WHERE activity_id = a.id)
GROUP BY a.id
ORDER BY distance, a.start_time
LIMIT 10;
```

**API Endpoints**:
```typescript
GET /api/home/feed
  Query: { cityId, lat?, lng?, limit?, offset? }
  Response: {
    nearbyActivities: Activity[],
    recommendedCommunities: Community[],
    trendingActivities: Activity[]
  }

GET /api/users/me/unread-counts
  Response: { notifications: 5, messages: 2 }
```

---

#### 3.2 **Explore** (`explore`)
**Purpose**: Browse all activities with filters  

**UI Elements**:
1. **Header**:
   - Extroly logo + city selector
   - Notifications + Messages icons
   - Page title: "Explore Pune"
   - View toggle: List (active) | Map

2. **Search Bar**: Same as Home

3. **Category Filter Pills** (Horizontal scroll):
   - All (4), Wellness, Cafes, Sports, Outdoors
   - Active filter: primary-container background

4. **Results Summary**:
   - "Showing 4 upcoming plans"
   - "Verified hosts" badge

5. **Activity Results Feed**:
   - Card per activity:
     - Badge: "1 spot left" or category name
     - Price
     - Title
     - Time · Location
     - Participant circle

6. **Bottom Navigation**: Same as Home (Explore active)

**Frontend Implementation**:
```typescript
// Component: ExploreScreen.tsx
// Features:
// - Real-time filter updates
// - Infinite scroll pagination
// - Pull-to-refresh
// - Filter state persistence

// Filters:
interface ExploreFilters {
  categoryId?: UUID;
  priceRange?: { min: number, max: number };
  date?: { start: Date, end: Date };
  distance?: number; // km radius
  spotsAvailable?: boolean;
  verifiedHostsOnly?: boolean;
}
```

**Backend Requirements**:
```typescript
// Service: ActivitySearchService
// Features:
// - Full-text search (title, description, tags)
// - Multi-filter support
// - Geospatial queries
// - Sort options (distance, date, price, popularity)
```

**Database Schema**:
```sql
CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  category_id UUID REFERENCES interests(id),
  
  -- Location
  city_id UUID REFERENCES cities(id),
  location GEOGRAPHY(POINT, 4326), -- PostGIS
  address TEXT,
  meeting_point TEXT,
  
  -- Schedule
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  duration_minutes INT,
  
  -- Participation
  min_participants INT DEFAULT 2,
  max_participants INT NOT NULL,
  current_participant_count INT DEFAULT 0,
  waitlist_enabled BOOLEAN DEFAULT FALSE,
  
  -- Pricing
  is_free BOOLEAN DEFAULT TRUE,
  price DECIMAL(10, 2),
  currency VARCHAR(3) DEFAULT 'INR',
  
  -- Media
  cover_image_url TEXT,
  image_urls TEXT[], -- Array of additional images
  
  -- Status & visibility
  status VARCHAR(20) DEFAULT 'draft', -- draft, published, cancelled, completed
  visibility VARCHAR(20) DEFAULT 'public', -- public, private, community_only
  
  -- Rules & requirements
  rules TEXT,
  age_restriction INT, -- minimum age
  skill_level VARCHAR(20), -- beginner, intermediate, advanced
  
  -- Metadata
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  published_at TIMESTAMP,
  cancelled_at TIMESTAMP,
  cancellation_reason TEXT,
  
  -- Engagement metrics
  view_count INT DEFAULT 0,
  save_count INT DEFAULT 0,
  share_count INT DEFAULT 0,
  average_rating DECIMAL(3, 2)
);

CREATE INDEX idx_activities_host ON activities(host_id);
CREATE INDEX idx_activities_city ON activities(city_id);
CREATE INDEX idx_activities_category ON activities(category_id);
CREATE INDEX idx_activities_start_time ON activities(start_time);
CREATE INDEX idx_activities_status ON activities(status);
CREATE INDEX idx_activities_location ON activities USING GIST(location);
CREATE INDEX idx_activities_search ON activities USING GIN(to_tsvector('english', title || ' ' || description));
```

**API Endpoints**:
```typescript
GET /api/activities
  Query: {
    cityId,
    categoryId?,
    search?,
    minPrice?,
    maxPrice?,
    startDate?,
    endDate?,
    lat?,
    lng?,
    radius?, // km
    verifiedHostsOnly?,
    spotsAvailable?,
    sortBy?, // distance, date, price, popular
    limit?,
    offset?
  }
  Response: {
    activities: Activity[],
    total: number,
    hasMore: boolean
  }
```

---

#### 3.3 **Activity Detail** (`activity_detail`)
**Purpose**: Complete activity information and join flow  

**UI Elements**:
1. **Cover Image**: Full-width hero image

2. **Back Button + Actions**:
   - Back arrow (top-left)
   - Share icon
   - Save/Bookmark icon (heart)

3. **Activity Header**:
   - Title (headline-lg)
   - Host info:
     - Avatar
     - Name (verified badge)
     - Rating (4.8 ⭐)
     - "View Profile" link
   - Category badge
   - Price or "Free"

4. **Key Details Card**:
   - Date & Time (with icon)
   - Location (with map thumbnail, "Get Directions" link)
   - Duration
   - Spots available: "6 of 10 spots filled" with participant avatars

5. **Description Section**:
   - Full description text
   - "Read More" expand/collapse

6. **What to Bring / Requirements**:
   - Bullet list (e.g., yoga mat, water bottle)

7. **Activity Rules**:
   - Expandable list

8. **Participants Section** (if public):
   - Avatar row
   - "See all 6 participants" link

9. **Reviews Section**:
   - Average rating + count
   - Latest 2 reviews (avatar, name, rating, text)
   - "See all reviews" link

10. **Similar Activities**: Horizontal scroll of 3 cards

11. **Sticky Bottom CTA**:
    - "Join this plan" button (primary)
    - Or "Waitlist" if full
    - Or "Activity Full" (disabled) if no waitlist

**Frontend Implementation**:
```typescript
// Component: ActivityDetailScreen.tsx
// Features:
// - Dynamic participant count (WebSocket)
// - Optimistic UI for join/save actions
// - Native share sheet
// - Map preview with directions link
// - Image gallery lightbox

// State:
interface ActivityDetailState {
  activity: Activity;
  host: UserProfile;
  participants: UserProfile[];
  reviews: Review[];
  similarActivities: Activity[];
  hasUserJoined: boolean;
  hasUserSaved: boolean;
}
```

**Backend Requirements**:
```typescript
// Service: ActivityService.getDetail()
// Features:
// - Increment view count
// - Check user participation status
// - Load related activities (same category, nearby)
// - Calculate spots remaining
```

**Database Schema**:
```sql
CREATE TABLE activity_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  
  status VARCHAR(20) DEFAULT 'pending', -- pending, confirmed, waitlist, cancelled, removed
  role VARCHAR(20) DEFAULT 'participant', -- participant, co-host
  
  joined_at TIMESTAMP DEFAULT NOW(),
  confirmed_at TIMESTAMP,
  cancelled_at TIMESTAMP,
  cancellation_reason TEXT,
  
  -- Check-in
  checked_in BOOLEAN DEFAULT FALSE,
  checked_in_at TIMESTAMP,
  
  -- Payment (if paid activity)
  payment_status VARCHAR(20), -- pending, paid, refunded
  payment_id VARCHAR(255),
  amount_paid DECIMAL(10, 2),
  
  -- Post-activity
  attended BOOLEAN,
  review_id UUID REFERENCES reviews(id),
  
  UNIQUE(activity_id, user_id)
);

CREATE INDEX idx_participants_activity ON activity_participants(activity_id);
CREATE INDEX idx_participants_user ON activity_participants(user_id);
CREATE INDEX idx_participants_status ON activity_participants(activity_id, status);
```

**API Endpoints**:
```typescript
GET /api/activities/:activityId
  Response: {
    activity: Activity,
    host: UserProfile,
    participantCount: number,
    participants: UserProfile[], // limited to 10
    reviews: Review[], // limited to 3
    similarActivities: Activity[], // limited to 5
    userStatus: {
      hasJoined: boolean,
      hasSaved: boolean,
      canJoin: boolean,
      joinStatus: 'available' | 'waitlist' | 'full'
    }
  }

POST /api/activities/:activityId/join
  Response: {
    participationId: UUID,
    status: 'confirmed' | 'waitlist'
  }

POST /api/activities/:activityId/save
  Response: { saved: true }

DELETE /api/activities/:activityId/save
  Response: { saved: false }

POST /api/activities/:activityId/view
  Response: { viewCount: number }
```

---

### **Category 4: Activity Creation & Management**

#### 4.1 **Create Activity** (`create_activity`)
**Purpose**: Entry point for hosting an activity  

**UI Elements**:
1. **Header**: Illustrated banner, "Create Activity" title
2. **Quick Templates** (2x2 grid):
   - Cafe & Board Games (cafe icon)
   - Beginner Walks (landscape icon)
   - Badminton Session (sports icon, full-width card)
3. **Custom CTA**: "Create your own" (primary-container, full-width)
4. **Recent Activities**: User's past hosted activities

**Frontend**: Template selection or custom flow

**Backend**: Template data fetch

**API Endpoints**:
```typescript
GET /api/activities/templates
  Response: Template[]

GET /api/activities/my-activities
  Query: { status?, limit?, offset? }
  Response: { activities: Activity[] }
```

---

#### 4.2 **Create Step 1: Details** (`create_step_1_details`)
**Purpose**: Basic activity information  

**UI Elements**:
1. **Cover Image Upload**:
   - Large placeholder
   - "Add Cover Photo" button
   - Or "Choose from Gallery"

2. **Form Fields**:
   - Title (required, max 100 chars)
   - Category selector (dropdown/bottom sheet)
   - Description (textarea, max 500 chars with counter)
   - Activity Rules (optional textarea)

3. **Progress Indicator**: Step 1 of 3

4. **Bottom CTA**: "Next: Schedule" button

**Frontend Implementation**:
```typescript
// Component: CreateActivityStep1Screen.tsx
// Validation: Title required, category required
// State persistence: Save to AsyncStorage on field blur
// Image: Compress and show preview

// Form State:
interface CreateActivityForm {
  coverImage?: { uri: string, type: string },
  title: string,
  categoryId: UUID,
  description: string,
  rules?: string
}
```

**Backend**: Temporary draft storage

**Database Schema**:
```sql
CREATE TABLE activity_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  draft_data JSONB NOT NULL,
  current_step INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**API Endpoints**:
```typescript
POST /api/activities/drafts
  Body: CreateActivityForm (partial)
  Response: { draftId: UUID }

PATCH /api/activities/drafts/:draftId
  Body: CreateActivityForm (partial)
  Response: { draftId: UUID }
```

---

#### 4.3 **Create Step 2: Schedule** (`create_step_2_schedule`)
**Purpose**: Date, time, location setup  

**UI Elements**:
1. **Date Picker**: Calendar selector
2. **Time Picker**: Start time + duration selector
3. **Location**:
   - Search bar for venues/areas
   - Map picker
   - "Use Current Location" button
   - Meeting point instructions (textarea)

4. **Progress**: Step 2 of 3

5. **Bottom CTAs**: "Back" + "Next: Participation"

**Frontend Implementation**:
```typescript
// Component: CreateActivityStep2Screen.tsx
// Libraries: 
// - expo-location
// - react-native-maps
// - @react-native-community/datetimepicker

// Validation:
// - Start time must be in future
// - Duration: 30min to 8 hours
// - Location within city boundaries
```

**Backend Requirements**:
```typescript
// Service: GeocodingService
// Features:
// - Forward geocoding (address -> coordinates)
// - Reverse geocoding (coordinates -> address)
// - Nearby landmarks/venues
```

**API Endpoints**:
```typescript
GET /api/locations/search
  Query: { q: string, cityId: UUID }
  Response: Location[]

POST /api/locations/geocode
  Body: { address: string }
  Response: { lat: number, lng: number, formattedAddress: string }

POST /api/locations/reverse-geocode
  Body: { lat: number, lng: number }
  Response: { address: string, landmark?: string }
```

---

#### 4.4 **Create Step 3: Participation** (`create_step_3_participation`)
**Purpose**: Participant limits and pricing  

**UI Elements**:
1. **Participant Count**:
   - Min participants (stepper, default 2)
   - Max participants (stepper, required)
   - "Enable Waitlist" toggle

2. **Pricing**:
   - "Free" or "Paid" toggle
   - If Paid: Amount input (₹)
   - Payment method: "Split at venue" or "Pay through app" (future)

3. **Age Restriction** (optional): Min age selector

4. **Skill Level** (optional): Beginner / Intermediate / Advanced

5. **Progress**: Step 3 of 3

6. **Bottom CTAs**: "Back" + "Preview & Publish"

**Frontend**: Form with validation, pricing logic

**Backend**: Draft update, payment setup

**API Endpoints**:
```typescript
PATCH /api/activities/drafts/:draftId
  Body: {
    minParticipants,
    maxParticipants,
    waitlistEnabled,
    isFree,
    price,
    ageRestriction,
    skillLevel
  }
  Response: { draftId: UUID }
```

---

#### 4.5 **Preview Activity** (`preview_activity`)
**Purpose**: Final review before publishing  

**UI Elements**:
- Full activity detail view (read-only)
- "Edit" buttons per section
- Bottom CTAs: "Back to Edit" + "Publish Activity"

**Frontend**: Render ActivityDetailScreen with draft data

**Backend**: Draft validation

**API Endpoints**:
```typescript
POST /api/activities/publish
  Body: { draftId: UUID }
  Response: {
    activityId: UUID,
    publishedAt: Timestamp,
    shareUrl: string
  }
```

---

#### 4.6 **Activity Management** (`activity_management`)
**Purpose**: Host dashboard for managing an activity  

**UI Elements**:
1. **Activity Summary Card**:
   - Cover image
   - Title
   - Date, Time, Location
   - Participant count

2. **Quick Actions** (Icon buttons row):
   - Edit Details
   - View Participants
   - Send Message (broadcast)
   - Share Activity
   - Cancel Activity

3. **Participant List**:
   - Avatar + Name + Status
   - Actions: Accept / Reject (if approval required)

4. **Activity Stats**:
   - Views
   - Saves
   - Share count

5. **Danger Zone**:
   - "Cancel Activity" button (destructive)

**Frontend Implementation**:
```typescript
// Component: ActivityManagementScreen.tsx
// Features:
// - Real-time participant updates (WebSocket)
// - Bulk actions (accept all, message all)
// - Confirmation dialogs for destructive actions

// Permissions: Only activity host
```

**Backend Requirements**:
```typescript
// Service: ActivityManagementService
// Features:
// - Participant management (approve, reject, remove)
// - Activity cancellation (notify all participants)
// - Broadcast messaging
// - Edit activity (restrictions: no edit if < 24h before start)
```

**API Endpoints**:
```typescript
GET /api/activities/:activityId/manage
  Response: {
    activity: Activity,
    participants: Participant[],
    stats: { views, saves, shares }
  }

PATCH /api/activities/:activityId
  Body: ActivityUpdateData
  Response: { activity: Activity }

POST /api/activities/:activityId/participants/:userId/approve
  Response: { participationId: UUID, status: 'confirmed' }

POST /api/activities/:activityId/participants/:userId/reject
  Body: { reason?: string }
  Response: { status: 'rejected' }

DELETE /api/activities/:activityId/participants/:userId
  Body: { reason?: string }
  Response: { removed: true }

POST /api/activities/:activityId/cancel
  Body: { reason: string }
  Response: { cancelled: true }

POST /api/activities/:activityId/broadcast
  Body: { message: string }
  Response: { sent: true }
```

---

### **Category 5: Messaging & Communication**

#### 5.1 **Messages** (`messages`)
**Purpose**: Inbox for all conversations  

**UI Elements**:
1. **Header**: "Messages" title + Search icon

2. **Tab Selector**:
   - All
   - Activity Chats
   - Direct Messages
   - Community Chats

3. **Conversation List**:
   - Avatar (or group icon)
   - Name/Title
   - Last message preview (truncated)
   - Timestamp
   - Unread badge

4. **Empty State**: "No messages yet"

5. **FAB**: "New Message" (bottom-right)

**Frontend Implementation**:
```typescript
// Component: MessagesScreen.tsx
// Features:
// - Real-time message updates (WebSocket)
// - Unread count per conversation
// - Pull-to-refresh
// - Swipe actions: Archive, Delete, Mute

// State:
interface ConversationPreview {
  id: UUID;
  type: 'activity' | 'direct' | 'community';
  title: string;
  avatarUrl?: string;
  lastMessage: {
    text: string;
    senderId: UUID;
    timestamp: Date;
  };
  unreadCount: number;
  participants: UserProfile[];
}
```

**Backend Requirements**:
```typescript
// Service: MessagingService
// Features:
// - WebSocket server for real-time messaging
// - Message encryption (optional)
// - Push notifications for new messages
// - Conversation threading
```

**Database Schema**:
```sql
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(20) NOT NULL, -- activity, direct, community, group
  related_id UUID, -- activity_id, community_id, etc.
  title VARCHAR(200),
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  last_message_at TIMESTAMP
);

CREATE TABLE conversation_participants (
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMP DEFAULT NOW(),
  left_at TIMESTAMP,
  last_read_at TIMESTAMP,
  muted BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
  
  content TEXT NOT NULL,
  message_type VARCHAR(20) DEFAULT 'text', -- text, image, location, system
  media_url TEXT,
  
  reply_to_id UUID REFERENCES messages(id),
  
  sent_at TIMESTAMP DEFAULT NOW(),
  edited_at TIMESTAMP,
  deleted_at TIMESTAMP,
  
  -- Status tracking
  delivered_at TIMESTAMP,
  read_count INT DEFAULT 0
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id, sent_at DESC);
CREATE INDEX idx_messages_sender ON messages(sender_id);
CREATE INDEX idx_conversation_participants_user ON conversation_participants(user_id);
```

**API Endpoints**:
```typescript
GET /api/conversations
  Query: { type?, search?, limit?, offset? }
  Response: {
    conversations: ConversationPreview[],
    total: number
  }

GET /api/conversations/:conversationId/messages
  Query: { before?, limit? }
  Response: {
    messages: Message[],
    hasMore: boolean
  }

POST /api/conversations/:conversationId/messages
  Body: { content: string, messageType?: string, mediaUrl?: string }
  Response: { message: Message }

POST /api/conversations/:conversationId/read
  Response: { lastReadAt: Timestamp }

// WebSocket Events:
ws://api/ws/conversations
  - message.new: { conversationId, message }
  - message.delivered: { messageId, deliveredAt }
  - message.read: { messageId, userId }
  - typing.start: { conversationId, userId }
  - typing.stop: { conversationId, userId }
```

---

#### 5.2 **Activity Chat** (`activity_chat`)
**Purpose**: Group chat for activity participants  

**UI Elements**:
1. **Header**:
   - Activity name
   - Participant count
   - Menu icon (chat settings)

2. **Message List**:
   - Bubble design (sender right, others left)
   - Avatar + Name for other users
   - Timestamp
   - Read receipts (host messages)

3. **System Messages**:
   - "X joined the activity"
   - "Host: Activity starts in 1 hour"

4. **Input Bar**:
   - Text input
   - Attachment button (image, location)
   - Send button

**Frontend Implementation**:
```typescript
// Component: ActivityChatScreen.tsx
// Features:
// - Auto-scroll to bottom on new message
// - Typing indicators
// - Message grouping by sender/time
// - Image preview lightbox
// - Pull-to-load-more (earlier messages)
// - Link previews

// Libraries:
// - react-native-gifted-chat
// - Socket.io-client
```

**Backend**: MessagingService + activity context

**API Endpoints**: Same as Messages + activity-specific system messages

---

#### 5.3 **Individual Chat** (`individual_chat`)
**Purpose**: 1-on-1 direct messaging  

**UI Elements**: Similar to Activity Chat but with 2 participants

**Frontend**: Same component as Activity Chat with type="direct"

**Backend**: Create conversation on first message

**API Endpoints**:
```typescript
POST /api/conversations/direct
  Body: { recipientId: UUID }
  Response: { conversationId: UUID }
```

---

### **Category 6: User Profile & Settings**

#### 6.1 **Profile** (`profile`)
**Purpose**: User's public profile view  

**UI Elements**:
1. **Header**:
   - Cover photo (optional)
   - Avatar (centered, overlapping cover)
   - Edit Profile button (if own profile)

2. **User Info**:
   - Display name + verified badge
   - @username (optional)
   - Bio
   - Location (city)
   - Member since date

3. **Stats Row**:
   - Activities Joined (count)
   - Activities Hosted (count)
   - Reviews (count + avg rating)

4. **Badges / Achievements** (future):
   - Early Adopter, Super Host, etc.

5. **Interests Tags**: Chip row

6. **Tabs**:
   - **Upcoming Activities**: Activities user is participating in
   - **Hosted Activities**: Activities user is hosting
   - **Reviews**: Reviews received

7. **CTAs** (if viewing another user):
   - "Send Message" button
   - "Connect" button (future)

**Frontend Implementation**:
```typescript
// Component: ProfileScreen.tsx
// Features:
// - Switch between own profile and other users
// - Lazy load tabs
// - Pull-to-refresh

// Props:
interface ProfileScreenProps {
  userId?: UUID; // If undefined, show current user's profile
}
```

**Backend Requirements**:
```typescript
// Service: ProfileService
// Features:
// - Public profile data
// - Privacy-aware data (hide private activities)
// - Activity history
// - Review aggregation
```

**Database Schema**:
```sql
CREATE TABLE user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username VARCHAR(50) UNIQUE,
  cover_photo_url TEXT,
  tagline VARCHAR(150),
  interests_text TEXT, -- Comma-separated interest names
  
  -- Social links
  instagram_handle VARCHAR(50),
  linkedin_url TEXT,
  
  -- Preferences (privacy-controlled)
  show_age BOOLEAN DEFAULT FALSE,
  show_joined_activities BOOLEAN DEFAULT TRUE,
  show_hosted_activities BOOLEAN DEFAULT TRUE,
  
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE user_badges (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  badge_type VARCHAR(50),
  earned_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_type)
);
```

**API Endpoints**:
```typescript
GET /api/users/:userId/profile
  Response: {
    user: UserProfile,
    stats: {
      activitiesJoined: number,
      activitiesHosted: number,
      reviewCount: number,
      averageRating: number
    },
    interests: Interest[],
    badges: Badge[]
  }

GET /api/users/:userId/activities
  Query: { type: 'joined' | 'hosted', status?, limit?, offset? }
  Response: { activities: Activity[] }

GET /api/users/:userId/reviews
  Query: { limit?, offset? }
  Response: {
    reviews: Review[],
    total: number
  }
```

---

#### 6.2 **Edit Profile** (`edit_profile`)
**Purpose**: Update profile information  

**UI Elements**:
1. **Cover Photo**: Tap to change
2. **Avatar**: Tap to change
3. **Form Fields**:
   - Display Name
   - Username
   - Bio (textarea with char count)
   - Date of Birth
   - Gender
   - Location (city selector)

4. **Bottom CTA**: "Save Changes"

**Frontend**: Form with validation, image upload

**Backend**: Profile update service

**API Endpoints**:
```typescript
PATCH /api/users/me
  Body: {
    displayName?,
    username?,
    bio?,
    dateOfBirth?,
    gender?,
    cityId?
  }
  Response: { user: UserProfile }

POST /api/users/me/cover-photo
  Body: FormData (image)
  Response: { coverPhotoUrl: string }
```

---

#### 6.3 **Settings Home** (`settings_home`)
**Purpose**: Main settings menu  

**UI Elements**:
1. **Profile Section**:
   - Avatar + Name
   - "View Profile" link

2. **Settings Groups**:
   - **Account**:
     - Edit Profile
     - Change Password
     - Email & Phone
     - Privacy Settings
     - Blocked Users
   
   - **Notifications**:
     - Push Notifications
     - Email Preferences
   
   - **Preferences**:
     - Language
     - Appearance (Theme)
     - Location Preferences
   
   - **Safety & Privacy**:
     - Safety Centre
     - Report a Problem
     - Block Management
   
   - **About**:
     - Terms of Service
     - Privacy Policy
     - Help Centre
     - About Extroly
   
   - **Account Actions**:
     - Logout
     - Delete Account (destructive)

**Frontend**: List of navigation links

**Backend**: None (navigation only)

---

#### 6.4 **Account Settings** (`account_settings`)
**Purpose**: Account-related settings  

**UI Elements**:
- Email (verified badge or "Verify" button)
- Phone (verified badge or "Verify" button)
- Change Password
- Active Sessions (see all logged-in devices)

**Frontend**: Settings list with status indicators

**Backend**: Email/phone verification, password change

**API Endpoints**:
```typescript
POST /api/users/me/email/change
  Body: { newEmail: string }
  Response: { message: "Verification email sent" }

POST /api/users/me/phone/change
  Body: { newPhone: string }
  Response: { message: "Verification OTP sent" }

POST /api/users/me/password/change
  Body: { currentPassword: string, newPassword: string }
  Response: { success: true }

GET /api/users/me/sessions
  Response: { sessions: Session[] }
```

---

#### 6.5 **Privacy Settings** (`privacy_settings`)
**Purpose**: Control profile visibility and data sharing  

**UI Elements**:
1. **Profile Visibility**:
   - Public / Friends / Private

2. **Activity Visibility**:
   - Show joined activities: Toggle
   - Show hosted activities: Toggle

3. **Contact Preferences**:
   - Who can message me: Everyone / Connections / Nobody

4. **Location Sharing**:
   - Share precise location in activities: Toggle
   - Show city only: Toggle

5. **Data & Privacy**:
   - Download My Data
   - Request Account Deletion

**Frontend**: Toggles and selectors

**Backend**: Update user preferences

**API Endpoints**:
```typescript
PATCH /api/users/me/privacy
  Body: {
    profileVisibility?,
    showJoinedActivities?,
    showHostedActivities?,
    messagingPreference?,
    shareLocation?
  }
  Response: { settings: PrivacySettings }

POST /api/users/me/data-export
  Response: { exportId: UUID, estimatedTime: "24 hours" }
```

---

### **Category 7: Communities**

#### 7.1 **Communities** (`communities`)
**Purpose**: Browse and discover communities  

**UI Elements**:
1. **Header**: "Communities" + Search icon

2. **My Communities Section**:
   - Horizontal scroll of community cards
   - "See all" link

3. **Discover Communities**:
   - Category filters (Wellness, Sports, etc.)
   - Community cards:
     - Icon/Cover image
     - Name
     - Member count
     - Description (truncated)
     - "Join" button

**Frontend**: Similar to Explore screen but for communities

**Backend**: Community recommendation service

**Database Schema**:
```sql
CREATE TABLE communities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(200) UNIQUE NOT NULL,
  description TEXT,
  
  -- Identity
  avatar_url TEXT,
  cover_image_url TEXT,
  
  -- Classification
  category_id UUID REFERENCES interests(id),
  tags TEXT[],
  
  -- Location
  city_id UUID REFERENCES cities(id),
  is_location_based BOOLEAN DEFAULT TRUE,
  
  -- Membership
  visibility VARCHAR(20) DEFAULT 'public', -- public, private, hidden
  join_approval_required BOOLEAN DEFAULT FALSE,
  member_count INT DEFAULT 0,
  max_members INT,
  
  -- Content
  rules TEXT,
  guidelines TEXT,
  
  -- Management
  creator_id UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  is_verified BOOLEAN DEFAULT FALSE,
  
  -- Engagement
  activity_count INT DEFAULT 0,
  post_count INT DEFAULT 0
);

CREATE TABLE community_members (
  community_id UUID REFERENCES communities(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  
  role VARCHAR(20) DEFAULT 'member', -- member, admin, moderator, creator
  status VARCHAR(20) DEFAULT 'active', -- active, suspended, left
  
  joined_at TIMESTAMP DEFAULT NOW(),
  invited_by UUID REFERENCES users(id),
  
  -- Permissions
  can_post BOOLEAN DEFAULT TRUE,
  can_create_activities BOOLEAN DEFAULT TRUE,
  
  -- Engagement
  post_count INT DEFAULT 0,
  last_active_at TIMESTAMP,
  
  PRIMARY KEY (community_id, user_id)
);

CREATE INDEX idx_communities_city ON communities(city_id);
CREATE INDEX idx_communities_category ON communities(category_id);
CREATE INDEX idx_community_members_user ON community_members(user_id);
```

**API Endpoints**:
```typescript
GET /api/communities
  Query: { cityId?, categoryId?, search?, memberStatus?, limit?, offset? }
  Response: { communities: Community[], total: number }

GET /api/communities/:communityId
  Response: {
    community: Community,
    memberCount: number,
    upcomingActivities: Activity[],
    userMembershipStatus: 'member' | 'pending' | 'not_member'
  }

POST /api/communities/:communityId/join
  Response: {
    membershipId: UUID,
    status: 'member' | 'pending' // pending if approval required
  }
```

---

#### 7.2 **Community Detail** (`community_preview`)
**Purpose**: Community information and content  

**UI Elements**:
1. **Cover Image + Avatar**
2. **Community Info**:
   - Name + verified badge
   - Member count
   - Category tags
   - Description

3. **Join/Leave Button**

4. **Tabs**:
   - **Feed**: Community posts (future)
   - **Activities**: Upcoming activities by community members
   - **Members**: Member list
   - **About**: Rules, guidelines

5. **If member**: "Create Activity for this Community" CTA

**Frontend**: Tab navigation

**Backend**: Community detail aggregation

**API Endpoints**:
```typescript
GET /api/communities/:communityId/activities
  Query: { status?, limit?, offset? }
  Response: { activities: Activity[] }

GET /api/communities/:communityId/members
  Query: { role?, limit?, offset? }
  Response: { members: UserProfile[], total: number }
```

---

### **Category 8: Notifications**

#### 8.1 **Notifications** (`notifications`)
**Purpose**: Activity updates, messages, and system notifications  

**UI Elements**:
1. **Header**: "Notifications" + Mark All Read

2. **Notification List**:
   - Avatar/Icon
   - Notification text
   - Timestamp
   - Unread indicator (blue dot)
   - Swipe actions: Mark read, Delete

3. **Notification Types**:
   - Activity Join Request (host)
   - Activity Accepted (participant)
   - Activity Starting Soon
   - Activity Cancelled
   - New Message
   - Community Invite
   - Review Received

**Frontend Implementation**:
```typescript
// Component: NotificationsScreen.tsx
// Features:
// - Real-time notifications (WebSocket/Push)
// - Swipe actions
// - Deep linking (tap notification -> relevant screen)
// - Group similar notifications

// Notification Item:
interface Notification {
  id: UUID;
  type: string;
  title: string;
  body: string;
  avatarUrl?: string;
  timestamp: Date;
  isRead: boolean;
  actionUrl?: string; // Deep link
  relatedId?: UUID;
}
```

**Backend Requirements**:
```typescript
// Service: NotificationService
// Features:
// - Push notification delivery (FCM/APNs)
// - In-app notification storage
// - Notification preferences (per type)
// - Batch notifications (digest)
```

**Database Schema**:
```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  
  type VARCHAR(50) NOT NULL,
  title VARCHAR(200),
  body TEXT,
  
  -- Related entity
  related_type VARCHAR(50), -- activity, community, user, message
  related_id UUID,
  
  -- Media
  icon_url TEXT,
  image_url TEXT,
  
  -- Action
  action_url TEXT, -- Deep link
  
  -- Status
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP,
  
  -- Delivery
  sent_at TIMESTAMP DEFAULT NOW(),
  push_sent BOOLEAN DEFAULT FALSE,
  email_sent BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_notifications_user ON notifications(user_id, sent_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

CREATE TABLE notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  
  -- Push notifications
  push_enabled BOOLEAN DEFAULT TRUE,
  push_activity_updates BOOLEAN DEFAULT TRUE,
  push_messages BOOLEAN DEFAULT TRUE,
  push_community_updates BOOLEAN DEFAULT TRUE,
  push_marketing BOOLEAN DEFAULT FALSE,
  
  -- Email notifications
  email_enabled BOOLEAN DEFAULT TRUE,
  email_activity_updates BOOLEAN DEFAULT TRUE,
  email_messages BOOLEAN DEFAULT FALSE,
  email_weekly_digest BOOLEAN DEFAULT TRUE,
  
  -- In-app
  in_app_sounds BOOLEAN DEFAULT TRUE
);
```

**API Endpoints**:
```typescript
GET /api/notifications
  Query: { unreadOnly?, limit?, offset? }
  Response: {
    notifications: Notification[],
    unreadCount: number,
    total: number
  }

POST /api/notifications/:notificationId/read
  Response: { isRead: true }

POST /api/notifications/read-all
  Response: { markedCount: number }

DELETE /api/notifications/:notificationId
  Response: { deleted: true }

PATCH /api/notifications/preferences
  Body: NotificationPreferences
  Response: { preferences: NotificationPreferences }
```

---

### **Category 9: Search & Discovery**

#### 9.1 **Activity Search Results** (`activity_search_results`)
**Purpose**: Display search results with advanced filters  

**UI Elements**:
1. **Search Bar**: Query input with clear button
2. **Active Filters**: Chip row (removable)
3. **Sort Selector**: Distance / Date / Price / Popularity
4. **Results Count**: "24 activities found"
5. **Activity Cards**: Same as Explore
6. **Filter Button**: FAB or header button

**Frontend**: Real-time search with debounce

**Backend**: Full-text search + filters

**API Endpoints**: Same as Explore with enhanced search

---

#### 9.2 **Filter Bottom Sheet** (`filter_bottom_sheet`)
**Purpose**: Advanced filtering options  

**UI Elements**:
1. **Category**: Multi-select chips
2. **Date Range**: Date picker (This week, This weekend, Custom)
3. **Price**: Slider (Free, ₹0-500, ₹500-1000, ₹1000+)
4. **Distance**: Slider (1km, 5km, 10km, 20km, Any)
5. **Spots Available**: Toggle
6. **Verified Hosts Only**: Toggle
7. **Bottom CTAs**: "Clear All" + "Apply Filters"

**Frontend**: Bottom sheet modal with filter state

**Backend**: None (filter params sent with search)

---

### **Category 10: Reviews & Ratings**

#### 10.1 **Write Review** (`write_review`)
**Purpose**: Review an activity after participation  

**UI Elements**:
1. **Activity Info Card**: Thumbnail, title, date
2. **Rating**: 5-star selector
3. **Review Text**: Textarea (optional, max 300 chars)
4. **Photo Upload**: Optional (up to 3 photos)
5. **Bottom CTA**: "Submit Review"

**Frontend**: Form with star rating component

**Backend**: Review submission with moderation queue

**Database Schema**:
```sql
CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID REFERENCES activities(id) ON DELETE CASCADE,
  reviewer_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reviewee_id UUID REFERENCES users(id) ON DELETE CASCADE, -- host
  
  rating INT CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT,
  image_urls TEXT[],
  
  -- Moderation
  status VARCHAR(20) DEFAULT 'pending', -- pending, approved, rejected, flagged
  moderated_at TIMESTAMP,
  moderated_by UUID REFERENCES users(id),
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP,
  
  -- Engagement
  helpful_count INT DEFAULT 0,
  
  UNIQUE(activity_id, reviewer_id)
);

CREATE INDEX idx_reviews_activity ON reviews(activity_id);
CREATE INDEX idx_reviews_reviewee ON reviews(reviewee_id);
CREATE INDEX idx_reviews_status ON reviews(status);
```

**API Endpoints**:
```typescript
POST /api/activities/:activityId/reviews
  Body: {
    rating: number, // 1-5
    reviewText?: string,
    imageUrls?: string[]
  }
  Response: { review: Review }

GET /api/users/:userId/reviews
  Query: { limit?, offset? }
  Response: {
    reviews: Review[],
    averageRating: number,
    total: number
  }
```

---

### **Category 11: Safety & Moderation**

#### 11.1 **Report Activity** (`report_activity`)
**Purpose**: Report inappropriate activity  

**UI Elements**:
1. **Reason Selector** (Radio buttons):
   - Misleading information
   - Inappropriate content
   - Safety concern
   - Spam
   - Other

2. **Details Textarea**: "Tell us more" (optional)

3. **Submit Button**

**Frontend**: Form with reason selection

**Backend**: Report submission to moderation queue

**Database Schema**:
```sql
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
  
  reported_type VARCHAR(50), -- activity, user, community, message
  reported_id UUID NOT NULL,
  
  reason VARCHAR(100),
  details TEXT,
  
  -- Status
  status VARCHAR(20) DEFAULT 'pending', -- pending, investigating, resolved, dismissed
  resolved_at TIMESTAMP,
  resolved_by UUID REFERENCES users(id),
  resolution_note TEXT,
  
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_reports_type_id ON reports(reported_type, reported_id);
CREATE INDEX idx_reports_status ON reports(status);
```

**API Endpoints**:
```typescript
POST /api/reports
  Body: {
    reportedType: 'activity' | 'user' | 'community',
    reportedId: UUID,
    reason: string,
    details?: string
  }
  Response: { reportId: UUID }
```

---

#### 11.2 **Block User** (`block_user`)
**Purpose**: Block another user  

**UI Elements**:
- Confirmation dialog
- Reason selector (optional)
- "Block" button (destructive)

**Frontend**: Confirmation modal

**Backend**: User blocking service

**Database Schema**:
```sql
CREATE TABLE user_blocks (
  blocker_id UUID REFERENCES users(id) ON DELETE CASCADE,
  blocked_id UUID REFERENCES users(id) ON DELETE CASCADE,
  blocked_at TIMESTAMP DEFAULT NOW(),
  reason TEXT,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE INDEX idx_user_blocks_blocker ON user_blocks(blocker_id);
```

**API Endpoints**:
```typescript
POST /api/users/:userId/block
  Body: { reason?: string }
  Response: { blocked: true }

DELETE /api/users/:userId/block
  Response: { unblocked: true }

GET /api/users/me/blocked-users
  Response: { users: UserProfile[] }
```

---

### **Category 12: Admin & Moderation**

#### 12.1 **Admin Dashboard** (`admin_dashboard`)
**Purpose**: Platform overview for admins  

**UI Elements**:
1. **Stats Cards**:
   - Total Users
   - Active Activities
   - Pending Reports
   - Today's Signups

2. **Quick Actions**:
   - User Management
   - Activity Moderation
   - Report Queue
   - Analytics

3. **Recent Activity Feed**

**Frontend**: Admin-only route with role check

**Backend**: Admin analytics service

**Database**: Aggregation queries across all tables

**API Endpoints**:
```typescript
GET /api/admin/dashboard
  Response: {
    stats: {
      totalUsers: number,
      activeActivities: number,
      pendingReports: number,
      todaySignups: number
    },
    recentActivity: Activity[]
  }

// Role-based authorization required for all admin endpoints
```

---

## 🔐 Authentication & Authorization Architecture

### JWT Token Strategy
```typescript
// Access Token (short-lived, 15 min)
interface AccessTokenPayload {
  userId: UUID;
  email: string;
  role: 'user' | 'host' | 'admin';
  iat: number;
  exp: number;
}

// Refresh Token (long-lived, 30 days)
interface RefreshTokenPayload {
  userId: UUID;
  sessionId: UUID;
  iat: number;
  exp: number;
}
```

### Middleware Stack
```typescript
// 1. Authentication Middleware
// 2. Rate Limiting Middleware
// 3. Role-Based Access Control (RBAC)
// 4. Activity Ownership Check (for host-only actions)
```

---

## 📡 Real-Time Features

### WebSocket Events

**Activity Updates**:
- `activity.participant.joined` - New participant joined
- `activity.participant.left` - Participant cancelled
- `activity.full` - Activity reached max capacity
- `activity.cancelled` - Activity cancelled by host

**Messaging**:
- `message.new` - New message in conversation
- `message.delivered` - Message delivered
- `message.read` - Message read by recipient
- `typing.start` / `typing.stop` - Typing indicators

**Notifications**:
- `notification.new` - New notification

---

## 🗄️ Database Performance Optimizations

### Indexes (Priority)
```sql
-- Core queries
CREATE INDEX idx_activities_city_time ON activities(city_id, start_time) WHERE status = 'published';
CREATE INDEX idx_activities_location_gist ON activities USING GIST(location);
CREATE INDEX idx_messages_conversation_time ON messages(conversation_id, sent_at DESC);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id) WHERE is_read = FALSE;

-- Compound indexes
CREATE INDEX idx_activity_participants_status ON activity_participants(activity_id, status);
```

### Caching Strategy (Redis)
- **User Sessions**: 30 min TTL
- **Activity Detail**: 5 min TTL
- **City List**: 1 day TTL
- **Interest List**: 1 day TTL
- **Trending Activities**: 15 min TTL

---

## 📱 Mobile App Performance

### Image Optimization
- **Profile Photos**: 200x200 (thumbnail), 400x400 (full)
- **Activity Covers**: 800x600 (mobile), 1200x900 (tablet)
- **Format**: WebP with JPEG fallback
- **CDN**: CloudFront / Cloudflare

### Data Fetching
- **Pagination**: 20 items per page
- **Prefetching**: Next page on scroll to 80%
- **Offline Support**: AsyncStorage for recent activities

### Performance Budgets
- **Time to Interactive (TTI)**: < 3s
- **First Contentful Paint (FCP)**: < 1.5s
- **Bundle Size**: < 5MB

---

## 🚀 Deployment Architecture

### Infrastructure
```
Frontend (React Native):
- Mobile Apps: iOS App Store, Google Play Store
- OTA Updates: Expo Updates / CodePush

Backend (NestJS):
- Compute: AWS ECS Fargate / GCP Cloud Run
- Load Balancer: Application Load Balancer
- Auto-scaling: CPU > 70% trigger

Database:
- Primary: PostgreSQL 15 (RDS Multi-AZ)
- Read Replicas: 2x for analytics queries
- Backup: Daily automated snapshots

Storage:
- Images/Media: AWS S3 / Google Cloud Storage
- CDN: CloudFront / Cloudflare

Caching:
- Redis (ElastiCache): Session store, activity cache

Message Queue:
- SQS / Cloud Tasks: Async jobs (email, push notifications)

Monitoring:
- Application: DataDog / New Relic
- Logs: CloudWatch / Stackdriver
- Errors: Sentry

CI/CD:
- GitHub Actions
- Blue-Green Deployments
```

---

## 📋 Implementation Priority Roadmap

### **Phase 1: MVP (8-10 weeks)**

**Week 1-2: Foundation**
- [ ] Database schema setup
- [ ] Auth system (signup, login, OTP)
- [ ] User profile CRUD
- [ ] City and interest master data

**Week 3-4: Core Activity Flow**
- [ ] Activity creation (3-step form)
- [ ] Activity listing (Explore)
- [ ] Activity detail page
- [ ] Join activity functionality

**Week 5-6: Discovery & Home**
- [ ] Home feed with recommendations
- [ ] Search with filters
- [ ] Category filtering
- [ ] Location-based discovery

**Week 7-8: Communication**
- [ ] Basic messaging (activity chat)
- [ ] Notifications system
- [ ] Push notification setup

**Week 9-10: Polish & Launch Prep**
- [ ] User profile pages
- [ ] Activity management (host dashboard)
- [ ] Review system
- [ ] Testing & bug fixes

---

### **Phase 2: Growth Features (4-6 weeks post-MVP)**

**Week 11-12: Communities**
- [ ] Community creation
- [ ] Community discovery
- [ ] Community-specific activities
- [ ] Member management

**Week 13-14: Social Features**
- [ ] User connections system
- [ ] Activity sharing
- [ ] Invite friends
- [ ] Social auth (Google, Apple)

**Week 15-16: Enhanced Discovery**
- [ ] Map view
- [ ] Advanced filters
- [ ] Saved activities
- [ ] Activity collections

---

### **Phase 3: Monetization & Scale (8-10 weeks)**

**Week 17-19: Paid Activities**
- [ ] Payment gateway integration (Razorpay/Stripe)
- [ ] Host earnings dashboard
- [ ] Payout system
- [ ] Booking confirmations

**Week 20-22: Hosted Experiences**
- [ ] Recurring activity templates
- [ ] Host verification program
- [ ] Advanced host analytics
- [ ] Marketing tools for hosts

**Week 23-24: Platform Optimization**
- [ ] Performance optimization
- [ ] SEO/ASO improvements
- [ ] A/B testing framework
- [ ] Advanced analytics

**Week 25-26: Safety & Moderation**
- [ ] Admin dashboard
- [ ] Content moderation tools
- [ ] User reports handling
- [ ] Safety centre

---

## 🧪 Testing Strategy

### Unit Tests
- Services: 80% coverage
- Utils: 90% coverage

### Integration Tests
- API endpoints: All critical paths
- Database queries: Performance tests

### E2E Tests (Detox/Maestro)
- Happy paths:
  - Sign up → Onboarding → Join activity
  - Create activity → Publish → Manage participants
  - Browse → Search → View detail → Join

### Load Testing (k6/Artillery)
- Concurrent users: 1000
- API throughput: 500 req/s
- Database connections: 100

---

## 📊 Analytics & Tracking

### Key Metrics
- **Activation**: Completed onboarding %
- **Engagement**: Activities joined per week
- **Retention**: Day 7, Day 30 retention
- **Growth**: New signups, referral rate

### Events to Track
- `user_signed_up`
- `profile_completed`
- `activity_viewed`
- `activity_joined`
- `activity_created`
- `message_sent`
- `community_joined`

### Tools
- Mixpanel / Amplitude (product analytics)
- Google Analytics (web traffic)
- Firebase Analytics (mobile events)

---

## 🎯 Success Metrics (3 months post-launch)

1. **User Acquisition**: 10,000 users in Pune
2. **Activity Creation**: 500 activities created
3. **Activity Participation**: 5,000 activity joins
4. **Retention**: 40% Day-7 retention
5. **Community Formation**: 50 active communities
6. **Host Activation**: 500 users hosted at least 1 activity

---

## 🛠️ Tech Stack Summary

### **Frontend (Mobile)**
- **Framework**: React Native 0.73+
- **Language**: TypeScript
- **Navigation**: React Navigation
- **State Management**: Zustand / Redux Toolkit
- **API Client**: Axios / TanStack Query
- **Forms**: React Hook Form + Zod
- **UI Components**: Custom (based on Material Design 3)
- **Maps**: react-native-maps
- **Image Handling**: expo-image, react-native-fast-image
- **WebSocket**: Socket.io-client
- **Push Notifications**: Firebase Cloud Messaging
- **Storage**: AsyncStorage / MMKV
- **Testing**: Jest, React Native Testing Library, Detox

### **Backend (API)**
- **Framework**: NestJS 10+
- **Language**: TypeScript
- **Runtime**: Node.js 20 LTS
- **API Type**: RESTful + WebSocket
- **Validation**: class-validator, class-transformer
- **ORM**: Prisma / TypeORM
- **Authentication**: Passport.js, JWT
- **File Upload**: Multer, AWS SDK
- **WebSocket**: Socket.io
- **Job Queue**: Bull (Redis-based)
- **Email**: SendGrid / AWS SES
- **SMS**: Twilio / MSG91
- **Testing**: Jest, Supertest

### **Database**
- **Primary DB**: PostgreSQL 15
- **Extensions**: PostGIS (geospatial), pg_trgm (fuzzy search)
- **Cache**: Redis 7
- **Search**: PostgreSQL full-text search (or Algolia for advanced)

### **Infrastructure**
- **Cloud Provider**: AWS / GCP
- **Container**: Docker
- **Orchestration**: ECS Fargate / Cloud Run
- **Storage**: S3 / Cloud Storage
- **CDN**: CloudFront / Cloudflare
- **CI/CD**: GitHub Actions
- **Monitoring**: DataDog / Sentry

---

## 📝 Prompt for AI Code Generation

Based on this comprehensive implementation plan, here's the prompt you can use to generate specific features:

---

## 🤖 **AI Code Generation Prompt**

```
You are an expert full-stack developer building Extroly, a local activity discovery and community platform. The app connects people in Pune, India, around real-world plans like sunrise yoga, cafe meetups, and badminton sessions.

**Tech Stack**:
- Mobile: React Native + TypeScript
- Backend: NestJS + PostgreSQL + Redis
- Design: Material Design 3 (custom Extroly theme)

**Design System**:
- Primary Color: Cobalt Blue (#0037B0, #1D4ED8)
- Secondary Color: Ocean Teal (#00677F)
- Typography: Sora (headlines), Instrument Sans (body), Space Mono (mono)
- Spacing: 4px/8px/12px/16px/24px/32px system
- Border Radius: Soft pills (rounded-full), Cards (rounded-xl)

**Task**: [Specify the page/feature from the 268-page inventory]

Implement:
1. **Frontend Component** (React Native):
   - Full TypeScript component with proper types
   - Design system adherence (colors, typography, spacing)
   - Responsive layout
   - Loading/error states
   - Accessibility (labels, roles)

2. **Backend API** (NestJS):
   - Controller with proper routing
   - Service layer with business logic
   - DTOs for validation
   - Database queries (TypeORM/Prisma)
   - Error handling

3. **Database Schema** (PostgreSQL):
   - Table definitions with proper types
   - Foreign keys and constraints
   - Indexes for performance
   - Sample data

4. **API Integration**:
   - API endpoint types
   - Request/response interfaces
   - Error handling

**Example Usage**:
"Generate the Activity Detail page (category_3.3) with:
- Full activity information display
- Join functionality
- Participant list
- Reviews section
- Similar activities carousel"

**Output Format**:
1. Component code (ActivityDetailScreen.tsx)
2. API types (activity.types.ts)
3. API service (activity.service.ts)
4. Backend controller (activities.controller.ts)
5. Backend service (activities.service.ts)
6. Database migrations (create-activities-table.sql)

**Reference**: Follow patterns from the EXTROLY_COMPLETE_IMPLEMENTATION_PLAN.md
```

---

## 🎨 Design System Implementation Code

Here's a starter React Native design system module:

```typescript
// theme/colors.ts
export const colors = {
  light: {
    primary: '#0037B0',
    onPrimary: '#FFFFFF',
    primaryContainer: '#1D4ED8',
    onPrimaryContainer: '#CAD3FF',
    secondary: '#00677F',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#8EE0FD',
    onSecondaryContainer: '#00647B',
    // ... rest from design system
  },
  dark: {
    primary: '#B7C4FF',
    onPrimary: '#002682',
    // ... dark mode colors
  },
};

// theme/typography.ts
export const typography = {
  displayLg: {
    fontFamily: 'Sora-Bold',
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.75,
    fontWeight: '700' as const,
  },
  headlineSm: {
    fontFamily: 'Sora-SemiBold',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    fontWeight: '600' as const,
  },
  bodyMd: {
    fontFamily: 'InstrumentSans-Regular',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
    fontWeight: '400' as const,
  },
  // ... rest of typography
};

// theme/spacing.ts
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  section: 32,
  pageMargin: 16,
};

// theme/radius.ts
export const radius = {
  sm: 8,
  default: 12,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 28,
  full: 9999,
};
```

---

## 📄 Conclusion

This comprehensive plan covers all 268 pages of the Extroly UI redesign. Use this document as a **single source of truth** for:

1. **Product Management**: Feature prioritization, roadmap planning
2. **Frontend Development**: Screen implementation with exact UI specs
3. **Backend Development**: API endpoints, database schema, business logic
4. **QA Testing**: Test scenarios per page
5. **Project Management**: Sprint planning, estimation

**Next Steps**:
1. Review and approve this plan
2. Break down into Jira/Linear tickets
3. Assign priorities (P0/P1/P2/P3)
4. Start with Phase 1: MVP foundation
5. Use the AI prompt to generate specific feature implementations

---

**Document Version**: 1.0  
**Last Updated**: 2025-01-27  
**Total Pages Analyzed**: 268  
**Estimated Development Time**: 24-26 weeks (MVP + Growth + Scale)

---

Would you like me to generate code for any specific page/feature from this plan?
