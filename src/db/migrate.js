const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

async function run() {
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  for (const f of files) {
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    await pool.query(sql);
    console.log('applied', f);
  }
  await pool.end();
}
run();
