-- 0021: activity recurrence (L-022)
ALTER TABLE activities
  ADD COLUMN IF NOT EXISTS recurrence_rule varchar(16) NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS recurrence_count integer,
  ADD COLUMN IF NOT EXISTS recurrence_until timestamptz;

CREATE INDEX IF NOT EXISTS activities_recurrence_rule_idx
  ON activities (recurrence_rule)
  WHERE recurrence_rule <> 'NONE';