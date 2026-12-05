const pool = require('../config/db');

async function holdSeat({ eventId, seatCode, userId }) {
  const ttl = parseInt(process.env.HOLD_TTL_SECONDS || '600', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const seat = await client.query(
      "SELECT id, status, version FROM seats WHERE event_id=$1 AND code=$2",
      [eventId, seatCode]);
    if (seat.rows.length === 0) throw Object.assign(new Error('seat not found'), { status: 404 });
    const s = seat.rows[0];
    if (s.status !== 'AVAILABLE') throw Object.assign(new Error('seat not available'), { status: 409 });

    const h = await client.query(
      `INSERT INTO holds (event_id, seat_id, user_id, strategy, expires_at)
       VALUES ($1, $2, $3, 'optimistic', now() + ($4 * interval '1 second'))
       RETURNING id`,
      [eventId, s.id, userId, ttl]);
    const upd = await client.query(
      `UPDATE seats
       SET status='HELD', hold_id=$1,
           hold_expires_at=now() + ($2 * interval '1 second'),
           version=version+1
       WHERE id=$3 AND status='AVAILABLE' AND version=$4
       RETURNING id`,
      [h.rows[0].id, ttl, s.id, s.version]);
    if (upd.rowCount === 0) {
      await client.query('ROLLBACK');
      throw Object.assign(new Error('seat not available'), { status: 409 });
    }
    await client.query('COMMIT');
    return { holdId: h.rows[0].id };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
module.exports = { holdSeat };