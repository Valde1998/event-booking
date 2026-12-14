# Database design

Event Booking lets a user find an upcoming event, reserve one seat and cancel their own booking. MySQL is the main database. MongoDB and Neo4j below are alternative designs; they are not connected to the app.

## Requirements and model

- A user can book several events. An event can have several users.
- Each user can have only one booking for each event.
- An event cannot have more bookings than its capacity.
- A booking belongs to an existing user and event.
- A user may have zero or one profile with a home city and short bio.
- Every event uses one venue. A venue may host several events.
- Dates are stored and displayed in UTC. Cancelling removes the booking.

Conceptually, User and Event have a many-to-many relationship. Booking resolves it into two one-to-many relationships. The five InnoDB tables also show an optional one-to-one profile and a one-to-many venue/event relationship. The small extension was chosen for learning; the assignment does not prescribe five tables or all relationship types.

```mermaid
erDiagram
    users ||--o{ bookings : makes
    events ||--o{ bookings : receives
    users ||--o| user_profiles : has
    venues ||--o{ events : hosts
    users {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
    }
    user_profiles {
        int user_id PK, FK
        varchar home_city
        varchar bio
    }
    venues {
        int id PK
        varchar name
        varchar city
    }
    events {
        int id PK
        varchar title
        varchar description
        int venue_id FK
        datetime starts_at
        int capacity
        int seats_left
    }
    bookings {
        int id PK
        int user_id FK
        int event_id FK
        datetime created_at
    }
```

`user_profiles.user_id` is both the primary key and a foreign key to `users.id`. A profile must belong to a user, and the same user cannot have two profile rows. Registration does not create a profile. My profile saves the optional home city and bio with one parameterized `INSERT ... ON DUPLICATE KEY UPDATE`: the first save creates the row, and later saves edit it. The user ID always comes from the signed-in session. The app uses `LEFT JOIN` so users without profiles can still log in. My bookings displays any saved profile text. This is 1:0..1.

`events.venue_id` is not unique: several events can point to the same venue. The venue name and city are stored once. A unique `(name, city)` pair distinguishes venues that share a name in different cities. The seed contains 20 users, 20 profiles, 20 venues, 20 events and 30 bookings. A relationship's cardinality describes what the schema allows; not every venue has to host several seeded events.

Names and event details are not copied into each booking. `seats_left` is a deliberate stored counter: it should equal `capacity - number of bookings`. It makes availability easy to read, but every booking change must update the counter in the same transaction. Checks prevent negative capacity or an out-of-range counter; they cannot check this relationship across tables by themselves.

## Transactions and indexes

Booking starts a transaction and reads the event with `SELECT ... FOR UPDATE`. After checking the date and availability, it decrements `seats_left`, inserts the booking and commits. The unique user/event key rejects a duplicate booking. An error rolls both changes back. Two people competing for the last seat lock the same event row, so the second request checks the updated availability after the first commits.

Cancellation also locks the event first. It deletes only the current user's booking and returns a seat only if a row was deleted. Repeating a cancellation must not create an extra seat. The lock order is the same in both operations. This is how atomicity and isolation protect the booking rule; foreign keys, checks and unique keys protect other consistency rules. InnoDB persists committed changes, and the Docker volume retains data when containers are replaced.

`venues(city)` supports finding venues in a city. `events(venue_id, starts_at)` supports finding upcoming events for a venue; the query joins the two tables. Ordering results across several venues may still need a sort. `bookings(event_id)` supports event counts and the foreign key. The unique `(user_id, event_id)` index also helps find a user's bookings. Indexes cost storage and extra work on writes. See [verification.md](verification.md) for dated query plans; a small table can reasonably use a scan. The older `(city, starts_at)` measurements describe the previous model, not the current JOIN query.

[queries.sql](queries.sql) contains upcoming events, a user's bookings and event popularity queries. The app uses `mysql2.execute()` with placeholders for submitted values.

