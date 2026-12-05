const request = require('supertest');
const app = require('../../src/app');

describe('single seat race optimistic', () => {
  it('permite exactamente 1 venta con estrategia optimistic', async () => {
    const results = await Promise.all(
      Array.from({length: 50}, (_, i) =>
        request(app)
          .post(`/events/${process.env.TEST_EVENT_ID}/seats/A1/hold?strategy=optimistic`)
          .send({ userId: `u${i}` })
      )
    );
    const sold = results.filter(r => r.status === 201).length;
    expect(sold).toBe(1);
  });
});
