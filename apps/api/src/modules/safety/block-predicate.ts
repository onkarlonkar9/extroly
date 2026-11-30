import { sql, type SQL } from 'drizzle-orm';

/** SQL exclusion shared by discovery and other peer-facing database queries. */
export function blockExclusion(viewerId: SQL, peerId: SQL): SQL {
  return sql`NOT EXISTS (
    SELECT 1 FROM user_blocks AS block_edge
    WHERE (block_edge.blocker_id = ${viewerId} AND block_edge.blocked_id = ${peerId})
       OR (block_edge.blocker_id = ${peerId} AND block_edge.blocked_id = ${viewerId})
  )`;
}
