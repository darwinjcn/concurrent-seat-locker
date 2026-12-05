const request = require('supertest');
const app = require('../../src/app');

describe('single seat race redis_hold', () => {
  it('permite exactamente 1 venta con estrategia redis_hold', async () => {
    const results = await Promise.all(
      Array.from({length: 50}, (_, i) =>
        request(app)
          .post(`/events/${process.env.TEST_EVENT_ID}/seats/A1/hold?strategy=redis_hold`)
          .send({ userId: `u${i}` })
      )
    );
    const sold = results.filter(r => r.status === 201).length;
    expect(sold).toBe(1);
  });
});
