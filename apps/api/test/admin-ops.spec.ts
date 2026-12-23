import { Reflector } from '@nestjs/core';
import { Roles } from '../src/common/decorators/roles.decorator';
import type { DatabaseService } from '../src/infrastructure/database/database.service';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import { AdminOpsController } from '../src/modules/admin/admin-ops.controller';
import { AdminOpsService, escapeCsvCell } from '../src/modules/admin/admin-ops.service';

describe('AdminOpsController & AdminOpsService', () => {
  it('enforces @Roles metadata at controller and strict admin endpoints', () => {
    const reflector = new Reflector();
    expect(reflector.get(Roles, AdminOpsController)).toEqual(['ADMIN', 'MODERATOR']);
    expect(reflector.get(Roles, AdminOpsController.prototype.exportUsersCsv)).toEqual(['ADMIN']);
    expect(reflector.get(Roles, AdminOpsController.prototype.bulkRefundSafetyIncident)).toEqual([
      'ADMIN',
    ]);
    expect(reflector.get(Roles, AdminOpsController.prototype.settlePayout)).toEqual(['ADMIN']);
    expect(reflector.get(Roles, AdminOpsController.prototype.updateSupportTicket)).toEqual([
      'ADMIN',
    ]);
  });

  it('escapes formula prefixes and embedded quotes in CSV export cells', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
    expect(escapeCsvCell('Pune, East')).toBe('"Pune, East"');
    expect(escapeCsvCell(null)).toBe('""');
  });

  it('adds case notes and records immutable admin audit logs inside a transaction', async () => {
    const queries: string[] = [];
    const mockClient = {
      query: async (sql: string) => {
        queries.push(sql.trim().split('\n')[0] ?? '');
        if (sql.includes('FROM reports WHERE id')) {
          return { rows: [{ id: 'rpt-1' }] };
        }
        if (sql.includes('INSERT INTO moderation_case_notes')) {
          return {
            rows: [
              {
                id: 'note-1',
                reportId: 'rpt-1',
                authorModeratorId: 'mod-1',
                note: 'Contacted host regarding public venue rule.',
                createdAt: '2026-12-12T10:00:00.000Z',
              },
            ],
          };
        }
        if (sql.includes('FROM user_profiles WHERE user_id')) {
          return { rows: [{ displayName: 'Moderator Meera' }] };
        }
        return { rows: [] };
      },
      release: () => undefined,
    };
    const db = {
      pool: {
        connect: async () => mockClient,
        query: async () => ({ rows: [] }),
      },
    } as unknown as DatabaseService;
    const bookings = {
      requestSafetyRefund: async () => ({ refundAmountInr: 524, status: 'REFUNDED' }),
    } as unknown as BookingsService;

    const svc = new AdminOpsService(db, bookings);
    const created = await svc.addReportNote(
      'mod-1',
      'rpt-1',
      'Contacted host regarding public venue rule.',
    );
    expect(created.id).toBe('note-1');
    expect(created.authorName).toBe('Moderator Meera');
    expect(queries.some((q) => q.includes('INSERT INTO admin_audit_logs'))).toBe(true);
  });

  it('executes emergency bulk refund on confirmed bookings and settles host payouts', async () => {
    const mockClient = {
      query: async (sql: string) => {
        if (sql.includes('FROM reports WHERE id')) {
          return {
            rows: [
              {
                id: 'rpt-p0',
                target_type: 'ACTIVITY',
                target_id: 'act-1',
                status: 'SUBMITTED',
              },
            ],
          };
        }
        if (sql.includes('experience_bookings')) {
          return {
            rows: [
              { id: 'bk-1', user_id: 'usr-1', refund_amount_inr: 524 },
              { id: 'bk-2', user_id: 'usr-2', refund_amount_inr: 524 },
            ],
          };
        }
        if (sql.includes('host_payouts hp')) {
          return {
            rows: [
              { id: 'pay-1', status: 'PENDING', net_amount_inr: 1900, method: 'UPI', is_verified: true },
            ],
          };
        }
        if (sql.includes('UPDATE host_payouts')) {
          return { rows: [{ settled_at: '2026-12-12T11:00:00.000Z' }] };
        }
        return { rows: [] };
      },
      release: () => undefined,
    };
    const db = {
      pool: {
        connect: async () => mockClient,
        query: async () => ({ rows: [] }),
      },
    } as unknown as DatabaseService;
    const bookings = {
      requestSafetyRefund: async () => ({ refundAmountInr: 524, status: 'REFUNDED' }),
    } as unknown as BookingsService;

    const svc = new AdminOpsService(db, bookings);
    const refundRes = await svc.bulkRefundSafetyIncident('admin-1', 'rpt-p0', {
      reason: 'Private venue violation confirmed.',
    });
    expect(refundRes.refundProcessedCount).toBe(2);
    expect(refundRes.refundAmountInr).toBe(1048);

    const settleRes = await svc.settlePayout('admin-1', 'pay-1', 'UTR202612120001');
    expect(settleRes.status).toBe('SETTLED');
    expect(settleRes.referenceUtr).toBe('UTR202612120001');
  });
});
