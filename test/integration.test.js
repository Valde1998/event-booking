import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

// Tests need an administrator connection, but only change their own scratch database.
if (process.env.ALLOW_TESTS !== 'true' || process.env.NODE_ENV === 'production') {
  throw new Error('Run tests with the Compose tools service, outside production.');
}

test('MySQL and web application integration', async (t) => {
  const suffix = `${process.pid}_${randomBytes(4).toString('hex')}`;
  const database = `event_booking_test_${suffix}`;
  const account = `eb_test_${suffix}`;
  const password = randomBytes(24).toString('hex');
  const demoPassword = 'TestingEvents2026!';
  let admin, pool, server, databaseCreated = false, accountCreated = false;

  t.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    if (pool) await pool.end();
    if (admin) {
      try {
        if (databaseCreated) await admin.query(`DROP DATABASE \`${database}\``);
      } finally {
        try {
          if (accountCreated) await admin.query(`DROP USER '${account}'@'%'`);
        } finally {
          await admin.end();
        }
      }
    }
  });

  admin = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    timezone: 'Z'
  });
  await admin.query(`CREATE DATABASE \`${database}\``);
  databaseCreated = true;
  await admin.query(`USE \`${database}\``);
  const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
  for (const statement of schema.split(/^REVOKE\b/m)[0].split(';').filter(sql => sql.trim())) {
    await admin.query(statement);
  }
  // These names and the password are generated above, never taken from user input.
  await admin.query(`CREATE USER '${account}'@'%' IDENTIFIED BY '${password}'`);
  accountCreated = true;
  for (const permission of [
    'SELECT, INSERT ON users', 'SELECT, INSERT ON user_profiles', 'UPDATE (home_city, bio) ON user_profiles',
    'SELECT ON venues', 'SELECT ON events',
    'UPDATE (seats_left) ON events', 'SELECT, INSERT, DELETE ON bookings'
  ]) {
    const [rights, table] = permission.split(' ON ');
    await admin.query(`GRANT ${rights} ON \`${database}\`.${table} TO '${account}'@'%'`);
  }

  const hash = await bcrypt.hash(demoPassword, 4);
  for (let i = 1; i <= 3; i++) {
    await admin.execute('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [`Test User ${i}`, `user${i}@example.com`, hash]);
  }
  const profileCity = '<b>Copenhagen</b>';
  const profileBio = '<script>alert(2)</script>';
  await admin.execute('INSERT INTO user_profiles (user_id, home_city, bio) VALUES (1, ?, ?)', [profileCity, profileBio]);
  const venueIds = new Map();
  for (const city of ['Copenhagen', 'Aarhus']) {
    const [result] = await admin.execute('INSERT INTO venues (name, city) VALUES (?, ?)', ['Test venue', city]);
    venueIds.set(city, result.insertId);
  }
  async function addEvent(title, capacity = 3, days = 10, city = 'Copenhagen') {
    const [result] = await admin.execute(`
      INSERT INTO events (title, description, venue_id, starts_at, capacity, seats_left)
      VALUES (?, 'A small test event.', ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? DAY), ?, ?)
    `, [title, venueIds.get(city), days, capacity, capacity]);
    return result.insertId;
  }
  for (let i = 1; i <= 15; i++) {
    await addEvent(i === 1 ? '<script>alert(1)</script>' : `Event ${i}`, 3, i + 10,
      i % 2 ? 'Copenhagen' : 'Aarhus');
  }

  process.env.DB_NAME = database;
  process.env.DB_USER = account;
  process.env.DB_PASSWORD = password;
  process.env.SESSION_SECRET ||= randomBytes(32).toString('hex');
  ({ pool } = await import('../src/db.js'));
  const { app } = await import('../src/app.js');
  const { bookEvent, cancelBooking } = await import('../src/bookings.js');
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Keep both the session cookie and its signature, like a browser does.
  function browser() {
    const cookies = new Map();
    let csrf;
    return {
      async request(path, form) {
        const headers = { cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; ') };
        if (form) headers['content-type'] = 'application/x-www-form-urlencoded';
        const response = await fetch(baseUrl + path, {
          method: form ? 'POST' : 'GET', headers, redirect: 'manual',
          body: form ? new URLSearchParams(form) : undefined
        });
        for (const cookie of response.headers.getSetCookie()) {
          const pair = cookie.split(';')[0];
          const split = pair.indexOf('=');
          const name = pair.slice(0, split), value = pair.slice(split + 1);
          if (value) cookies.set(name, value);
          else cookies.delete(name);
        }
        const body = await response.text();
        csrf = body.match(/name="_csrf" value="([^"]+)"/)?.[1] || csrf;
        return { status: response.status, location: response.headers.get('location'), body, headers: response.headers };
      },
      post(path, form = {}) { return this.request(path, { _csrf: csrf, ...form }); },
      tamper() { cookies.set('event_session', Buffer.from('{"userId":1}').toString('base64')); }
    };
  }
  async function signIn(client, email = 'user1@example.com', loginPassword = demoPassword) {
    await client.request('/login');
    const response = await client.post('/login', { email, password: loginPassword });
    assert.equal(response.location, '/');
    await client.request('/');
  }
  async function state(eventId) {
    const [rows] = await admin.execute(`
      SELECT seats_left, (SELECT COUNT(*) FROM bookings WHERE event_id = e.id) AS bookings
      FROM events e WHERE id = ?
    `, [eventId]);
    return rows[0];
  }

  await t.test('registration hashes passwords; login, escaping and logout work', async () => {
    const client = browser();
    const page = await client.request('/register');
    assert.equal(page.status, 200);
    assert.match(page.headers.getSetCookie().join(';'), /httponly/i);
    assert.match(page.headers.getSetCookie().join(';'), /samesite=lax/i);
    const name = '<img src=x onerror=alert(1)>';
    const registered = await client.post('/register', { name, email: 'new@example.com', password: demoPassword });
    assert.equal(registered.location, '/');
    const home = await client.request('/');
    assert.match(home.body, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.ok(!home.body.includes(name));
    const [users] = await admin.execute('SELECT password_hash FROM users WHERE email = ?', ['new@example.com']);
    assert.notEqual(users[0].password_hash, demoPassword);
    assert.equal(await bcrypt.compare(demoPassword, users[0].password_hash), true);
    await client.post('/logout');
    assert.equal((await client.request('/bookings')).location, '/login');
    await client.request('/login');
    assert.equal((await client.post('/login', { email: 'new@example.com', password: 'incorrect' })).location, '/login');
    assert.match((await client.request('/login')).body, /Incorrect email or password/);
    await signIn(client, 'new@example.com');
    assert.equal((await client.request('/bookings')).status, 200);
    client.tamper();
    assert.equal((await client.request('/bookings')).location, '/login');
  });

  await t.test('CSRF and SQL injection attempts cannot change or bypass accounts', async () => {
    for (const options of [
      { method: 'POST' },
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }
    ]) {
      const response = await fetch(baseUrl + '/register', options);
      assert.equal(response.status, 403);
      await response.text();
    }
    const client = browser();
    await client.request('/register');
    const response = await client.request('/register', {
      name: 'Forged', email: 'forged@example.com', password: demoPassword
    });
    assert.equal(response.status, 403);
    const [rows] = await admin.execute('SELECT COUNT(*) AS count FROM users WHERE email = ?', ['forged@example.com']);
    assert.equal(rows[0].count, 0);
    await client.request('/login');
    assert.equal((await client.post('/login', { email: "' OR 1=1 -- ", password: demoPassword })).location, '/login');
    assert.equal((await client.request('/bookings')).location, '/login');
  });

  await t.test('events are escaped and filtered', async () => {
    const client = browser();
    const home = await client.request('/');
    assert.match(home.body, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.ok(!home.body.includes('<script>alert(1)</script>'));
    assert.equal((home.body.match(/<article class="card">/g) || []).length, 15);
    const filtered = await client.request('/?city=Aarhus');
    assert.match(filtered.body, /<h2>Event 2<\/h2>/);
    assert.ok(!filtered.body.includes('<h2>Event 3</h2>'));
    const injected = await client.request('/?city=' + encodeURIComponent("' OR 1=1 -- "));
    assert.equal(injected.status, 200);
    assert.match(injected.body, /No upcoming events found/);
  });

  await t.test('profiles are optional one-to-one and venues support many events', async () => {
    await assert.rejects(admin.execute(
      'INSERT INTO user_profiles (user_id, home_city, bio) VALUES (1, ?, ?)', ['Aarhus', 'Duplicate profile']
    ), error => error.code === 'ER_DUP_ENTRY');
    await assert.rejects(admin.execute(
      'INSERT INTO user_profiles (user_id, home_city, bio) VALUES (999999, ?, ?)', ['Aarhus', 'Missing user']
    ), error => error.code === 'ER_NO_REFERENCED_ROW_2');
    await assert.rejects(admin.execute(`
      INSERT INTO events (title, description, venue_id, starts_at, capacity, seats_left)
      VALUES ('Invalid venue', 'No venue exists', 999999, UTC_TIMESTAMP(), 1, 1)
    `), error => error.code === 'ER_NO_REFERENCED_ROW_2');
    const [shared] = await admin.execute(`
      SELECT v.id, COUNT(e.id) AS event_count
      FROM venues v JOIN events e ON e.venue_id = v.id
      WHERE v.id = ? GROUP BY v.id
    `, [venueIds.get('Copenhagen')]);
    assert.ok(shared[0].event_count > 1);

    const withProfile = browser();
    await signIn(withProfile);
    const bookings = await withProfile.request('/bookings');
    assert.equal(bookings.status, 200);
    assert.match(bookings.body, /&lt;b&gt;Copenhagen&lt;\/b&gt;/);
    assert.match(bookings.body, /&lt;script&gt;alert\(2\)&lt;\/script&gt;/);
    assert.ok(!bookings.body.includes(profileBio));

    const withoutProfile = browser();
    await signIn(withoutProfile, 'user3@example.com');
    const empty = await withoutProfile.request('/bookings');
    assert.equal(empty.status, 200);
    assert.ok(!empty.body.includes('Home city:'));
  });

  await t.test('profile editing is private, validated and escaped', async () => {
    const anonymous = browser();
    assert.equal((await anonymous.request('/profile')).location, '/login');
    await anonymous.request('/login');
    assert.equal((await anonymous.post('/profile', { home_city: 'Aarhus', bio: 'Not signed in' })).location, '/login');

    const client = browser();
    await signIn(client);
    const page = await client.request('/profile');
    assert.equal(page.status, 200);
    assert.match(page.body, /&lt;b&gt;Copenhagen&lt;\/b&gt;/);
    assert.match(page.body, /&lt;script&gt;alert\(2\)&lt;\/script&gt;/);
    const [[before]] = await admin.execute('SELECT * FROM user_profiles WHERE user_id = 1');
    assert.equal((await client.request('/profile', { home_city: 'Aarhus', bio: 'Missing token' })).status, 403);
    for (const form of [
      { home_city: 'x'.repeat(81), bio: 'Too long' },
      { home_city: 'Aarhus', bio: 'x'.repeat(161) },
      { bio: 'Missing city field' }
    ]) {
      assert.equal((await client.post('/profile', form)).status, 400);
    }
    const [[unchanged]] = await admin.execute('SELECT * FROM user_profiles WHERE user_id = 1');
    assert.deepEqual(unchanged, before);

    const bio = '<script>alert(3)</script>';
    const saved = await client.post('/profile', { user_id: '2', home_city: ' Aarhus ', bio });
    assert.equal(saved.location, '/profile');
    const [[profile]] = await admin.execute('SELECT * FROM user_profiles WHERE user_id = 1');
    assert.deepEqual(profile, { user_id: 1, home_city: 'Aarhus', bio });
    const [other] = await admin.execute('SELECT * FROM user_profiles WHERE user_id = 2');
    assert.equal(other.length, 0);
    const updated = await client.request('/profile');
    assert.match(updated.body, /Your profile has been updated/);
    assert.match(updated.body, /value="Aarhus"/);
    assert.match(updated.body, /&lt;script&gt;alert\(3\)&lt;\/script&gt;/);
    assert.ok(!updated.body.includes(bio));
    assert.match((await client.request('/bookings')).body, /&lt;script&gt;alert\(3\)&lt;\/script&gt;/);
  });

  await t.test('a user without a profile can save and edit one optional profile', async () => {
    const client = browser();
    await signIn(client, 'user3@example.com');
    assert.equal((await client.request('/profile')).status, 200);
    const homeCity = 'c'.repeat(80), bio = 'b'.repeat(160);
    assert.equal((await client.post('/profile', { home_city: homeCity, bio })).location, '/profile');
    const [[created]] = await admin.execute('SELECT * FROM user_profiles WHERE user_id = 3');
    assert.deepEqual(created, { user_id: 3, home_city: homeCity, bio });
    await client.request('/profile');
    await client.post('/profile', { home_city: '', bio: 'Bio without a city' });
    const [profiles] = await admin.execute('SELECT * FROM user_profiles WHERE user_id = 3');
    assert.deepEqual(profiles, [{ user_id: 3, home_city: '', bio: 'Bio without a city' }]);
    const bookings = await client.request('/bookings');
    assert.match(bookings.body, /Bio without a city/);
    assert.ok(!bookings.body.includes('Home city:'));
    await client.post('/profile', { home_city: '', bio: '' });
    const [[cleared]] = await admin.execute('SELECT * FROM user_profiles WHERE user_id = 3');
    assert.deepEqual(cleared, { user_id: 3, home_city: '', bio: '' });
  });

  await t.test('booking and cancellation work through the web forms', async () => {
    const owner = browser(), other = browser();
    await signIn(owner);
    assert.equal((await owner.post('/events/2/book')).location, '/bookings');
    assert.match((await owner.request('/bookings')).body, /Event 2/);
    const [rows] = await admin.execute('SELECT id FROM bookings WHERE user_id = 1 AND event_id = 2');
    const bookingId = rows[0].id;
    await signIn(other, 'user2@example.com');
    await other.post(`/bookings/${bookingId}/cancel`);
    assert.match((await other.request('/bookings')).body, /Booking not found/);
    assert.deepEqual(await state(2), { seats_left: 2, bookings: 1 });
    await owner.post(`/bookings/${bookingId}/cancel`);
    assert.match((await owner.request('/bookings')).body, /has been cancelled/);
    assert.deepEqual(await state(2), { seats_left: 3, bookings: 0 });
  });

  await t.test('duplicate and foreign-key failures roll back the seat change', async () => {
    const eventId = await addEvent('Rollback example', 3);
    await bookEvent(1, eventId);
    await assert.rejects(bookEvent(1, eventId), error => error.status === 409);
    assert.deepEqual(await state(eventId), { seats_left: 2, bookings: 1 });
    await assert.rejects(bookEvent(999999, eventId), error => error.code === 'ER_NO_REFERENCED_ROW_2');
    assert.deepEqual(await state(eventId), { seats_left: 2, bookings: 1 });
    const pastEvent = await addEvent('Past event', 2, -1);
    await assert.rejects(bookEvent(1, pastEvent), error => error.status === 409);
    assert.deepEqual(await state(pastEvent), { seats_left: 2, bookings: 0 });
  });

  await t.test('two simultaneous requests cannot book the same last seat', async () => {
    const eventId = await addEvent('One place left', 1);
    const results = await Promise.allSettled([bookEvent(1, eventId), bookEvent(2, eventId)]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.find(result => result.status === 'rejected').reason.status, 409);
    assert.deepEqual(await state(eventId), { seats_left: 0, bookings: 1 });
  });

  await t.test('only the owner can cancel; repeated and concurrent cancellation add one seat', async () => {
    const eventId = await addEvent('Cancellation example', 2);
    await bookEvent(1, eventId);
    const [rows] = await admin.execute('SELECT id FROM bookings WHERE event_id = ?', [eventId]);
    const bookingId = rows[0].id;
    await assert.rejects(cancelBooking(2, bookingId), error => error.status === 404);
    assert.deepEqual(await state(eventId), { seats_left: 1, bookings: 1 });
    const results = await Promise.allSettled([cancelBooking(1, bookingId), cancelBooking(1, bookingId)]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.find(result => result.status === 'rejected').reason.status, 404);
    await assert.rejects(cancelBooking(1, bookingId), error => error.status === 404);
    assert.deepEqual(await state(eventId), { seats_left: 2, bookings: 0 });
  });

  await t.test('the application database account cannot perform administrator operations', async () => {
    for (const sql of [
      'CREATE TABLE forbidden (id INT)', 'DROP TABLE events',
      'DELETE FROM users WHERE id = 999999',
      'UPDATE events SET capacity = capacity WHERE id = 1',
      'UPDATE venues SET name = name WHERE id = 1',
      'DELETE FROM user_profiles WHERE user_id = 1',
      'UPDATE user_profiles SET user_id = user_id WHERE user_id = 1',
      'SELECT User FROM mysql.user'
    ]) {
      await assert.rejects(pool.query(sql), error => [1044, 1142, 1143, 1227].includes(error.errno));
    }
  });
});
