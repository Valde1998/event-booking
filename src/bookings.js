import { pool } from './db.js';

function problem(message, status = 409) {
  return Object.assign(new Error(message), { status });
}

export async function bookEvent(userId, eventId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // Everyone booking this event must wait for the same row lock.
    const [events] = await connection.execute(
      'SELECT id, seats_left, starts_at > UTC_TIMESTAMP() AS upcoming FROM events WHERE id = ? FOR UPDATE',
      [eventId]
    );
    const event = events[0];
    if (!event) throw problem('Event not found.', 404);
    if (!event.upcoming) throw problem('This event has already started.');
    if (event.seats_left === 0) throw problem('This event is sold out.');

    await connection.execute('UPDATE events SET seats_left = seats_left - 1 WHERE id = ?', [eventId]);
    await connection.execute('INSERT INTO bookings (user_id, event_id) VALUES (?, ?)', [userId, eventId]);
    await connection.commit();
  } catch (error) {
    // A duplicate booking also rolls back the seat change.
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw problem('You have already booked this event.');
    throw error;
  } finally {
    connection.release();
  }
}

export async function cancelBooking(userId, bookingId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [bookings] = await connection.execute(
      'SELECT event_id FROM bookings WHERE id = ? AND user_id = ?', [bookingId, userId]
    );
    if (!bookings[0]) throw problem('Booking not found.', 404);
    const eventId = bookings[0].event_id;

    // Lock in the same order as bookEvent: event first, then booking.
    const [events] = await connection.execute(
      'SELECT starts_at > UTC_TIMESTAMP() AS upcoming FROM events WHERE id = ? FOR UPDATE', [eventId]
    );
    if (!events[0]?.upcoming) throw problem('A past booking cannot be cancelled.');
    const [result] = await connection.execute(
      'DELETE FROM bookings WHERE id = ? AND user_id = ?', [bookingId, userId]
    );
    if (result.affectedRows !== 1) throw problem('Booking not found.', 404);
    await connection.execute('UPDATE events SET seats_left = seats_left + 1 WHERE id = ?', [eventId]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
