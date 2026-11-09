// Neo4j alternative design. Run statements separately after the proposed migration.
// These examples have not been executed and are not connected to the web app.
// Nodes: User {id,name,email,passwordHash}, Event {id,title,description,city,
// venue,startsAt,capacity,seatsLeft}. Relationship: BOOKED {id,createdAt}.

CREATE CONSTRAINT user_id IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE;
CREATE CONSTRAINT user_email IF NOT EXISTS FOR (u:User) REQUIRE u.email IS UNIQUE;
CREATE CONSTRAINT event_id IF NOT EXISTS FOR (e:Event) REQUIRE e.id IS UNIQUE;
CREATE CONSTRAINT booking_id IF NOT EXISTS FOR ()-[b:BOOKED]-() REQUIRE b.id IS UNIQUE;
CREATE INDEX event_city_date IF NOT EXISTS FOR (e:Event) ON (e.city, e.startsAt);

// 1. Upcoming events in a city.
MATCH (e:Event)
WHERE e.city = 'Copenhagen' AND e.startsAt > datetime()
RETURN e.id AS id, e.title AS title, e.venue AS venue,
       e.startsAt AS startsAt, e.seatsLeft AS seatsLeft
ORDER BY startsAt, id
LIMIT 12;

// 2. One user's bookings, including event details.
MATCH (:User {id: 1})-[b:BOOKED]->(e:Event)
RETURN b.id AS id, e.id AS eventId, e.title AS title, e.city AS city,
       e.venue AS venue, e.startsAt AS startsAt, b.createdAt AS createdAt
ORDER BY startsAt, eventId;

// 3. The five most popular events, including events with no bookings.
MATCH (e:Event)
OPTIONAL MATCH (:User)-[b:BOOKED]->(e)
RETURN e.id AS id, e.title AS title, count(b) AS bookingCount
ORDER BY bookingCount DESC, id
LIMIT 5;

// 4. Recommend available events through people with shared event bookings.
MATCH (me:User {id: 1})-[:BOOKED]->(:Event)<-[:BOOKED]-(other:User),
      (other)-[:BOOKED]->(suggestion:Event)
WHERE other <> me
  AND suggestion.startsAt > datetime()
  AND suggestion.seatsLeft > 0
  AND NOT EXISTS { MATCH (me)-[:BOOKED]->(suggestion) }
RETURN suggestion.id AS id, suggestion.title AS title,
       count(DISTINCT other) AS sharedAttendees
ORDER BY sharedAttendees DESC, id
LIMIT 5;

// A production backend would bind parameters (e.g. $userId), not concatenate input.
// Booking transaction design:
// 1. MATCH the event, SET e._bookingLock = true, then REMOVE e._bookingLock.
//    This takes a write lock held until the transaction finishes.
// 2. In the same transaction, check the date, seatsLeft, user and existing BOOKED.
// 3. CREATE the relationship and decrease seatsLeft, then commit.
// Roll back on failure. Cancellation must use the same event lock before checking,
// deleting the owned relationship and increasing seatsLeft.
// The unique booking ID constraint alone does not enforce a unique user/event pair.
