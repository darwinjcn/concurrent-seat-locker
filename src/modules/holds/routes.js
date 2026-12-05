const express = require('express');
const router = express.Router();
const pool = require('../../config/db');

router.post('/holds/:holdId/confirm', async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const holdRes = await client.query(
      `SELECT id, event_id, seat_id, user_id, status, expires_at
       FROM holds
       WHERE id = $1
       FOR UPDATE`,
      [req.params.holdId]
    );

    if (holdRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'hold not found' });
    }

    const hold = holdRes.rows[0];

    if (hold.status !== 'ACTIVE') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'hold not active' });
    }

    if (new Date(hold.expires_at) <= new Date()) {
      await client.query(
        `UPDATE holds SET status = 'EXPIRED' WHERE id = $1`,
        [hold.id]
      );
      await client.query(
        `UPDATE seats
         SET status = 'AVAILABLE', hold_id = NULL, hold_expires_at = NULL
         WHERE id = $1 AND status = 'HELD' AND hold_id = $2`,
        [hold.seat_id, hold.id]
      );
      await client.query('COMMIT');
      return res.status(409).json({ error: 'hold expired' });
    }

    const idempotencyKey =
      req.headers['idempotency-key'] || `bk-${hold.id}`;

    const bookingRes = await client.query(
      `INSERT INTO bookings
         (event_id, seat_id, hold_id, user_id, status, idempotency_key)
       VALUES ($1, $2, $3, $4, 'CONFIRMED', $5)
       RETURNING id`,
      [
        hold.event_id,
        hold.seat_id,
        hold.id,
        req.body.userId || hold.user_id,
        idempotencyKey,
      ]
    );

    await client.query(
      `UPDATE seats
       SET status = 'BOOKED', version = version + 1
       WHERE id = $1 AND status = 'HELD' AND hold_id = $2`,
      [hold.seat_id, hold.id]
    );

    await client.query(
      `UPDATE holds SET status = 'CONFIRMED' WHERE id = $1`,
      [hold.id]
    );

    await client.query('COMMIT');
    res.json({ bookingId: bookingRes.rows[0].id });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;