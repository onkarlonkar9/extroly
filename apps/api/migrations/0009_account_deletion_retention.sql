-- Add an explicit cancellation reason for activities ended by host account erasure.
ALTER TABLE activities DROP CONSTRAINT ck_activities_cancellation_reason;
ALTER TABLE activities ADD CONSTRAINT ck_activities_cancellation_reason CHECK (
  cancellation_reason IS NULL OR cancellation_reason IN (
    'WEATHER', 'EMERGENCY', 'VENUE_UNAVAILABLE', 'LOW_TURNOUT',
    'MODERATION_TAKEDOWN', 'HOST_ACCOUNT_DELETED'
  )
);
