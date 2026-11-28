import type { Pool, PoolClient } from 'pg';
import { hashPassword } from '../../../common/auth/password-hasher';
import { loadMigrations } from '../migrator';
import {
  ACTIVITIES,
  CATEGORIES,
  COMMUNITIES,
  CONNECTIONS,
  DIRECT_CONVERSATIONS,
  FEEDBACK,
  INTERESTS,
  MESSAGES,
  NEIGHBORHOODS,
  NOTIFICATIONS,
  PENDING_CONNECTION_REQUESTS,
  REPORTS,
  SAVED,
  SEED_PASSWORD,
  USERS,
  type SeedActivity,
  type SeedUserKey,
} from './pune-seed-data';
import { addMinutes, directPairKey, istTime, orderedPair, seedId } from './seed-helpers';
import { GeoPoint, type SeedRow, upsertRows } from './sql-upsert';

/** Every table the seed writes to; checked before anything is inserted. */
export const SEEDED_TABLES = [
  'neighborhoods',
  'activity_categories',
  'interests',
  'users',
  'user_profiles',
  'user_interests',
  'notification_preferences',
  'communities',
  'community_members',
  'activities',
  'activity_participants',
  'activity_join_requests',
  'activity_feedback',
  'saved_activities',
  'connection_requests',
  'user_connections',
  'conversations',
  'conversation_members',
  'messages',
  'notifications',
  'reports',
  'moderation_actions',
  'admin_audit_logs',
] as const;

export class SeedPreconditionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeedPreconditionError';
  }
}

export interface SeedOptions {
  /** Reference time for relative schedules; tests pin it. */
  now?: Date;
  nodeEnv?: string;
}

export interface SeedSummary {
  counts: Record<(typeof SEEDED_TABLES)[number], number>;
}

/** Deterministic IDs of seed records, exported so tests and tools can find them. */
export const seedIds = {
  neighborhood: (key: string) => seedId(`neighborhood:${key}`),
  category: (key: string) => seedId(`category:${key}`),
  interest: (key: string) => seedId(`interest:${key}`),
  user: (key: SeedUserKey) => seedId(`user:${key}`),
  community: (key: string) => seedId(`community:${key}`),
  activity: (key: string) => seedId(`activity:${key}`),
  conversation: (key: string) => seedId(`conversation:${key}`),
  message: (key: string) => seedId(`message:${key}`),
  report: (key: string) => seedId(`report:${key}`),
};

