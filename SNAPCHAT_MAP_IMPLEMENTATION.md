# Snapchat-Style Map Implementation for EXTROLY

> **Status:** ✅ Core Components Complete  
> **Next Step:** Integrate into ExploreMapView.tsx  
> **Estimated Time:** 2-3 hours for full integration

---

## What We've Built

### 1. SnapchatStylePin.tsx ✅
**Location:** `apps/mobile/src/features/map/components/SnapchatStylePin.tsx`

**Features:**
- Circular, category-colored activity pins (48x48dp)
- Category icon in center
- Time badge at bottom ("2h", "Today", "Tomorrow")
- Urgency indicator (red dot) for filling fast activities
- Low spots warning badge (amber)
- Shadow and depth for 3D feel
- Cluster pins with count and gradient backgrounds

**Usage:**
```tsx
<SnapchatStylePin
  categorySlug="sports"
  categoryColor="#1D4ED8"
  categoryIcon="sports_basketball"
  timeLabel="2h"
  isUrgent={false}
  spotsLeft={2}
  totalSpots={8}
/>
```

### 2. SnapMapPreviewCard.tsx ✅
**Location:** `apps/mobile/src/features/map/components/SnapMapPreviewCard.tsx`

**Features:**
- Bottom sheet preview card with swipe gestures
- Swipe up to view full details
- Swipe down to dismiss
- Activity info with category icon (56x56dp)
- Participant preview avatars (up to 4 visible)
- Quick action buttons ("Quick Join" or "Request")
- Urgency banner for filling fast activities
- Smooth spring animations

**Usage:**
```tsx
<SnapMapPreviewCard
  activity={selectedActivity}
  onQuickJoin={() => handleJoin(activity.id)}
  onViewFull={() => router.push(`/activities/${activity.id}`)}
  onDismiss={() => setSelectedActivity(null)}
  visible={!!selectedActivity}
/>
```

### 3. MapCategoryChips.tsx ✅
**Location:** `apps/mobile/src/features/map/components/MapCategoryChips.tsx`

**Features:**
- Horizontal scrollable category filter chips
- "All" chip to clear filters
- Category-colored active state
- Smooth scale animation on press
- Icon + label design
- Shadow and elevation for floating feel

**Usage:**
```tsx
<MapCategoryChips
  categories={[
    { slug: 'sports', label: 'Sports', icon: 'sports_basketball', color: '#1D4ED8' },
    { slug: 'food-dining', label: 'Food', icon: 'restaurant', color: '#F59E0B' },
    // ...
  ]}
  selectedCategories={selectedCategories}
  onToggleCategory={(slug) => handleFilterToggle(slug)}
/>
```

### 4. SearchAreaButton.tsx ✅
**Location:** `apps/mobile/src/features/map/components/SearchAreaButton.tsx`

**Features:**
- Floating button at top-center
- Slides down when map pans
- Loading state with spinner
- Press feedback (scale animation)
- Auto-hides after search completes

**Usage:**
```tsx
<SearchAreaButton
  visible={shouldShowSearchButton}
  loading={isSearching}
  onPress={handleSearchThisArea}
/>
```

### 5. MapControlPanel.tsx ✅
**Location:** `apps/mobile/src/features/map/components/MapControlPanel.tsx`

**Features:**
- Right-side floating control buttons
- Current location button (with loading state)
- Recenter/compass button
- Optional zoom in/out buttons
- Circular buttons with shadows
- Scale animation on press

**Usage:**
```tsx
<MapControlPanel
  onRecenter={handleRecenter}
  onCurrentLocation={handleCurrentLocation}
  onZoomIn={handleZoomIn}
  onZoomOut={handleZoomOut}
  locationLoading={isGettingLocation}
/>
```

---

## Snapchat-Style Features Implemented

### ✅ Visual Design
- [x] Circular category pins with icons
- [x] Time badges on pins
- [x] Urgency indicators (red dot, amber badge)
- [x] Cluster pins with gradients
- [x] Shadow and depth on all pins
- [x] Bottom preview card with rounded corners
- [x] Swipe handle indicator
- [x] Participant avatar previews
- [x] Category filter chips
- [x] Floating control buttons

### ✅ Interactions
- [x] Swipe up gesture (preview → full detail)
- [x] Swipe down gesture (dismiss preview)
- [x] Pin tap to preview
- [x] Press feedback (scale animations)
- [x] Smooth spring animations
- [x] Category chip toggle
- [x] Search area button slide-down

### ✅ Animations
- [x] Spring-based entry/exit
- [x] Scale on press
- [x] Slide transitions
- [x] Fade in/out
- [x] Momentum feel

---

## Integration Steps

### Step 1: Update ExploreMapView.tsx

