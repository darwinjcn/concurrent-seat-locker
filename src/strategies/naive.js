const pool = require('../config/db');

// DEMO: demuestra la race condition. NO usar en producción.
async function holdSeat({ eventId, seatCode, userId }) {
  const ttl = parseInt(process.env.HOLD_TTL_SECONDS || '600', 10);
  const seat = await pool.query(
    "SELECT id, status FROM seats WHERE event_id=$1 AND code=$2",
    [eventId, seatCode]);
  if (seat.rows.length === 0) throw Object.assign(new Error('seat not found'), { status: 404 });
  if (seat.rows[0].status !== 'AVAILABLE') throw Object.assign(new Error('seat not available'), { status: 409 });

  // Ventana de carrera: otro request puede insertar aquí.
  const h = await pool.query(
    `INSERT INTO holds (event_id, seat_id, user_id, strategy, expires_at)
     VALUES ($1, $2, $3, 'naive', now() + ($4 * interval '1 second'))
     RETURNING id`,
    [eventId, seat.rows[0].id, userId, ttl]);
  await pool.query(
    `UPDATE seats
     SET status='HELD', hold_id=$1,
         hold_expires_at=now() + ($2 * interval '1 second')
     WHERE id=$3`,
    [h.rows[0].id, ttl, seat.rows[0].id]);
  return { holdId: h.rows[0].id };
}
module.exports = { holdSeat };