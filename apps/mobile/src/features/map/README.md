# EXTROLY Snapchat-Style Map Feature

## Overview

The map feature provides an interactive, Snapchat-inspired experience for discovering activities in Pune. It uses Mapbox for native map rendering with custom pins, preview cards, and smooth animations.

## Architecture

```
map/
├── components/
│   ├── ExploreMapView.tsx           # Fallback (Expo Go)
│   ├── ExploreMapView.native.tsx    # Full Mapbox implementation
│   ├── SnapchatStylePin.tsx         # Circular category pins
│   ├── SnapMapPreviewCard.tsx       # Bottom preview with gestures
│   ├── MapCategoryChips.tsx         # Filter chips
│   ├── SearchAreaButton.tsx         # Search area button
│   ├── MapControlPanel.tsx          # Location/recenter controls
│   └── index.ts                     # Exports
├── api/
│   └── mapApi.ts                    # Map API calls
├── hooks/
│   └── useMapDiscovery.ts           # Map data hooks
└── mapboxStyle.ts                   # Map styling constants
```

## Components

### ExploreMapView (Main)

**Two implementations:**
1. `ExploreMapView.tsx` - Fallback for Expo Go (shows "Build required" message)
2. `ExploreMapView.native.tsx` - Full Mapbox implementation with Snapchat-style UI

**Props:**
```typescript
interface ExploreMapViewProps {
  filters: ExploreFilterValues;    // Current filter state
  isActive: boolean;               // Tab is active
  onSwitchToList: () => void;      // Switch to list view
}
```

**Features:**
- 3D map perspective (45° pitch)
- Activity pins with custom styling
- Preview cards on pin tap
- Category filtering
- Search area on pan
- Current location button
- Smooth animations

### SnapchatStylePin

Circular, category-colored activity pins with icons and badges.

**Props:**
```typescript
{
  categorySlug: string;      // 'sports', 'food-dining', etc.
  categoryColor: string;     // Hex color
  categoryIcon: string;      // Material icon name
  timeLabel: string;         // '2h', 'Today', 'Tomorrow'
  isUrgent: boolean;        // Show red dot
  spotsLeft: number;        // Remaining capacity
  totalSpots: number;       // Total capacity
}
```

**Visual Features:**
- 48x48dp circular container
- Category icon in center
- Time badge at bottom
- Urgency dot (red) if filling fast
- Low spots badge (amber) if ≤2 left
- White border with shadow

### SnapMapPreviewCard

Bottom sheet preview card with swipe gestures.

**Props:**
```typescript
{
  activity: ActivityPreview;   // Activity data
  onQuickJoin: () => void;    // Join immediately
  onViewFull: () => void;     // Navigate to full detail
  onDismiss: () => void;      // Close preview
  visible: boolean;           // Show/hide
}
```

**Gestures:**
- Swipe up → Full activity detail
- Swipe down → Dismiss preview
- Tap "Quick Join" → Join activity
- Tap "View Full" → Navigate to detail

**Visual Features:**
- Slide-up animation
- Category icon (56x56dp)
- Participant avatar previews
- Action buttons
- Urgency banner if filling fast
- Swipe handle indicator

### MapCategoryChips

Horizontal scrollable category filter chips.

**Props:**
```typescript
{
  categories: CategoryChip[];        // Available categories
  selectedCategories: string[];      // Active filters
  onToggleCategory: (slug) => void; // Filter change
}
```

**Features:**
- Horizontal scroll
- "All" chip to clear filters
- Active state highlighting
- Smooth animations
- Category icons + labels

### SearchAreaButton

Floating button that appears when map is panned.

**Props:**
```typescript
{
  visible: boolean;      // Show/hide
  loading: boolean;      // Loading state
  onPress: () => void;  // Search action
}
```

**Behavior:**
- Slides down from top when visible
- Shows spinner when loading
- Scales on press
- Auto-hides after search

