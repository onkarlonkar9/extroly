import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { MediaService } from '../media/media.service';

const ACCOUNT_BATCH_SIZE = 100;
const ASSET_BATCH_SIZE = 250;

@Injectable()
export class HardPurgeService {
  private readonly logger = new Logger(HardPurgeService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly media: MediaService,
  ) {}

  /** Daily at 03:00 India time. `runPurge` is also public for controlled operations. */
  @Cron('0 3 * * *', { timeZone: 'Asia/Kolkata' })
  async purgeExpiredAccounts(): Promise<void> {
    try {
      const summary = await this.runPurge();
      if (summary.accountsScrubbed || summary.assetsPurged) {
        this.logger.log(
          `DPDP purge scrubbed ${summary.accountsScrubbed} accounts and removed ${summary.assetsPurged} media objects.`,
        );
      }
    } catch (error) {
      this.logger.error(
        { err: error },
        'Scheduled DPDP purge failed; remaining rows will retry on the next run',
      );
    }
  }

  async runPurge(): Promise<{ accountsScrubbed: number; assetsPurged: number }> {
    const client = await this.database.pool.connect();
    let dueUsers: string[];
    try {
      await client.query('BEGIN');
      const due = await client.query<{ id: string }>(
        `SELECT id FROM users
         WHERE status = 'DELETED' AND hard_purge_at <= NOW()
         ORDER BY hard_purge_at, id LIMIT $1 FOR UPDATE SKIP LOCKED`,
        [ACCOUNT_BATCH_SIZE],
      );
      dueUsers = due.rows.map((row) => row.id);
      for (const userId of dueUsers) {
        await client.query(
          `UPDATE users SET email = 'deleted_' || id::text || '@purged.extroly.invalid',
             password_hash = 'SCRUBBED', dob_date = NULL, email_verified_at = NULL,
             password_changed_at = NOW(), status_reason = NULL, suspended_until = NULL,
             hard_purge_at = NULL, updated_at = NOW()
           WHERE id = $1 AND status = 'DELETED' AND hard_purge_at <= NOW()`,
          [userId],
        );
        await client.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
        await client.query(
          `UPDATE notifications SET actor_user_id = NULL, title = 'Account update',
             body = 'A past notification was removed for privacy.'
           WHERE actor_user_id = $1`,
          [userId],
        );
        await client.query(
          `UPDATE reports SET reporter_user_id = NULL, assigned_moderator_id = NULL
           WHERE reporter_user_id = $1 OR assigned_moderator_id = $1`,
          [userId],
        );
        // The append-only ledger permits a foreign-key identity to be anonymized by setting
        // its nullable actor reference to NULL; its action and target evidence stay intact.
        await client.query(
          `UPDATE moderation_actions SET actor_moderator_id = NULL WHERE actor_moderator_id = $1`,
          [userId],
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }

    // Object storage cannot join the SQL transaction. Successful deletes are recorded as
    // PURGED; failures stay ORPHANED and are retried by this worker and MediaService cleanup.
    let assetsPurged = 0;
    const assets = await this.database.pool.query<{ id: string; object_key: string }>(
      `SELECT asset.id, asset.object_key FROM media_assets asset
       JOIN users account ON account.id = asset.owner_user_id
       WHERE account.status = 'DELETED' AND account.hard_purge_at IS NULL
         AND asset.status = 'ORPHANED'
       ORDER BY asset.created_at, asset.id LIMIT $1`,
      [ASSET_BATCH_SIZE],
    );
    for (const asset of assets.rows) {
      try {
        await this.media.deleteStoredObject(asset.object_key);
        const updated = await this.database.pool.query(
          `UPDATE media_assets SET status = 'PURGED' WHERE id = $1 AND status = 'ORPHANED'`,
          [asset.id],
        );
        if (updated.rowCount) assetsPurged += 1;
      } catch (error) {
        this.logger.warn(
          { err: error, assetId: asset.id },
          'Could not purge an account media object; it will retry',
        );
      }
    }
    return { accountsScrubbed: dueUsers.length, assetsPurged };
  }
}