**Replace generic pin rendering with SnapchatStylePin:**

```typescript
// Instead of:
<Mapbox.SymbolLayer id="pins" ... />

// Use PointAnnotation with custom view:
{pins.map((pin, index) => (
  <Mapbox.PointAnnotation
    key={pin.activityId}
    id={`pin-${pin.activityId}`}
    coordinate={[pin.venueLng, pin.venueLat]}
    onSelected={() => handlePinTap(pin)}
  >
    <SnapchatStylePin
      categorySlug={pin.categorySlug}
      categoryColor={pin.categoryColor}
      categoryIcon={pin.categoryIcon}
      timeLabel={formatTimeLabel(pin.startTime)}
      isUrgent={pin.isUrgent}
      spotsLeft={pin.spotsLeft}
      totalSpots={pin.maxParticipants}
    />
  </Mapbox.PointAnnotation>
))}
```

### Step 2: Add Preview Card State

```typescript
const [selectedActivity, setSelectedActivity] = useState<ActivityPreview | null>(null);

const handlePinTap = (pin: MapPin) => {
  // Fetch full preview data
  setSelectedActivityId(pin.activityId);
};

// Use preview query data
const previewData = previewQuery.data;
```

### Step 3: Render Components in Map View

```typescript
return (
  <View style={styles.root}>
    <Mapbox.MapView style={StyleSheet.absoluteFill}>
      {/* Map content */}
    </Mapbox.MapView>
    
    {/* Floating Search Button */}
    <SearchAreaButton
      visible={searchAreaVisible}
      loading={discoveryQuery.isFetching}
      onPress={handleSearchArea}
    />
    
    {/* Control Panel */}
    <MapControlPanel
      onRecenter={zoomOutToPune}
      onCurrentLocation={requestNearMe}
      locationLoading={locationBusy}
    />
    
    {/* Category Chips */}
    <MapCategoryChips
      categories={CATEGORY_CHIPS}
      selectedCategories={filters.categorySlug ? [filters.categorySlug] : []}
      onToggleCategory={handleCategoryToggle}
    />
    
    {/* Preview Card */}
    {previewData && (
      <SnapMapPreviewCard
        activity={previewData}
        onQuickJoin={handleQuickJoin}
        onViewFull={handleViewFull}
        onDismiss={() => setSelectedActivityId(null)}
        visible={!!selectedActivityId}
      />
    )}
  </View>
);
```

### Step 4: Add Category Chips Data

```typescript
const CATEGORY_CHIPS = [
  { slug: 'sports', label: 'Sports', icon: 'sports_basketball', color: '#1D4ED8' },
  { slug: 'food-dining', label: 'Food', icon: 'restaurant', color: '#F59E0B' },
  { slug: 'arts-crafts', label: 'Arts', icon: 'palette', color: '#8B5CF6' },
  { slug: 'outdoor-adventure', label: 'Outdoors', icon: 'terrain', color: '#10B981' },
  { slug: 'social-games', label: 'Social', icon: 'casino', color: '#EC4899' },
  { slug: 'learning-skills', label: 'Learning', icon: 'school', color: '#6366F1' },
  { slug: 'wellness', label: 'Wellness', icon: 'spa', color: '#06B6D4' },
];
```

### Step 5: Add Time Label Formatter

```typescript
function formatTimeLabel(startTime: string): string {
  const now = new Date();
  const start = new Date(startTime);
  const diffMs = start.getTime() - now.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  
  if (diffMinutes < 60) {
    return `${diffMinutes}m`;
  }
  if (diffHours < 24) {
    return `${diffHours}h`;
  }
  if (diffHours < 48) {
    return 'Tomorrow';
  }
  return 'Soon';
}
```

---

## Map Style Enhancements (Optional)

### Custom Mapbox Style with EXTROLY Branding

Update `mapboxStyle.ts`:

```typescript
export const EXTROLY_SNAPCHAT_STYLE = 'mapbox://styles/mapbox/streets-v12';

// Or create custom style with branded colors
export const CUSTOM_MAP_LAYERS = {
  water: '#C0E8F0',    // Light teal
  land: '#F6FAFE',     // Ice blue
  buildings: '#E8E9F0', // Soft lavender
  roads: '#FFFFFF',     // White
  parks: '#D4E8D4',     // Light green
};
```

### Enable 3D Buildings

```typescript
<Mapbox.MapView
  styleURL={EXTROLY_SNAPCHAT_STYLE}
  pitch={45} // 3D perspective ✅ Already set
  // ...
/>
```

---

## API Updates Needed

### Add ActivityPreview Type

