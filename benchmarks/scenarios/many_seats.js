import http from 'k6/http';
import { Counter } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://localhost:3000';
const SEATS = 500;
const sold = new Counter('seats_sold');

export const options = {
  scenarios: {
    ramp: {
      executor: 'ramping-arrival-rate',
      startRate: 50, timeUnit: '1s',
      preAllocatedVUs: 500, maxVUs: 2000,
      stages: [
        { target: 200, duration: '30s' },
        { target: 800, duration: '60s' },
        { target: 0,   duration: '10s' },
      ],
    },
  },
  thresholds: { http_req_duration: ['p(95)<500', 'p(99)<1000'] },
};

function pickSeat() {
  const r = Math.random();
  return Math.floor(Math.pow(r, 3) * SEATS) + 1;
}

export default function () {
  const res = http.post(
    `${BASE}/events/${__ENV.EVENT_ID}/seats/S${pickSeat()}/hold`,
    JSON.stringify({ userId: `u-${__VU}-${__ITER}` }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  if (res.status === 201) sold.add(1);
}
