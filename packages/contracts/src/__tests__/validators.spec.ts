import {
  ACTIVITY_STATUSES,
  ACTIVITY_VIBE_TAGS,
  AVAILABILITY_SLOTS,
  AuthRegisterRequestSchema,
  COMFORT_TAGS,
  CONVERSATION_TYPES,
  COST_TYPES,
  CommunityAdminCreateActivitySchema,
  CreateActivityBoundsSchema,
  CreateActivityReviewSchema,
  CreateConnectionRequestSchema,
  CreateExperienceBookingSchema,
  CreateReportSchema,
  CreateSpontaneousSchema,
  CursorPaginationQuerySchema,
  ERROR_CODES,
  ERROR_HTTP_STATUS,
  EXTROLY_API_PREFIX,
  EXTROLY_LAUNCH_CITY,
  GoogleOAuthLoginSchema,
  JOIN_RULES,
  MapDiscoveryQuerySchema,
  NOTIFICATION_CATEGORIES,
PARTICIPANT_STATUSES,
  PROFILE_VISIBILITIES,
  RECURRENCE_RULES,
  REPORT_REASONS,
  RecurrenceRuleSchema,
  REPORT_TARGET_TYPES,
  SKILL_LEVELS,
  SendMessageSchema,
  SubmitVerificationSchema,
  VALIDATION_LIMITS,
  ageIsAtLeast18InIst,
  buildApiError,
  buildApiSuccess,
  calculateAgeInIst,
  containsResidentialKeywords,
  createActivityBoundsSchema,
  createAuthRegisterSchema,
  formatZodErrorResponse,
  mapZodErrorToValidationDetails,
  sanitizePlainText,
} from '../index.js';

const SAMPLE_UUID = '9f2a10c4-4d83-4c1b-91e7-72f05f110002';
const SAMPLE_UUID_2 = 'c17e9040-1b2a-49de-b52c-100000000101';

describe('@extroly/contracts enums & error constants', () => {
  it('exports exact canonical enums matching BACKEND_SCHEMA_API CHECK constraints', () => {
    expect(EXTROLY_API_PREFIX).toBe('/api/v1');
    expect(EXTROLY_LAUNCH_CITY).toBe('pune');
    expect(ACTIVITY_STATUSES).toEqual([
      'DRAFT',
      'PUBLISHED',
      'FULL',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
      'EXPIRED',
    ]);
    expect(JOIN_RULES).toEqual(['OPEN', 'APPROVAL_REQUIRED']);
    expect(COST_TYPES).toEqual(['FREE', 'SHARED_VENUE', 'PAID_EXPERIENCE']);
    expect(PARTICIPANT_STATUSES).toEqual(['CONFIRMED', 'WAITLISTED', 'LEFT', 'REMOVED']);
    expect(SKILL_LEVELS).toEqual(['ALL_LEVELS', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']);
    expect(COMFORT_TAGS).toEqual([
      'beginner_friendly',
      'alcohol_free',
      'pet_friendly',
      'early_morning',
    ]);
    expect(ACTIVITY_VIBE_TAGS).toContain('women_only');
    expect(AVAILABILITY_SLOTS).toEqual([
      'weekday_mornings',
      'weekday_evenings',
      'weekend_mornings',
      'weekend_evenings',
    ]);
    expect(PROFILE_VISIBILITIES).toEqual(['CITY_MEMBERS', 'SHARED_CONTEXT_ONLY']);
    expect(REPORT_TARGET_TYPES).toEqual(['USER', 'ACTIVITY', 'MESSAGE', 'COMMUNITY']);
    expect(REPORT_REASONS).toContain('PRIVATE_RESIDENCE');
    expect(NOTIFICATION_CATEGORIES).toEqual([
      'ACTIVITIES',
      'REQUESTS',
      'SOCIAL',
      'COMMUNITIES',
      'SAFETY',
    ]);
    expect(CONVERSATION_TYPES).toEqual(['ACTIVITY_GROUP', 'DIRECT', 'COMMUNITY']);
  });

  it('maps domain error codes to HTTP status codes consistently', () => {
    expect(ERROR_HTTP_STATUS[ERROR_CODES.AGE_UNDER_18]).toBe(422);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.OTP_EXPIRED]).toBe(410);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.OTP_LOCKED]).toBe(429);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.TOKEN_REUSE_DETECTED]).toBe(401);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.ACTIVITY_FULL]).toBe(409);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.RESIDENTIAL_VENUE_DETECTED]).toBe(422);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.HOSTING_LIMIT_EXCEEDED]).toBe(403);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.NO_SHARED_CONTEXT]).toBe(403);
    expect(ERROR_HTTP_STATUS[ERROR_CODES.CHAT_ARCHIVED]).toBe(403);
  });
});

