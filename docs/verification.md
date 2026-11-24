# Verification

## Simplification — 24 November 2026

The event list now shows all upcoming events without pagination. City filtering, escaping, booking rules and security checks are retained. The existing integration-test assertion was updated for the complete fixture list. The speculative mixed integer/UUID strategy was removed from the migration design. All eight integration scenarios passed against MySQL after this change (9 tests including the enclosing test, 0 failures). The event-list check now verifies all 15 fixture events on one page, city filtering and escaped output. Booking, rollback, last-seat concurrency, ownership and the restricted database account still pass. Tests used their own randomly named scratch database, not the application tables. The older results below retain their original dates.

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

## Clean clone and recovery check — 18 November 2026

- Cloned local commit `573800a` into a separate directory, without `.env` or `node_modules`. `npm run setup` worked without installing packages locally; a second run kept the generated configuration unchanged.
- Followed the README's build/start/seed commands using a separate Compose name and `127.0.0.1:14180` to avoid the existing app. Both services became healthy, `/health` returned HTTP 200, and the seed created 20 users, 20 events and 30 bookings.
- All eight integration scenarios passed again (9 tests including the enclosing test, 0 failures). Full-row checksums confirmed that the tests left this clone's seeded application data unchanged.
- Created a `mysqldump` using the flags in [deployment.md](deployment.md) and restored it into a second Compose project's fresh MySQL volume with separate generated credentials. Only synthetic seed data was used.
- Read the restored tables through the limited application account. Counts and SHA-256 checksums of every ordered row matched the source, including password hashes and dates. There were zero orphan bookings and zero seat-counter mismatches.
- Restarted the restored database and repeated the comparison successfully. This verifies local dump/restore and persistence; it does not verify an off-server cloud backup.

On 19 November, the two temporary projects' containers, networks and volumes were removed after checking their project labels. The original app volume was preserved. The local test checkout remains under Git-ignored `.local/verification-20261118` because filesystem cleanup was blocked by the environment. No database tests were repeated during this cleanup.

## Index measurement

Run with `docker compose --profile tools run --rm tools npm run measure`.

The 20 seeded events used `idx_events_city_date` with a range scan and an estimate of 5 matching rows. A separate temporary table contained 20,000 generated events, including 200 in Copenhagen. It was removed when the measurement finished.

| Temporary table | Plan | Rows actually read | Observed completion time |
| --- | --- | --- | --- |
| Before index | Table scan, filter and sort | 20,000 | 16.2 ms |
| After `(city, starts_at)` index | Index range scan | 200 | 1.32 ms |

These are one local `EXPLAIN ANALYZE` run, not a production benchmark or a guaranteed speedup. The main evidence is the changed access plan and reduced row reads. The extra generated rows are measurement data, not the app's realistic seed data.

## Still outstanding

Cloud deployment has not been performed: a usable cloud subscription, server and DNS name are needed. Public DNS/certificate issuance, external access, persistence on the actual cloud server and recovery from its off-server backup remain unverified. The local HTTPS and restore checks above do not complete that requirement. See [deployment.md](deployment.md).

MongoDB, Neo4j and migration are designs with query examples, not implemented alternatives. Their queries have not been executed against those databases.

## Further code cleanup — 24 November 2026

The homepage now uses a plain event query with the optional city parameter. The extra already-booked badge and its correlated subquery were removed; bookings remain visible under My bookings. Duplicate attempts are still rejected by the unique constraint and transaction. Views and public files use ordinary paths from the project root. All eight integration scenarios passed again (9 tests including the enclosing test). No app-data seeding was run.
