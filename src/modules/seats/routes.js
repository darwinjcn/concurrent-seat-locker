const express = require('express');
const router = express.Router();
const strategies = require('../../strategies');

router.post('/events/:eventId/seats/:seatCode/hold', async (req, res, next) => {
  try {
    const strategy = req.query.strategy || 'pessimistic';
    const fn = strategies[strategy];
    if (!fn) return res.status(400).json({ error: 'unknown strategy' });
    const result = await fn.holdSeat({
      eventId: req.params.eventId,
      seatCode: req.params.seatCode,
      userId: req.body.userId || `user-${Date.now()}`,
    });
    res.status(201).json(result);
  } catch (e) { next(e); }
});

module.exports = router;