## Security

Passwords are stored as bcrypt hashes. Queries bind values instead of joining user input into SQL. The server checks the logged-in user when cancelling a booking.

Login uses a signed, HTTP-only cookie containing the user ID, a CSRF token and an expiry time. It contains no password; signing prevents changes but does not hide its contents. The server rejects expired sessions after two hours. Logging out clears this browser's cookie; this small app has no central session revocation.

The database admin account creates the schema, loads seed data and manages permissions. The web app connects as `event_app` with only:

| Table | Permissions |
| --- | --- |
| `users` | `SELECT`, `INSERT` |
| `user_profiles` | `SELECT`, `INSERT`, `UPDATE` on `home_city` and `bio` only |
| `venues` | `SELECT` |
| `events` | `SELECT`, `UPDATE` on `seats_left` only |
| `bookings` | `SELECT`, `INSERT`, `DELETE` |

The app cannot create tables, change grants, edit event titles or delete users. It cannot change a profile's `user_id` or delete profiles. Database permissions apply to tables and columns; the backend still enforces who owns each booking and profile. Root credentials are not passed to the web container. Production also needs HTTPS, private database access and separate strong secrets.

## MongoDB alternative

Use `users`, `venues` and `events` collections. Embed the optional profile in its user document and bookings in the corresponding event. Keep canonical venues, including unused venues, and copy venue details into event documents for simple event reads:

```javascript
{
  _id: 1, title: "Introduction to pottery",
  venue: { id: 1, name: "Harbour Workshop", city: "Copenhagen" },
  description: "An evening for beginners.",
  startsAt: ISODate("2026-12-01T17:00:00Z"), capacity: 12, seatsLeft: 11,
  bookings: [{ id: 1, userId: 1, createdAt: ISODate("2026-10-28T12:00:00Z") }]
}
```

A user document can contain the optional profile:

```javascript
{ _id: 1, name: "Emma Larsen", email: "emma@example.com",
  passwordHash: "...", profile: { homeCity: "Copenhagen", bio: "Enjoys workshops." } }
```

The canonical venue document stores its name and city:

```javascript
{ _id: 1, name: "Harbour Workshop", city: "Copenhagen" }
```

Omit `profile` when the SQL user has no profile row. Keeping it inside the user naturally allows at most one profile object. Venue IDs preserve the relationship, but the copied name and city are denormalized. Renaming a venue requires updating its event copies too. A separate venue reference without copied fields would avoid that duplication but need extra reads or `$lookup`.

A conditional `updateOne` can check the date, `seatsLeft > 0` and absence of that user, then `$push` a booking and `$inc` the counter together. One document update is atomic, so this avoids a transaction across collections for booking. The embedded array is suitable for these small events, whose capacity bounds its size. Large events or independent booking history would favour a separate collection. See [MongoDB atomicity](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/).

There are no foreign keys to `users` or `venues`: the app must validate those references. Unique indexes protect user emails and venue name/city pairs. A unique multikey index does **not** prevent duplicate user IDs inside one event's array; the conditional update must do that. Schema validation should require the fields, types and capacity limits. See [MongoDB unique indexes](https://www.mongodb.com/docs/manual/core/index-unique/).

[mongodb.js](mongodb.js) shows indexes, equivalent read queries and conditional booking/cancellation examples. An app account would need `find`/`insert` on users, `find` on venues and `find`/`update` on events, with schema/index administration kept separate. Build filters from validated values; never accept raw client query objects.

## Neo4j alternative

Use `(User)-[BOOKED {id, createdAt}]->(Event)-[:AT]->(Venue)`. Store optional `homeCity` and `bio` on User; absent properties mean no profile. This keeps at most one set of profile values without a separate profile node. Venue stores its ID, name and city once. IDs remain the exported integers. The app must enforce exactly one outgoing AT relationship per event. A relationship connects existing nodes, but duplicate user/event bookings still need a separate rule.