describe('18+ IST age verification & auth registration bounds', () => {
  it('evaluates exact IST birthday boundaries including UTC midnight rollover', () => {
    // 2026-11-26T18:29:59.000Z == 2026-11-26 23:59:59 IST
    const beforeIstMidnight = new Date('2026-11-26T18:29:59.000Z');
    // 2026-11-26T18:30:00.000Z == 2026-11-27 00:00:00 IST
    const atIstMidnight = new Date('2026-11-26T18:30:00.000Z');

    expect(ageIsAtLeast18InIst('2008-11-26', beforeIstMidnight)).toBe(true);
    expect(ageIsAtLeast18InIst('2008-11-27', beforeIstMidnight)).toBe(false);
    expect(calculateAgeInIst('2008-11-27', beforeIstMidnight)).toBe(17);

    // At 00:00 IST on Nov 27, 2008-11-27 turns 18
    expect(ageIsAtLeast18InIst('2008-11-27', atIstMidnight)).toBe(true);
    expect(calculateAgeInIst('2008-11-27', atIstMidnight)).toBe(18);
  });

  it('handles leap-day birthdays conservatively across Feb 28 vs Mar 1 in IST', () => {
    const feb28Ist = new Date('2026-02-28T06:00:00.000Z'); // 11:30 IST on Feb 28
    const mar01Ist = new Date('2026-03-01T06:00:00.000Z'); // 11:30 IST on Mar 1

    expect(ageIsAtLeast18InIst('2008-02-29', feb28Ist)).toBe(false);
    expect(ageIsAtLeast18InIst('2008-02-29', mar01Ist)).toBe(true);
  });

  it('rejects impossible calendar dates and under-18 payloads in AuthRegisterSchema', () => {
    const schema = createAuthRegisterSchema(() => new Date('2026-11-26T12:00:00.000Z'));

    expect(ageIsAtLeast18InIst('2005-02-29', new Date('2026-11-26T12:00:00.000Z'))).toBe(false);
    expect(ageIsAtLeast18InIst('2005-02-30', new Date('2026-11-26T12:00:00.000Z'))).toBe(false);

    const valid = schema.safeParse({
      fullName: '  Rohan <b>Joshi</b> ',
      email: '  Rohan.Joshi@Example.IN ',
      password: 'StrongPassword1',
      dob: '2000-05-14',
      neighborhoodId: SAMPLE_UUID,
      acceptedTerms: true,
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.fullName).toBe('Rohan Joshi');
      expect(valid.data.email).toBe('rohan.joshi@example.in');
    }

    const underAgePayload = {
      fullName: 'Aarav',
      email: 'aarav@example.in',
      password: 'StrongPassword1',
      dob: '2009-01-01',
      neighborhoodId: SAMPLE_UUID,
      acceptedTerms: true,
    };
    expect(schema.safeParse(underAgePayload).success).toBe(false);
    // The API request schema leaves the age rule to the server (422 AGE_UNDER_18) but still
    // rejects malformed dates.
    expect(AuthRegisterRequestSchema.safeParse(underAgePayload).success).toBe(true);
    expect(
      AuthRegisterRequestSchema.safeParse({ ...underAgePayload, dob: '2001-02-30' }).success,
    ).toBe(false);

    const handleName = schema.safeParse({
      fullName: '@rohan_pune',
      email: 'rohan@example.in',
      password: 'StrongPassword1',
      dob: '2000-01-01',
      neighborhoodId: SAMPLE_UUID,
      acceptedTerms: true,
    });
    expect(handleName.success).toBe(false);
  });
});

