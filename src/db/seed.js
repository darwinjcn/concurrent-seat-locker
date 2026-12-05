require('dotenv').config();
const pool = require('../config/db');

async function run() {
  const t = await pool.query(
    `INSERT INTO tenants (name, api_key) VALUES ('Demo Tenant', 'demo-key')
     ON CONFLICT (api_key) DO UPDATE SET name = EXCLUDED.name RETURNING id`);
  const eventRes = await pool.query(
    `INSERT INTO events (tenant_id, name, starts_at)
     VALUES ($1, 'Demo Concert', now() + interval '30 days') RETURNING id`,
    [t.rows[0].id]);
  const eventId = eventRes.rows[0].id;

  await pool.query(
    `INSERT INTO seats (event_id, code, section, row, number, price_cents)
     SELECT $1, 'S' || n, 'GA', 'A', n, 5000 FROM generate_series(1, 500) AS n`,
    [eventId]);

  console.log('seeded event', eventId);
  await pool.end();
}
run();