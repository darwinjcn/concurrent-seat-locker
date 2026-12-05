const pool = require('../config/db');
const redis = require('../config/redis');

async function holdSeat({ eventId, seatCode, userId }) {
  const key = `seat:${eventId}:${seatCode}`;
  const token = `${userId}:${Date.now()}`;
  const ok = await redis.set(key, token, 'NX', 'EX', 600);
  if (!ok) throw Object.assign(new Error('seat not available'), { status: 409 });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const seat = await client.query(
      "SELECT id, status FROM seats WHERE event_id=$1 AND code=$2 FOR UPDATE",
      [eventId, seatCode]);
    if (seat.rows.length === 0) throw Object.assign(new Error('seat not found'), { status: 404 });
    if (seat.rows[0].status !== 'AVAILABLE') {
      await client.query('ROLLBACK');
      await redis.del(key);
      throw Object.assign(new Error('seat not available'), { status: 409 });
    }
    const h = await client.query(
      "INSERT INTO holds (event_id, seat_id, user_id, strategy, expires_at) VALUES ($1,$2,$3,'redis_hold', now() + interval '10 minutes') RETURNING id",
      [eventId, seat.rows[0].id, userId]);
    await client.query(
      "UPDATE seats SET status='HELD', hold_id=$1, hold_expires_at=now() + interval '10 minutes', version=version+1 WHERE id=$2",
      [h.rows[0].id, seat.rows[0].id]);
    await client.query('COMMIT');
    return { holdId: h.rows[0].id, token };
  } catch (e) {
    await client.query('ROLLBACK');
    await redis.del(key);
    throw e;
  } finally {
    client.release();
  }
}
module.exports = { holdSeat };