describe('Residential venue keyword guard & activity bounds', () => {
  it('flags private housing phrases while permitting legitimate cafe/venue names', () => {
    expect(containsResidentialKeywords('Flat No 402 Sai Residency')).toBe(true);
    expect(containsResidentialKeywords('2BHK near Baner Highway')).toBe(true);
    expect(containsResidentialKeywords('3 bhk luxury society')).toBe(true);
    expect(containsResidentialKeywords('Meet at my apartment in Wakad')).toBe(true);
    expect(containsResidentialKeywords('PG room near Hinjewadi Phase 1')).toBe(true);
    expect(containsResidentialKeywords('My flat near FC Road')).toBe(true);
    expect(containsResidentialKeywords('My house behind Phoenix Mall')).toBe(true);
    expect(containsResidentialKeywords('Hangout in my room')).toBe(true);
    expect(containsResidentialKeywords('Bungalow party in Kothrud')).toBe(true);
    expect(containsResidentialKeywords('Hostel room 204')).toBe(true);

    // Must NOT false-positive on legitimate Pune public venues
    expect(containsResidentialKeywords('Flat White Coffee')).toBe(false);
    expect(containsResidentialKeywords('Flat White Cafe, Koregaon Park')).toBe(false);
    expect(containsResidentialKeywords('Indian Coffee House, Camp')).toBe(false);
    expect(containsResidentialKeywords('Mystery Escape Room, Baner')).toBe(false);
    expect(containsResidentialKeywords('Osho Teerth Park Bamboo Gate')).toBe(false);
  });

  const fixedNow = new Date('2026-11-26T10:00:00.000Z');
  const buildActivityPayload = (overrides: Record<string, unknown> = {}) => ({
    status: 'PUBLISHED',
    title: 'Sunrise Breathwork & Walk',
    categoryId: SAMPLE_UUID,
    description: 'Join our relaxed morning breathwork circle followed by filter coffee nearby.',
    joinRule: 'OPEN',
    startTime: new Date(fixedNow.getTime() + 60 * 60 * 1000).toISOString(),
    endTime: new Date(fixedNow.getTime() + 3 * 60 * 60 * 1000).toISOString(),
    neighborhoodId: SAMPLE_UUID_2,
    venueName: 'Flat White Coffee',
    venueAddress: 'Lane 7, Koregaon Park, Pune 411001',
    lat: 18.5362,
    lng: 73.894,
    meetingPointInstructions: 'Meet outside the main courtyard garden seating.',
    isPublicVenueConfirmed: true,
    maxParticipants: 10,
    skillLevel: 'ALL_LEVELS',
    costType: 'FREE',
    ...overrides,
  });

  it('validates peer capacity (2-30), admin capacity (up to 50), schedule, and residential check', () => {
    const peerSchema = createActivityBoundsSchema({ now: () => fixedNow });
    const adminSchema = createActivityBoundsSchema({ isSeedAdmin: true, now: () => fixedNow });

    expect(peerSchema.safeParse(buildActivityPayload()).success).toBe(true);
    expect(peerSchema.safeParse(buildActivityPayload({ maxParticipants: 1 })).success).toBe(false);
    expect(peerSchema.safeParse(buildActivityPayload({ maxParticipants: 30 })).success).toBe(true);
    expect(peerSchema.safeParse(buildActivityPayload({ maxParticipants: 31 })).success).toBe(false);

    expect(adminSchema.safeParse(buildActivityPayload({ maxParticipants: 50 })).success).toBe(true);
    expect(adminSchema.safeParse(buildActivityPayload({ maxParticipants: 51 })).success).toBe(
      false,
    );

    // Residential keyword inside venue or meeting instructions fails
    expect(
      peerSchema.safeParse(buildActivityPayload({ venueName: 'Flat No 402 Sai Residency' }))
        .success,
    ).toBe(false);
    expect(
      peerSchema.safeParse(
        buildActivityPayload({ meetingPointInstructions: 'Ring bell at my apartment gate' }),
      ).success,
    ).toBe(false);

    // Schedule boundaries (< 30m lead, > 60d horizon, endTime <= startTime)
    expect(
      peerSchema.safeParse(
        buildActivityPayload({
          startTime: new Date(fixedNow.getTime() + 15 * 60 * 1000).toISOString(),
        }),
      ).success,
    ).toBe(false);
    expect(
      peerSchema.safeParse(
        buildActivityPayload({
          startTime: new Date(fixedNow.getTime() + 61 * 24 * 60 * 60 * 1000).toISOString(),
          endTime: new Date(fixedNow.getTime() + 61 * 24 * 60 * 60 * 1000 + 3600000).toISOString(),
        }),
      ).success,
    ).toBe(false);
    expect(
      peerSchema.safeParse(
        buildActivityPayload({
          endTime: new Date(fixedNow.getTime() + 30 * 60 * 1000).toISOString(),
        }),
      ).success,
    ).toBe(false);

    // Cost pairing rules
    expect(
      peerSchema.safeParse(
        buildActivityPayload({
          costType: 'SHARED_VENUE',
        }),
      ).success,
    ).toBe(false);
    expect(
      peerSchema.safeParse(
        buildActivityPayload({
          costType: 'SHARED_VENUE',
          costAmountInr: 150,
          costNote: 'Turf split paid at venue',
        }),
      ).success,
    ).toBe(true);
    expect(
      peerSchema.safeParse(
        buildActivityPayload({
          costType: 'FREE',
          costAmountInr: 100,
        }),
      ).success,
    ).toBe(false);

    // Verify default exported instances compile and exist
    expect(CreateActivityBoundsSchema).toBeDefined();
    expect(CommunityAdminCreateActivitySchema).toBeDefined();
  });

  it('supports optional activity recurrence rules', () => {
    expect(RECURRENCE_RULES).toEqual(['NONE', 'DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY']);

    const schema = createActivityBoundsSchema({ now: () => fixedNow });
    // Recurrence is optional on create; default is NONE when omitted.
    expect(schema.safeParse(buildActivityPayload({})).success).toBe(true);

    const weekly = schema.safeParse(buildActivityPayload({ recurrence: { rule: 'WEEKLY', count: 8 } }));
    expect(weekly.success).toBe(true);
    if (weekly.success)
      expect(weekly.data.recurrence).toMatchObject({ rule: 'WEEKLY', count: 8 });

    // Invalid recurrence rule is rejected.
    expect(
      schema.safeParse(buildActivityPayload({ recurrence: { rule: 'YEARLY' } })).success,
    ).toBe(false);

    // Recurrence count must be 2..52.
    expect(
      schema.safeParse(buildActivityPayload({ recurrence: { rule: 'WEEKLY', count: 1 } })).success,
    ).toBe(false);
  });

  it('rejects coordinates outside Pune bounding box and invalid map envelopes', () => {
    const peerSchema = createActivityBoundsSchema({ now: () => fixedNow });
    expect(peerSchema.safeParse(buildActivityPayload({ lat: 19.076, lng: 72.8777 })).success).toBe(
      false,
    );

    expect(
      MapDiscoveryQuerySchema.safeParse({
        north: 18.6,
        south: 18.4,
        east: 73.95,
        west: 73.75,
        zoom: 13,
      }).success,
    ).toBe(true);

    expect(
      MapDiscoveryQuerySchema.safeParse({
        north: 18.4,
        south: 18.6,
        east: 73.95,
        west: 73.75,
      }).success,
    ).toBe(false);
  });
});

