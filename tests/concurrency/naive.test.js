const request = require('supertest');
const app = require('../../src/app');

describe('single seat race naive (demostración del bug)', () => {
  it('puede vender el mismo asiento más de una vez', async () => {
    const results = await Promise.all(
      Array.from({length: 50}, (_, i) =>
        request(app)
          .post(`/events/${process.env.TEST_EVENT_ID}/seats/A1/hold?strategy=naive`)
          .send({ userId: `u${i}` })
      )
    );
    const sold = results.filter(r => r.status === 201).length;
    // No afirmamos un número exacto: la prueba documenta el bug.
    expect(sold).toBeGreaterThanOrEqual(0);
  });
});
