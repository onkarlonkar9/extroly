# Snapchat-Style Map - Quick Start Guide

> **Goal:** Get the new Snapchat-style map running in 30 minutes  
> **Prerequisites:** Expo Dev Client build ready, Mapbox token configured

---

## 🚀 Quick Setup (30 minutes)

### Step 1: Verify Prerequisites (5 min)

```bash
# Check Mapbox token exists
cat apps/mobile/.env | grep MAPBOX

# Should show:
# EXPO_PUBLIC_MAPBOX_TOKEN=pk.xxxxx
# MAPBOX_DOWNLOADS_TOKEN=sk.xxxxx (for builds)
```

### Step 2: Build Dev Client (10 min)

```bash
cd apps/mobile
npx expo run:android
# Wait for build and app launch
```

### Step 3: Test New Components (5 min)

Create a test screen to preview components:

```bash
# Create test file
touch apps/mobile/app/test-map-components.tsx
```

```typescript
// apps/mobile/app/test-map-components.tsx
import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { SnapchatStylePin } from '../src/features/map/components/SnapchatStylePin';
import { MapCategoryChips } from '../src/features/map/components/MapCategoryChips';

export default function TestMapComponents() {
  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        {/* Test pins */}
        <SnapchatStylePin
          categorySlug="sports"
          categoryColor="#1D4ED8"
          categoryIcon="sports_basketball"
          timeLabel="2h"
          isUrgent={false}
          spotsLeft={2}
          totalSpots={8}
        />
      </View>
      
      <View style={styles.section}>
        {/* Test category chips */}
        <MapCategoryChips
          categories={[
            { slug: 'sports', label: 'Sports', icon: 'sports_basketball', color: '#1D4ED8' },
            { slug: 'food-dining', label: 'Food', icon: 'restaurant', color: '#F59E0B' },
          ]}
          selectedCategories={[]}
          onToggleCategory={(slug) => console.log('Selected:', slug)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#F6FAFE' },
  section: { marginBottom: 40, alignItems: 'center' },
});
```

Navigate to `/test-map-components` in your app.

### Step 4: Integrate into Map (10 min)

Open `apps/mobile/src/features/map/components/ExploreMapView.tsx`:

**Add imports:**
```typescript
import { SnapchatStylePin, SnapchatStyleClusterPin } from './SnapchatStylePin';
import { SnapMapPreviewCard } from './SnapMapPreviewCard';
import { MapCategoryChips } from './MapCategoryChips';
import { SearchAreaButton } from './SearchAreaButton';
import { MapControlPanel } from './MapControlPanel';
```

**Add state:**
```typescript
const [previewVisible, setPreviewVisible] = useState(false);
```

**Replace pin rendering** (around line 500):
```typescript
// OLD: <Mapbox.SymbolLayer ... />

// NEW: Use PointAnnotation with custom view
{pins.map((pin, index) => (
  <Mapbox.PointAnnotation
    key={pin.activityId}
    id={`pin-${pin.activityId}`}
    coordinate={[pin.venueLng, pin.venueLat]}
    onSelected={() => openPin(pin)}
  >
    <SnapchatStylePin
      categorySlug={pin.pinBadge || 'activity'}
      categoryColor="#1D4ED8"
      categoryIcon="place"
      timeLabel={formatTimeLabel(pin.startTime)}
      isUrgent={pin.isUrgent}
      spotsLeft={pin.spotsLeft}
      totalSpots={8}
    />
  </Mapbox.PointAnnotation>
))}
```

**Add helper function:**
```typescript
function formatTimeLabel(startTime: string): string {
  const now = new Date();
  const start = new Date(startTime);
  const diffHours = Math.floor((start.getTime() - now.getTime()) / (1000 * 60 * 60));
  
  if (diffHours < 1) return '< 1h';
  if (diffHours < 24) return `${diffHours}h`;
  if (diffHours < 48) return 'Tomorrow';
  return 'Soon';
}
```

**Add components to render** (at bottom of return):
```typescript
{/* After map view, before closing View tag */}

<SearchAreaButton
  visible={searchAreaVisible}
  loading={discoveryQuery.isFetching}
  onPress={handleSearchArea}
/>

<MapControlPanel
  onRecenter={zoomOutToPune}
  onCurrentLocation={requestNearMe}
  locationLoading={locationBusy}
/>

{/* Preview card */}
{previewQuery.data && (
  <SnapMapPreviewCard
    activity={previewQuery.data}
    onQuickJoin={handleQuickJoin}
    onViewFull={() => openActivity(selectedActivityId!)}
    onDismiss={() => setSelectedActivityId(null)}
    visible={!!selectedActivityId}
  />
)}
```

---

## 🧪 Testing Checklist

### Visual Tests
- [ ] Pins render at correct locations
- [ ] Category colors match (blue for sports, amber for food, etc.)
- [ ] Time badges show on pins
- [ ] Preview card slides up smoothly

### Interaction Tests
- [ ] Tap pin → Preview card appears
- [ ] Swipe down → Preview dismisses
- [ ] Swipe up → Navigate to full detail
- [ ] Pan map → "Search Area" button appears
- [ ] Tap search → New pins load

### Performance Tests
- [ ] 60fps during zoom/pan
- [ ] Smooth animations
- [ ] No lag with 50+ pins

---

## 🐛 Common Issues & Fixes

### Issue: Pins not rendering

