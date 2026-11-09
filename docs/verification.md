# Verification

Checked locally on 29 October 2026 with Node.js 24.22.2, MySQL 8.4.13 and Docker Compose in WSL.

## Completed checks

- Built both images and started the app and database from an empty project volume. Both health checks passed.
- Seeded 20 users, 20 events and 30 bookings. A second seed run skipped existing data. Counts remained correct after a restart.
- Ran `npm test` through the tools service: all 8 scenarios passed (9 reported tests including the enclosing test).
- Tests cover registration/password hashing, login/logout, cookie tampering, CSRF, escaping, SQL injection attempts, city filtering and pagination.
- Booking tests cover duplicate and foreign-key rollback, past events, simultaneous last-seat bookings, ownership and repeated/concurrent cancellation.
- Permission tests rejected administrator operations. `SHOW GRANTS` on the actual app account also matched the permissions in `database.md`; changing event capacity was denied.
- All five queries in `queries.sql` ran successfully: upcoming events, user bookings, popularity, consistency and EXPLAIN. The consistency query returned no mismatches.
- Browser check: signed in as the demo user, filtered Copenhagen events, booked Introduction to SQL and cancelled that new booking. Layout checked at narrow and desktop widths.
- `npm audit --omit=dev --audit-level=high` reported no vulnerabilities at the time of checking.
- Development and merged production Compose configurations passed validation.

On 9 November 2026, all eight integration scenarios passed again against MySQL in a separate Compose project. The CSRF scenario now also checks that registration POSTs with no body or a JSON body return HTTP 403.

The production Compose setup also passed a local rehearsal on 9 November. MySQL was seeded before opening the app. Caddy served HTTPS with a locally trusted test certificate, and session cookies carried `Secure`, `HttpOnly` and `SameSite=Lax`. A temporary user registered and booked a real seat. The booking survived container recreation and could then be cancelled. The rehearsal used an isolated project bound to loopback. Its data was removed afterwards.

## Index measurement

Run with `docker compose --profile tools run --rm tools npm run measure`.

The 20 seeded events used `idx_events_city_date` with a range scan and an estimate of 5 matching rows. A separate temporary table contained 20,000 generated events, including 200 in Copenhagen. It was removed when the measurement finished.

| Temporary table | Plan | Rows actually read | Observed completion time |
| --- | --- | --- | --- |
| Before index | Table scan, filter and sort | 20,000 | 16.2 ms |
| After `(city, starts_at)` index | Index range scan | 200 | 1.32 ms |

These are one local `EXPLAIN ANALYZE` run, not a production benchmark or a guaranteed speedup. The main evidence is the changed access plan and reduced row reads. The extra generated rows are measurement data, not the app's realistic seed data.

## Still outstanding

Cloud deployment has not been performed: a cloud account/server and domain are needed. HTTPS, production access and production persistence remain unverified. See [deployment.md](deployment.md).

MongoDB, Neo4j and migration are designs with query examples, not implemented alternatives. Their queries have not been executed against those databases.