/** Fail with an actionable message if migrations 0001..latest have not all been applied. */
async function assertSchemaReady(client: PoolClient): Promise<void> {
  const expected = (await loadMigrations()).map((migration) => migration.name);
  const hasTable = await client.query<{ exists: boolean }>(
    `SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists`,
  );
  const applied = hasTable.rows[0]?.exists
    ? (await client.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map(
        (row) => row.name,
      )
    : [];
  const pending = expected.filter((name) => !applied.includes(name));

  const missingTables: string[] = [];
  for (const table of SEEDED_TABLES) {
    const result = await client.query<{ exists: boolean }>(
      'SELECT to_regclass($1) IS NOT NULL AS exists',
      [`public.${table}`],
    );
    if (!result.rows[0]?.exists) {
      missingTables.push(table);
    }
  }

  if (pending.length > 0 || missingTables.length > 0) {
    throw new SeedPreconditionError(
      'The database is not fully migrated, so nothing was seeded. Run `npm run db:migrate` first.\n' +
        (pending.length > 0 ? `  Pending migrations: ${pending.join(', ')}\n` : '') +
        (missingTables.length > 0 ? `  Missing tables: ${missingTables.join(', ')}` : ''),
    );
  }
}

interface ActivityTimes {
  start: Date;
  end: Date;
  completedAt: Date | null;
  cancelledAt: Date | null;
  archivedAt: Date | null;
}

function timesFor(activity: SeedActivity, now: Date): ActivityTimes {
  const { dayOffset, hour, minute = 0, durationMin } = activity.schedule;
  const start = istTime(now, dayOffset, hour, minute);
  const end = addMinutes(start, durationMin);
  const completedAt = activity.status === 'COMPLETED' ? end : null;
  const cancelledAt = activity.cancellation
    ? addMinutes(now, -activity.cancellation.hoursAgo * 60)
    : null;
  // Chat wraps up 7 days after completion, 24 hours after cancellation (§7.2).
  const archivedAt = completedAt
    ? addMinutes(completedAt, 7 * 24 * 60)
    : cancelledAt
      ? addMinutes(cancelledAt, 24 * 60)
      : null;
  return { start, end, completedAt, cancelledAt, archivedAt };
}

/** Catch fixture mistakes before they turn into confusing constraint errors. */
function assertFixtureConsistency(): void {
  for (const activity of ACTIVITIES) {
    const joined = 1 + activity.participants.length;
    const problems: string[] = [];
    if (activity.participants.includes(activity.host)) problems.push('host listed as participant');
    if (new Set(activity.participants).size !== activity.participants.length)
      problems.push('duplicate participant');
    if (activity.status === 'DRAFT' && joined !== 1) problems.push('drafts have no participants');
    if (joined > activity.maxParticipants) problems.push('more participants than spots');
    const isOpenForJoins = activity.status === 'PUBLISHED' || activity.status === 'FULL';
    if (isOpenForJoins && (activity.status === 'FULL') !== (joined === activity.maxParticipants)) {
      problems.push(`status ${activity.status} with ${joined}/${activity.maxParticipants} spots`);
    }
    for (const request of activity.joinRequests ?? []) {
      const isParticipant = activity.participants.includes(request.user);
      if (request.status === 'APPROVED' && !isParticipant)
        problems.push(`${request.user} approved but not confirmed`);
      if (request.status !== 'APPROVED' && isParticipant)
        problems.push(`${request.user} confirmed but request ${request.status}`);
    }
    if (problems.length > 0) {
      throw new Error(`Seed fixture "${activity.key}" is inconsistent: ${problems.join('; ')}`);
    }
  }
}

interface ParticipantSeed {
  activity: SeedActivity;
  user: SeedUserKey;
  role: 'HOST' | 'PARTICIPANT';
  joinedAt: Date;
}

function participantsOf(activity: SeedActivity, times: ActivityTimes): ParticipantSeed[] {
  if (activity.status === 'DRAFT') {
    return [];
  }
  const hostJoined = addMinutes(times.start, -10 * 24 * 60);
  return [
    { activity, user: activity.host, role: 'HOST', joinedAt: hostJoined },
    ...activity.participants.map((user, index) => ({
      activity,
      user,
      role: 'PARTICIPANT' as const,
      joinedAt: addMinutes(hostJoined, (index + 1) * 180),
    })),
  ];
}

function conversationStatus(activity: SeedActivity, times: ActivityTimes, now: Date): string {
  if (activity.status === 'CANCELLED') return 'READ_ONLY';
  if (times.archivedAt && times.archivedAt <= now) return 'READ_ONLY';
  return 'ACTIVE';
}

/**
 * Upsert the synthetic Pune dataset. Deterministic IDs make it idempotent: a second run
 * updates the same rows (refreshing relative dates) and inserts nothing new.
 */
export async function seedDatabase(pool: Pool, options: SeedOptions = {}): Promise<SeedSummary> {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  if (nodeEnv === 'production') {
    throw new SeedPreconditionError('Refusing to seed synthetic data with NODE_ENV=production.');
  }
  assertFixtureConsistency();

  const now = options.now ?? new Date();
  const client = await pool.connect();
  try {
    await assertSchemaReady(client);
    const passwordHashes = await Promise.all(USERS.map(() => hashPassword(SEED_PASSWORD)));

    await client.query('BEGIN');
    await seedReference(client);
    await seedPeople(client, passwordHashes, now);
    await seedCommunities(client, now);
    await seedActivities(client, now);
    await seedSocial(client, now);
    await seedSafety(client, now);
    await client.query('COMMIT');

    const counts = {} as SeedSummary['counts'];
    for (const table of SEEDED_TABLES) {
      const result = await client.query<{ count: string }>(
        `SELECT COUNT(*) AS count FROM "${table}"`,
      );
      counts[table] = Number(result.rows[0]?.count ?? 0);
    }
    return { counts };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function seedReference(client: PoolClient): Promise<void> {
  await upsertRows(
    client,
    'neighborhoods',
    NEIGHBORHOODS.map((n, index) => ({
      id: seedIds.neighborhood(n.key),
      city_code: 'pune',
      name: n.name,
      slug: n.key,
      zone: n.zone,
      centroid: new GeoPoint(n.lat, n.lng),
      sort_order: (index + 1) * 10,
    })),
    { conflict: ['id'] },
  );
  await upsertRows(
    client,
    'activity_categories',
    CATEGORIES.map((c, index) => ({
      id: seedIds.category(c.key),
      slug: c.key,
      name: c.name,
      icon_name: c.iconName,
      color_token: c.colorToken,
      default_cover_key: c.coverKey,
      sort_order: (index + 1) * 10,
    })),
    { conflict: ['id'] },
  );
  await upsertRows(
    client,
    'interests',
    INTERESTS.map((i, index) => ({
      id: seedIds.interest(i.key),
      slug: i.key,
      name: i.name,
      icon_name: i.iconName,
      level: 1,
      activity_category_id: seedIds.category(i.categoryKey),
      sort_order: (index + 1) * 10,
    })),
    { conflict: ['id'] },
  );
}

function profileCounters(user: SeedUserKey, now: Date) {
  let lifetimeJoins = 0;
  let hostedCompleted = 0;
  let attended = 0;
  for (const activity of ACTIVITIES) {
    if (activity.participants.includes(user)) lifetimeJoins += 1;
    if (activity.status !== 'COMPLETED' || timesFor(activity, now).end > now) continue;
    if (activity.host === user) hostedCompleted += 1;
    const tookPart = activity.host === user || activity.participants.includes(user);
    if (tookPart && !(activity.noShows ?? []).includes(user)) attended += 1;
  }
  return { lifetimeJoins, hostedCompleted, attended };
}

async function seedPeople(client: PoolClient, passwordHashes: string[], now: Date): Promise<void> {
  const accountCreated = addMinutes(now, -60 * 24 * 60);
  await upsertRows(
    client,
    'users',
    USERS.map((u, index) => ({
      id: seedIds.user(u.key),
      email: u.email,
      password_hash: passwordHashes[index] ?? '',
      dob_date: u.dob,
      role: u.role,
      status: 'ACTIVE',
      email_verified_at: accountCreated,
      tos_accepted_at: accountCreated,
      privacy_accepted_at: accountCreated,
      created_at: accountCreated,
    })),
    // Re-runs keep the existing hash so a dev who changed a seed password is not reset.
    { conflict: ['id'], preserve: ['password_hash'] },
  );
  await upsertRows(
    client,
    'user_profiles',
    USERS.map((u) => {
      const counters = profileCounters(u.key, now);
      return {
        user_id: seedIds.user(u.key),
        display_name: u.displayName,
        bio: u.bio,
        neighborhood_id: seedIds.neighborhood(u.neighborhoodKey),
        discovery_radius_km: u.radiusKm,
        comfort_tags: u.comfortTags,
        lifetime_joins_count: counters.lifetimeJoins,
        hosted_completed_count: counters.hostedCompleted,
        attended_count: counters.attended,
        onboarding_completed_at: accountCreated,
      };
    }),
    { conflict: ['user_id'] },
  );
  await upsertRows(
    client,
    'user_interests',
    USERS.flatMap((u) =>
      u.interests.map((interest) => ({
        user_id: seedIds.user(u.key),
        interest_id: seedIds.interest(interest),
      })),
    ),
    { conflict: ['user_id', 'interest_id'], onConflict: 'nothing' },
  );
  // Defaults only; never overwrite preferences a developer changed in the app.
  await upsertRows(
    client,
    'notification_preferences',
    USERS.map((u) => ({ user_id: seedIds.user(u.key) })),
    { conflict: ['user_id'], onConflict: 'nothing' },
  );
}

async function seedCommunities(client: PoolClient, now: Date): Promise<void> {
  const created = addMinutes(now, -45 * 24 * 60);
  const admin = seedIds.user('circles');
  await upsertRows(
    client,
    'communities',
    COMMUNITIES.map((c) => ({
      id: seedIds.community(c.key),
      slug: c.key,
      name: c.name,
      description: c.description,
      rules_text: c.rules,
      category_id: seedIds.category(c.categoryKey),
      neighborhood_id: c.neighborhoodKey ? seedIds.neighborhood(c.neighborhoodKey) : null,
      creator_user_id: admin,
      join_policy: 'OPEN',
      is_seed_curated: true,
      member_count: c.members.length + 1,
      status: 'ACTIVE',
      created_at: created,
    })),
    { conflict: ['id'] },
  );
  await upsertRows(
    client,
    'community_members',
    COMMUNITIES.flatMap((c) => [
      { community_id: seedIds.community(c.key), user_id: admin, role: 'ADMIN', joined_at: created },
      ...c.members.map((m, index) => ({
        community_id: seedIds.community(c.key),
        user_id: seedIds.user(m.user),
        role: m.role,
        joined_at: addMinutes(created, (index + 1) * 24 * 60),
      })),
    ]),
    { conflict: ['community_id', 'user_id'] },
  );
}

async function seedActivities(client: PoolClient, now: Date): Promise<void> {
  const activityRows: SeedRow[] = [];
  const participantRows: SeedRow[] = [];
  const conversationRows: SeedRow[] = [];
  const memberRows: SeedRow[] = [];
  const requestRows: SeedRow[] = [];

  for (const activity of ACTIVITIES) {
    const times = timesFor(activity, now);
    const activityId = seedIds.activity(activity.key);
    const participants = participantsOf(activity, times);
    const isDraft = activity.status === 'DRAFT';

    activityRows.push({
      id: activityId,
      host_user_id: seedIds.user(activity.host),
      category_id: seedIds.category(activity.categoryKey),
      community_id: activity.communityKey ? seedIds.community(activity.communityKey) : null,
      neighborhood_id: seedIds.neighborhood(activity.neighborhoodKey),
      title: activity.title,
      description: activity.description,
      guidelines: activity.guidelines ?? null,
      join_rule: activity.joinRule,
      skill_level: activity.skillLevel,
      cost_type: activity.costType,
      cost_amount_inr: activity.costAmountInr ?? null,
      cost_note: activity.costNote ?? null,
      vibe_tags: activity.vibeTags,
      start_time: times.start,
      end_time: times.end,
      venue_name: activity.venue.name,
      venue_address: activity.venue.address,
      venue_location: new GeoPoint(activity.venue.lat, activity.venue.lng),
      meeting_point_instructions: activity.meetingPoint,
      is_public_venue_confirmed: !isDraft,
      max_participants: activity.maxParticipants,
      joined_count: isDraft ? 1 : participants.length,
      status: activity.status,
      cancellation_reason: activity.cancellation?.reason ?? null,
      cancellation_note: activity.cancellation?.note ?? null,
      reminder_24h_sent_at: times.completedAt ? addMinutes(times.start, -24 * 60) : null,
      reminder_2h_sent_at: times.completedAt ? addMinutes(times.start, -120) : null,
      feedback_prompt_sent_at: times.completedAt ? addMinutes(times.end, 120) : null,
      completed_at: times.completedAt,
      cancelled_at: times.cancelledAt,
      archived_at: times.archivedAt,
      created_at: addMinutes(times.start, -12 * 24 * 60),
    });

    for (const p of participants) {
      const attendance = times.completedAt
        ? (activity.noShows ?? []).includes(p.user)
          ? 'NO_SHOW'
          : 'ATTENDED'
        : 'UNKNOWN';
      participantRows.push({
        id: seedId(`participant:${activity.key}:${p.user}`),
        activity_id: activityId,
        user_id: seedIds.user(p.user),
        role: p.role,
        status: 'CONFIRMED',
        attendance_status: attendance,
        joined_at: p.joinedAt,
      });
    }

    if (!isDraft) {
      const conversationId = seedIds.conversation(activity.key);
      conversationRows.push({
        id: conversationId,
        type: 'ACTIVITY_GROUP',
        activity_id: activityId,
        direct_pair_key: null,
        status: conversationStatus(activity, times, now),
        created_at: participants[0]?.joinedAt ?? now,
      });
      for (const p of participants) {
        memberRows.push({
          conversation_id: conversationId,
          user_id: seedIds.user(p.user),
          role: p.role === 'HOST' ? 'HOST' : 'MEMBER',
          membership_status: 'ACTIVE',
          joined_at: p.joinedAt,
        });
      }
    }

    for (const [index, request] of (activity.joinRequests ?? []).entries()) {
      const createdAt = addMinutes(times.start, -9 * 24 * 60 + index * 60);
      const decided = request.status !== 'PENDING';
      requestRows.push({
        id: seedId(`join-request:${activity.key}:${request.user}`),
        activity_id: activityId,
        requester_user_id: seedIds.user(request.user),
        intro_note: request.note ?? null,
        status: request.status,
        reviewed_by_user_id: ['APPROVED', 'DECLINED'].includes(request.status)
          ? seedIds.user(activity.host)
          : null,
        reviewed_at: decided ? addMinutes(createdAt, 90) : null,
        created_at: createdAt,
      });
    }
  }

  await upsertRows(client, 'activities', activityRows, { conflict: ['id'] });
  await upsertRows(client, 'activity_participants', participantRows, { conflict: ['id'] });
  await upsertRows(client, 'activity_join_requests', requestRows, { conflict: ['id'] });
  await upsertRows(client, 'conversations', conversationRows, { conflict: ['id'] });
  await upsertRows(client, 'conversation_members', memberRows, {
    conflict: ['conversation_id', 'user_id'],
  });

  await upsertRows(
    client,
    'activity_feedback',
    FEEDBACK.map((f) => ({
      id: seedId(`feedback:${f.activityKey}:${f.user}`),
      activity_id: seedIds.activity(f.activityKey),
      user_id: seedIds.user(f.user),
      did_happen: f.didHappen,
      matched_description: f.matched,
      group_welcoming: f.welcoming,
      private_comment: f.comment ?? null,
    })),
    { conflict: ['id'] },
  );
  await upsertRows(
    client,
    'saved_activities',
    SAVED.map((s, index) => ({
      user_id: seedIds.user(s.user),
      activity_id: seedIds.activity(s.activityKey),
      created_at: addMinutes(now, -(index + 1) * 60),
    })),
    { conflict: ['user_id', 'activity_id'] },
  );
}

async function seedSocial(client: PoolClient, now: Date): Promise<void> {
  await upsertRows(
    client,
    'user_connections',
    CONNECTIONS.map((c, index) => {
      const [userA, userB] = orderedPair(seedIds.user(c.a), seedIds.user(c.b));
      return {
        user_a_id: userA,
        user_b_id: userB,
        source_activity_id: seedIds.activity(c.activityKey),
        connected_at: addMinutes(now, -(index + 2) * 24 * 60),
      };
    }),
    { conflict: ['user_a_id', 'user_b_id'] },
  );
  await upsertRows(
    client,
    'connection_requests',
    PENDING_CONNECTION_REQUESTS.map((r, index) => ({
      id: seedId(`connection-request:${r.from}:${r.to}`),
      requester_id: seedIds.user(r.from),
      recipient_id: seedIds.user(r.to),
      source_activity_id: seedIds.activity(r.activityKey),
      intro_note: r.note ?? null,
      status: 'PENDING',
      created_at: addMinutes(now, -(index + 1) * 120),
    })),
    { conflict: ['id'] },
  );

  // Direct conversations exist only between connected members (§11.6).
  const directRows: SeedRow[] = [];
  const directMembers: SeedRow[] = [];
  for (const dm of DIRECT_CONVERSATIONS) {
    const key = `dm:${dm.a}:${dm.b}`;
    const conversationId = seedIds.conversation(key);
    directRows.push({
      id: conversationId,
      type: 'DIRECT',
      activity_id: null,
      direct_pair_key: directPairKey(seedIds.user(dm.a), seedIds.user(dm.b)),
      status: 'ACTIVE',
      created_at: addMinutes(now, -3 * 24 * 60),
    });
    for (const user of [dm.a, dm.b]) {
      directMembers.push({
        conversation_id: conversationId,
        user_id: seedIds.user(user),
        role: 'MEMBER',
        membership_status: 'ACTIVE',
        joined_at: addMinutes(now, -3 * 24 * 60),
      });
    }
  }
  await upsertRows(client, 'conversations', directRows, { conflict: ['id'] });
  await upsertRows(client, 'conversation_members', directMembers, {
    conflict: ['conversation_id', 'user_id'],
  });

  await upsertRows(
    client,
    'messages',
    MESSAGES.map((m) => ({
      id: seedIds.message(m.key),
      conversation_id: seedIds.conversation(m.conversation),
      sender_id: m.sender ? seedIds.user(m.sender) : null,
      kind: m.systemEvent ? 'SYSTEM' : 'TEXT',
      system_event_type: m.systemEvent ?? null,
      body: m.body,
      client_message_id: m.sender ? seedId(`client-message:${m.key}`) : null,
      created_at: addMinutes(now, -m.minutesAgo),
    })),
    { conflict: ['id'] },
  );

  // Denormalized inbox fields and unread badges, derived from the messages just written.
  // Scoped to seeded conversations so chats created through the app are never touched.
  const seededConversations = [
    ...ACTIVITIES.filter((a) => a.status !== 'DRAFT').map((a) => seedIds.conversation(a.key)),
    ...DIRECT_CONVERSATIONS.map((dm) => seedIds.conversation(`dm:${dm.a}:${dm.b}`)),
  ];
  await client.query(
    `UPDATE conversations c SET
       last_message_id = latest.id,
       last_message_at = latest.created_at,
       last_message_preview = LEFT(latest.body, 120)
     FROM (
       SELECT DISTINCT ON (conversation_id) conversation_id, id, created_at, body
       FROM messages WHERE deleted_at IS NULL AND conversation_id = ANY($1::uuid[])
       ORDER BY conversation_id, created_at DESC, id DESC
     ) latest
     WHERE latest.conversation_id = c.id`,
    [seededConversations],
  );
  await client.query(
    `UPDATE conversation_members cm SET unread_count = (
       SELECT COUNT(*) FROM messages m
       WHERE m.conversation_id = cm.conversation_id
         AND m.deleted_at IS NULL
         AND m.sender_id IS DISTINCT FROM cm.user_id
         AND m.created_at > cm.joined_at
     )
     WHERE cm.conversation_id = ANY($1::uuid[])`,
    [seededConversations],
  );
}

async function seedSafety(client: PoolClient, now: Date): Promise<void> {
  const targetIdFor = (type: string, key: string): string => {
    switch (type) {
      case 'ACTIVITY':
        return seedIds.activity(key);
      case 'MESSAGE':
        return seedIds.message(key);
      case 'COMMUNITY':
        return seedIds.community(key);
      case 'REPORT':
        return seedIds.report(key);
      default:
        return seedIds.user(key as SeedUserKey);
    }
  };
  const deepLinkFor = (type: string, id: string): string | null =>
    type === 'ACTIVITY' ? `/activities/${id}` : type === 'PROFILE' ? `/profiles/${id}` : null;

  await upsertRows(
    client,
    'notifications',
    NOTIFICATIONS.map((n) => {
      const targetId = n.target
        ? targetIdFor(n.target.type === 'PROFILE' ? 'USER' : n.target.type, n.target.key)
        : null;
      const createdAt = addMinutes(now, -n.minutesAgo);
      return {
        id: seedId(`notification:${n.key}`),
        recipient_user_id: seedIds.user(n.recipient),
        actor_user_id: n.actor ? seedIds.user(n.actor) : null,
        category: n.category,
        type: n.type,
        title: n.title,
        body: n.body,
        target_type: n.target?.type ?? null,
        target_id: targetId,
        deep_link_path: n.target && targetId ? deepLinkFor(n.target.type, targetId) : null,
        read_at: n.read ? addMinutes(createdAt, 30) : null,
        created_at: createdAt,
      };
    }),
    { conflict: ['id'] },
  );

  const messageBody = (key: string) => MESSAGES.find((m) => m.key === key)?.body ?? '';
  const activityByKey = (key: string) => ACTIVITIES.find((a) => a.key === key);

  // Reports and their audit trail are immutable once written, so re-runs leave them alone.
  await upsertRows(
    client,
    'reports',
    REPORTS.map((r) => {
      const createdAt = addMinutes(now, -r.minutesAgo);
      const activity = activityByKey(r.target.key);
      const evidence =
        r.target.type === 'MESSAGE'
          ? { messageId: seedIds.message(r.target.key), body: messageBody(r.target.key) }
          : {
              activityId: seedIds.activity(r.target.key),
              title: activity?.title,
              venueName: activity?.venue.name,
            };
      return {
        id: seedIds.report(r.key),
        reporter_user_id: seedIds.user(r.reporter),
        target_type: r.target.type,
        target_id: targetIdFor(r.target.type, r.target.key),
        reported_user_id: seedIds.user(r.reportedUser),
        reason: r.reason,
        details: r.details,
        evidence_snapshot: { ...evidence, capturedAt: createdAt.toISOString() },
        severity_tier: r.severity,
        status: r.status,
        reporter_resolution_note: r.resolution?.note ?? null,
        assigned_moderator_id: r.resolution ? seedIds.user(r.resolution.moderator) : null,
        resolved_at: r.resolution ? addMinutes(now, -r.resolution.minutesAgo) : null,
        created_at: createdAt,
      };
    }),
    { conflict: ['id'], onConflict: 'nothing' },
  );

  const resolved = REPORTS.filter((r) => r.resolution);
  await upsertRows(
    client,
    'moderation_actions',
    resolved.map((r) => ({
      id: seedId(`moderation-action:${r.key}`),
      report_id: seedIds.report(r.key),
      actor_moderator_id: seedIds.user(r.resolution?.moderator ?? 'moderator'),
      target_type: r.target.type,
      target_id: targetIdFor(r.target.type, r.target.key),
      action_type: 'DISMISS',
      reason: 'No policy violation: the meeting point change was announced in the group chat.',
      created_at: addMinutes(now, -(r.resolution?.minutesAgo ?? 0)),
    })),
    { conflict: ['id'], onConflict: 'nothing' },
  );

  const moderator = seedIds.user('moderator');
  await upsertRows(
    client,
    'admin_audit_logs',
    [
      ...COMMUNITIES.map((c) => ({
        id: seedId(`audit:community-created:${c.key}`),
        admin_user_id: moderator,
        action: 'SEED_COMMUNITY_CREATED',
        resource_type: 'COMMUNITY',
        resource_id: seedIds.community(c.key),
        metadata: { slug: c.key, name: c.name },
        created_at: addMinutes(now, -45 * 24 * 60),
      })),
      ...resolved.map((r) => ({
        id: seedId(`audit:report-reviewed:${r.key}`),
        admin_user_id: moderator,
        action: 'REPORT_REVIEWED',
        resource_type: 'REPORT',
        resource_id: seedIds.report(r.key),
        metadata: { decision: 'DISMISS' },
        created_at: addMinutes(now, -(r.resolution?.minutesAgo ?? 0)),
      })),
    ],
    { conflict: ['id'], onConflict: 'nothing' },
  );
}
