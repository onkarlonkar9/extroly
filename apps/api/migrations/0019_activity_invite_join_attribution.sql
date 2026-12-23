-- Record when an activity invite redemption is followed by a confirmed
-- participant seat so growth metrics can distinguish redemption from joining.
ALTER TABLE friend_invite_redemptions
  ADD COLUMN activity_joined_at TIMESTAMPTZ NULL;

CREATE INDEX idx_friend_invite_redemptions_activity_joined
  ON friend_invite_redemptions (activity_joined_at)
  WHERE activity_joined_at IS NOT NULL;
