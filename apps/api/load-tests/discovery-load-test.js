/* eslint-disable no-undef, @typescript-eslint/no-unused-vars */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const activityViewDuration = new Trend('activity_view_duration');

// Test configuration
export const options = {
  stages: [
    { duration: '1m', target: 100 },   // Ramp up to 100 users
    { duration: '3m', target: 100 },   // Stay at 100 users (steady state)
    { duration: '1m', target: 500 },   // Spike to 500 users
    { duration: '2m', target: 500 },   // Sustain spike
    { duration: '1m', target: 1000 },  // Peak load: 1000 users
    { duration: '2m', target: 1000 },  // Sustain peak
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<200'],           // 95% of requests under 200ms
    'http_req_failed': ['rate<0.01'],             // Less than 1% errors
    'errors': ['rate<0.01'],                      // Less than 1% custom errors
    'http_reqs': ['rate>100'],                    // More than 100 req/s
    'activity_view_duration': ['p(95)<150'],      // Activity views under 150ms
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const TEST_JWT_TOKEN = __ENV.TEST_JWT_TOKEN || '';

/**
 * Setup function - runs once per VU
 */
export function setup() {
  console.log(`Starting load test against: ${BASE_URL}`);
  console.log(`Target: 1000 concurrent users`);
  
  // Test API connectivity
  const res = http.get(`${BASE_URL}/health`);
  check(res, {
    'API is healthy': (r) => r.status === 200,
  });
  
  return { startTime: Date.now() };
}

/**
 * Main test function - runs for each VU iteration
 */
export default function (data) {
  // Simulate authenticated user (in real scenario, would login first)
  const headers = TEST_JWT_TOKEN
    ? { 'Authorization': `Bearer ${TEST_JWT_TOKEN}` }
    : {};

  // 1. Browse activities (most common action - 60% of traffic)
  if (Math.random() < 0.6) {
    browseActivities(headers);
  }
  
  // 2. View specific activity (30% of traffic)
  else if (Math.random() < 0.9) {
    viewActivityDetail(headers);
  }
  
  // 3. Check map clustering (10% of traffic)
  else {
    viewMapClustering(headers);
  }

  // Think time: users pause 1-3 seconds between actions
  sleep(Math.random() * 2 + 1);
}

/**
 * Browse activities list
 */
function browseActivities(headers) {
  const page = Math.floor(Math.random() * 5) + 1; // Random page 1-5
  const res = http.get(
    `${BASE_URL}/api/v1/discovery/activities?page=${page}&limit=20`,
    { headers }
  );

  const success = check(res, {
    'browse: status is 200': (r) => r.status === 200,
    'browse: response time < 200ms': (r) => r.timings.duration < 200,
    'browse: has activities': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.activities && Array.isArray(body.activities);
      } catch {
        return false;
      }
    },
  });

  errorRate.add(!success);
}

/**
 * View activity detail
 */
function viewActivityDetail(headers) {
  // In real scenario, would use actual activity ID from browse response
  // For load test, we'll simulate random IDs (some will 404, that's OK)
  const activityId = generateRandomUUID();
  
  const start = Date.now();
  const res = http.get(
    `${BASE_URL}/api/v1/activities/${activityId}`,
    { headers }
  );
  const duration = Date.now() - start;

  const success = check(res, {
    'detail: status is 200 or 404': (r) => r.status === 200 || r.status === 404,
    'detail: response time < 150ms': (r) => r.timings.duration < 150,
  });

  if (res.status === 200) {
    activityViewDuration.add(duration);
  }

  errorRate.add(!success);
}

/**
 * View map clustering
 */
function viewMapClustering(headers) {
  // Pune bounding box
  const bounds = {
    swLng: 73.7,
    swLat: 18.4,
    neLng: 73.95,
    neLat: 18.65,
    zoom: 12,
  };

  const res = http.get(
    `${BASE_URL}/api/v1/discovery/map?swLng=${bounds.swLng}&swLat=${bounds.swLat}&neLng=${bounds.neLng}&neLat=${bounds.neLat}&zoom=${bounds.zoom}`,
    { headers }
  );

  const success = check(res, {
    'map: status is 200': (r) => r.status === 200,
    'map: response time < 300ms': (r) => r.timings.duration < 300, // Map can be slower
    'map: has clusters or activities': (r) => {
      try {
        const body = JSON.parse(r.body);
        return (body.clusters && body.clusters.length >= 0) ||
               (body.activities && body.activities.length >= 0);
      } catch {
        return false;
      }
    },
  });

  errorRate.add(!success);
}

/**
 * Generate random UUID (for simulating activity IDs)
 */
function generateRandomUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Teardown function - runs once after all VUs finish
 */
export function teardown(data) {
  const duration = (Date.now() - data.startTime) / 1000;
  console.log(`Load test completed in ${duration.toFixed(2)}s`);
}
