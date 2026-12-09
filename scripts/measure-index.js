import { pool } from '../src/db.js';

// Temporary rows keep the app's 20 realistic events unchanged.
const connection = await pool.getConnection();
try {
  const query = `SELECT e.id, e.title, e.starts_at
    FROM venues v JOIN events e ON e.venue_id = v.id
    WHERE v.city = 'Copenhagen' AND e.starts_at > UTC_TIMESTAMP()
    ORDER BY e.starts_at`;
  console.log('Seeded events (with index):');
  const [seedPlan] = await connection.query(`EXPLAIN ${query}`);
  console.table(seedPlan.map(({ type, possible_keys, key, rows, Extra }) => ({ type, possible_keys, key, rows, Extra })));

  await connection.query('CREATE TEMPORARY TABLE index_demo LIKE events');
  await connection.query('ALTER TABLE index_demo DROP INDEX idx_events_venue_date');
  const now = Date.now();
  for (let batch = 0; batch < 20; batch++) {
    const rows = [];
    for (let i = 0; i < 1000; i++) {
      const n = batch * 1000 + i;
      const venueId = n % 100 + 1;
      const date = new Date(now + (n % 180 + 1) * 86400000).toISOString().slice(0, 19).replace('T', ' ');
      rows.push([`Measurement event ${n}`, 'Temporary measurement row', venueId, date, 20, 20]);
    }
    await connection.query('INSERT INTO index_demo (title, description, venue_id, starts_at, capacity, seats_left) VALUES ?', [rows]);
  }
  // This measures the event lookup once the join has selected one venue.
  const testQuery = 'SELECT id, title, starts_at FROM index_demo WHERE venue_id = 1 AND starts_at > UTC_TIMESTAMP() ORDER BY starts_at';
  for (const stage of ['Before index', 'After index']) {
    if (stage === 'After index') {
      await connection.query('CREATE INDEX idx_events_venue_date ON index_demo (venue_id, starts_at)');
    }
    console.log(`\n${stage}: 20,000 temporary events, 200 at venue 1`);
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