Create unique constraints for user ID, email, event ID, venue ID, venue name/city and booking relationship ID. Index venue city and event start time for the filter. A booking transaction must first take a write lock on the event, then check its date, remaining seats and existing relationship before creating `BOOKED` and decrementing the counter. Cancellation takes the same lock and updates both facts together. `MERGE` by itself is not the complete capacity/duplicate solution. See [Neo4j constraints](https://neo4j.com/docs/cypher-manual/current/schema/constraints/create-constraints/) and [concurrent access](https://neo4j.com/docs/operations-manual/current/database-internals/concurrent-data-access/).

[neo4j.cypher](neo4j.cypher) contains the equivalent read queries and a recommendation query: find events booked by people who share events with a user. This relationship traversal is the graph model's main advantage here. Production code would bind Cypher parameters and keep schema administration separate. Neo4j Community users have implied administrator privileges, so equivalent database least privilege needs an edition/provider supporting roles. See [Neo4j user management](https://neo4j.com/docs/operations-manual/current/authentication-authorization/manage-users/).

## Comparison

| Concern | MySQL | MongoDB design | Neo4j design |
| --- | --- | --- | --- |
| Integrity | Foreign keys, checks, unique pair | User references and array rules need app checks | Connected endpoints; booking rules need transaction logic |
| Structure | Five related tables; optional profile and shared venue | Profile in user; bookings and copied venue in event | Profile on User; Event AT Venue; User BOOKED Event |
| Booking changes | Transaction across event and booking | Atomic change to one event document | Transaction across node and relationship |
| Queries | Straightforward joins and counts | Convenient event reads; unwind for booking reports | Natural paths between attendees and events |
| Security | Table and column grants | Collection-specific custom roles | Fine-grained roles depend on edition/provider |
| Tradeoff | Joins and fixed schema | Growing arrays, copied venues, no foreign keys | More modelling/permission work for simple forms |

MySQL fits best because the main task is reliable booking with clear relationships. MongoDB suits event-centred data. Neo4j becomes more useful when recommendations and connections between attendees are central features.

## Migration plan

1. Pause writes and take a consistent MySQL snapshot of all five tables. Keep a backup and export explicit columns; do not export database credentials.
2. Validate unique emails, unique user/event pairs, venue name/city pairs and every foreign key. Check that each profile belongs to one user and each event to one venue. Check `seats_left = capacity - COUNT(bookings)` for each event. Reject inconsistent data before importing it.
3. Preserve integer IDs and bcrypt hashes. Convert SQL UTC datetimes to BSON dates for MongoDB and `datetime` values with `Z` for Neo4j. Rename snake_case fields to the camelCase fields shown above. Do not hash an existing hash again. References must retain the same ID type as their target.
4. For MongoDB, import all venues and users, embedding a profile only when one exists. Build each event with its venue ID, copied name/city and bookings array. For Neo4j, import User/Event/Venue nodes, put profile fields on User, then create one AT relation per event and one BOOKED relation per booking. Preserve unused venues as well as booking IDs and creation times.
5. Create constraints/indexes and validate schemas. Load into an empty target or upsert by preserved IDs, so a retry does not duplicate data. Run the same reads on source and target.
6. Compare user, profile, venue and event counts and all their fields, including every event-to-venue ID. Check absent profiles separately from existing empty profiles. Compare every booking tuple `(id, user_id, event_id, created_at)`. For MongoDB count embedded bookings; for Neo4j count BOOKED relationships and AT relationships. Compare availability and full user histories, including an event with no bookings and a full event.
7. Test duplicate booking, last-seat concurrency, cancellation and access restrictions against the target implementation. Keep writes paused until validation and cutover are complete. Only switch the app after these checks pass; retain the unchanged MySQL backup for rollback. If the target has accepted new writes, reconcile those changes before rolling back to MySQL; the old snapshot alone would lose them.

This is a migration design, not a claim that the alternatives or migration were implemented.