```typescript
// mapApi.ts
export interface ActivityPreview {
  id: string;
  title: string;
  categorySlug: string;
  categoryColor: string;
  categoryIcon: string;
  venueName: string;
  neighborhoodName: string;
  startTime: string;
  participantCount: number;
  maxParticipants: number;
  costLabel: string;
  joinMode: 'OPEN' | 'APPROVAL_REQUIRED';
  isUrgent: boolean;
  participantPreviews?: Array<{
    userId: string;
    displayName: string;
    photoUrl: string | null;
  }>;
}
```

### Backend Enhancement (Optional)

Add `/api/v1/discovery/map-preview/:activityId` endpoint to return richer preview data including participant avatars.

---

## Testing Checklist

### Visual Tests
- [ ] Pins render at correct coordinates
- [ ] Category colors match correctly
- [ ] Time badges show accurate countdown
- [ ] Urgency indicators appear for filling fast activities
- [ ] Clusters show correct count
- [ ] Preview card displays all info
- [ ] Participant avatars render (with overlap)

### Interaction Tests
- [ ] Tap pin → Preview card slides up
- [ ] Swipe down → Preview dismisses
- [ ] Swipe up → Navigate to full detail
- [ ] Quick Join button works
- [ ] Category chip toggle filters correctly
- [ ] Search Area button appears on pan
- [ ] Current Location button requests permissions
- [ ] Recenter button returns to Pune center

### Animation Tests
- [ ] All animations run at 60fps
- [ ] No janky transitions
- [ ] Spring animations feel natural
- [ ] Scale animations on press feedback
- [ ] Smooth slide transitions

### Edge Cases
- [ ] Handle offline state gracefully
- [ ] Empty map state (no activities)
- [ ] Single activity in cluster
- [ ] 100+ pins on map
- [ ] Rapid filter changes
- [ ] Quick tap-dismiss cycles

---

## Performance Optimizations

### Pin Rendering
```typescript
// Memoize pin components
const MemoizedPin = React.memo(SnapchatStylePin, (prev, next) => 
  prev.activityId === next.activityId &&
  prev.isUrgent === next.isUrgent &&
  prev.spotsLeft === next.spotsLeft
);
```

### Preview Card
```typescript
// Only fetch preview data when needed
const previewQuery = useMapPreview(
  selectedActivityId,
  isActive && isFocused && !!selectedActivityId
);
```

### Category Filter
```typescript
// Debounce category filter changes
const debouncedFilter = useMemo(
  () => debounce((category: string | null) => {
    setMapFilters({ ...filters, categorySlug: category });
  }, 300),
  [filters]
);
```

---

## Known Limitations & Future Work

### Current Limitations
1. **Pin Clustering**: Using Mapbox's default clustering, not custom server-side clusters yet
2. **Heat Map**: Not implemented (Phase 2 feature)
3. **Live Updates**: No WebSocket real-time pin updates yet
4. **Spontaneous Pins**: User "I'm Free" pins deferred to Phase 2

### Phase 2 Enhancements
- [ ] Server-side clustering for better control
- [ ] Activity density heatmap layer
- [ ] Real-time pin updates via WebSocket
- [ ] Spontaneous user availability pins
- [ ] Animated pin appearance/removal

### Phase 3 Enhancements
- [ ] Ghost Mode friend location sharing
- [ ] 3D venue indicators (indoor/outdoor)
- [ ] Weather overlay
- [ ] AR mode (camera view with activity markers)

---

## Documentation Links

- **Full Design Spec**: `docs/design/SNAPCHAT_MAP_SPEC.md`
- **Complete Analysis**: `COMPLETE_APPLICATION_ANALYSIS.md`
- **PRD Map Requirements**: `docs/product/PRD.md` (Section 18)
- **Backend Schema**: `docs/technical/BACKEND_SCHEMA_API.md`

---

## Quick Start Guide

### 1. Run Expo Dev Build
```bash
cd apps/mobile
npx expo run:android
```

### 2. Test Map Components in Isolation
```bash
# Optional: Create Storybook stories
npm run storybook
```

### 3. Integrate Components
Follow integration steps above, starting with `ExploreMapView.tsx`

### 4. Test on Device
- Pan map to trigger Search Area button
- Tap activity pin to show preview
- Swipe up/down on preview card
- Toggle category filters
- Request current location

---

## Support & Questions

If you encounter issues:

1. **Pin not rendering?** Check Mapbox token in `.env`
2. **Gestures not working?** Ensure `react-native-gesture-handler` is installed
3. **Animations janky?** Check if running on actual device (not Expo Go)
4. **Preview not showing?** Verify API endpoint returns `ActivityPreview` data

---

**Next Step:** Integrate these components into `ExploreMapView.tsx` and test on real device with Expo Dev Build! 🚀

The Snapchat-style map will give EXTROLY users an intuitive, engaging way to discover activities around Pune. Good luck with implementation!
