-- Run in the event_booking database. These examples do not change application data.
USE event_booking;
-- Match the MySQL 8.4 database collation when using session variables.
SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;
SET @city = 'Copenhagen';
SET @user_id = 1;

-- 1. Upcoming events in a city, including remaining seats.
SELECT id, title, venue, starts_at, seats_left
FROM events
WHERE city = @city AND starts_at > UTC_TIMESTAMP()
ORDER BY starts_at, id
LIMIT 12;

-- 2. One user's bookings and the corresponding event information.
SELECT b.id, e.id AS event_id, e.title, e.city, e.venue, e.starts_at, b.created_at
FROM bookings AS b
JOIN events AS e ON e.id = b.event_id
WHERE b.user_id = @user_id
ORDER BY e.starts_at, e.id;

-- 3. The five most popular events. LEFT JOIN includes events with no bookings.
SELECT e.id, e.title, COUNT(b.id) AS booking_count
FROM events AS e
LEFT JOIN bookings AS b ON b.event_id = e.id
GROUP BY e.id, e.title
ORDER BY booking_count DESC, e.id
LIMIT 5;

-- Integrity check: an empty result means every seat counter matches its bookings.
SELECT e.id, e.capacity, e.seats_left, COUNT(b.id) AS booking_count
FROM events AS e
LEFT JOIN bookings AS b ON b.event_id = e.id
GROUP BY e.id, e.capacity, e.seats_left
HAVING e.seats_left <> e.capacity - COUNT(b.id);

-- Inspect the filter's plan. See verification.md for measured results.
EXPLAIN SELECT id, title, venue, starts_at, seats_left
FROM events
WHERE city = @city AND starts_at > UTC_TIMESTAMP()
ORDER BY starts_at, id
LIMIT 12;
