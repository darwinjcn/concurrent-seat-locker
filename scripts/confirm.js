const [,, holdId, userId = 'user-0'] = process.argv;
const base = process.env.BASE_URL || 'http://localhost:3000';

(async () => {
  const res = await fetch(`${base}/holds/${holdId}/confirm`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': `confirm-${holdId}`,
    },
    body: JSON.stringify({ userId }),
  });
  console.log(res.status, await res.json());
})();