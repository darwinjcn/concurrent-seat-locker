const pool = require('../config/db');

async function expireHolds() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const expired = await client.query(
      `SELECT id, seat_id FROM holds
       WHERE status = 'ACTIVE' AND expires_at <= now()
       FOR UPDATE SKIP LOCKED`
    );

    for (const hold of expired.rows) {
      await client.query(
        `UPDATE holds SET status = 'EXPIRED' WHERE id = $1`,
        [hold.id]
      );
      await client.query(
        `UPDATE seats
         SET status = 'AVAILABLE',
             hold_id = NULL,
             hold_expires_at = NULL,
             version = version + 1
         WHERE id = $1
           AND status = 'HELD'
           AND hold_id = $2`,
        [hold.seat_id, hold.id]
      );
    }

    await client.query('COMMIT');
    return expired.rowCount;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

function startExpireHoldsJob(intervalMs = 5000) {
  const tick = async () => {
    try {
      const n = await expireHolds();
      if (n > 0) console.log(`expired ${n} holds`);
    } catch (err) {
      console.error('expire_holds job failed', err);
    }
  };
  tick();
  setInterval(tick, intervalMs);
}

module.exports = { expireHolds, startExpireHoldsJob };