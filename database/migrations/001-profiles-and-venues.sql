-- Upgrade the original three-table database without reseeding it.
-- Take a backup and stop the web service first. MySQL DDL commits implicitly.
CREATE TABLE user_profiles (
    user_id INT PRIMARY KEY,
    home_city VARCHAR(80) NOT NULL,
    bio VARCHAR(160) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE venues (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    city VARCHAR(80) NOT NULL,
    UNIQUE KEY uq_venue_name_city (name, city),
    INDEX idx_venues_city (city)
) ENGINE=InnoDB;

INSERT INTO venues (name, city)
SELECT DISTINCT venue, city FROM events ORDER BY city, venue;

-- These are only the original fictional seed users, not later registrations.
INSERT INTO user_profiles (user_id, home_city, bio)
SELECT id,
       ELT(MOD(id - 1, 4) + 1, 'Copenhagen', 'Aarhus', 'Odense', 'Aalborg'),
       CONCAT('I enjoy ', ELT(MOD(id - 1, 5) + 1,
           'creative workshops', 'music', 'board games', 'photography', 'yoga'),
           ' and meeting new people.')
FROM users
WHERE email IN (
    'emma@example.com', 'oliver@example.com', 'sofia@example.com',
    'william@example.com', 'freja@example.com', 'noah@example.com',
    'alma@example.com', 'oscar@example.com', 'clara@example.com',
    'carl@example.com', 'ella@example.com', 'malthe@example.com',
    'ida@example.com', 'emil@example.com', 'agnes@example.com',
    'aksel@example.com', 'laura@example.com', 'victor@example.com',
    'anna@example.com', 'elias@example.com'
);

ALTER TABLE events ADD COLUMN venue_id INT NULL;
UPDATE events e JOIN venues v ON v.name = e.venue AND v.city = e.city
SET e.venue_id = v.id;

ALTER TABLE events
    MODIFY venue_id INT NOT NULL,
    DROP INDEX idx_events_city_date,
    ADD INDEX idx_events_venue_date (venue_id, starts_at),
    ADD CONSTRAINT fk_events_venue FOREIGN KEY (venue_id) REFERENCES venues(id),
    DROP COLUMN city,
    DROP COLUMN venue;

GRANT SELECT ON event_booking.user_profiles TO 'event_app'@'%';
GRANT SELECT ON event_booking.venues TO 'event_app'@'%';
