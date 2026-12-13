-- Forward-only migration 0014: Reconcile spontaneous_availabilities status/duration checks
-- with @extroly/contracts (SPONTANEOUS_STATUSES & CreateSpontaneousSchema 30..360 min).
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'spontaneous_availabilities'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) LIKE '%status%'
        OR pg_get_constraintdef(oid) LIKE '%duration_minutes%'
      )
  LOOP
    EXECUTE format('ALTER TABLE spontaneous_availabilities DROP CONSTRAINT %I', rec.conname);
  END LOOP;
END $$;

ALTER TABLE spontaneous_availabilities
  ADD CONSTRAINT ck_spontaneous_availabilities_status
    CHECK (status IN ('ACTIVE', 'EXPIRED', 'MATCHED', 'CANCELLED')),
  ADD CONSTRAINT ck_spontaneous_availabilities_duration
    CHECK (duration_minutes BETWEEN 30 AND 360);
