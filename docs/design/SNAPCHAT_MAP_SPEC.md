# EXTROLY Snapchat-Style Map Specification

> **Document Purpose:** Transform EXTROLY's Explore Map to match Snapchat's intuitive, engaging map experience  
> **Reference:** Snapchat Snap Map (privacy-first, action-heat map, smooth interactions)  
> **Status:** Design Specification - Ready for Implementation

---

## Table of Contents

1. [Snapchat Map Analysis](#1-snapchat-map-analysis)
2. [EXTROLY Adaptation](#2-extroly-adaptation)
3. [Visual Design](#3-visual-design)
4. [Interaction Patterns](#4-interaction-patterns)
5. [Privacy & Safety](#5-privacy--safety)
6. [Implementation Plan](#6-implementation-plan)

---

## 1. Snapchat Map Analysis

### 1.1 Core Snapchat Map Features

**Visual Style:**
- **3D Perspective (45° pitch)**: Buildings have depth, creates immersive feel ✅ Already implemented
- **Vibrant, playful colors**: Bright blue water, colorful roads, saturated parks
- **Smooth animations**: Zoom transitions, pin appearances, camera movements
- **Bitmojis as pins**: Personalized avatars show friends' locations
- **Heat map style**: Dense areas show activity intensity with color gradients

**Interaction Patterns:**
- **Pinch to zoom**: Smooth, responsive zooming from city-level to street-level
- **Tap to preview**: Quick preview card at bottom when tapping a pin
- **Swipe up for details**: Full-screen detail view with swipe gesture
- **Action chips**: Floating filters and buttons with rounded corners
- **Cluster expansion**: Animated cluster splitting on zoom

**Privacy Features:**
- **Ghost Mode**: Default off location sharing
- **Selective sharing**: Choose who sees your location
- **Time limits**: Auto-hide after 3h, 24h, or custom duration
- **Status-based visibility**: "Chilling", "Sleeping", etc.

### 1.2 Key Snapchat Map UX Patterns

| Pattern | Snapchat Implementation | User Benefit |
|---------|------------------------|--------------|
| **Default View** | 3D perspective (45°), zoomed to neighborhood | Spatial context, immersive feel |
| **Pin Style** | Bitmoji avatars with outfit/mood | Personality, recognizability |
| **Preview Card** | Bottom sheet with name, status, action buttons | Quick info without full navigation |
| **Heat Intensity** | Color gradients for activity density | At-a-glance busy areas |
| **Search Area** | "Search This Area" button appears on pan | User-controlled refresh |
| **Category Filters** | Icon chips at bottom (Events, Food, etc.) | Quick category switching |
| **Smooth Camera** | Ease-in/out animations, momentum scrolling | Feels native, responsive |

---

## 2. EXTROLY Adaptation

### 2.1 Activity Pins as "Extroly Spots"

**Replace Generic Markers with Branded Activity Avatars:**

Instead of standard map pins, use **circular avatar-style markers** similar to Snapchat Bitmojis:

```
┌─────────────────────────────────────┐
│   CURRENT (Generic)                 │
│                                     │
│       📍                            │
│     ┌─────┐                         │
│     │  8  │  ← Cluster count        │
│     └─────┘                         │
│                                     │
├─────────────────────────────────────┤
│   SNAPCHAT-STYLE (Avatar-based)     │
│                                     │
│       👤                            │
│     ┌─────┐                         │
│     │ 🏀  │  ← Category icon        │
│     │ 2h  │  ← Time until start     │
│     └─────┘                         │
│                                     │
└─────────────────────────────────────┘
```

**Pin Design Variants:**

1. **Individual Activity Pin**
   - Circular container (48x48dp)
   - Category icon (badminton, coffee, trek, etc.)
   - Color-coded by category
   - White border (2dp)
   - Subtle shadow for depth
   - Time badge overlay ("2h", "Today", "Tomorrow")
   - Optional urgency indicator (red dot for "Filling fast")

2. **Cluster Pin**
   - Circular container (56x56dp for 3-9, 64x64dp for 10+)
   - Activity count in center
   - Gradient background (category mix)
   - Pulsing animation to draw attention
   - White border (2dp)

3. **Spontaneous "I'm Free" Pin** (Phase 2)
   - User avatar or initials
   - Soft glow/pulse animation
   - Different color (teal/cyan) to distinguish from activities
   - Shows user's current availability

### 2.2 Map Style Enhancements

**Current:** `mapbox://styles/mapbox/streets-v12` ✅ Good base

**Enhancements:**

1. **Custom Color Palette** (Match EXTROLY brand)
   - Water: Lighter teal (`#C0E8F0` instead of default blue)
   - Buildings: Soft lavender (`#E8E9F0`)
   - Roads: Pure white with subtle outline
   - Parks: Light green (`#D4E8D4`)
   - Land: Ice blue (`#F6FAFE`)

2. **3D Building Layer**
   - Enable extrusion for major buildings
   - Height based on actual building data
   - Subtle lighting for depth

3. **Smooth Animations**
   - Ease-in-out transitions (350ms)
   - Momentum-based scrolling
   - Spring-based zoom

### 2.3 Interaction Redesign

**Bottom Preview Card (Snapchat-style):**

When user taps an activity pin:

```
┌─────────────────────────────────────┐
│          MAP VIEW (3D)              │
│                                     │
│         [Activity pins scattered]   │
│                                     │
│         👤 ← Tapped pin highlights  │
│                                     │
├─────────────────────────────────────┤
│   ┌─────────────────────────────┐   │
│   │  🏀 Badminton Doubles       │   │ ← Preview Card
│   │  Deccan Gymkhana            │   │   (bottom sheet)
│   │  Today 6:30 PM • 2/4 going  │   │
│   │                             │   │
│   │  [Quick Join] [View Full]   │   │
│   └─────────────────────────────┘   │
└─────────────────────────────────────┘
```

**Swipe Up for Full Details:**
- Swipe gesture on preview card opens full activity detail
- Smooth animation to full-screen view
- Back gesture returns to map with pin still highlighted

### 2.4 Heat Map Visualization (Optional Enhancement)

For high-density areas, show activity concentration:

```
Low Activity    Medium Activity    High Activity
     🟦              🟨              🟧
  (Few pins)    (Moderate pins)   (Many pins)
```

**Implementation:**
- Heatmap layer underneath activity pins
- Color gradient based on activity density
- Zoom level 10-13 (city view)
- Fades out at zoom 14+ (shows individual pins instead)

---

## 3. Visual Design

### 3.1 Pin Design Specifications

**Activity Pin (Individual):**

```typescript
{
  size: 48,
  borderRadius: 24,
  borderWidth: 2,
  borderColor: '#FFFFFF',
  shadow: {
    color: '#000000',
    opacity: 0.15,
    offset: { width: 0, height: 2 },
    radius: 4,
  },
  
  // Category colors
  colors: {
    sports: '#1D4ED8',      // Cobalt blue
    food: '#F59E0B',        // Amber
    arts: '#8B5CF6',        // Purple
    outdoors: '#10B981',    // Green
    social: '#EC4899',      // Pink
    learning: '#6366F1',    // Indigo
    wellness: '#06B6D4',    // Cyan
  },
  
  // Time badge
  timeBadge: {
    position: 'bottom-center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    color: '#FFFFFF',
    fontSize: 10,
    padding: { horizontal: 4, vertical: 2 },
    borderRadius: 8,
  },
  
  // Urgency indicator
  urgencyDot: {
    size: 8,
    color: '#DC2626',
    position: 'top-right',
    borderColor: '#FFFFFF',
    borderWidth: 1,
  }
}
```

**Cluster Pin:**

```typescript
{
  size: (count) => count >= 10 ? 64 : 56,
  borderRadius: (size) => size / 2,
  borderWidth: 2,
  borderColor: '#FFFFFF',
  
  // Gradient based on activity categories
  background: 'linear-gradient(135deg, #1D4ED8, #8B5CF6)',
  
  // Count text
  text: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  
  // Pulse animation
  animation: {
    type: 'scale',
    from: 1.0,
    to: 1.1,
    duration: 1500,
    repeat: 'infinite',
    easing: 'ease-in-out',
  }
}
```

### 3.2 Bottom Preview Card

**Design Specs:**

```typescript
{
  // Container
  position: 'absolute',
  bottom: 24,
  left: 16,
  right: 16,
  height: 'auto', // Min 120, max 200
  
  // Visual style
  backgroundColor: '#FFFFFF',
  borderRadius: 20,
  padding: 16,
  
  // Shadow (elevated feel)
  shadow: {
    color: '#000000',
    opacity: 0.1,
    offset: { width: 0, height: 4 },
    radius: 12,
  },
  
  // Swipe indicator
  swipeHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#C4C5D7',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  
  // Content layout
  content: {
    icon: { size: 40, marginRight: 12 },
    title: { fontSize: 18, fontWeight: '600' },
    details: { fontSize: 14, color: '#6B7280' },
    metadata: { fontSize: 12, color: '#9CA3AF' },
  },
  
  // Action buttons
  buttons: {
    height: 44,
    borderRadius: 12,
    marginTop: 12,
  }
}
```

### 3.3 Map UI Controls

**Floating Action Buttons (Snapchat-inspired):**

```
┌─────────────────────────────────────┐
│  🏠                           ⚙️ 👤 │ ← Top right: Settings, Profile
│                                     │
│         [Map View 3D]               │
│                                     │
│  📍  Search This Area  🔄           │ ← Center: Search chip, Recenter
│                                     │
├─────────────────────────────────────┤
│  [🏀] [☕] [🎨] [🥾]               │ ← Bottom: Category chips
│  Sport Food Arts Trek               │
└─────────────────────────────────────┘
```

**UI Element Styles:**

```typescript
// Category filter chips
{
  height: 40,
  paddingHorizontal: 16,
  backgroundColor: '#FFFFFF',
  borderRadius: 20,
  shadow: {
    color: '#000000',
    opacity: 0.1,
    offset: { width: 0, height: 2 },
    radius: 6,
  },
  
  // Active state
  activeBackgroundColor: '#1D4ED8',
  activeTextColor: '#FFFFFF',
}

// Search This Area button
{
  height: 44,
  paddingHorizontal: 20,
  backgroundColor: '#1D4ED8',
  borderRadius: 22,
  
  // Animated appearance
  animation: {
    type: 'slide-down',
    duration: 300,
    easing: 'ease-out',
  }
}

// Recenter button (compass)
{
  size: 44,
  backgroundColor: '#FFFFFF',
  borderRadius: 22,
  icon: 'location',
  iconSize: 20,
  iconColor: '#1D4ED8',
}
```

---

## 4. Interaction Patterns

### 4.1 Map Gestures

| Gesture | Behavior | Snapchat Inspiration |
|---------|----------|----------------------|
| **Pinch to zoom** | Smooth zoom with momentum | ✅ Native feel |
| **Pan/drag** | Move map view, trigger "Search This Area" | ✅ User-controlled refresh |
| **Double tap** | Zoom in to location | ✅ Quick zoom |
| **Two-finger tap** | Zoom out | ✅ Quick zoom out |
| **Rotate (two fingers)** | Rotate map view | ✅ Spatial exploration |
| **Tilt (two finger swipe)** | Adjust pitch (3D angle) | ✅ 3D perspective control |

### 4.2 Pin Interactions

**Tap Activity Pin:**
1. Pin scales up (1.0 → 1.2) with bounce animation
2. Bottom preview card slides up (300ms ease-out)
3. Camera subtly centers on pin (if off-screen)
4. Other pins dim slightly (opacity 0.6)

**Tap Cluster:**
1. Cluster pulses (scale animation)
2. If zoom < 15: Zoom in to cluster (animated)
3. If zoom >= 15: Show list bottom sheet with activities in cluster

**Tap Away (map background):**
1. Close preview card (slide down)
2. Reset pin highlight
3. Restore other pins to full opacity

**Long Press Pin:**
1. Show quick actions menu (Save, Share, Report)
2. Haptic feedback
3. Menu appears above pin

### 4.3 Preview Card Interactions

**Swipe Up on Preview Card:**
- Transition to full activity detail screen
- Card expands with spring animation
- Map remains visible behind (blurred)

**Swipe Down on Preview Card:**
- Dismiss preview
- Return to map view
- Reset highlighted pin

**Tap "Quick Join" Button:**
- If open activity: Join immediately with confirmation toast
- If approval required: Show join request modal
- Haptic feedback on success

**Tap "View Full" Button:**
- Navigate to full activity detail screen
- Same as swipe up gesture

### 4.4 Filter Interactions

**Category Chip Tap:**
1. Chip scales down (press feedback)
2. If inactive: Activate filter, fetch new pins
3. If active: Deactivate filter, show all categories
4. Smooth pin transition (fade out old, fade in new)

**Multiple Category Selection:**
- Allow selecting multiple categories
- Visual: Multiple chips highlighted
- Backend: OR query (sports OR food)

### 4.5 "Search This Area" Button

**Trigger Conditions:**
- User pans map > 1500 meters from last search
- User zooms in/out significantly (> 0.7 zoom levels)

**Button Behavior:**
1. Slide down from top-center (300ms)
2. Pulse animation to draw attention
3. On tap: Fetch activities for new viewport
4. Loading spinner replaces button text
5. Slide up and hide after data loads

---

## 5. Privacy & Safety

### 5.1 Location Privacy (Snapchat Ghost Mode Inspired)

**MVP (Public Activity Pins Only):**
- ✅ Show activities at **public venue locations**
- ✅ No personal user live location tracking
- ✅ User home/work addresses never exposed
- ✅ Neighborhood-level profile location (Baner, not exact coordinates)

**Phase 3 (Optional Trusted Friend Sharing):**
- Ghost Mode: Default OFF for all users
- Opt-in live location sharing
- Time-limited: 3h, 24h, or custom
- Allowlist: Choose specific connections only
- Automatic expiry with notifications

### 5.2 Activity Pin Privacy

**What's Shown:**
- ✅ Public activity venue (coffee shop, sports turf, park)
- ✅ Activity title and category
- ✅ Time until start
- ✅ Spots available (2/8)
- ✅ Participant count (not names until joined)

**What's Hidden:**
- ❌ Exact participant identities (until you join)
- ❌ Host home address
- ❌ Personal contact info
- ❌ Full participant list (preview only shows count + 2-3 avatars)

### 5.3 Safety Controls

**Map-Specific Safety:**
1. **Public Venues Only**: Backend validates activities have public venue addresses
2. **Report from Map**: Long-press pin → Report Activity
3. **Block Filter**: Activities from blocked users never appear on map
4. **Age-Appropriate**: Only show activities matching user's age range preference

---

## 6. Implementation Plan

### 6.1 Phase 1: Core Snapchat-Style Experience (Week 1-2)

**Visual Upgrade:**
- [ ] Replace generic map pins with circular category-icon pins
- [ ] Add custom colors to match EXTROLY brand
- [ ] Implement 3D building layer with extrusions
- [ ] Add smooth camera animations (ease-in-out, 350ms)

**Bottom Preview Card:**
- [ ] Create new BottomPreviewCard component
- [ ] Add swipe-up gesture handler
- [ ] Implement slide-up/down animations
- [ ] Add quick action buttons (Join, View Full)

**Pin Interactions:**
- [ ] Add tap handlers for activity pins
- [ ] Implement pin highlight on selection
- [ ] Add dim effect for non-selected pins
- [ ] Scale animation on pin tap (bounce)

### 6.2 Phase 2: Enhanced Interactions (Week 3)

**Cluster Improvements:**
- [ ] Redesign cluster pins with gradient backgrounds
- [ ] Add pulse animation to clusters
- [ ] Improve cluster tap behavior (zoom vs. list)

**Filter Chips:**
- [ ] Create category filter chip bar
- [ ] Implement horizontal scroll for chips
- [ ] Add smooth filtering with pin transitions
- [ ] Show/hide animation for chip bar

**Search This Area:**
- [ ] Implement pan distance tracking
- [ ] Add "Search This Area" button with slide-down animation
- [ ] Handle button tap with loading state
- [ ] Auto-hide after successful search

### 6.3 Phase 3: Polish & Delight (Week 4)

**Animations:**
- [ ] Spring-based zoom animations
- [ ] Pin appearance animations (pop in)
- [ ] Smooth cluster splitting on zoom
- [ ] Momentum-based pan scrolling

**Micro-interactions:**
- [ ] Haptic feedback on pin taps
- [ ] Long-press menu for pins (Save, Share, Report)
- [ ] Double-tap to zoom gesture
- [ ] Two-finger tap to zoom out

**Performance:**
- [ ] Optimize pin rendering for 100+ markers
- [ ] Implement viewport-based marker culling
- [ ] Add marker caching
- [ ] Reduce re-renders with memoization

### 6.4 Phase 4: Advanced Features (Phase 2 of Product)

**Heat Map:**
- [ ] Add activity density heatmap layer
- [ ] Color gradient based on concentration
- [ ] Zoom-level visibility control
- [ ] Smooth fade in/out

**Spontaneous Pins:**
- [ ] User avatar pins for "I'm Free" status
- [ ] Different color (teal/cyan)
- [ ] Pulse animation for live users
- [ ] TTL-based auto-removal

**Live Updates:**
- [ ] WebSocket updates for new activities
- [ ] Animated pin appearance for real-time activities
- [ ] Toast notifications for nearby new plans
- [ ] Background refresh on app foreground

---

## 7. Technical Implementation

### 7.1 Custom Pin Component

```typescript
// MapActivityPin.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppIcon } from '@/shared/components';

interface MapActivityPinProps {
  categorySlug: string;
  categoryColor: string;
  timeLabel: string; // "2h", "Today", "Tomorrow"
  isUrgent: boolean;
  spotsLeft: number;
}

export function MapActivityPin({
  categorySlug,
  categoryColor,
  timeLabel,
  isUrgent,
  spotsLeft,
}: MapActivityPinProps) {
  const categoryIcon = getCategoryIcon(categorySlug);
  
  return (
    <View style={[styles.container, { backgroundColor: categoryColor }]}>
      {/* Urgency indicator */}
      {isUrgent && <View style={styles.urgentDot} />}
      
      {/* Category icon */}
      <AppIcon name={categoryIcon} size={24} color="#FFFFFF" />
      
      {/* Time badge */}
      <View style={styles.timeBadge}>
        <Text style={styles.timeBadgeText}>{timeLabel}</Text>
      </View>
      
      {/* Spots indicator (if low) */}
      {spotsLeft <= 2 && (
        <View style={styles.spotsBadge}>
          <Text style={styles.spotsBadgeText}>{spotsLeft}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
  },
  urgentDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  timeBadge: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  timeBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  spotsBadge: {
    position: 'absolute',
    top: -6,
    left: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#F59E0B',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotsBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
```

### 7.2 Bottom Preview Card Component

```typescript
// MapPreviewCard.tsx
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { 
  useAnimatedStyle, 
  useSharedValue,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { AppIcon, Button } from '@/shared/components';

interface MapPreviewCardProps {
  activity: {
    id: string;
    title: string;
    categoryIcon: string;
    categoryColor: string;
    venueName: string;
    neighborhoodName: string;
    startTime: string;
    spotsLeft: number;
    totalSpots: number;
    costLabel: string;
    isOpen: boolean;
  };
  onQuickJoin: () => void;
  onViewFull: () => void;
  onDismiss: () => void;
}

export function MapPreviewCard({
  activity,
  onQuickJoin,
  onViewFull,
  onDismiss,
}: MapPreviewCardProps) {
  const translateY = useSharedValue(0);
  
  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      translateY.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > 100 || event.velocityY > 500) {
        runOnJS(onDismiss)();
      } else if (event.translationY < -50 || event.velocityY < -500) {
        runOnJS(onViewFull)();
      } else {
        translateY.value = withSpring(0);
      }
    });
  
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  
  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.container, animatedStyle]}>
        {/* Swipe handle */}
        <View style={styles.swipeHandle} />
        
        {/* Activity info */}
        <View style={styles.content}>
          <View style={[styles.iconContainer, { backgroundColor: activity.categoryColor }]}>
            <AppIcon name={activity.categoryIcon} size={24} color="#FFFFFF" />
          </View>
          
          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={1}>
              {activity.title}
            </Text>
            <Text style={styles.location} numberOfLines={1}>
              {activity.venueName} · {activity.neighborhoodName}
            </Text>
            <Text style={styles.metadata}>
              {activity.startTime} • {activity.spotsLeft}/{activity.totalSpots} spots • {activity.costLabel}
            </Text>
          </View>
        </View>
        
        {/* Action buttons */}
        <View style={styles.actions}>
          {activity.isOpen ? (
            <Button
              label="Quick Join"
              variant="primary"
              onPress={onQuickJoin}
              style={styles.buttonHalf}
            />
          ) : (
            <Button
              label="Request to Join"
              variant="primary"
              onPress={onViewFull}
              style={styles.buttonHalf}
            />
          )}
          <Button
            label="View Full"
            variant="secondary"
            onPress={onViewFull}
            style={styles.buttonHalf}
          />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 8,
  },
  swipeHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#C4C5D7',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  content: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  info: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 4,
  },
  location: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 2,
  },
  metadata: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  buttonHalf: {
    flex: 1,
  },
});
```

### 7.3 Map Style Customization

```typescript
// mapboxStyle.ts (enhanced)

export const EXTROLY_SNAPCHAT_MAP_STYLE = {
  version: 8,
  sources: {
    'mapbox-streets': {
      type: 'vector',
      url: 'mapbox://mapbox.mapbox-streets-v8',
    },
  },
  layers: [
    // Land (Ice Blue background)
    {
      id: 'land',
      type: 'background',
      paint: {
        'background-color': '#F6FAFE',
      },
    },
    
    // Water (Light Teal)
    {
      id: 'water',
      type: 'fill',
      source: 'mapbox-streets',
      'source-layer': 'water',
      paint: {
        'fill-color': '#C0E8F0',
      },
    },
    
    // Parks (Light Green)
    {
      id: 'parks',
      type: 'fill',
      source: 'mapbox-streets',
      'source-layer': 'landuse',
      filter: ['==', 'class', 'park'],
      paint: {
        'fill-color': '#D4E8D4',
        'fill-opacity': 0.8,
      },
    },
    
    // Buildings 3D (Soft Lavender)
    {
      id: 'buildings-3d',
      type: 'fill-extrusion',
      source: 'mapbox-streets',
      'source-layer': 'building',
      minzoom: 15,
      paint: {
        'fill-extrusion-color': '#E8E9F0',
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-base': ['get', 'min_height'],
        'fill-extrusion-opacity': 0.8,
      },
    },
    
    // Roads (White with outline)
    {
      id: 'roads',
      type: 'line',
      source: 'mapbox-streets',
      'source-layer': 'road',
      paint: {
        'line-color': '#FFFFFF',
        'line-width': [
          'interpolate',
          ['exponential', 1.5],
          ['zoom'],
          10, 0.5,
          18, 10,
        ],
      },
    },
    
    // Road outlines
    {
      id: 'road-outlines',
      type: 'line',
      source: 'mapbox-streets',
      'source-layer': 'road',
      paint: {
        'line-color': '#E5E6F0',
        'line-width': [
          'interpolate',
          ['exponential', 1.5],
          ['zoom'],
          10, 1,
          18, 12,
        ],
        'line-gap-width': [
          'interpolate',
          ['exponential', 1.5],
          ['zoom'],
          10, 0.5,
          18, 10,
        ],
      },
    },
  ],
};
```

---

## 8. Success Metrics

**User Engagement:**
- **Map View Time**: Target 2+ minutes avg session
- **Pin Taps**: >50% of map viewers tap at least one pin
- **Quick Join Rate**: >20% of preview card views result in join
- **Return to Map**: >60% of users return to map view weekly

**Interaction Quality:**
- **Gesture Usage**: Track pinch-zoom, pan, tap, swipe patterns
- **Preview Card Engagement**: <5s to decision (join or dismiss)
- **Filter Usage**: >30% of users try category filters
- **Cluster Expansion**: >80% of cluster taps successfully zoom/expand

**Performance:**
- **Initial Load**: <2s to first pin visible
- **60 FPS**: Maintain smooth 60fps during zoom/pan
- **Pin Render**: <500ms to render 100 pins
- **Memory**: <150MB for map view

---

## 9. Future Enhancements (Post-MVP)

### Phase 2:
- [ ] Spontaneous "I'm Free" user avatars on map
- [ ] Activity density heatmap
- [ ] Live activity updates (new pins appear in real-time)
- [ ] Map memory (remembers last viewed area)

### Phase 3:
- [ ] Ghost Mode trusted friend location sharing
- [ ] 3D activity venues (indoor/outdoor indicators)
- [ ] Weather overlay (for outdoor activities)
- [ ] Transit directions integration
- [ ] AR mode (hold phone up to see activity markers in camera view)

---

**Document Version:** 1.0  
**Last Updated:** December 2024  
**Next Review:** After Phase 1 implementation  
**Owner:** Product & Design Team
