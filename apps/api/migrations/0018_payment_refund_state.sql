-- Track gateway refund state separately so a booking is only called refunded after
-- Razorpay confirms processing. Existing rows created by the old local-only path are
-- kept visible as unverified for reconciliation.
ALTER TABLE experience_bookings
  ADD COLUMN provider_refund_id VARCHAR(120) NULL,
  ADD COLUMN provider_refund_status VARCHAR(20) NOT NULL DEFAULT 'NONE'
    CHECK (provider_refund_status IN ('NONE', 'PENDING', 'PROCESSED', 'FAILED', 'UNVERIFIED'));

UPDATE experience_bookings
SET status = 'REFUND_REQUESTED',
    provider_refund_status = 'UNVERIFIED',
    refunded_at = NULL
WHERE status = 'REFUNDED' AND COALESCE(refund_amount_inr, 0) > 0;

CREATE UNIQUE INDEX idx_experience_bookings_provider_refund
  ON experience_bookings (provider_refund_id)
  WHERE provider_refund_id IS NOT NULL;

-- Previous code marked newly entered payout details verified and invented a UTR.
-- Require an admin to recheck destinations; send fabricated in-app UTR rows back to PENDING.
UPDATE host_payout_accounts SET is_verified = FALSE;

UPDATE host_payouts
SET status = 'PENDING', reference_utr = NULL, settled_at = NULL
WHERE status = 'PROCESSING' AND reference_utr LIKE 'UTR%';