describe('Text sanitizer, messaging, connections, safety & API error envelopes', () => {
  it('strips HTML tags & zero-width chars and enforces message bounds', () => {
    expect(sanitizePlainText('<b>Hello</b>\u200B   Pune!')).toBe('Hello Pune!');
    expect(sanitizePlainText('Line 1\n\n\n\nLine 2', { multiline: true })).toBe('Line 1\n\nLine 2');
    expect(sanitizePlainText('5 < 10 and 20 > 15')).toBe('5 < 10 and 20 > 15');

    // Blank / whitespace / zero-width messages rejected
    expect(
      SendMessageSchema.safeParse({
        clientMessageId: SAMPLE_UUID,
        body: '   \n\t\u200B  ',
      }).success,
    ).toBe(false);

    expect(
      SendMessageSchema.safeParse({
        clientMessageId: SAMPLE_UUID,
        body: '<div>   </div>',
      }).success,
    ).toBe(false);

    const validMsg = SendMessageSchema.safeParse({
      clientMessageId: SAMPLE_UUID,
      body: '  See you near Bamboo Gate at 7 AM!  ',
    });
    expect(validMsg.success).toBe(true);
    if (validMsg.success) {
      expect(validMsg.data.body).toBe('See you near Bamboo Gate at 7 AM!');
    }

    expect(
      SendMessageSchema.safeParse({
        clientMessageId: SAMPLE_UUID,
        body: 'a'.repeat(VALIDATION_LIMITS.MESSAGE_BODY_MAX + 1),
      }).success,
    ).toBe(false);
  });

  it('enforces shared context on connections, report bounds, pagination & error mapping', () => {
    expect(
      CreateConnectionRequestSchema.safeParse({
        recipientUserId: SAMPLE_UUID,
        introNote: 'Great badminton session!',
      }).success,
    ).toBe(false);

    expect(
      CreateConnectionRequestSchema.safeParse({
        recipientUserId: SAMPLE_UUID,
        sourceActivityId: SAMPLE_UUID_2,
        introNote: 'Great badminton session!',
      }).success,
    ).toBe(true);

    const reportRes = CreateReportSchema.safeParse({
      targetType: 'ACTIVITY',
      targetId: SAMPLE_UUID,
      reason: 'PRIVATE_RESIDENCE',
      details: 'x'.repeat(VALIDATION_LIMITS.REPORT_DETAILS_MAX + 1),
    });
    expect(reportRes.success).toBe(false);
    if (!reportRes.success) {
      const details = mapZodErrorToValidationDetails(reportRes.error);
      expect(details[0]?.field).toBe('details');

      const envelope = formatZodErrorResponse(
        reportRes.error,
        'req_test_01',
        '2026-11-26T17:00:00.000Z',
      );
      expect(envelope.success).toBe(false);
      expect(envelope.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(envelope.error.requestId).toBe('req_test_01');
    }

    const pageRes = CursorPaginationQuerySchema.parse({});
    expect(pageRes.limit).toBe(20);
    expect(CursorPaginationQuerySchema.safeParse({ limit: 51 }).success).toBe(false);

    const okEnvelope = buildApiSuccess({ ok: true }, { requestId: 'req_test_02', hasMore: false });
    expect(okEnvelope.success).toBe(true);
    const errEnvelope = buildApiError({
      code: ERROR_CODES.ACTIVITY_FULL,
      message: 'Activity is full.',
      requestId: 'req_test_03',
    });
    expect(errEnvelope.error.code).toBe('ACTIVITY_FULL');
  });

  it('validates Phase 2 and Phase 3 OAuth, spontaneous, booking, review, and KYC schemas', () => {
    expect(
      GoogleOAuthLoginSchema.safeParse({ email: 'Aarav@Example.com', platform: 'ANDROID' }).success,
    ).toBe(true);
    expect(GoogleOAuthLoginSchema.safeParse({ platform: 'ANDROID' }).success).toBe(false);

    expect(
      CreateSpontaneousSchema.safeParse({
        moodTag: 'coffee',
        durationMinutes: 90,
        note: 'Free at Blue Tokai Koregaon Park!',
      }).success,
    ).toBe(true);

    expect(
      CreateExperienceBookingSchema.safeParse({
        activityId: SAMPLE_UUID,
        seats: 2,
        paymentMethod: 'UPI',
      }).success,
    ).toBe(true);

    expect(
      CreateActivityReviewSchema.safeParse({
        rating: 5,
        comment: 'Great vibe and punctual host!',
        kudosTags: ['GREAT_HOST', 'WARM_WELCOME'],
      }).success,
    ).toBe(true);

    expect(
      SubmitVerificationSchema.safeParse({
        verificationType: 'IDENTITY_KYC',
        documentType: 'PAN',
        documentLast4: '4321',
      }).success,
    ).toBe(true);
  });
});
