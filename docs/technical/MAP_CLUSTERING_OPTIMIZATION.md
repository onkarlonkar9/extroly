# Map Clustering Algorithms & Performance Optimization

> **Document:** Technical Deep-Dive  
> **Focus:** PostGIS spatial indexing, server-side clustering, real-time performance  
> **Target:** <100ms P95 latency for map queries

---

## Table of Contents

1. [Clustering Strategy Overview](#1-clustering-strategy-overview)
2. [PostGIS Spatial Optimization](#2-postgis-spatial-optimization)
3. [Server-Side Grid Clustering](#3-server-side-grid-clustering)
4. [Client-Side Marker Management](#4-client-side-marker-management)
5. [Performance Benchmarks](#5-performance-benchmarks)
6. [Scaling Considerations](#6-scaling-considerations)

---

## 1. Clustering Strategy Overview

### 1.1 Why Cluster?

**Problem:** Rendering 500+ individual markers on a map causes:
- UI thread blocking (render lag)
- Poor pan/zoom performance (<30fps)
- Cognitive overload (can't see spatial density)
- Network waste (fetching unnecessary marker details)

**Solution:** Dynamic clustering based on zoom level

```
Zoom Level     Strategy                    Max Markers
─────────────────────────────────────────────────────────
0-10 (City)    Server-side grid clusters   50-100
11-12 (Area)   Server-side grid clusters   100-200
13-14 (Hood)   Individual pins             200-300
15+ (Street)   Individual pins + details   300-500
```

### 1.2 Hybrid Clustering Architecture

```
┌──────────────────────────────────────────────────────┐
│ Mobile Client                                        │
│ ┌────────────────────────────────────────────────┐  │
│ │ Mapbox View                                     │  │
│ │ ┌──────────────────────────────────────────┐   │  │
│ │ │  Visible Viewport                        │   │  │
│ │ │  (18.52N, 73.86E, zoom: 11)             │   │  │
│ │ └──────────────────────────────────────────┘   │  │
│ └────────────────────────────────────────────────┘  │
│          │                                           │
│          │ GET /api/v1/discovery/map                │
│          │ ?sw=73.80,18.48&ne=73.92,18.56&zoom=11   │
│          ▼                                           │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│ NestJS Backend                                       │
│ ┌────────────────────────────────────────────────┐  │
│ │ MapDiscoveryService                            │  │
│ │                                                 │  │
│ │  if (zoom < 13) {                              │  │
│ │    return getGridClusters(bounds, zoom);       │  │
│ │  } else {                                      │  │
│ │    return getIndividualPins(bounds);           │  │
│ │  }                                             │  │
│ └────────────────────────────────────────────────┘  │
│          │                                           │
│          ▼                                           │
│ ┌────────────────────────────────────────────────┐  │
│ │ PostgreSQL + PostGIS                           │  │
│ │                                                 │  │
│ │ ST_MakeEnvelope(bbox) && venue_location       │  │
│ │ GROUP BY grid_cell                             │  │
│ │ Using: idx_activities_venue_location_gist      │  │
│ └────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

---

## 2. PostGIS Spatial Optimization

### 2.1 Geometry vs Geography Types

**Decision: Use BOTH**

```sql
-- Table structure (already in migration 0003)
CREATE TABLE activities (
  id UUID PRIMARY KEY,
  venue_location GEOGRAPHY(Point, 4326) NOT NULL,
  -- ... other columns
);

-- Spatial indexes
-- Geography for accurate distance (meters)
CREATE INDEX idx_activities_venue_location_gist 
  ON activities USING GIST (venue_location);

-- Geometry for fast bounding box (already exists per TASK-026)
CREATE INDEX idx_activities_venue_geometry_gist
  ON activities USING GIST ((venue_location::geometry));
```

**Why both?**
- `GEOGRAPHY`: Accurate spherical distance (`ST_DWithin` in meters)
- `GEOMETRY`: Fast 2D bounding box (`&&` operator)

### 2.2 Bounding Box Query Optimization

```sql
-- ❌ SLOW: Geography bounding box (spherical math)
SELECT * FROM activities
WHERE ST_MakeEnvelope(
  73.80, 18.48, 73.92, 18.56, 4326
)::geography && venue_location;

-- ✅ FAST: Geometry bounding box (2D plane)
SELECT * FROM activities
WHERE ST_MakeEnvelope(
  73.80, 18.48, 73.92, 18.56, 4326
) && venue_location::geometry;
```

**Performance:**
- Geography bbox: ~150ms (1,000 rows)
- Geometry bbox: ~15ms (1,000 rows)
- **10x faster** with geometry cast

### 2.3 Query Plan Analysis

```sql
-- Check if index is used
EXPLAIN ANALYZE
SELECT 
  id,
  title,
  ST_X(venue_location::geometry) as lng,
  ST_Y(venue_location::geometry) as lat
FROM activities
WHERE ST_MakeEnvelope(
  73.80, 18.48, 73.92, 18.56, 4326
) && venue_location::geometry
AND status = 'PUBLISHED'
AND start_time > NOW()
LIMIT 500;

-- Expected output:
-- Bitmap Index Scan on idx_activities_venue_geometry_gist
--   Index Cond: (venue_location::geometry && '...'::geometry)
--   Rows: ~200, Time: 8-15ms
```

**Red flags:**
- ❌ `Seq Scan` - Index not used (check WHERE clause)
- ❌ Time >50ms - Too slow, needs optimization
- ❌ Rows >>1000 - Viewport too large

---

## 3. Server-Side Grid Clustering

### 3.1 Grid Cell Calculation

**Algorithm: Snap to Grid**

```typescript
// apps/api/src/modules/discovery/map-discovery.service.ts

export class MapDiscoveryService {
  /**
   * Calculate grid size based on zoom level
   * Smaller zoom = larger grid cells
   */
  private getGridSize(zoom: number): number {
    const gridSizes = {
      8: 0.5,    // ~55km cells (city-wide)
      9: 0.25,   // ~27km cells
      10: 0.1,   // ~11km cells
      11: 0.05,  // ~5.5km cells (Pune neighborhoods)
      12: 0.02,  // ~2.2km cells
      13: 0.01,  // Individual markers start here
    };

    return gridSizes[Math.min(zoom, 13)] ?? 0.01;
  }

  async getGridClusters(
    swLng: number,
    swLat: number,
    neLng: number,
    neLat: number,
    zoom: number,
    userId: string,
  ) {
    const gridSize = this.getGridSize(zoom);

    // Snap coordinates to grid
    const query = sql`
      WITH visible_activities AS (
        SELECT 
          a.id,
          a.category_id,
          ST_X(a.venue_location::geometry) as lng,
          ST_Y(a.venue_location::geometry) as lat
        FROM activities a
        WHERE a.status = 'PUBLISHED'
          AND a.start_time > NOW()
          AND a.start_time < NOW() + INTERVAL '14 days'
          AND ST_MakeEnvelope(
            ${swLng}, ${swLat}, ${neLng}, ${neLat}, 4326
          ) && a.venue_location::geometry
          -- Block filtering
          AND NOT EXISTS (
            SELECT 1 FROM user_blocks b
            WHERE (b.blocker_id = ${userId} AND b.blocked_id = a.host_user_id)
               OR (b.blocker_id = a.host_user_id AND b.blocked_id = ${userId})
          )
      )
      SELECT 
        -- Grid cell center
        FLOOR(lng / ${gridSize}) * ${gridSize} + ${gridSize / 2} as cluster_lng,
        FLOOR(lat / ${gridSize}) * ${gridSize} + ${gridSize / 2} as cluster_lat,
        
        -- Aggregate data
        COUNT(*)::int as activity_count,
        ARRAY_AGG(DISTINCT category_id) as category_ids,
        
        -- For client-side color mixing
        JSONB_AGG(DISTINCT JSONB_BUILD_OBJECT(
          'categoryId', category_id
        )) as categories
        
      FROM visible_activities
      GROUP BY 
        FLOOR(lng / ${gridSize}),
        FLOOR(lat / ${gridSize})
      HAVING COUNT(*) > 0
      ORDER BY activity_count DESC
      LIMIT 100
    `;

    return this.db.execute(query);
  }
}
```

**Output Example:**

```json
[
  {
    "cluster_lng": 73.8625,
    "cluster_lat": 18.5225,
    "activity_count": 15,
    "category_ids": ["cat-sports", "cat-food", "cat-outdoor"],
    "categories": [
      { "categoryId": "cat-sports" },
      { "categoryId": "cat-food" },
      { "categoryId": "cat-outdoor" }
    ]
  },
  {
    "cluster_lng": 73.9125,
    "cluster_lat": 18.5425,
    "activity_count": 8,
    "category_ids": ["cat-culture", "cat-learning"],
    "categories": [...]
  }
]
```

### 3.2 Cluster Expansion Strategy

**Problem:** User taps cluster, what happens?

**Option A: Zoom In (Recommended)**
```typescript
// Mobile: Animate to cluster center with higher zoom
const handleClusterTap = (cluster: Cluster) => {
  cameraRef.current?.setCamera({
    centerCoordinate: [cluster.lng, cluster.lat],
    zoomLevel: Math.min(currentZoom + 2, 15),
    animationDuration: 500,
  });
};
```

**Option B: Show List Sheet**
```typescript
// Mobile: Fetch activities in cluster bounds
const handleClusterTap = async (cluster: Cluster) => {
  const gridSize = getGridSize(currentZoom);
  const halfGrid = gridSize / 2;

  const activities = await fetchActivities({
    swLng: cluster.lng - halfGrid,
    swLat: cluster.lat - halfGrid,
    neLng: cluster.lng + halfGrid,
    neLat: cluster.lat + halfGrid,
  });

  setClusterActivities(activities);
  setClusterSheetOpen(true);
};
```

**Recommendation:** Use **Option A** (zoom in) for clusters <20 activities, **Option B** (list sheet) for larger clusters.

### 3.3 Cluster Visual Design

```typescript
// apps/mobile/src/features/map/components/ClusterMarker.tsx

export function ClusterMarker({ cluster }: { cluster: Cluster }) {
  // Size based on activity count
  const size = useMemo(() => {
    if (cluster.activity_count < 5) return 48;
    if (cluster.activity_count < 15) return 60;
    if (cluster.activity_count < 50) return 72;
    return 84;
  }, [cluster.activity_count]);

  // Color gradient based on dominant category
  const gradient = useMemo(() => {
    const categoryColors = cluster.categories.map(c => 
      getCategoryColor(c.categoryId)
    );
    
    // If single category, solid color
    if (categoryColors.length === 1) {
      return [categoryColors[0], categoryColors[0]];
    }
    
    // Multiple categories, gradient
    return [categoryColors[0], categoryColors[1]];
  }, [cluster.categories]);

  return (
    <Mapbox.MarkerView
      coordinate={[cluster.cluster_lng, cluster.cluster_lat]}
      id={`cluster-${cluster.cluster_lng}-${cluster.cluster_lat}`}
      anchor={{ x: 0.5, y: 0.5 }}
    >
      <Pressable
        onPress={() => handleClusterTap(cluster)}
        style={[styles.cluster, { width: size, height: size }]}
      >
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.clusterGradient, { borderRadius: size / 2 }]}
        >
          {/* Count */}
          <Text style={styles.clusterCount}>
            {cluster.activity_count}
          </Text>
          
          {/* Label */}
          <Text style={styles.clusterLabel}>
            {cluster.activity_count === 1 ? 'plan' : 'plans'}
          </Text>
        </LinearGradient>

        {/* Pulse ring for large clusters */}
        {cluster.activity_count > 20 && (
          <Animated.View
            style={[
              styles.pulseRing,
              { 
                width: size + 16,
                height: size + 16,
                borderRadius: (size + 16) / 2,
              },
              pulseAnimation,
            ]}
          />
        )}
      </Pressable>
    </Mapbox.MarkerView>
  );
}

const styles = StyleSheet.create({
  cluster: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clusterGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  clusterCount: {
    fontFamily: 'SpaceMono',
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  clusterLabel: {
    fontFamily: 'InstrumentSans',
    fontSize: 10,
    fontWeight: '500',
    color: '#FFFFFF',
    marginTop: -2,
  },
  pulseRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
});
```

---

## 4. Client-Side Marker Management

### 4.1 Viewport Change Debouncing

**Problem:** Pan/zoom triggers too many API calls

```typescript
// apps/mobile/src/features/map/hooks/useMapDiscovery.ts

export function useMapDiscovery() {
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const [markers, setMarkers] = useState<MapMarker[]>([]);

  // Debounce viewport changes
  const debouncedViewport = useDebouncedValue(viewport, 300);

  // Fetch markers when debounced viewport changes
  const { data, isFetching } = useQuery({
    queryKey: ['map-markers', debouncedViewport],
    queryFn: async () => {
      if (!debouncedViewport) return null;

      const { bounds, zoom } = debouncedViewport;

      return apiClient.get('/discovery/map', {
        params: {
          swLng: bounds.sw[0],
          swLat: bounds.sw[1],
          neLng: bounds.ne[0],
          neLat: bounds.ne[1],
          zoom,
        },
      });
    },
    enabled: !!debouncedViewport,
    staleTime: 60_000, // Cache for 1 minute
  });

  useEffect(() => {
    if (data) {
      setMarkers(data);
    }
  }, [data]);

  return {
    markers,
    isFetching,
    setViewport,
  };
}

// Usage in MapView
function ExploreMapView() {
  const { markers, setViewport } = useMapDiscovery();

  const handleRegionDidChange = async () => {
    const bounds = await mapRef.current?.getVisibleBounds();
    const zoom = await mapRef.current?.getZoom();

    if (bounds && zoom) {
      setViewport({
        bounds: {
          sw: bounds[0],
          ne: bounds[1],
        },
        zoom: Math.floor(zoom),
      });
    }
  };

  return (
    <Mapbox.MapView
      ref={mapRef}
      onRegionDidChange={handleRegionDidChange}
    >
      {markers.map(marker => (
        marker.type === 'cluster' ? (
          <ClusterMarker key={marker.id} cluster={marker} />
        ) : (
          <ActivityMarker key={marker.id} activity={marker} />
        )
      ))}
    </Mapbox.MapView>
  );
}
```

### 4.2 Marker Recycling (Performance)

**Problem:** Creating/destroying 500 marker views on each pan is expensive

**Solution:** Reuse marker views, only update data

```typescript
// Use Mapbox.ShapeSource for better performance with many markers
// (Advanced technique for >200 markers)

function HighPerformanceMapView() {
  const markerFeatures = useMemo(() => ({
    type: 'FeatureCollection',
    features: markers.map(marker => ({
      type: 'Feature',
      id: marker.id,
      geometry: {
        type: 'Point',
        coordinates: [marker.lng, marker.lat],
      },
      properties: {
        categoryId: marker.categoryId,
        count: marker.participantCount,
        type: marker.type,
      },
    })),
  }), [markers]);

  return (
    <Mapbox.MapView>
      <Mapbox.ShapeSource
        id="activity-markers"
        shape={markerFeatures}
        cluster
        clusterRadius={50}
        clusterMaxZoom={13}
      >
        <Mapbox.SymbolLayer
          id="activity-pins"
          style={{
            iconImage: '{categoryId}', // Use category icon
            iconSize: 1.0,
            iconAllowOverlap: false,
          }}
        />
        
        <Mapbox.CircleLayer
          id="cluster-circles"
          filter={['has', 'point_count']}
          style={{
            circleRadius: [
              'step',
              ['get', 'point_count'],
              20, 10, 30, 50, 40,
            ],
            circleColor: '#0037B0',
            circleStrokeWidth: 3,
            circleStrokeColor: '#FFFFFF',
          }}
        />
      </Mapbox.ShapeSource>
    </Mapbox.MapView>
  );
}
```

**When to use:**
- Server-side clustering: <200 markers (use `MarkerView`)
- Many markers (200-1000): Use `ShapeSource` with Mapbox native clustering

---

## 5. Performance Benchmarks

### 5.1 Target Metrics

```
Metric                      Target      Critical
──────────────────────────────────────────────────
API latency (map query)     <50ms       <100ms
Clusters calculation        <20ms       <50ms
Client render time          <16ms       <33ms (30fps)
Total time to interactive   <150ms      <300ms
Memory usage (markers)      <50MB       <100MB
```

### 5.2 Load Testing Script

```bash
# Install artillery
npm install -g artillery

# artillery.yml
config:
  target: 'http://localhost:3000'
  phases:
    - duration: 60
      arrivalRate: 10 # 10 requests/second
      name: "Sustained load"

scenarios:
  - name: "Map viewport query"
    flow:
      - get:
          url: "/api/v1/discovery/map"
          qs:
            swLng: 73.80
            swLat: 18.48
            neLng: 73.92
            neLat: 18.56
            zoom: 11
          headers:
            Authorization: "Bearer {{ $randomString() }}"

# Run test
artillery run artillery.yml

# Expected results:
# - p50: <30ms
# - p95: <80ms
# - p99: <150ms
# - Request rate: 10/sec with <1% errors
```

### 5.3 Database Query Optimization

```sql
-- Add composite index for common filters
CREATE INDEX idx_activities_map_query
  ON activities (status, start_time)
  WHERE status = 'PUBLISHED'
    AND start_time > NOW();

-- Partial index for future activities only
CREATE INDEX idx_activities_future_location
  ON activities USING GIST ((venue_location::geometry))
  WHERE status = 'PUBLISHED'
    AND start_time > NOW()
    AND start_time < NOW() + INTERVAL '14 days';

-- Analyze query plan
ANALYZE activities;
```

**Expected improvements:**
- Before: ~80ms query time
- After: ~20ms query time
- **4x faster** with partial indexes

---

## 6. Scaling Considerations

### 6.1 Caching Strategy

**Level 1: Redis Cache (Hot Neighborhoods)**

```typescript
// Cache Pune neighborhood clusters for 5 minutes
export class MapDiscoveryService {
  async getGridClusters(
    bounds: Bounds,
    zoom: number,
    userId: string,
  ) {
    // Generate cache key (exclude userId for shared cache)
    const cacheKey = `map:clusters:${zoom}:${bounds.sw.join(',')}-${bounds.ne.join(',')}`;

    // Check cache (only for anonymous/low zoom)
    if (zoom < 11) {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    }

    // Query database
    const clusters = await this.queryPostGIS(bounds, zoom, userId);

    // Cache for 5 minutes (only if not user-specific)
    if (zoom < 11) {
      await this.redis.setex(cacheKey, 300, JSON.stringify(clusters));
    }

    return clusters;
  }
}
```

**Level 2: CDN Edge Cache (Global Tiles)**

```nginx
# nginx.conf (future optimization)
location /api/v1/discovery/map {
  proxy_pass http://backend;
  
  # Cache responses for 1 minute at CDN edge
  proxy_cache_valid 200 1m;
  proxy_cache_key "$request_uri|$http_x_user_id";
  
  # Add cache headers
  add_header X-Cache-Status $upstream_cache_status;
}
```

### 6.2 Read Replicas (Future Scale)

**Problem:** At 100K+ users, read queries overwhelm primary DB

**Solution:** PostgreSQL read replicas for map queries

```typescript
// Database connection pool
export class DatabaseModule {
  static forRoot() {
    return {
      primary: new Pool({
        host: process.env.DATABASE_PRIMARY_HOST,
        // Write queries: Create, Update, Delete
      }),
      
      replica: new Pool({
        host: process.env.DATABASE_REPLICA_HOST,
        // Read queries: Map, Discovery, Profiles
      }),
    };
  }
}

// Use replica for map queries
export class MapDiscoveryService {
  async getGridClusters(...) {
    // Route to read replica
    return this.db.replica.query(sql`...`);
  }
}
```

**When to implement:** 10K+ concurrent users

### 6.3 Spatial Partitioning (Extreme Scale)

**Problem:** At 1M+ activities globally, single table queries slow down

**Solution:** Partition by city/region

```sql
-- Future optimization (Phase 3+)
CREATE TABLE activities_pune PARTITION OF activities
  FOR VALUES IN ('pune');

CREATE TABLE activities_mumbai PARTITION OF activities
  FOR VALUES IN ('mumbai');

CREATE TABLE activities_bangalore PARTITION OF activities
  FOR VALUES IN ('bangalore');

-- Query automatically routes to correct partition
SELECT * FROM activities
WHERE city = 'pune'
  AND ST_MakeEnvelope(...) && venue_location::geometry;
```

**When to implement:** Multi-city launch (Phase 2, Month 6+)

---

## 7. Implementation Checklist

### Week 3-4: Basic Clustering
- [ ] Implement `getGridClusters()` backend method
- [ ] Add zoom-based grid size calculation
- [ ] Test with EXPLAIN ANALYZE
- [ ] Verify index usage
- [ ] Add cluster API endpoint
- [ ] Wire to mobile map view

### Week 5: Performance Optimization
- [ ] Add partial indexes
- [ ] Implement Redis caching
- [ ] Add load testing script
- [ ] Measure P95 latency
- [ ] Optimize slow queries

### Week 6: Polish
- [ ] Add cluster visual designs
- [ ] Implement tap-to-zoom
- [ ] Add loading states
- [ ] Test on slow networks (3G)
- [ ] Final performance audit

---

## 8. Troubleshooting Guide

### Issue: Slow queries (>100ms)

**Check:**
1. `EXPLAIN ANALYZE` shows `Seq Scan` → Index not used
2. Too many activities in viewport → Add tighter time filter
3. Blocked user filtering slow → Add index on `user_blocks`

**Fix:**
```sql
-- Add composite index
CREATE INDEX idx_activities_map_optimized
  ON activities (status, start_time)
  INCLUDE (venue_location, category_id, host_user_id)
  WHERE status = 'PUBLISHED'
    AND start_time > NOW();
```

### Issue: Too many clusters returned

**Check:**
- Viewport too large (covering entire Pune)
- Grid size too small for zoom level

**Fix:**
```typescript
// Limit results
const clusters = await this.getGridClusters(...);
return clusters.slice(0, 100); // Max 100 clusters
```

### Issue: Markers not updating on pan

**Check:**
- Debounce delay too long (>500ms)
- TanStack Query cache preventing refetch
- Viewport bounds calculation incorrect

**Fix:**
```typescript
// Force refetch on significant movement
const hasMovedSignificantly = (
  oldBounds: Bounds,
  newBounds: Bounds,
) => {
  const threshold = 0.01; // ~1km at Pune latitude
  return (
    Math.abs(oldBounds.sw[0] - newBounds.sw[0]) > threshold ||
    Math.abs(oldBounds.sw[1] - newBounds.sw[1]) > threshold
  );
};
```

---

## 9. References

- **PostGIS Documentation:** https://postgis.net/docs/
- **Mapbox Clustering:** https://docs.mapbox.com/mapbox-gl-js/example/cluster/
- **Supercluster Library:** https://github.com/mapbox/supercluster (alternative client-side)
- **PostgreSQL Spatial Indexes:** https://www.postgresql.org/docs/current/gist.html

---

**Next:** Implement server-side clustering in `apps/api/src/modules/discovery/map-discovery.service.ts`

**Reference:** `IMMEDIATE_ACTION_PLAN.md` § Phase 2 (Map Discovery) for complete code examples

---

*Performance is a feature. Users notice <100ms responses.* 🚀
