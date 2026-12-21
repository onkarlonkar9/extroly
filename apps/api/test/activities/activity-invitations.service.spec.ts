import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ERROR_CODES } from '@extroly/contracts';
import { ActivityInvitationsService } from '../../src/modules/activities/activity-invitations.service';
import { DatabaseService } from '../../src/infrastructure/database/database.service';

describe('ActivityInvitationsService', () => {
  let service: ActivityInvitationsService;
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

  let poolQueryMock: jest.Mock;
  let emitMock: jest.Mock;

  beforeEach(async () => {
    queuedResponses = [];
    jest.clearAllMocks();
    poolQueryMock = jest.fn();
    emitMock = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityInvitationsService,
        {
          provide: DatabaseService,
          useValue: {
            pool: {
              connect: jest.fn().mockResolvedValue(mockClient),
              query: poolQueryMock,
            },
          },
        },
        {
          provide: EventEmitter2,
          useValue: { emit: emitMock },
        },
      ],
    }).compile();

    service = module.get<ActivityInvitationsService>(ActivityInvitationsService);
  });

  it('rejects non-host attempting to invite members', async () => {
    queuedResponses = [
      {
        rows: [
          {
            id: 'act-1',
            host_user_id: 'host-1',
            title: 'Private Coffee',
            status: 'PUBLISHED',
            joined_count: 1,
            max_participants: 6,
            start_time: new Date(Date.now() + 86_400_000),
          },
        ],
        rowCount: 1,
      },
    ];

    await expect(
      service.addOrInviteMembers('other-user', 'act-1', {
        userIds: ['u-2'],
        mode: 'INVITE',
      }),
    ).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN });
  });

  it('invites eligible users and emits activity.invited event', async () => {
    queuedResponses = [
      {
        rows: [
          {
            id: 'act-1',
            host_user_id: 'host-1',
            title: 'Private Board Games',
            status: 'PUBLISHED',
            joined_count: 2,
            max_participants: 8,
            start_time: new Date(Date.now() + 86_400_000),
          },
        ],
        rowCount: 1,
      },
      { rows: [{ id: 'u-2' }], rowCount: 1 }, // eligible users
      { rows: [], rowCount: 1 }, // upsert invitation
    ];

    const result = await service.addOrInviteMembers('host-1', 'act-1', {
      userIds: ['u-2'],
      mode: 'INVITE',
      message: 'Come join us!',
    });

    expect(result.mode).toBe('INVITE');
    expect(result.affectedUserIds).toEqual(['u-2']);
    expect(emitMock).toHaveBeenCalledWith(
      'activity.invited',
      expect.objectContaining({
        activityId: 'act-1',
        inviteeUserId: 'u-2',
      }),
    );
  });

  it('creates configurable invite links for host', async () => {
    poolQueryMock
      .mockResolvedValueOnce({ rows: [{ host_user_id: 'host-1' }], rowCount: 1 })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'link-1',
            code: 'EXTABC12',
            targetActivityId: 'act-1',
            accessMode: 'APPROVAL_REQUIRED',
            maxUses: 10,
            usedCount: 0,
            expiresAt: null,
            revokedAt: null,
            createdAt: new Date('2026-12-20T10:00:00.000Z'),
          },
        ],
        rowCount: 1,
      });

    const link = await service.createInviteLink('host-1', 'act-1', {
      accessMode: 'APPROVAL_REQUIRED',
      maxUses: 10,
      expiresInHours: 168,
    });

    expect(link.code).toBe('EXTABC12');
    expect(link.accessMode).toBe('APPROVAL_REQUIRED');
    expect(link.shareUrl).toContain('EXTABC12');
  });
});
