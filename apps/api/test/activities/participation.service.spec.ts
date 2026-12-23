import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERROR_CODES } from '@extroly/contracts';
import { ParticipationService } from '../../src/modules/activities/participation.service';
import { DatabaseService } from '../../src/infrastructure/database/database.service';

describe('ParticipationService', () => {
  let service: ParticipationService;
  let databaseService: jest.Mocked<DatabaseService>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  let queuedResponses: Array<Record<string, unknown>> = [];

  const mockClient = {
    query: jest.fn(async (sql: string) => {
      const trimmed = sql.trim();
      if (trimmed === 'BEGIN' || trimmed === 'COMMIT' || trimmed === 'ROLLBACK') {
        return { rows: [], rowCount: 0 };
      }
      return queuedResponses.shift() ?? { rows: [], rowCount: 0 };
    }),
    release: jest.fn(),
  };

  function setSqlResponses(responses: Array<Record<string, unknown>>): void {
    queuedResponses = [...responses];
  }

  const mockActivity = {
    id: 'activity-123',
    hostUserId: 'host-user-123',
    title: 'Morning Run',
    joinRule: 'OPEN' as const,
    status: 'PUBLISHED',
    joinedCount: 5,
    maxParticipants: 10,
    startTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
    deletedAt: null,
    moderationPaused: false,
  };

  const mockUser = {
    emailVerifiedAt: new Date(),
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    attendedCount: 5,
    lifetimeJoinsCount: 10,
  };

  const mockNewUser = {
    emailVerifiedAt: new Date(),
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    attendedCount: 0,
    lifetimeJoinsCount: 0,
  };

  beforeEach(async () => {
    queuedResponses = [];
    jest.clearAllMocks();

    databaseService = {
      pool: {
        connect: jest.fn().mockResolvedValue(mockClient),
      } as unknown as DatabaseService['pool'],
    } as jest.Mocked<DatabaseService>;

    eventEmitter = {
      emit: jest.fn(),
      emitAsync: jest.fn(),
    } as unknown as jest.Mocked<EventEmitter2>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParticipationService,
        { provide: DatabaseService, useValue: databaseService },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<ParticipationService>(ParticipationService);
  });

  describe('join', () => {
    const joinInput = { introNote: 'Looking forward to joining!' };

    function arrangeSuccessfulOpenJoin() {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 }, // Locked activity
        { rows: [{ blocked: false }], rowCount: 1 }, // Block check
        { rows: [mockUser], rowCount: 1 }, // Lock user
        { rows: [], rowCount: 0 }, // Current participant
        { rows: [], rowCount: 0 }, // Pending request check
        { rows: [{ id: 'conversation-123' }], rowCount: 1 }, // Activity group conversation
        { rows: [], rowCount: 1 }, // Insert participant
        { rows: [], rowCount: 0 }, // No prior activity invite redemption to attribute
        { rows: [{ joined_count: 6 }], rowCount: 1 }, // Update joined_count
        { rows: [], rowCount: 1 }, // Upsert conversation member
        { rows: [{ id: 'sys-msg-1', created_at: new Date() }], rowCount: 1 }, // writeSystemMessage insert
        { rows: [], rowCount: 1 }, // writeSystemMessage conversation update
        { rows: [], rowCount: 1 }, // writeSystemMessage unread update
        { rows: [{ lifetime_joins_count: 11 }], rowCount: 1 }, // Update profile joins count
      ]);
    }

    it('should successfully join open activity', async () => {
      arrangeSuccessfulOpenJoin();
      const result = await service.join('user-456', 'activity-123', joinInput);

      expect(result).toMatchObject({
        outcome: 'JOINED',
        spotsLeft: 4,
        conversationId: 'conversation-123',
        lifetimeJoinsCount: 11,
      });
    });

    it('should reject join from unverified user', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [{ ...mockUser, emailVerifiedAt: null }], rowCount: 1 },
      ]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.EMAIL_UNVERIFIED,
      });
    });

    it('should reject join when activity is full', async () => {
      setSqlResponses([
        { rows: [{ ...mockActivity, joinedCount: 10, maxParticipants: 10 }], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [mockUser], rowCount: 1 },
      ]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.ACTIVITY_FULL,
      });
    });

    it('should reject join when activity is cancelled', async () => {
      setSqlResponses([
        { rows: [{ ...mockActivity, status: 'CANCELLED' }], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [mockUser], rowCount: 1 },
      ]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.ALREADY_ENDED,
      });
    });

    it('should reject join when activity is deleted', async () => {
      setSqlResponses([{ rows: [{ ...mockActivity, deletedAt: new Date() }], rowCount: 1 }]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.ACTIVITY_UNAVAILABLE,
      });
    });

    it('should reject join when activity has already started', async () => {
      setSqlResponses([
        { rows: [{ ...mockActivity, startTime: new Date(Date.now() - 60 * 60 * 1000) }], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [mockUser], rowCount: 1 },
      ]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.ALREADY_STARTED,
      });
    });

    it('should reject host from joining their own activity', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
      ]);

      await expect(
        service.join(mockActivity.hostUserId, 'activity-123', joinInput),
      ).rejects.toMatchObject({
        code: ERROR_CODES.ALREADY_JOINED,
        message: expect.stringContaining('already hosting'),
      });
    });

    it('should reject join when user is blocked by host', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ blocked: true }], rowCount: 1 },
      ]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.ACTIVITY_UNAVAILABLE,
      });
    });

    it('should reject join if user already has confirmed participation', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [mockUser], rowCount: 1 },
        { rows: [{ role: 'PARTICIPANT', status: 'CONFIRMED' }], rowCount: 1 },
      ]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.ALREADY_JOINED,
      });
    });

    it('should reject join if pending request already exists', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [mockUser], rowCount: 1 },
        { rows: [], rowCount: 0 },
        { rows: [{ id: 'req-1' }], rowCount: 1 },
      ]);

      await expect(service.join('user-456', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.PENDING_EXISTS,
      });
    });

    it('should create pending request for approval-required activity', async () => {
      setSqlResponses([
        { rows: [{ ...mockActivity, joinRule: 'APPROVAL_REQUIRED' as const }], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [mockUser], rowCount: 1 },
        { rows: [], rowCount: 0 },
        { rows: [], rowCount: 0 },
        { rows: [{ id: 'req-new', created_at: new Date() }], rowCount: 1 },
      ]);

      const result = await service.join('user-456', 'activity-123', joinInput);

      expect(result.outcome).toBe('REQUEST_PENDING');
    });

    it('should emit activity.joined event after successful join', async () => {
      arrangeSuccessfulOpenJoin();
      await service.join('user-456', 'activity-123', joinInput);

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'activity.joined',
        expect.objectContaining({
          activityId: 'activity-123',
          userId: 'user-456',
        }),
      );
    });

    it('should enforce new user join limits', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ blocked: false }], rowCount: 1 },
        { rows: [mockNewUser], rowCount: 1 },
        { rows: [], rowCount: 0 },
        { rows: [], rowCount: 0 },
        { rows: [{ activeCount: '3' }], rowCount: 1 },
      ]);

      await expect(service.join('new-user-789', 'activity-123', joinInput)).rejects.toMatchObject({
        code: ERROR_CODES.JOIN_LIMIT_EXCEEDED,
      });
    });
  });

  describe('leave', () => {
    const leaveInput = { reason: 'Schedule conflict' };

    function arrangeLeaveSuccess(activityOverride = mockActivity, joinedAfter = 4) {
      setSqlResponses([
        { rows: [activityOverride], rowCount: 1 },
        { rows: [{ role: 'PARTICIPANT', status: 'CONFIRMED' }], rowCount: 1 },
        { rows: [], rowCount: 1 }, // Update participant LEFT
        { rows: [{ joined_count: joinedAfter, max_participants: activityOverride.maxParticipants }], rowCount: 1 },
        { rows: [], rowCount: 0 }, // Check next waitlisted member
        { rows: [{ id: 'conversation-123' }], rowCount: 1 },
        { rows: [], rowCount: 1 }, // Update conversation member LEFT
        { rows: [{ id: 'sys-msg-left', created_at: new Date() }], rowCount: 1 },
        { rows: [], rowCount: 1 },
        { rows: [], rowCount: 1 },
      ]);
    }

    it('should successfully leave activity', async () => {
      arrangeLeaveSuccess();
      const res = await service.leave('user-456', 'activity-123', leaveInput);
      expect(res).toMatchObject({ left: true, isLateCancel: false });
    });

    it('should reject leave if user is not a confirmed participant', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [], rowCount: 0 },
      ]);

      await expect(service.leave('user-456', 'activity-123', leaveInput)).rejects.toMatchObject({
        code: ERROR_CODES.NOT_FOUND,
      });
    });

    it('should reject leave if already left', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ role: 'PARTICIPANT', status: 'LEFT' }], rowCount: 1 },
      ]);

      await expect(service.leave('user-456', 'activity-123', leaveInput)).rejects.toMatchObject({
        code: ERROR_CODES.NOT_FOUND,
      });
    });

    it('should reject host from leaving their own activity', async () => {
      setSqlResponses([{ rows: [mockActivity], rowCount: 1 }]);

      await expect(
        service.leave(mockActivity.hostUserId, 'activity-123', leaveInput),
      ).rejects.toMatchObject({
        code: ERROR_CODES.HOST_CANNOT_LEAVE,
      });
    });

    it('should reject leave after activity has started', async () => {
      setSqlResponses([
        { rows: [{ ...mockActivity, startTime: new Date(Date.now() - 30 * 60 * 1000) }], rowCount: 1 },
        { rows: [{ role: 'PARTICIPANT', status: 'CONFIRMED' }], rowCount: 1 },
      ]);

      await expect(service.leave('user-456', 'activity-123', leaveInput)).rejects.toMatchObject({
        code: ERROR_CODES.ALREADY_STARTED,
      });
    });

    it('should emit activity.left event after successful leave', async () => {
      arrangeLeaveSuccess();
      await service.leave('user-456', 'activity-123', leaveInput);

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'activity.left',
        expect.objectContaining({
          activityId: 'activity-123',
          userId: 'user-456',
        }),
      );
    });

    it('should flag late leaves within 2 hours before start', async () => {
      arrangeLeaveSuccess({
        ...mockActivity,
        startTime: new Date(Date.now() + 60 * 60 * 1000),
      });
      const res = await service.leave('user-456', 'activity-123', leaveInput);
      expect(res.isLateCancel).toBe(true);
    });

    it('should auto-promote next waitlisted member FIFO when spot opens', async () => {
      setSqlResponses([
        { rows: [{ ...mockActivity, joinedCount: 10, maxParticipants: 10 }], rowCount: 1 },
        { rows: [{ role: 'PARTICIPANT', status: 'CONFIRMED' }], rowCount: 1 },
        { rows: [], rowCount: 1 },
        { rows: [{ joined_count: 9, max_participants: 10 }], rowCount: 1 },
        { rows: [{ user_id: 'waitlisted-user-1' }], rowCount: 1 }, // Next waitlisted user
        { rows: [], rowCount: 1 }, // Promote participant
        { rows: [], rowCount: 0 }, // No prior activity invite redemption to attribute
        { rows: [{ joined_count: 10 }], rowCount: 1 }, // Increment count
        { rows: [{ id: 'conversation-123' }], rowCount: 1 }, // Lookup conv for promoted user
        { rows: [], rowCount: 1 }, // Re-add promoted user to conversation
        { rows: [{ id: 'conversation-123' }], rowCount: 1 }, // Lookup conv for leaving user
        { rows: [], rowCount: 1 },
        { rows: [{ id: 'sys-msg-left', created_at: new Date() }], rowCount: 1 },
        { rows: [], rowCount: 1 },
        { rows: [], rowCount: 1 },
      ]);

      const res = await service.leave('user-456', 'activity-123', leaveInput);
      expect(res.left).toBe(true);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'activity.left',
        expect.objectContaining({ joinedCount: 10 }),
      );
    });
  });

  describe('removeParticipant', () => {
    const removeInput = { reason: 'DISRUPTIVE' as const };

    function arrangeRemoveSuccess() {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [{ user_id: 'participant-789' }], rowCount: 1 },
        { rows: [{ joined_count: 4, status: 'PUBLISHED' }], rowCount: 1 },
        { rows: [{ id: 'conversation-123' }], rowCount: 1 },
        { rows: [], rowCount: 1 },
        { rows: [{ id: 'sys-msg-rem', created_at: new Date() }], rowCount: 1 },
        { rows: [], rowCount: 1 },
        { rows: [], rowCount: 1 },
      ]);
    }

    it('should allow host to remove participant', async () => {
      arrangeRemoveSuccess();
      const res = await service.removeParticipant(
        mockActivity.hostUserId,
        'activity-123',
        'participant-789',
        removeInput,
      );
      expect(res).toEqual({ removed: true, joinedCount: 4 });
    });

    it('should reject removal by non-host', async () => {
      setSqlResponses([{ rows: [mockActivity], rowCount: 1 }]);

      await expect(
        service.removeParticipant('other-user-456', 'activity-123', 'participant-789', removeInput),
      ).rejects.toMatchObject({
        code: ERROR_CODES.FORBIDDEN,
      });
    });

    it('should reject removal of non-participant', async () => {
      setSqlResponses([
        { rows: [mockActivity], rowCount: 1 },
        { rows: [], rowCount: 0 },
      ]);

      await expect(
        service.removeParticipant(mockActivity.hostUserId, 'activity-123', 'participant-789', removeInput),
      ).rejects.toMatchObject({
        code: ERROR_CODES.NOT_FOUND,
      });
    });

    it('should emit activity.participant_removed event', async () => {
      arrangeRemoveSuccess();
      await service.removeParticipant(
        mockActivity.hostUserId,
        'activity-123',
        'participant-789',
        removeInput,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'activity.participant_removed',
        expect.objectContaining({
          activityId: 'activity-123',
          userId: 'participant-789',
          joinedCount: 4,
          reason: 'DISRUPTIVE',
        }),
      );
    });
  });
});
