import { pool } from '../db/pool.js';

/**
 * Campaign & interview setup service (Owner: Tuân - 24127579).
 */
export async function isScheduleConfirmed(client = pool, campaignId = 'camp-2026-fall') {
  const { rows } = await client.query(
    "SELECT status FROM schedules WHERE campaign_id = $1 AND status = 'confirmed'",
    [campaignId]
  );
  return rows.length > 0;
}
