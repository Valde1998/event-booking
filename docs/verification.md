# Verification

## Profile editing

My profile uses the existing EJS forms and lets a signed-in user save their home city and bio. The isolated MySQL integration suite passed all 11 scenarios (12 reported tests including the enclosing test). The added checks cover updating an existing profile, first save without a profile, ownership, CSRF, escaping, field limits and clearing optional values. The application account still cannot change `user_id` or delete profiles. Existing databases need migration `002-profile-editing.sql` for the added permissions.

## Five-table update — 8–9 December 2026

At Valdemar's request, the model now has `users`, optional `user_profiles`, `venues`, `events` and `bookings`. This adds examples of optional 1:1 and venue/event 1:N; the user/event M:N through bookings already existed. It is an extension for learning, not an additional minimum-table requirement from the project DOCX.

- On 8 December, the revised local integration suite passed all nine scenarios: 10 reported tests including the enclosing test, 10 passes and no failures (about 5.36 seconds). Besides the earlier booking/security scenarios, it checks the shared profile primary/foreign key, missing users/venues, multiple events at one venue, escaped profile text, login without a profile and read-only grants on the new tables. Tests use an isolated database and account.
- The old local database was backed up and first migrated in a separate clone. The real local migration then preserved every value in all 20 users and 30 bookings. Ordered SHA256 comparisons of events, reconstructed with `JOIN venues`, also preserved all 20 original event records, including location text, dates and seat counters. The new tables each contain 20 rows. Repeating the migration made no changes.
- A separate fresh-schema check created 20 users, 20 profiles, 20 venues, 20 events and 30 bookings. Repeating the seed left the snapshot unchanged. No live database was reseeded.
- The current city query used `idx_venues_city` (`ref`, estimated 5 venues) and `idx_events_venue_date` (`ref`, estimated 1 event per venue). Sorting across venues can still require a temporary result/filesort. A separate 20,000-row temporary-table example for one venue examined all rows without the event index and 200 with it. One observed EXPLAIN ANALYZE completion time was about 8.98 ms before and 0.776 ms after. This is an illustration, not a general performance guarantee; temporary synthetic venue IDs do not represent additional application data.
- On 9 December, the cloud database and original source were backed up, and the same migration was applied with the web service stopped. Before/after SHA256 comparisons preserved all original users, events/locations and bookings. Cloud counts are 21 users, 20 profiles, 20 venues, 20 events and 30 bookings. The existing extra demo user has no profile.
- After rebuilding, public HTTPS homepage and health returned 200, the simpler CSS was served, and the existing synthetic demo account could log in and view My bookings without a profile. Actual grants allow only SELECT on `venues` and `user_profiles`; the other limited grants remain unchanged. Profile/venue orphan counts and seat inconsistencies were zero. All revised SQL examples executed as `event_app`.
- A fresh five-table cloud dump was created after migration, copied to protected off-server storage and matched to the server SHA256. The earlier full restore/restart exercise below remains dated 2 December; it is not a new restore test of the revised model.
- The UI now uses a plain event list, neutral buttons and a smaller CSS file. A local browser check confirmed login, the optional profile display and the existing booking list. No new dependency or application framework was added.

Evidence is outside Git in the school's `tmp/db2-five-table-update-20261208` folder. Password-bearing dumps stay in protected private storage. The changes are an uncommitted working copy, as requested; Valdemar will commit and push them himself. MongoDB/Neo4j and migration to them remain designs. The earlier video records the former three-table model and UI; the learning folder identifies it as historical.

## Local recheck and demonstration dates — 8 December 2026

Codex reran the existing integration suite through the Compose tools service. It used a separate scratch database and application account, leaving the application's data untouched. All eight scenarios passed: 9 reported tests including the enclosing test, 9 passes and 0 failures, in about 13.2 seconds.

The scenarios cover registration and password hashing; login, escaping and logout; CSRF and SQL injection protection; event filtering and escaping; booking/cancellation through web forms; duplicate and foreign-key rollback; last-seat concurrency; ownership and repeated/concurrent cancellation; and the limited application account.

