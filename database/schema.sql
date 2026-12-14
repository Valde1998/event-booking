CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(80) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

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

CREATE TABLE events (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(120) NOT NULL,
    description VARCHAR(600) NOT NULL,
    venue_id INT NOT NULL,
    starts_at DATETIME NOT NULL,
    capacity INT NOT NULL,
    seats_left INT NOT NULL,
    CHECK (capacity > 0),
    CHECK (seats_left >= 0 AND seats_left <= capacity),
    INDEX idx_events_venue_date (venue_id, starts_at),
    FOREIGN KEY (venue_id) REFERENCES venues(id)
) ENGINE=InnoDB;

CREATE TABLE bookings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    event_id INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_event (user_id, event_id),
    INDEX idx_bookings_event (event_id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (event_id) REFERENCES events(id)
) ENGINE=InnoDB;

-- Docker creates event_app first. Replace its broad default permissions.
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'event_app'@'%';
GRANT SELECT, INSERT ON event_booking.users TO 'event_app'@'%';
GRANT SELECT, INSERT ON event_booking.user_profiles TO 'event_app'@'%';
GRANT UPDATE (home_city, bio) ON event_booking.user_profiles TO 'event_app'@'%';
GRANT SELECT ON event_booking.venues TO 'event_app'@'%';
GRANT SELECT ON event_booking.events TO 'event_app'@'%';
GRANT UPDATE (seats_left) ON event_booking.events TO 'event_app'@'%';
GRANT SELECT, INSERT, DELETE ON event_booking.bookings TO 'event_app'@'%';
