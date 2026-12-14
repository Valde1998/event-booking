db = db.getSiblingDB('event_booking');

db.users.createIndex({ email: 1 }, { unique: true });
db.venues.createIndex({ name: 1, city: 1 }, { unique: true });
db.events.createIndex({ 'venue.city': 1, startsAt: 1 });
db.events.createIndex({ 'bookings.userId': 1 });


const city = 'Copenhagen';
const userId = 1;

db.events.find(
  { 'venue.city': city, startsAt: { $gt: new Date() } },
  { title: 1, venue: 1, startsAt: 1, seatsLeft: 1 }
).sort({ startsAt: 1, _id: 1 }).limit(12);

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

db.events.aggregate([
  { $project: { title: 1, bookingCount: { $size: '$bookings' } } },
  { $sort: { bookingCount: -1, _id: 1 } },
  { $limit: 5 }
]);

db.users.findOne({ _id: userId }, { name: 1, profile: 1 });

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
}

function cancelBooking(eventId, userId, bookingId) {
  return db.events.updateOne(
    { _id: eventId, startsAt: { $gt: new Date() }, bookings: { $elemMatch: { id: bookingId, userId } } },
    { $pull: { bookings: { id: bookingId, userId } }, $inc: { seatsLeft: 1 } }
  );
}