For the local demonstration, only `starts_at` in the existing 20 synthetic events was moved forward by 45 days. Their dates now run from 20 December 2026 to 27 January 2027, keeping the same spacing and times. SHA256 comparisons before the change, immediately afterwards and after commit confirmed that every other event field, all 20 users and all 30 bookings were identical. No schema, seed/reset, account or cloud data change was made. A matching reversal SQL file was prepared and its plan checked; reversal was not executed.

After the date change, the local homepage returned HTTP 200 with 20 event cards, the Copenhagen filter returned HTTP 200 with 5 cards, and `/health` returned HTTP 200 with `ok: true`. The post-commit snapshot still matched. The local evidence is kept outside Git: `local-event-dates-before.json`, `local-event-dates-after.json`, `local-event-dates-postcommit.json`, `local-event-date-http-check.json` and `undo-local-event-date-refresh.sql` in the school's `tmp/db2-screencast-20261207` folder.

These are local checks. The cloud results below retain their original 2 December date and were not repeated. MongoDB, Neo4j and migration remain designs. This recheck does not resolve the differing scope in the older introduction and the project DOCX.

## Cloud check — 2 December 2026

Public app: [https://event.35.214.235.227.sslip.io/](https://event.35.214.235.227.sslip.io/). The uploaded source was revision `e2e9e1f`. Codex ran these targeted checks; they do not mean I have personally reviewed and demonstrated every part yet.

- Public HTTPS worked with normal certificate validation. HTTP redirected to HTTPS. The health endpoint returned 200; public ports 3000/3306 were inaccessible from the test computer.
- Registered one synthetic account with a randomly generated password. Cloud counts are 21 users, 20 events and 30 bookings; the normal seed remains 20/20/30. No private passwords or cookies were put in Git.
- Wrong login was rejected. Missing CSRF returned 403 for login and booking, and the rejected booking left all fields unchanged. Signed cookies had Secure, HttpOnly, SameSite=Lax and no Domain attribute.
- Copenhagen filtering returned five matching events. One booking reduced seats by one; cancelling that same booking restored every field to its previous value. There were no inconsistent seat counters.
- The web process ran as UID1000. Actual `event_app` grants matched the schema: SELECT/INSERT on users, SELECT and UPDATE(seats_left) on events, and SELECT/INSERT/DELETE on bookings. No CREATE, DROP or broad ALL grant.
- Recreated only the production database/web containers while keeping their volume. The complete ordered data fingerprint and counts matched afterwards, and HTTPS login worked. A later continuation checked the same baseline without another production recreation.
- Copied a 9,861-byte SQL backup to private storage on the computer and verified its SHA256 against the server copy. The exact off-server copy was then returned and restored under a new project with fresh credentials and its own volume. No live database was overwritten.
- All fields in all three restored tables matched the live source, including password hashes and dates. Counts were 21/20/30, with zero seat inconsistencies. The fingerprint still matched after restarting the restore database. Its container was then stopped and its volume kept.
- Final live HTTPS health and demo login passed. The backup file's Windows permissions allowed only Valdemar and SYSTEM.

The complete data SHA256 before/after recreation, after restore/restart and in the final live check was `1fe4c5ab645638988a8ee7d4a10c55764c42d2c6dca4288a08f1919e582fb29d`. Backup SHA256 was `24ebdf2f00de5d276e624aeea42af507fd6979a5bf533b8f8b8503369016404b`. Recovery finished at 22:08 CET.

These were HTTP/form and database checks with synthetic data. The full integration suite was last run locally on 24 November; it was not run against production. The cloud check is not a full security assessment or an automatic backup service. The earlier dated results below remain local checks.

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

Cloud HTTPS, persistence and off-server backup recovery passed on 2 December. I still need to review the code/reflection, rehearse the demonstration and arrange examiner access to the private repository. The final school documents must include the actual cloud results. See [deployment.md](deployment.md).

MongoDB, Neo4j and migration are designs with query examples, not implemented alternatives. Their queries have not been executed against those databases.

## Further code cleanup — 24 November 2026

The homepage now uses a plain event query with the optional city parameter. The extra already-booked badge and its correlated subquery were removed; bookings remain visible under My bookings. Duplicate attempts are still rejected by the unique constraint and transaction. Views and public files use ordinary paths from the project root. All eight integration scenarios passed again (9 tests including the enclosing test). No app-data seeding was run.
