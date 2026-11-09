import { pool } from '../src/db.js';

// Temporary rows keep the app's 20 realistic events unchanged.
const connection = await pool.getConnection();
try {
  const query = "SELECT id, title, starts_at FROM events WHERE city = 'Copenhagen' AND starts_at > UTC_TIMESTAMP() ORDER BY starts_at";
  console.log('Seeded events (with index):');
  const [seedPlan] = await connection.query(`EXPLAIN ${query}`);
  console.table(seedPlan.map(({ type, possible_keys, key, rows, Extra }) => ({ type, possible_keys, key, rows, Extra })));

  await connection.query('CREATE TEMPORARY TABLE index_demo LIKE events');
  await connection.query('ALTER TABLE index_demo DROP INDEX idx_events_city_date');
  const now = Date.now();
  for (let batch = 0; batch < 20; batch++) {
    const rows = [];
    for (let i = 0; i < 1000; i++) {
      const n = batch * 1000 + i;
      const city = n % 100 === 0 ? 'Copenhagen' : `Demo city ${n % 100}`;
      const date = new Date(now + (n % 180 + 1) * 86400000).toISOString().slice(0, 19).replace('T', ' ');
      rows.push([`Measurement event ${n}`, 'Temporary measurement row', city, 'Demo venue', date, 20, 20]);
    }
    await connection.query('INSERT INTO index_demo (title, description, city, venue, starts_at, capacity, seats_left) VALUES ?', [rows]);
  }
  const testQuery = query.replace('FROM events ', 'FROM index_demo ');
  for (const stage of ['Before index', 'After index']) {
    if (stage === 'After index') {
      await connection.query('CREATE INDEX idx_events_city_date ON index_demo (city, starts_at)');
    }
    console.log(`\n${stage}: 20,000 temporary events, 200 in Copenhagen`);
    const [plan] = await connection.query(`EXPLAIN ${testQuery}`);
    console.table(plan.map(({ type, key, rows, Extra }) => ({ type, key, rows, Extra })));
    const [actual] = await connection.query(`EXPLAIN ANALYZE ${testQuery}`);
    console.log(actual[0].EXPLAIN);
  }
} finally {
  await connection.query('DROP TEMPORARY TABLE IF EXISTS index_demo');
  connection.release();
  await pool.end();
}
