import { Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type SubmitVerificationInput,
  type UserVerificationDto,
} from '@extroly/contracts';
import { DomainException } from '../../common/exceptions/domain.exception';
import { DatabaseService } from '../../infrastructure/database/database.service';

interface VerificationRow {
  id: string;
  userId: string;
  verificationType: UserVerificationDto['verificationType'];
  status: UserVerificationDto['status'];
  documentType: UserVerificationDto['documentType'];
  documentLast4: string;
  notes: string | null;
  rejectionReason: string | null;
  submittedAt: Date | string;
  reviewedAt: Date | string | null;
}

function toDto(row: VerificationRow): UserVerificationDto {
  return {
    id: row.id,
    userId: row.userId,
    verificationType: row.verificationType,
    status: row.status,
    documentType: row.documentType,
    documentLast4: row.documentLast4,
    notes: row.notes,
    rejectionReason: row.rejectionReason,
    submittedAt:
      row.submittedAt instanceof Date
        ? row.submittedAt.toISOString()
        : new Date(row.submittedAt).toISOString(),
    reviewedAt: row.reviewedAt
      ? row.reviewedAt instanceof Date
        ? row.reviewedAt.toISOString()
        : new Date(row.reviewedAt).toISOString()
      : null,
  };
}

@Injectable()
export class VerificationService {
  constructor(private readonly database: DatabaseService) {}

  async getMyStatus(userId: string) {
    const [profileRes, rowsRes] = await Promise.all([
      this.database.pool.query<{
        isVerifiedIdentity: boolean;
        verifiedHostBadge: boolean;
      }>(
        `SELECT is_verified_identity AS "isVerifiedIdentity",
                verified_host_badge AS "verifiedHostBadge"
         FROM user_profiles WHERE user_id = $1 LIMIT 1`,
        [userId],
      ),
      this.database.pool.query<VerificationRow>(
        `SELECT id,
                user_id AS "userId",
                verification_type AS "verificationType",
                status,
                document_type AS "documentType",
                document_last4 AS "documentLast4",
                notes,
                rejection_reason AS "rejectionReason",
                submitted_at AS "submittedAt",
                reviewed_at AS "reviewedAt"
         FROM user_verifications
         WHERE user_id = $1
         ORDER BY submitted_at DESC
         LIMIT 10`,
        [userId],
      ),
    ]);
    const prof = profileRes.rows[0] ?? {
      isVerifiedIdentity: false,
      verifiedHostBadge: false,
    };
    return {
      isVerifiedIdentity: Boolean(prof.isVerifiedIdentity),
      verifiedHostBadge: Boolean(prof.verifiedHostBadge),
      requests: rowsRes.rows.map(toDto),
    };
  }

  async submitRequest(userId: string, input: SubmitVerificationInput): Promise<UserVerificationDto> {
    const pending = await this.database.pool.query(
      `SELECT id FROM user_verifications
       WHERE user_id = $1 AND verification_type = $2 AND status IN ('PENDING', 'UNDER_REVIEW')
       LIMIT 1`,
      [userId, input.verificationType],
    );
    if (pending.rows.length > 0) {
      throw new DomainException(
        ERROR_CODES.VERIFICATION_ALREADY_PENDING,
        'A verification request of this type is already under review.',
      );
    }
    const assetIds = [input.documentAssetId, input.selfieAssetId].filter(
      (id): id is string => Boolean(id),
    );
    if (assetIds.length > 0) {
      const assets = await this.database.pool.query<{ id: string }>(
        `SELECT id FROM media_assets
         WHERE id = ANY($1::uuid[])
           AND owner_user_id = $2
           AND status = 'ACTIVE'
           AND purpose = 'VERIFICATION_DOC'`,
        [assetIds, userId],
      );
      if (assets.rows.length !== [...new Set(assetIds)].length) {
        throw new DomainException(
          ERROR_CODES.VALIDATION_ERROR,
          'Uploaded KYC document or selfie is invalid or unconfirmed.',
        );
      }
    }
    const inserted = await this.database.pool.query<VerificationRow>(
      `INSERT INTO user_verifications (
         user_id, verification_type, status, document_type, document_last4, document_asset_id, selfie_asset_id, notes
       )
       VALUES ($1, $2, 'PENDING', $3, $4, $5, $6, $7)
       RETURNING id,
                 user_id AS "userId",
                 verification_type AS "verificationType",
                 status,
                 document_type AS "documentType",
                 document_last4 AS "documentLast4",
                 notes,
                 rejection_reason AS "rejectionReason",
                 submitted_at AS "submittedAt",
                 reviewed_at AS "reviewedAt"`,
      [
        userId,
        input.verificationType,
        input.documentType,
        input.documentLast4.toUpperCase(),
        input.documentAssetId ?? null,
        input.selfieAssetId ?? null,
        input.notes ?? null,
      ],
    );
    const row = inserted.rows[0];
    if (!row) {
      throw new DomainException(ERROR_CODES.INTERNAL_ERROR, 'Could not submit verification.');
    }
    return toDto(row);
  }
}
