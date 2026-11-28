import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { freshMigratedDatabase, insertUser } from './support/integration-db';
import { expectRejected, PG } from './support/pg-assert';

jest.setTimeout(30_000);

/** Batch 03-05 integrity rules (BACKEND_SCHEMA_API §4.4-4.9, §6, prompt 14 §11/§13). */
describe('Batch 03-05 constraints', () => {
  let pool: Pool;
  let client: PoolClient;

  beforeAll(async () => {
    ({ pool } = await freshMigratedDatabase());
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    client = await pool.connect();
    await client.query('BEGIN');
  });

  afterEach(async () => {
    await client.query('ROLLBACK');
    client.release();
  });

  async function insertReferenceRows(): Promise<{ categoryId: string; neighborhoodId: string }> {
    const category = await client.query<{ id: string }>(
      `INSERT INTO activity_categories (slug, name, icon_name, default_cover_key)
       VALUES ($1, 'Sports', 'sports_tennis', 'cover_sports') RETURNING id`,
      [`sports-${randomUUID().slice(0, 8)}`],
    );
    const neighborhood = await client.query<{ id: string }>(
      `INSERT INTO neighborhoods (name, slug, zone, centroid)
       VALUES ('Baner', $1, 'WEST', ST_SetSRID(ST_MakePoint(73.7868, 18.559), 4326)::geography)
       RETURNING id`,
      [`baner-${randomUUID().slice(0, 8)}`],
    );
    return {
      categoryId: category.rows[0]?.id ?? '',
      neighborhoodId: neighborhood.rows[0]?.id ?? '',
    };
  }

  const ACTIVITY_SQL = `
    INSERT INTO activities (host_user_id, category_id, neighborhood_id, title, description,
      start_time, end_time, venue_name, venue_address, venue_location, is_public_venue_confirmed,
      max_participants, joined_count, status, cancellation_reason, cancelled_at, cost_type,
      cost_amount_inr)
    VALUES ($1, $2, $3, 'Badminton Doubles', 'Friendly rotating doubles at Deccan courts.',
      $4, $5, 'Deccan Courts', 'Bhandarkar Road, Pune',
      ST_SetSRID(ST_MakePoint(73.8389, 18.5165), 4326)::geography, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING id`;

  interface ActivityOverrides {
    start?: Date;
    end?: Date;
    venueConfirmed?: boolean;
    max?: number;
    joined?: number;
    status?: string;
    cancellationReason?: string | null;
    cancelledAt?: Date | null;
    costType?: string;
    costAmount?: number | null;
  }

  async function activityParams(overrides: ActivityOverrides = {}): Promise<unknown[]> {
    const hostId = await insertUser(client);
    const { categoryId, neighborhoodId } = await insertReferenceRows();
    const start = overrides.start ?? new Date(Date.now() + 86_400_000);
    return [
      hostId,
      categoryId,
      neighborhoodId,
      start,
      overrides.end ?? new Date(start.getTime() + 7_200_000),
      overrides.venueConfirmed ?? true,
      overrides.max ?? 6,
      overrides.joined ?? 1,
      overrides.status ?? 'PUBLISHED',
      overrides.cancellationReason ?? null,
      overrides.cancelledAt ?? null,
      overrides.costType ?? 'FREE',
      overrides.costAmount ?? null,
    ];
  }

  async function insertActivity(overrides: ActivityOverrides = {}): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      ACTIVITY_SQL,
      await activityParams(overrides),
    );
    return rows[0]?.id ?? '';
  }

  describe('activities', () => {
    it('rejects joined_count above max_participants or below 1', async () => {
      await expectRejected(
        client,
        ACTIVITY_SQL,
        await activityParams({ max: 6, joined: 7 }),
        PG.CHECK,
        'ck_activities_joined_count',
      );
      await expectRejected(
        client,
        ACTIVITY_SQL,
        await activityParams({ joined: 0 }),
        PG.CHECK,
        'ck_activities_joined_count',
      );
    });

    it('rejects end_time at or before start_time', async () => {
      const start = new Date(Date.now() + 86_400_000);
      await expectRejected(
        client,
        ACTIVITY_SQL,
        await activityParams({ start, end: start }),
        PG.CHECK,
        'ck_activities_schedule',
      );
    });

    it('keeps capacity between 2 and 50', async () => {
      await insertActivity({ max: 50 });
      await expectRejected(
        client,
        ACTIVITY_SQL,
        await activityParams({ max: 51 }),
        PG.CHECK,
        'ck_activities_max_participants',
      );
    });

    it('requires a confirmed public venue before leaving DRAFT', async () => {
      await insertActivity({ status: 'DRAFT', venueConfirmed: false });
      await expectRejected(
        client,
        ACTIVITY_SQL,
        await activityParams({ venueConfirmed: false }),
        PG.CHECK,
        'ck_activities_public_venue_before_publish',
      );
    });

    it('requires a reason and timestamp on cancellation', async () => {
      await expectRejected(
        client,
        ACTIVITY_SQL,
        await activityParams({ status: 'CANCELLED' }),
        PG.CHECK,
        'ck_activities_cancelled_fields',
      );
      await insertActivity({
        status: 'CANCELLED',
        cancellationReason: 'WEATHER',
        cancelledAt: new Date(),
      });
    });

    it('forbids an INR amount on free plans', async () => {
      await insertActivity({ costType: 'SHARED_VENUE', costAmount: 220 });
      await expectRejected(
        client,
        ACTIVITY_SQL,
        await activityParams({ costAmount: 150 }),
        PG.CHECK,
        'ck_activities_free_has_no_amount',
      );
    });
  });

  describe('participants and join requests', () => {
    it('allows one participant row per user per activity', async () => {
      const activityId = await insertActivity();
      const userId = await insertUser(client);
      const sql = `INSERT INTO activity_participants (activity_id, user_id) VALUES ($1, $2)`;
      await client.query(sql, [activityId, userId]);
      await expectRejected(
        client,
        sql,
        [activityId, userId],
        PG.UNIQUE,
        'uq_activity_participants_activity_user',
      );
    });

    it('requires a removal reason when a host removes someone', async () => {
      const activityId = await insertActivity();
      await expectRejected(
        client,
        `INSERT INTO activity_participants (activity_id, user_id, status) VALUES ($1, $2, 'REMOVED')`,
        [activityId, await insertUser(client)],
        PG.CHECK,
        'ck_activity_participants_removed_has_reason',
      );
    });

    it('rejects a second PENDING request but keeps decided requests as history', async () => {
      const activityId = await insertActivity();
      const requester = await insertUser(client);
      const sql = `INSERT INTO activity_join_requests (activity_id, requester_user_id, status)
                   VALUES ($1, $2, $3)`;
      await client.query(sql, [activityId, requester, 'PENDING']);
      await expectRejected(
        client,
        sql,
        [activityId, requester, 'PENDING'],
        PG.UNIQUE,
        'uq_join_requests_pending',
      );

      await client.query(
        `UPDATE activity_join_requests SET status = 'DECLINED'
                          WHERE activity_id = $1 AND requester_user_id = $2`,
        [activityId, requester],
      );
      await client.query(sql, [activityId, requester, 'PENDING']);
    });

    it('cascades participants, requests, and the group chat when an activity is deleted', async () => {
      const activityId = await insertActivity();
      await client.query(
        `INSERT INTO activity_participants (activity_id, user_id) VALUES ($1, $2)`,
        [activityId, await insertUser(client)],
      );
      await client.query(
        `INSERT INTO conversations (type, activity_id) VALUES ('ACTIVITY_GROUP', $1)`,
        [activityId],
      );
      await client.query('DELETE FROM activities WHERE id = $1', [activityId]);

      const { rows } = await client.query<{ left: string }>(
        `SELECT (SELECT COUNT(*) FROM activity_participants WHERE activity_id = $1)
              + (SELECT COUNT(*) FROM conversations WHERE activity_id = $1) AS left`,
        [activityId],
      );
      expect(rows[0]?.left).toBe('0');
    });
  });

  describe('connections', () => {
    it('stores friendships as ordered pairs only', async () => {
      const [low, high] = [await insertUser(client), await insertUser(client)].sort();
      const sql = 'INSERT INTO user_connections (user_a_id, user_b_id) VALUES ($1, $2)';
      await expectRejected(client, sql, [high, low], PG.CHECK, 'ck_user_connections_ordered');
      await expectRejected(client, sql, [low, low], PG.CHECK, 'ck_user_connections_ordered');
      await client.query(sql, [low, high]);
    });

    it('blocks mirror pending requests and requests without shared context', async () => {
      const activityId = await insertActivity();
      const [a, b] = [await insertUser(client), await insertUser(client)];
      const sql = `INSERT INTO connection_requests (requester_id, recipient_id, source_activity_id)
                   VALUES ($1, $2, $3)`;
      await client.query(sql, [a, b, activityId]);
      await expectRejected(
        client,
        sql,
        [b, a, activityId],
        PG.UNIQUE,
        'uq_connection_requests_pending_pair',
      );
      await expectRejected(
        client,
        sql,
        [a, a, activityId],
        PG.CHECK,
        'ck_connection_requests_not_self',
      );
      await expectRejected(
        client,
        sql,
        [b, await insertUser(client), null],
        PG.CHECK,
        'ck_connection_requests_shared_context',
      );
    });
  });

  describe('messaging', () => {
    it('ties each conversation to exactly one activity or one direct pair', async () => {
      const activityId = await insertActivity();
      const sql = `INSERT INTO conversations (type, activity_id, direct_pair_key) VALUES ($1, $2, $3)`;
      const [low, high] = [randomUUID(), randomUUID()].sort();
      const pair = `${low}:${high}`;

      await expectRejected(
        client,
        sql,
        ['DIRECT', activityId, pair],
        PG.CHECK,
        'ck_conversations_exclusive_owner',
      );
      await expectRejected(
        client,
        sql,
        ['ACTIVITY_GROUP', null, null],
        PG.CHECK,
        'ck_conversations_exclusive_owner',
      );
      await expectRejected(
        client,
        sql,
        ['DIRECT', null, `${high}:${low}`],
        PG.CHECK,
        'ck_conversations_direct_pair_key',
      );

      await client.query(sql, ['ACTIVITY_GROUP', activityId, null]);
      await expectRejected(
        client,
        sql,
        ['ACTIVITY_GROUP', activityId, null],
        PG.UNIQUE,
        'uq_conversations_activity',
      );
      await client.query(sql, ['DIRECT', null, pair]);
      await expectRejected(
        client,
        sql,
        ['DIRECT', null, pair],
        PG.UNIQUE,
        'uq_conversations_direct_pair',
      );
    });

    it('deduplicates retried messages by (conversation, sender, client_message_id)', async () => {
      const activityId = await insertActivity();
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO conversations (type, activity_id) VALUES ('ACTIVITY_GROUP', $1) RETURNING id`,
        [activityId],
      );
      const conversationId = rows[0]?.id;
      const sender = await insertUser(client);
      const clientMessageId = randomUUID();
      const sql = `INSERT INTO messages (conversation_id, sender_id, body, client_message_id)
                   VALUES ($1, $2, $3, $4)`;

      await client.query(sql, [conversationId, sender, 'See you at court 3!', clientMessageId]);
      await expectRejected(
        client,
        sql,
        [conversationId, sender, 'See you at court 3!', clientMessageId],
        PG.UNIQUE,
        'uq_messages_client_message',
      );
      // Messages without a client id (system events) are never deduplicated.
      await client.query(sql, [conversationId, sender, 'Second message', null]);
      await client.query(sql, [conversationId, sender, 'Third message', null]);
    });

    it('requires SYSTEM messages to name their event and rejects blank bodies', async () => {
      const activityId = await insertActivity();
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO conversations (type, activity_id) VALUES ('ACTIVITY_GROUP', $1) RETURNING id`,
        [activityId],
      );
      const sql = `INSERT INTO messages (conversation_id, kind, system_event_type, body)
                   VALUES ($1, $2, $3, $4)`;
      await expectRejected(
        client,
        sql,
        [rows[0]?.id, 'SYSTEM', null, 'Priya joined'],
        PG.CHECK,
        'ck_messages_system_event_matches_kind',
      );
      await expectRejected(
        client,
        sql,
        [rows[0]?.id, 'TEXT', null, '   '],
        PG.CHECK,
        'ck_messages_body',
      );
      await client.query(sql, [rows[0]?.id, 'SYSTEM', 'JOINED', 'Priya joined']);
    });
  });

  describe('safety and audit', () => {
    it('rejects self-blocks', async () => {
      const userId = await insertUser(client);
      await expectRejected(
        client,
        'INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $1)',
        [userId],
        PG.CHECK,
        'ck_user_blocks_not_self',
      );
    });

    it('allows one report per reporter per target', async () => {
      const [reporter, target] = [await insertUser(client), await insertUser(client)];
      const sql = `INSERT INTO reports (reporter_user_id, target_type, target_id, reason)
                   VALUES ($1, 'USER', $2, 'HARASSMENT_FLIRTING')`;
      await client.query(sql, [reporter, target]);
      await expectRejected(
        client,
        sql,
        [reporter, target],
        PG.UNIQUE,
        'uq_reports_reporter_target',
      );
      await client.query(sql, [await insertUser(client), target]);
    });

    it('keeps the evidence snapshot immutable while status can change', async () => {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO reports (reporter_user_id, target_type, target_id, reason, evidence_snapshot)
         VALUES ($1, 'ACTIVITY', $2, 'FAKE_SCAM', '{"title": "Original title"}') RETURNING id`,
        [await insertUser(client), randomUUID()],
      );
      const id = rows[0]?.id;
      await client.query(`UPDATE reports SET status = 'UNDER_REVIEW' WHERE id = $1`, [id]);
      await expectRejected(
        client,
        `UPDATE reports SET evidence_snapshot = '{"title": "Edited"}' WHERE id = $1`,
        [id],
        PG.INTEGRITY,
      );
    });

    it('keeps moderation_actions append-only but lets FK cleanup null the moderator', async () => {
      const moderator = await insertUser(client, { role: 'MODERATOR' });
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO moderation_actions (actor_moderator_id, target_type, target_id, action_type, reason)
         VALUES ($1, 'USER', $2, 'WARNING', 'Spam in activity chat') RETURNING id`,
        [moderator, randomUUID()],
      );
      const id = rows[0]?.id;

      await expectRejected(
        client,
        `UPDATE moderation_actions SET reason = 'Edited' WHERE id = $1`,
        [id],
        PG.INTEGRITY,
      );
      await expectRejected(
        client,
        'DELETE FROM moderation_actions WHERE id = $1',
        [id],
        PG.INTEGRITY,
      );

      await client.query('DELETE FROM users WHERE id = $1', [moderator]);
      const after = await client.query<{ actor: string | null }>(
        'SELECT actor_moderator_id AS actor FROM moderation_actions WHERE id = $1',
        [id],
      );
      expect(after.rows[0]?.actor).toBeNull();
    });

    it('keeps admin_audit_logs append-only and protects the admin reference', async () => {
      const admin = await insertUser(client, { role: 'ADMIN' });
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO admin_audit_logs (admin_user_id, action, resource_type)
         VALUES ($1, 'USER_DETAIL_VIEWED', 'USER') RETURNING id`,
        [admin],
      );
      await expectRejected(
        client,
        `UPDATE admin_audit_logs SET action = 'X' WHERE id = $1`,
        [rows[0]?.id],
        PG.INTEGRITY,
      );
      await expectRejected(client, 'DELETE FROM users WHERE id = $1', [admin], PG.RESTRICT);
    });

    it('accepts only the documented notification categories and IST quiet-hour defaults', async () => {
      const userId = await insertUser(client);
      await client.query('INSERT INTO notification_preferences (user_id) VALUES ($1)', [userId]);
      const prefs = await client.query<{ start: string; end: string }>(
        `SELECT quiet_start_ist::text AS start, quiet_end_ist::text AS end
         FROM notification_preferences WHERE user_id = $1`,
        [userId],
      );
      expect(prefs.rows[0]).toEqual({ start: '23:00:00', end: '07:00:00' });

      await expectRejected(
        client,
        `INSERT INTO notifications (recipient_user_id, category, type, title, body)
         VALUES ($1, 'PROMOTIONS', 'X', 'T', 'B')`,
        [userId],
        PG.CHECK,
        'ck_notifications_category',
      );
    });
  });
});
