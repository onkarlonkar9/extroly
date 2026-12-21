import { Test, type TestingModule } from '@nestjs/testing';
import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../src/common/exceptions/domain.exception';
import { DatabaseService } from '../../src/infrastructure/database/database.service';
import { MapDiscoveryService } from '../../src/modules/discovery/map-discovery.service';

const mockDbExecute = jest.fn();
const mockPoolQuery = jest.fn();

const mockDatabaseService = {
  db: {
    execute: mockDbExecute,
  },
  pool: {
    query: mockPoolQuery,
  },
};

describe('MapDiscoveryService', () => {
  let service: MapDiscoveryService;

  const viewerId = '11111111-1111-4111-8111-111111111111';
  const activityId = '22222222-2222-4222-8222-222222222222';
  const baseBounds = {
    north: '18.62',
    south: '18.45',
    east: '73.95',
    west: '73.75',
    zoom: '12',
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MapDiscoveryService,
        { provide: DatabaseService, useValue: mockDatabaseService },
      ],
    }).compile();

    service = module.get<MapDiscoveryService>(MapDiscoveryService);
  });

  it('returns CLUSTERS with categoryMix when zoom is below pin threshold and count exceeds 200', async () => {
    mockDbExecute
      .mockResolvedValueOnce({ rows: [{ count: 240 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            clusterId: 'cluster-kp',
            centerLat: 18.5362,
            centerLng: 73.8939,
            count: 14,
            west: 73.88,
            south: 18.52,
            east: 73.91,
            north: 18.55,
            categoryMix: ['cafes', 'wellness', 'board-games'],
          },
        ],
      });

    const result = await service.search(viewerId, baseBounds);

    expect(result.mode).toBe('CLUSTERS');
    expect(result.totalInBounds).toBe(240);
    if (result.mode === 'CLUSTERS') {
      expect(result.items[0]).toEqual({
        clusterId: 'cluster-kp',
        centerLat: 18.5362,
        centerLng: 73.8939,
        count: 14,
        categoryMix: ['cafes', 'wellness', 'board-games'],
        expansionBounds: {
          west: 73.88,
          south: 18.52,
          east: 73.91,
          north: 18.55,
        },
      });
    }
  });

  it('returns PINS with joinRule, payment metadata, and viewerStatus at pin zoom', async () => {
    mockDbExecute
      .mockResolvedValueOnce({ rows: [{ count: 2 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            activityId,
            title: 'Evening Turf Badminton',
            categorySlug: 'sports',
            categoryIcon: 'sports_tennis',
            neighborhoodName: 'Koregaon Park',
            venueName: 'KP Shuttle Club',
            venueLat: 18.536,
            venueLng: 73.894,
            startTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
            joinRule: 'OPEN',
            isPaidExperience: true,
            costType: 'SPLIT',
            costAmountInr: 250,
            joinedCount: 4,
            maxParticipants: 6,
            spotsLeft: 2,
            status: 'PUBLISHED',
            viewerStatus: 'JOINED',
          },
        ],
      });

    const result = await service.search(viewerId, { ...baseBounds, zoom: '14' });

    expect(result.mode).toBe('PINS');
    if (result.mode === 'PINS') {
      expect(result.items[0]).toMatchObject({
        activityId,
        categorySlug: 'sports',
        joinRule: 'OPEN',
        isPaidExperience: true,
        costAmountInr: 250,
        viewerStatus: 'JOINED',
        isUrgent: true,
        pinBadge: '₹250 · KP',
      });
    }
  });

  it('returns participantPreviews and gates conversationId by confirmed viewerStatus on preview()', async () => {
    const previewRow = {
      id: activityId,
      title: 'Filter Coffee & Sketchbook Session',
      categorySlug: 'cafes',
      categoryName: 'Cafes',
      categoryIcon: 'local_cafe',
      venueName: 'Blue Tokai KP',
      neighborhoodName: 'Koregaon Park',
      startTime: '2026-12-20T05:30:00.000Z',
      joinRule: 'APPROVAL_REQUIRED',
      isPaidExperience: false,
      costType: 'FREE',
      costAmountInr: null,
      costNote: null,
      joinedCount: 3,
      maxParticipants: 6,
      spotsLeft: 3,
      hostFirstName: 'Aarav',
      roundedDistanceKm: 1.5,
      coverUrl: 'cover_cafes',
      viewerStatus: 'NONE' as const,
      isSaved: false,
    };

    mockDbExecute.mockResolvedValueOnce({ rows: [previewRow] });
    mockPoolQuery.mockResolvedValueOnce({
      rows: [{ userId: 'u-1', displayName: 'Aarav', photoUrl: null }],
    });

    const publicPreview = await service.preview(viewerId, activityId, {});
    expect(publicPreview.joinRule).toBe('APPROVAL_REQUIRED');
    expect(publicPreview.conversationId).toBeNull();
    expect(publicPreview.participantPreviews).toHaveLength(1);
    expect(mockPoolQuery).toHaveBeenCalledTimes(1);

    mockDbExecute.mockResolvedValueOnce({ rows: [{ ...previewRow, viewerStatus: 'JOINED' }] });
    mockPoolQuery
      .mockResolvedValueOnce({ rows: [{ userId: 'u-1', displayName: 'Aarav', photoUrl: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 'conv-123' }] });

    const confirmedPreview = await service.preview(viewerId, activityId, {});
    expect(confirmedPreview.conversationId).toBe('conv-123');
    expect(confirmedPreview.spotsLeft).toBe(3);
  });

  it('throws ACTIVITY_UNAVAILABLE when preview target is missing', async () => {
    mockDbExecute.mockResolvedValueOnce({ rows: [] });
    await expect(service.preview(viewerId, activityId, {})).rejects.toMatchObject({
      code: ERROR_CODES.ACTIVITY_UNAVAILABLE,
    } satisfies Partial<DomainException>);
  });
});
