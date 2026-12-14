CREATE CONSTRAINT user_id IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE;
CREATE CONSTRAINT user_email IF NOT EXISTS FOR (u:User) REQUIRE u.email IS UNIQUE;
CREATE CONSTRAINT event_id IF NOT EXISTS FOR (e:Event) REQUIRE e.id IS UNIQUE;
CREATE CONSTRAINT venue_id IF NOT EXISTS FOR (v:Venue) REQUIRE v.id IS UNIQUE;
CREATE CONSTRAINT venue_name_city IF NOT EXISTS FOR (v:Venue) REQUIRE (v.name, v.city) IS UNIQUE;
CREATE CONSTRAINT booking_id IF NOT EXISTS FOR ()-[b:BOOKED]-() REQUIRE b.id IS UNIQUE;
CREATE INDEX venue_city IF NOT EXISTS FOR (v:Venue) ON (v.city);
CREATE INDEX event_date IF NOT EXISTS FOR (e:Event) ON (e.startsAt);

MATCH (e:Event)-[:AT]->(v:Venue {city: 'Copenhagen'})
WHERE e.startsAt > datetime()
RETURN e.id AS id, e.title AS title, v.name AS venue,
       e.startsAt AS startsAt, e.seatsLeft AS seatsLeft
ORDER BY startsAt, id
LIMIT 12;

MATCH (:User {id: 1})-[b:BOOKED]->(e:Event)-[:AT]->(v:Venue)
RETURN b.id AS id, e.id AS eventId, e.title AS title, v.city AS city,
       v.name AS venue, e.startsAt AS startsAt, b.createdAt AS createdAt
ORDER BY startsAt, eventId;

MATCH (e:Event)
OPTIONAL MATCH (:User)-[b:BOOKED]->(e)
RETURN e.id AS id, e.title AS title, count(b) AS bookingCount
ORDER BY bookingCount DESC, id
LIMIT 5;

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

MATCH (u:User {id: 1})
RETURN u.id AS id, u.name AS name, u.homeCity AS homeCity, u.bio AS bio;
