import { Test, type TestingModule } from '@nestjs/testing';
import { ERROR_CODES } from '@extroly/contracts';
import { DomainException } from '../../src/common/exceptions/domain.exception';
import { DatabaseService } from '../../src/infrastructure/database/database.service';
import { SpontaneousService } from '../../src/modules/spontaneous/spontaneous.service';

const mockDbQuery = jest.fn();

const mockDatabaseService = {
  pool: {
    connect: jest.fn(),
    query: mockDbQuery,
  },
};

function createTxMockClient(sqlResponses: Array<Record<string, unknown>>) {
  const queue = [...sqlResponses];
  const query = jest.fn(async (sql: string) => {
    const trimmed = sql.trim();
    if (trimmed === 'BEGIN' || trimmed === 'COMMIT' || trimmed === 'ROLLBACK') {
      return { rows: [], rowCount: 0 };
    }
    return queue.shift() ?? { rows: [], rowCount: 0 };
  });
  return { query, release: jest.fn() };
}

describe('SpontaneousService', () => {
  let service: SpontaneousService;
  let database: DatabaseService;

  const mockUserId = '123e4567-e89b-12d3-a456-426614174000';
  const mockNeighborhoodId = '123e4567-e89b-12d3-a456-426614174001';

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SpontaneousService,
        { provide: DatabaseService, useValue: mockDatabaseService },
      ],
    }).compile();

    service = module.get<SpontaneousService>(SpontaneousService);
    database = module.get<DatabaseService>(DatabaseService);
  });

  describe('activate', () => {
    it('should create a spontaneous availability successfully', async () => {
      const input = {
        neighborhoodId: mockNeighborhoodId,
        moodTag: 'coffee' as const,
        durationMinutes: 90,
        note: 'Looking for a coffee buddy',
        lat: 18.5204,
        lng: 73.8567,
      };

      const mockClient = createTxMockClient([
        { rowCount: 1 }, // Cancel existing ACTIVE
        { rows: [{ id: 'availability-id' }] }, // Insert
      ]);
      (database.pool.connect as jest.Mock).mockResolvedValue(mockClient);

      mockDbQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 'availability-id',
            userId: mockUserId,
            displayName: 'Test User',
            avatarUrl: null,
            neighborhoodId: mockNeighborhoodId,
            neighborhoodName: 'Koregaon Park',
            status: 'ACTIVE',
            moodTag: 'coffee',
            durationMinutes: 90,
            note: 'Looking for a coffee buddy',
            expiresAt: new Date(Date.now() + 90 * 60 * 1000),
            createdAt: new Date(),
          },
        ],
      });

      const result = await service.activate(mockUserId, input);

      expect(result).toMatchObject({
        userId: mockUserId,
        moodTag: 'coffee',
        durationMinutes: 90,
        note: 'Looking for a coffee buddy',
      });
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should use user profile neighborhood if not provided', async () => {
      const input = {
        moodTag: 'walk' as const,
        durationMinutes: 60,
      };

      const mockClient = createTxMockClient([
        { rows: [{ neighborhood_id: mockNeighborhoodId }] },
        { rowCount: 0 },
        { rows: [{ id: 'availability-id' }] },
      ]);
      (database.pool.connect as jest.Mock).mockResolvedValue(mockClient);

      mockDbQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 'availability-id',
            userId: mockUserId,
            displayName: 'Test User',
            avatarUrl: null,
            neighborhoodId: mockNeighborhoodId,
            neighborhoodName: 'Koregaon Park',
            status: 'ACTIVE',
            moodTag: 'walk',
            durationMinutes: 60,
            note: null,
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
            createdAt: new Date(),
          },
        ],
      });

      const result = await service.activate(mockUserId, input);

      expect(result.neighborhoodId).toBe(mockNeighborhoodId);
    });

    it('should cancel existing active availability before creating new one', async () => {
      const input = {
        neighborhoodId: mockNeighborhoodId,
        moodTag: 'coffee' as const,
        durationMinutes: 90,
      };

      const mockClient = createTxMockClient([
        { rowCount: 1 },
        { rows: [{ id: 'new-availability-id' }] },
      ]);
      (database.pool.connect as jest.Mock).mockResolvedValue(mockClient);

      mockDbQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 'new-availability-id',
            userId: mockUserId,
            displayName: 'Test User',
            avatarUrl: null,
            neighborhoodId: mockNeighborhoodId,
            neighborhoodName: 'Koregaon Park',
            status: 'ACTIVE',
            moodTag: 'coffee',
            durationMinutes: 90,
            note: null,
            expiresAt: new Date(Date.now() + 90 * 60 * 1000),
            createdAt: new Date(),
          },
        ],
      });

      await service.activate(mockUserId, input);

      const sqlCalls = mockClient.query.mock.calls.map((c) => String(c[0]));
      expect(sqlCalls.some((q) => q.includes('UPDATE spontaneous_availabilities') && q.includes("status = 'CANCELLED'"))).toBe(true);
    });

    it('should throw error if no neighborhood is found', async () => {
      const input = {
        moodTag: 'coffee' as const,
        durationMinutes: 90,
      };

      const mockClient1 = createTxMockClient([
        { rows: [{ neighborhood_id: null }] },
        { rows: [] },
      ]);
      const mockClient2 = createTxMockClient([
        { rows: [{ neighborhood_id: null }] },
        { rows: [] },
      ]);

      (database.pool.connect as jest.Mock)
        .mockResolvedValueOnce(mockClient1)
        .mockResolvedValueOnce(mockClient2);

      await expect(service.activate(mockUserId, input)).rejects.toThrow(DomainException);
      await expect(service.activate(mockUserId, input)).rejects.toMatchObject({
        code: ERROR_CODES.NOT_FOUND,
      });
    });
  });

  describe('deactivate', () => {
    it('should deactivate active availability successfully', async () => {
      mockDbQuery.mockResolvedValueOnce({ rowCount: 1 });

      const result = await service.deactivate(mockUserId);

      expect(result).toEqual({ cancelled: true });
      expect(mockDbQuery).toHaveBeenCalledWith(
        expect.stringContaining("SET status = 'CANCELLED'"),
        [mockUserId],
      );
    });

    it('should return false if no active availability exists', async () => {
      mockDbQuery.mockResolvedValueOnce({ rowCount: 0 });

      const result = await service.deactivate(mockUserId);

      expect(result).toEqual({ cancelled: false });
    });
  });

  describe('listLive', () => {
    it('should return list of live availabilities excluding blocked users', async () => {
      const otherUserId = '123e4567-e89b-12d3-a456-426614174002';

      mockDbQuery
        .mockResolvedValueOnce({ rowCount: 2 })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'availability-1',
              userId: otherUserId,
              displayName: 'Other User',
              avatarUrl: null,
              neighborhoodId: mockNeighborhoodId,
              neighborhoodName: 'Koregaon Park',
              status: 'ACTIVE',
              moodTag: 'coffee',
              durationMinutes: 90,
              note: 'Looking for coffee',
              expiresAt: new Date(Date.now() + 60 * 60 * 1000),
              createdAt: new Date(),
            },
          ],
        });

      const result = await service.listLive(mockUserId, {});

      expect(result.mine).toBeNull();
      expect(result.items).toHaveLength(1);
      expect(result.items[0]?.userId).toBe(otherUserId);
    });

    it('should filter by neighborhoodId when provided', async () => {
      mockDbQuery.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rows: [] });

      await service.listLive(mockUserId, { neighborhoodId: mockNeighborhoodId });

      const query = String(mockDbQuery.mock.calls[1]?.[0] ?? '');
      expect(query).toContain('neighborhood_id = $');
    });

    it('should filter by moodTag when provided', async () => {
      mockDbQuery.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rows: [] });

      await service.listLive(mockUserId, { moodTag: 'coffee' });

      const query = String(mockDbQuery.mock.calls[1]?.[0] ?? '');
      expect(query).toContain('mood_tag = $');
    });

    it('should separate mine from items', async () => {
      mockDbQuery
        .mockResolvedValueOnce({ rowCount: 0 })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'my-availability',
              userId: mockUserId,
              displayName: 'Me',
              avatarUrl: null,
              neighborhoodId: mockNeighborhoodId,
              neighborhoodName: 'Koregaon Park',
              status: 'ACTIVE',
              moodTag: 'coffee',
              durationMinutes: 90,
              note: null,
              expiresAt: new Date(Date.now() + 60 * 60 * 1000),
              createdAt: new Date(),
            },
            {
              id: 'other-availability',
              userId: 'other-user-id',
              displayName: 'Other User',
              avatarUrl: null,
              neighborhoodId: mockNeighborhoodId,
              neighborhoodName: 'Koregaon Park',
              status: 'ACTIVE',
              moodTag: 'walk',
              durationMinutes: 60,
              note: null,
              expiresAt: new Date(Date.now() + 30 * 60 * 1000),
              createdAt: new Date(),
            },
          ],
        });

      const result = await service.listLive(mockUserId, {});

      expect(result.mine).toBeTruthy();
      expect(result.mine?.userId).toBe(mockUserId);
      expect(result.items).toHaveLength(1);
      expect(result.items[0]?.userId).toBe('other-user-id');
    });
  });

  describe('connect', () => {
    it('should create direct conversation when connecting', async () => {
      const availabilityId = 'availability-id';
      const targetUserId = 'target-user-id';

      const mockClient = createTxMockClient([
        { rows: [{ user_id: targetUserId }] },
        { rows: [] },
        { rows: [{ id: 'conversation-id' }] },
        { rowCount: 2 },
      ]);
      (database.pool.connect as jest.Mock).mockResolvedValue(mockClient);

      const result = await service.connect(mockUserId, availabilityId);

      expect(result).toEqual({ conversationId: 'conversation-id' });
    });

    it('should reuse existing conversation if one exists', async () => {
      const availabilityId = 'availability-id';
      const targetUserId = 'target-user-id';
      const existingConversationId = 'existing-conversation-id';

      const mockClient = createTxMockClient([
        { rows: [{ user_id: targetUserId }] },
        { rows: [{ id: existingConversationId }] },
        { rowCount: 2 },
      ]);
      (database.pool.connect as jest.Mock).mockResolvedValue(mockClient);

      const result = await service.connect(mockUserId, availabilityId);

      expect(result).toEqual({ conversationId: existingConversationId });
    });

    it('should throw error if availability not found or expired', async () => {
      const availabilityId = 'invalid-availability-id';

      (database.pool.connect as jest.Mock)
        .mockResolvedValueOnce(createTxMockClient([{ rows: [] }]))
        .mockResolvedValueOnce(createTxMockClient([{ rows: [] }]));

      await expect(service.connect(mockUserId, availabilityId)).rejects.toThrow(DomainException);
      await expect(service.connect(mockUserId, availabilityId)).rejects.toMatchObject({
        code: ERROR_CODES.NOT_FOUND,
      });
    });

    it('should throw error if trying to connect to own availability', async () => {
      const availabilityId = 'availability-id';
      const mockClient = createTxMockClient([{ rows: [{ user_id: mockUserId }] }]);
      (database.pool.connect as jest.Mock).mockResolvedValue(mockClient);

      await expect(service.connect(mockUserId, availabilityId)).rejects.toThrow(DomainException);
    });
  });
});
