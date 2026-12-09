// MongoDB alternative design, for mongosh after the proposed migration.
// These examples are not connected to the web app and have not been executed.
db = db.getSiblingDB('event_booking');

db.users.createIndex({ email: 1 }, { unique: true });
db.venues.createIndex({ name: 1, city: 1 }, { unique: true });
db.events.createIndex({ 'venue.city': 1, startsAt: 1 });
db.events.createIndex({ 'bookings.userId': 1 });

// users.profile is optional: { homeCity, bio }. No SQL profile row means no field.
// venues contains every { _id, name, city }, including venues without events.
// events.venue copies { id, name, city }; venue renames must update the copies.

const city = 'Copenhagen';
const userId = 1;

// 1. Upcoming events in a city. Exclude embedded bookings from the public result.
db.events.find(
  { 'venue.city': city, startsAt: { $gt: new Date() } },
  { title: 1, venue: 1, startsAt: 1, seatsLeft: 1 }
).sort({ startsAt: 1, _id: 1 }).limit(12);

// 2. The selected user's bookings, including event details.
db.events.aggregate([
  { $match: { 'bookings.userId': userId } },
  { $unwind: '$bookings' },
  { $match: { 'bookings.userId': userId } },
  { $project: {
    _id: 0, id: '$bookings.id', eventId: '$_id', title: 1,
    city: '$venue.city', venue: '$venue.name', venueId: '$venue.id',
    startsAt: 1, createdAt: '$bookings.createdAt'
  } },
  { $sort: { startsAt: 1, eventId: 1 } }
]);

// 3. The five most popular events, including those with an empty bookings array.
db.events.aggregate([
  { $project: { title: 1, bookingCount: { $size: '$bookings' } } },
  { $sort: { bookingCount: -1, _id: 1 } },
  { $limit: 5 }
]);

// 4. A user's optional profile. The password hash is not part of this result.
db.users.findOne({ _id: userId }, { name: 1, profile: 1 });

// Write examples are functions so loading this file does not create/cancel bookings.
// The backend validates the user exists and supplies a unique booking ID.
// Migrated IDs keep their original values and types.
function bookEvent(eventId, userId, newBookingId) {
  return db.events.updateOne(
    {
      _id: eventId,
      startsAt: { $gt: new Date() },
      seatsLeft: { $gt: 0 },
      'bookings.userId': { $ne: userId }
    },
    {
      $push: { bookings: { id: newBookingId, userId, createdAt: new Date() } },
      $inc: { seatsLeft: -1 }
    }
  );
  // modifiedCount === 1 means booked. Zero means the event did not meet the rules.
}

function cancelBooking(eventId, userId, bookingId) {
  return db.events.updateOne(
    { _id: eventId, startsAt: { $gt: new Date() }, bookings: { $elemMatch: { id: bookingId, userId } } },
    { $pull: { bookings: { id: bookingId, userId } }, $inc: { seatsLeft: 1 } }
  );
  // The match prevents repeated cancellation from incrementing seatsLeft again.
}
