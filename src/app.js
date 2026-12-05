require('dotenv').config();
const express = require('express');
const client = require('prom-client');
const seats = require('./modules/seats/routes');
const holds = require('./modules/holds/routes');
const { startExpireHoldsJob } = require('./jobs/expire_holds');
startExpireHoldsJob(5000);

const app = express();
app.use(express.json());
app.use('/', seats);
app.use('/', holds);

app.get('/health', (req, res) => res.json({ ok: true }));
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ error: err.message });
});

if (require.main === module) {
  app.listen(process.env.PORT || 3000, () => console.log('SeatVault up'));
}
module.exports = app;