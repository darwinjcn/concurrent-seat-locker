import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://192.168.0.43:3000';
const STRATEGY = __ENV.STRATEGY || 'pessimistic';
const SEAT = __ENV.SEAT || 'S1';
const EVENT_ID = __ENV.EVENT_ID || 'dff657a8-6244-4617-bcc4-33882700ec91';

const sold = new Counter('seats_sold');
const conflicts = new Counter('seats_conflict');
const unexpected = new Counter('unexpected_status');

export const options = {
  scenarios: {
    race: {
      executor: 'per-vu-iterations',
      vus: 1000,
      iterations: 1,
      maxDuration: '60s',
    },
  },
  thresholds: {
    unexpected_status: ['count==0'],
    http_req_duration: ['p(95)<2000'],
  },
};

export default function () {
  const res = http.post(
    `${BASE}/events/${EVENT_ID}/seats/${SEAT}/hold?strategy=${STRATEGY}`,
    JSON.stringify({ userId: `user-${__VU}` }),
    {
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': `race-${__VU}`,
      },
    }
  );

  if (res.status === 201) sold.add(1);
  else if (res.status === 409) conflicts.add(1);
  else unexpected.add(1);

  check(res, {
    'status 201 o 409': (r) => [201, 409].includes(r.status),
  });
}