### MapControlPanel

Right-side floating control buttons.

**Props:**
```typescript
{
  onRecenter: () => void;         // Reset to Pune center
  onCurrentLocation: () => void;  // Get user location
  locationLoading: boolean;       // Location request
  onZoomIn?: () => void;         // Optional zoom in
  onZoomOut?: () => void;        // Optional zoom out
}
```

**Buttons:**
- Current location (📍)
- Recenter/compass (🧭)
- Zoom in (+) - optional
- Zoom out (-) - optional

## Data Flow

```
User Action (tap pin)
    ↓
setSelectedActivityId(pin.id)
    ↓
useMapPreview hook fetches data
    ↓
previewQuery.data updates
    ↓
SnapMapPreviewCard renders
    ↓
User swipes up
    ↓
router.push('/activities/:id')
```

## API Integration

### Map Discovery
```typescript
const discoveryQuery = useMapDiscovery(viewport, filters, enabled);
// Returns: { mode: 'PINS', items: MapPin[] }
```

### Activity Preview
```typescript
const previewQuery = useMapPreview(activityId, enabled);
// Returns: ActivityPreview with participant data
```

## Styling

### Brand Colors
```typescript
const CATEGORY_COLORS = {
  'sports': '#1D4ED8',           // Cobalt blue
  'food-dining': '#F59E0B',      // Amber
  'arts-crafts': '#8B5CF6',      // Purple
  'outdoor-adventure': '#10B981', // Green
  'social-games': '#EC4899',      // Pink
  'learning-skills': '#6366F1',   // Indigo
  'wellness': '#06B6D4',          // Cyan
};
```

### Map Style
```typescript
EXTROLY_MAP_STYLE = 'mapbox://styles/mapbox/streets-v12'
// 3D buildings, real streets, clean aesthetic
```

## Performance

### Optimizations
- Memoized pin components
- Viewport-based culling
- Debounced search (350ms)
- Background queries with stale time
- Native animations (60fps)

### Benchmarks
- Initial load: <2s
- Pin render (50 pins): <500ms
- Animation frame rate: 60fps
- Memory usage: <150MB

## Testing

### Component Tests
```bash
npm run test -- map
```

### E2E Tests
1. Map loads without error
2. Pins render at correct locations
3. Tap pin shows preview
4. Swipe gestures work
5. Category filters apply
6. Search button appears on pan

## Development

### Local Development
```bash
cd apps/mobile
npx expo run:android
```

### Hot Reload
JavaScript/TypeScript changes hot reload automatically. No rebuild needed.

### Rebuild Required When:
- Adding native modules
- Changing app.json
- Updating Expo SDK
- Modifying Mapbox configuration

## Troubleshooting

### Pins Not Rendering
- Check Mapbox token in .env
- Verify viewport is valid
- Check API returns data

### Gestures Not Working
- Ensure react-native-gesture-handler installed
- Rebuild dev client
- Test on real device (not simulator)

### Map Tiles Not Loading
- Check internet connection
- Verify Mapbox token is valid
- Check Metro logs for errors

### Poor Performance
- Check pin count (<100 recommended)
- Verify animations run on UI thread
- Profile with React DevTools

## Future Enhancements

### Phase 2
- Heat map for activity density
- Real-time pin updates (WebSocket)
- Spontaneous "I'm Free" user pins
- Server-side clustering

### Phase 3
- Ghost Mode (friend location sharing)
- 3D venue indicators
- Weather overlay
- AR mode (camera view)

## Resources

- **Mapbox Docs**: https://docs.mapbox.com/
- **React Native Mapbox**: https://github.com/rnmapbox/maps
- **Design Spec**: `docs/design/SNAPCHAT_MAP_SPEC.md`
- **Implementation Guide**: `SNAPCHAT_MAP_IMPLEMENTATION.md`

## License

Internal EXTROLY project. All rights reserved.
