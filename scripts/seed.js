import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { pool } from '../src/db.js';

const people = [
  ['Emma Larsen', 'emma'], ['Oliver Jensen', 'oliver'], ['Sofia Nielsen', 'sofia'],
  ['William Hansen', 'william'], ['Freja Andersen', 'freja'], ['Noah Pedersen', 'noah'],
  ['Alma Sorensen', 'alma'], ['Oscar Rasmussen', 'oscar'], ['Clara Madsen', 'clara'],
  ['Carl Kristensen', 'carl'], ['Ella Thomsen', 'ella'], ['Malthe Poulsen', 'malthe'],
  ['Ida Johansen', 'ida'], ['Emil Moller', 'emil'], ['Agnes Lund', 'agnes'],
  ['Aksel Holm', 'aksel'], ['Laura Koch', 'laura'], ['Victor Berg', 'victor'],
  ['Anna Dahl', 'anna'], ['Elias Schmidt', 'elias']
];

// Fictional events and people, with reserved example.com email addresses.
const eventData = [
  ['Introduction to pottery', 'Make a small bowl and learn basic hand-building techniques.', 'Copenhagen', 'Harbour Workshop', 16],
  ['Acoustic evening', 'A small acoustic concert with local musicians.', 'Aarhus', 'Northside Cafe', 1],
  ['Board game evening', 'Try cooperative games. Beginners are welcome.', 'Odense', 'Central Community Room', 24],
  ['Street photography walk', 'Practice composition on a guided walk. Bring a camera or phone.', 'Aalborg', 'Old Town Square', 15],
  ['Beginner yoga', 'A gentle introduction to breathing and basic poses.', 'Copenhagen', 'Green Studio', 20],
  ['Coffee tasting', 'Compare beans and learn about different brewing methods.', 'Aarhus', 'River Coffee Bar', 12],
  ['Bicycle repair workshop', 'Learn to fix a puncture and adjust your brakes.', 'Odense', 'Westside Workshop', 14],
  ['Local history walk', 'Explore the neighbourhood with a volunteer guide.', 'Aalborg', 'City Library', 25],
  ['Introduction to SQL', 'Practice SELECT, JOIN and GROUP BY with a small database.', 'Copenhagen', 'Learning Lab', 20],
  ['Vegetarian cooking', 'Prepare a simple seasonal dinner together.', 'Aarhus', 'Community Kitchen', 16],
  ['Watercolour basics', 'Try colour mixing and paint a small landscape.', 'Odense', 'Art Room', 18],
  ['Running group', 'Join a relaxed five-kilometre run followed by a stretch.', 'Aalborg', 'Riverside Park', 30],
  ['Book discussion', 'Discuss a short story and share reading recommendations.', 'Copenhagen', 'Neighbourhood Library', 15],
  ['Indoor climbing introduction', 'Learn the basic safety rules with an instructor.', 'Aarhus', 'Climbing Hall', 12],
  ['Repair your clothes', 'Practice simple stitches and repair a small tear.', 'Odense', 'Textile Studio', 14],
  ['Evening chess club', 'Play friendly games with players of different levels.', 'Aalborg', 'Central Community Room', 20],
  ['Urban gardening', 'Learn to grow herbs on a small balcony.', 'Copenhagen', 'Community Garden', 18],
  ['Podcast workshop', 'Plan and record a short conversation using a phone.', 'Aarhus', 'Media Room', 16],
  ['Weekend walking group', 'Meet for a relaxed walk through the park.', 'Odense', 'South Park Entrance', 30],
  ['First web page', 'Build a simple page with HTML and CSS.', 'Aalborg', 'Learning Lab', 20]
];

const connection = await pool.getConnection();
try {
  const [counts] = await connection.query(`
    SELECT (SELECT COUNT(*) FROM users) + (SELECT COUNT(*) FROM events) +
           (SELECT COUNT(*) FROM bookings) + (SELECT COUNT(*) FROM venues) +
           (SELECT COUNT(*) FROM user_profiles) AS total
  `);
  if (counts[0].total > 0) {
    console.log('Seed skipped: the database already contains data. Nothing was changed.');
  } else {
    if (!process.env.DEMO_PASSWORD || Buffer.byteLength(process.env.DEMO_PASSWORD) > 72 || process.env.DEMO_PASSWORD.length < 8) {
      throw new Error('Set DEMO_PASSWORD to 8–72 bytes before seeding.');
    }
    await connection.beginTransaction();
    const userIds = [];
    const interests = ['creative workshops', 'music', 'board games', 'photography', 'yoga'];
    for (const [index, [name, email]] of people.entries()) {
      const password = index === 0 && process.env.SEED_DEMO_LOGIN !== 'false'
        ? process.env.DEMO_PASSWORD : randomBytes(24).toString('hex');
      const hash = await bcrypt.hash(password, 12);
      const [result] = await connection.execute(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [name, `${email}@example.com`, hash]
      );
      userIds.push(result.insertId);
      await connection.execute('INSERT INTO user_profiles (user_id, home_city, bio) VALUES (?, ?, ?)',
        [result.insertId, eventData[index][2], `I enjoy ${interests[index % interests.length]} and meeting new people.`]);
    }
    const venueIds = [];
    for (const [, , city, venue] of eventData) {
      const [result] = await connection.execute('INSERT INTO venues (name, city) VALUES (?, ?)', [venue, city]);
      venueIds.push(result.insertId);
    }
    const eventIds = [];
    for (const [index, [title, description, , , capacity]] of eventData.entries()) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + 7 + index * 2);
      date.setUTCHours(16 + index % 3, 0, 0, 0);
      const [result] = await connection.execute(`
        INSERT INTO events (title, description, venue_id, starts_at, capacity, seats_left)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [title, description, venueIds[index], date.toISOString().slice(0, 19).replace('T', ' '), capacity, capacity]);
      eventIds.push(result.insertId);
    }
    for (let index = 0; index < 30; index++) {
      const userId = userIds[index % 20];
      const eventId = eventIds[index < 20 ? index : index - 13];
      await connection.execute('INSERT INTO bookings (user_id, event_id) VALUES (?, ?)', [userId, eventId]);
      await connection.execute('UPDATE events SET seats_left = seats_left - 1 WHERE id = ?', [eventId]);
    }
    await connection.commit();
    console.log('Created 20 users, 20 profiles, 20 venues, 20 events and 30 bookings.');
    console.log(process.env.SEED_DEMO_LOGIN === 'false' ? 'Demo login disabled. Register a new account.' : 'Demo email: emma@example.com. Password: DEMO_PASSWORD in .env.');
  }
} catch (error) {
  await connection.rollback();
  console.error('Seed failed:', error.code || error.message);
  process.exitCode = 1;
} finally {
  connection.release();
  await pool.end();
}
