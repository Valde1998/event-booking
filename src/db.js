import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'event_booking',
  user: process.env.DB_USER || 'event_app',
  password: process.env.DB_PASSWORD,
  connectionLimit: 10,
  timezone: 'Z',
  dateStrings: true,
  multipleStatements: false
});
