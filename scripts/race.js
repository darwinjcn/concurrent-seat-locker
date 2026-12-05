const [,, eventId, seat = 'S1', strategy = 'pessimistic', n = '200'] = process.argv;
const base = process.env.BASE_URL || 'http://localhost:3000';

(async () => {
  const t0 = Date.now();
  const url = `${base}/events/${eventId}/seats/${seat}/hold?strategy=${strategy}`;

  const results = await Promise.all(
    Array.from({ length: Number(n) }, async (_, i) => {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: `user-${i}` }),
        });
        const body = await res.json().catch(() => ({}));
        if (Number(n) === 1) {
          console.log('status:', res.status);
          console.log('body:', JSON.stringify(body, null, 2));
        }
        return res.status;
      } catch (err) {
        if (Number(n) === 1) console.error('fetch error:', err.message);
        return 'ERR';
      }
    })
  );

  const counts = results.reduce((a, s) => ((a[s] = (a[s] || 0) + 1), a), {});
  console.log({ strategy, seat, users: Number(n), ms: Date.now() - t0, counts });
})();