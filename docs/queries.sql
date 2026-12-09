-- Run in the event_booking database. These examples do not change application data.
USE event_booking;
-- Match the MySQL 8.4 database collation when using session variables.
SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;
SET @city = 'Copenhagen';
SET @user_id = 1;

-- 1. Upcoming events in a city, including remaining seats.
SELECT e.id, e.title, v.name AS venue, v.city, e.starts_at, e.seats_left
FROM events AS e
JOIN venues AS v ON v.id = e.venue_id
WHERE v.city = @city AND e.starts_at > UTC_TIMESTAMP()
ORDER BY e.starts_at, e.id
LIMIT 12;

-- 2. One user's bookings and the corresponding event information.
SELECT b.id, e.id AS event_id, e.title, v.city, v.name AS venue, e.starts_at, b.created_at
FROM bookings AS b
JOIN events AS e ON e.id = b.event_id
JOIN venues AS v ON v.id = e.venue_id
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

-- Inspect the new JOIN filter's plan; older city/date measurements used another schema.
EXPLAIN SELECT e.id, e.title, v.name AS venue, v.city, e.starts_at, e.seats_left
FROM events AS e
JOIN venues AS v ON v.id = e.venue_id
WHERE v.city = @city AND e.starts_at > UTC_TIMESTAMP()
ORDER BY e.starts_at, e.id
LIMIT 12;

-- Optional 1:1: users without profiles still appear, with NULL profile fields.
SELECT u.id, u.name, p.home_city, p.bio
FROM users AS u
LEFT JOIN user_profiles AS p ON p.user_id = u.id
WHERE u.id = @user_id;

-- 1:N: a venue may have zero, one or several events.
SELECT v.id, v.name, v.city, COUNT(e.id) AS event_count
FROM venues AS v
LEFT JOIN events AS e ON e.venue_id = v.id
GROUP BY v.id, v.name, v.city
ORDER BY v.id;
