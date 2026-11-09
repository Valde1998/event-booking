import { app } from './app.js';
import { pool } from './db.js';

await pool.execute('SELECT 1');
const server = app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log(`Event Booking is running on port ${process.env.PORT || 3000}`);
});

async function stop() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
