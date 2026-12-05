const pool = require('../config/db');

async function holdSeat({ eventId, seatCode, userId }) {
  const ttl = parseInt(process.env.HOLD_TTL_SECONDS || '600', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const seat = await client.query(
      "SELECT id, status, version FROM seats WHERE event_id=$1 AND code=$2 FOR UPDATE",
      [eventId, seatCode]);
    if (seat.rows.length === 0) throw Object.assign(new Error('seat not found'), { status: 404 });
    if (seat.rows[0].status !== 'AVAILABLE') throw Object.assign(new Error('seat not available'), { status: 409 });

    const h = await client.query(
      `INSERT INTO holds (event_id, seat_id, user_id, strategy, expires_at)
       VALUES ($1, $2, $3, 'pessimistic', now() + ($4 * interval '1 second'))
       RETURNING id`,
      [eventId, seat.rows[0].id, userId, ttl]);
    await client.query(
      `UPDATE seats
       SET status='HELD', hold_id=$1,
           hold_expires_at=now() + ($2 * interval '1 second'),
           version=version+1
       WHERE id=$3`,
      [h.rows[0].id, ttl, seat.rows[0].id]);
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