import express from 'express';
import cookieSession from 'cookie-session';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { pool } from './db.js';
import { bookEvent, cancelBooking } from './bookings.js';

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 characters. Run npm run setup.');
}

export const app = express();
const production = process.env.NODE_ENV === 'production';
app.set('view engine', 'ejs');
app.set('views', './views');
if (production) app.set('trust proxy', 1); // The production app sits behind Caddy.
app.use(helmet());
app.use(express.static('public'));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(cookieSession({
  name: 'event_session',
  keys: [process.env.SESSION_SECRET],
  maxAge: 2 * 60 * 60 * 1000,
  httpOnly: true,
  sameSite: 'lax',
  secure: production
}));

app.get('/health', async (req, res) => {
  await pool.execute('SELECT 1');
  res.json({ status: 'ok' });
});

app.use(async (req, res, next) => {
  if (req.session.userId && (!req.session.expiresAt || req.session.expiresAt <= Date.now())) req.session = {};
  if (!req.session.csrfToken) req.session.csrfToken = randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  res.locals.message = req.session.message || null;
  delete req.session.message;
  res.locals.user = null;
  if (req.session.userId) {
    const [users] = await pool.execute(`
      SELECT u.id, u.name, u.email, p.home_city, p.bio
      FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `, [req.session.userId]);
    res.locals.user = users[0] || null;
  }
  next();
});

// A form from another site cannot know this session's CSRF token.
app.use((req, res, next) => {
  if (req.method === 'POST' && req.body?._csrf !== req.session.csrfToken) {
    return res.status(403).render('error', { status: 403, errorMessage: 'The form expired. Reload the page and try again.' });
  }
  next();
});

function flash(req, type, text) {
  req.session.message = { type, text };
}

function requireUser(req, res, next) {
  if (!res.locals.user) return res.redirect('/login');
  next();
}

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).render('error', {
    status: 429, errorMessage: 'Too many login attempts. Please try again in 15 minutes.'
  })
});

function validId(value) {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0 && Number(value) <= 2147483647;
}

app.get('/', async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : '';
  const parameters = [];
  let filter = 'e.starts_at > UTC_TIMESTAMP()';
  if (city) {
    filter += ' AND v.city = ?';
    parameters.push(city);
  }
  // The only interpolated SQL is fixed code. User values use placeholders.
  const [rows] = await pool.execute(`
    SELECT e.*, v.name AS venue, v.city
    FROM events e JOIN venues v ON v.id = e.venue_id
    WHERE ${filter} ORDER BY e.starts_at, e.id
  `, parameters);
  const [cities] = await pool.execute(`
    SELECT DISTINCT v.city FROM venues v
    JOIN events e ON e.venue_id = v.id ORDER BY v.city
  `);
  res.render('index', { events: rows, cities: cities.map(row => row.city), city });
});

app.get('/register', (req, res) => res.render('register'));
app.post('/register', loginLimit, async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!name || name.length > 80 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    flash(req, 'error', 'Enter a name, valid email and a password of at least 8 characters (at most 72 bytes).');
    return res.redirect('/register');
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [name, email, passwordHash]);
    req.session = { userId: result.insertId, csrfToken: randomBytes(24).toString('hex'), expiresAt: Date.now() + 2 * 60 * 60 * 1000 };
    flash(req, 'success', 'Your account is ready.');
    res.redirect('/');
  } catch (error) {
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    flash(req, 'error', 'An account with this email already exists.');
    res.redirect('/register');
  }
});

app.get('/login', (req, res) => res.render('login'));
app.post('/login', loginLimit, async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const [users] = await pool.execute('SELECT id, password_hash FROM users WHERE email = ?', [email.slice(0, 254)]);
  if (!users[0] || Buffer.byteLength(password, 'utf8') > 72 || !await bcrypt.compare(password, users[0].password_hash)) {
    flash(req, 'error', 'Incorrect email or password.');
    return res.redirect('/login');
  }
  req.session = { userId: users[0].id, csrfToken: randomBytes(24).toString('hex'), expiresAt: Date.now() + 2 * 60 * 60 * 1000 };
  res.redirect('/');
});

app.post('/logout', (req, res) => {
  req.session = null;
  res.redirect('/');
});

app.get('/profile', requireUser, (req, res) => {
  res.render('profile', { profile: res.locals.user, profileError: null });
});

app.post('/profile', requireUser, async (req, res) => {
  const homeCity = typeof req.body.home_city === 'string' ? req.body.home_city.trim() : '';
  const bio = typeof req.body.bio === 'string' ? req.body.bio.trim() : '';
  if (typeof req.body.home_city !== 'string' || typeof req.body.bio !== 'string'
      || homeCity.length > 80 || bio.length > 160) {
    return res.status(400).render('profile', {
      profile: { home_city: homeCity, bio },
      profileError: 'Use at most 80 characters for your home city and 160 for your bio.'
    });
  }
  await pool.execute(`
    INSERT INTO user_profiles (user_id, home_city, bio) VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE home_city = ?, bio = ?
  `, [res.locals.user.id, homeCity, bio, homeCity, bio]);
  flash(req, 'success', 'Your profile has been updated.');
  res.redirect('/profile');
});

app.get('/bookings', requireUser, async (req, res) => {
  const [bookings] = await pool.execute(`
    SELECT b.id, b.event_id, e.title, v.city, v.name AS venue, e.starts_at,
           e.starts_at > UTC_TIMESTAMP() AS upcoming
    FROM bookings b JOIN events e ON e.id = b.event_id
    JOIN venues v ON v.id = e.venue_id
    WHERE b.user_id = ? ORDER BY e.starts_at, b.id
  `, [res.locals.user.id]);
  res.render('bookings', { bookings });
});

app.post('/events/:id/book', requireUser, async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).render('error', { status: 400, errorMessage: 'Invalid event number.' });
  try {
    await bookEvent(res.locals.user.id, Number(req.params.id));
    flash(req, 'success', 'Your seat is booked.');
    res.redirect('/bookings');
  } catch (error) {
    if (!error.status) throw error;
    flash(req, 'error', error.message);
    res.redirect('/');
  }
});

app.post('/bookings/:id/cancel', requireUser, async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).render('error', { status: 400, errorMessage: 'Invalid booking number.' });
  try {
    await cancelBooking(res.locals.user.id, Number(req.params.id));
    flash(req, 'success', 'Your booking has been cancelled.');
  } catch (error) {
    if (!error.status) throw error;
    flash(req, 'error', error.message);
  }
  res.redirect('/bookings');
});

app.use((req, res) => res.status(404).render('error', { status: 404, errorMessage: 'Page not found.' }));
app.use((error, req, res, next) => {
  console.error('Request failed:', error.code || error.name);
  res.locals.user ??= null;
  res.locals.message ??= null;
  res.locals.csrfToken ??= '';
  res.status(500).render('error', { status: 500, errorMessage: 'Something went wrong. Please try again.' });
});