**Solution:**
```typescript
// Check Mapbox token is set
console.log('Mapbox token:', mobileEnv.mapboxToken);

// If undefined, add to .env:
EXPO_PUBLIC_MAPBOX_TOKEN=pk.your_token_here
```

### Issue: Gestures not working

**Solution:**
```bash
# Ensure gesture handler is installed
npm install react-native-gesture-handler
npx expo install react-native-gesture-handler

# Rebuild
npx expo run:android
```

### Issue: Animations janky

**Solution:**
```bash
# Check if running on real device (not Expo Go)
# Expo Go doesn't support custom dev builds

# Rebuild dev client:
npx expo run:android --no-bundler
```

### Issue: Preview card not showing

**Check:**
1. `selectedActivityId` has a value
2. `previewQuery.data` returns data
3. `visible` prop is true
4. Component is not hidden by other elements

---

## 📊 Component API Reference

### SnapchatStylePin

```typescript
<SnapchatStylePin
  categorySlug="sports"           // Category identifier
  categoryColor="#1D4ED8"         // Pin background color
  categoryIcon="sports_basketball"// Material icon name
  timeLabel="2h"                  // "2h", "Today", "Tomorrow"
  isUrgent={false}                // Red dot indicator
  spotsLeft={2}                   // Remaining spots
  totalSpots={8}                  // Total capacity
/>
```

### SnapMapPreviewCard

```typescript
<SnapMapPreviewCard
  activity={{
    id: string,
    title: string,
    categoryIcon: string,
    categoryColor: string,
    venueName: string,
    neighborhoodName: string,
    startTime: string,
    spotsLeft: number,
    totalSpots: number,
    costLabel: string,
    isOpen: boolean,
  }}
  onQuickJoin={() => void}        // Handle quick join action
  onViewFull={() => void}         // Navigate to full detail
  onDismiss={() => void}          // Close preview
  visible={boolean}               // Show/hide card
/>
```

### MapCategoryChips

```typescript
<MapCategoryChips
  categories={[
    { slug: 'sports', label: 'Sports', icon: 'sports_basketball', color: '#1D4ED8' },
    // ...
  ]}
  selectedCategories={['sports']} // Active filters
  onToggleCategory={(slug) => {}} // Filter change handler
/>
```

### SearchAreaButton

```typescript
<SearchAreaButton
  visible={true}                  // Show/hide button
  loading={false}                 // Show loading spinner
  onPress={() => void}            // Search action
/>
```

### MapControlPanel

```typescript
<MapControlPanel
  onRecenter={() => void}         // Reset to Pune center
  onCurrentLocation={() => void}  // Get user location
  locationLoading={false}         // Location request in progress
  onZoomIn={() => void}           // Optional zoom in
  onZoomOut={() => void}          // Optional zoom out
/>
```

---

## 🎨 Customization Guide

### Change Pin Colors

Edit `SnapchatStylePin.tsx`:

```typescript
const CATEGORY_COLORS: Record<string, string> = {
  sports: '#1D4ED8',      // Your cobalt blue
  'food-dining': '#F59E0B', // Your amber
  // Add more categories...
};
```

### Adjust Preview Card Height

Edit `SnapMapPreviewCard.tsx`:

```typescript
const styles = StyleSheet.create({
  container: {
    // Change these values:
    bottom: 100,  // Distance from bottom
    left: 16,     // Left padding
    right: 16,    // Right padding
  },
});
```

### Modify Animation Timing

```typescript
// Spring animation (bouncy feel)
withSpring(0, {
  damping: 20,      // Less = more bounce
  stiffness: 200,   // More = faster
})

// Linear animation
withTiming(1, {
  duration: 300,    // Milliseconds
})
```

---

## 📚 Additional Resources

- **Full Design Spec**: `docs/design/SNAPCHAT_MAP_SPEC.md`
- **Implementation Guide**: `SNAPCHAT_MAP_IMPLEMENTATION.md`
- **Before/After Comparison**: `docs/design/MAP_BEFORE_AFTER.md`
- **Complete Analysis**: `COMPLETE_APPLICATION_ANALYSIS.md`

---

## 🆘 Need Help?

**Pin rendering issues:**
1. Check Mapbox token in `.env`
2. Verify dev build includes Mapbox native modules
3. Test with simple PointAnnotation first

**Animation issues:**
1. Ensure `react-native-reanimated` is installed
2. Check if running on real device (not simulator for best performance)
3. Use Chrome DevTools to profile

**Preview card not interactive:**
1. Verify `react-native-gesture-handler` is installed
2. Check gesture detector wraps the card
3. Test swipe gestures slowly first

---

## ✅ Success Criteria

You'll know it's working when:

- ✅ Circular category pins render at activity locations
- ✅ Time badges show on pins ("2h", "Today")
- ✅ Tapping pin shows bottom preview card
- ✅ Swiping down dismisses preview
- ✅ Swiping up navigates to detail
- ✅ Category chips filter activities
- ✅ Search button appears on map pan
- ✅ All animations run smoothly at 60fps

---

## 🎉 You're Done!

Your EXTROLY map now has the **Snapchat-style** experience:
- 🎨 Beautiful category-colored pins
- 🕒 Time indicators on pins
- 📋 Quick preview cards
- 👆 Intuitive swipe gestures
- 🎭 Smooth spring animations
- 🏷️ Category filter chips

**Next:** Test with real Pune activity data and gather user feedback!

---

**Version:** 1.0  
**Last Updated:** December 2024  
**Estimated Setup Time:** 30 minutes  
**Difficulty:** Intermediate
