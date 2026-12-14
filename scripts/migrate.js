import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';

// Run once as the administrator, with a backup and the web service stopped.
const connection = await pool.getConnection();
try {
  if (process.env.DB_USER !== 'root') throw new Error('Use the Compose tools service to migrate as root.');
  const [[database]] = await connection.query('SELECT DATABASE() AS name');
  if (database.name !== 'event_booking') throw new Error('This migration is for the event_booking database.');
  const [columns] = await connection.query(`
    SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'events'
      AND COLUMN_NAME IN ('city', 'venue', 'venue_id') ORDER BY COLUMN_NAME
  `);
  const [tables] = await connection.query(`
    SELECT TABLE_NAME FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('venues', 'user_profiles')
  `);
  const fields = columns.map(column => column.name).join(',');
  if (fields === 'venue_id' && tables.length === 2) {
    console.log('The five-table schema is already installed.');
  } else {
    if (fields !== 'city,venue' || tables.length !== 0) {
      throw new Error('Unexpected or partial schema. Check the backup before continuing.');
    }
    const sql = await readFile(new URL('../database/migrations/001-profiles-and-venues.sql', import.meta.url), 'utf8');
    for (const statement of sql.split(';').filter(part => part.trim())) {
      await connection.query(statement);
    }
    console.log('Added venues and optional user profiles. Existing users, events and bookings were preserved.');
  }
  const profileSql = await readFile(new URL('../database/migrations/002-profile-editing.sql', import.meta.url), 'utf8');
  for (const statement of profileSql.split(';').filter(part => part.trim())) {
    await connection.query(statement);
  }
  console.log('Profile editing permissions are ready.');
} catch (error) {
  console.error('Migration failed:', error.code || error.message);
  process.exitCode = 1;
} finally {
  connection.release();
  await pool.end();
}
