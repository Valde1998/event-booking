# Project requirements

Working source: *Databases2 – Project description* (`Databases2 - Project.docx`, the October copy), supplemented by the course catalogue's synopsis requirements. This checklist was updated on 9 December 2026. Valdemar's individual group is registered in WISEflow. The app and MySQL are deployed with public HTTPS; cloud persistence and off-server backup recovery were checked on 2 December with the earlier three-table model.

The requested five-table extension adds an optional one-to-one profile and a one-to-many venue/event relationship. User/event many-to-many through bookings already existed. This is a learning choice, not a newly discovered minimum-table requirement. The migration and revised seed passed local checks on 8 December, and the five-table system was deployed and checked on 9 December. The older checks below retain their original scope.

| Requirement | Files and evidence | Status |
| --- | --- | --- |
| Suitable database and related data model | [Database design](database.md), [schema](../database/schema.sql): users, user_profiles, venues, events and bookings; 1:0..1, 1:N and M:N | Implemented; local and cloud migration verified |
| At least 20 realistic rows per entity where possible | [Seed](../scripts/seed.js): 20 users, 20 profiles, 20 venues, 20 events and 30 bookings | Fresh seed and preserved-data migration verified; repeat seed unchanged |
| Backend integration through ORM or native queries | [Routes](../src/app.js), [connection pool](../src/db.js): parameterized native queries | Tested locally |
| Transactions for related changes | [Booking service](../src/bookings.js): event row lock, commit/rollback; [tests](../test/integration.test.js) cover the last seat, duplicates and cancellation | Tested locally |
| Relevant indexes | [Schema](../database/schema.sql): venues(city), events(venue_id,starts_at), booking keys; [measurement](../scripts/measure-index.js) | New JOIN plan and temporary venue/date measurement verified locally |
| Password hashing and SQL injection protection | [Routes](../src/app.js): bcrypt and placeholders; integration tests include hashing and injection attempts | Local suite passed; targeted cloud login/cookie checks passed |
| Admin and least-privilege app accounts | [Schema grants](../database/schema.sql), [Compose](../compose.yml): root for setup, `event_app` for the backend; profiles allow SELECT, INSERT and UPDATE of home_city/bio only; venues are read-only | Covered by isolated integration tests |
| Two alternative database designs | [MongoDB and Neo4j models](database.md), [MongoDB queries](mongodb.js), [Cypher queries](neo4j.cypher) | Designed, not executed |
| Compare integrity, normalization, security and queries | [Comparison](database.md#comparison) | Documented |
| Strong query examples for each design | [MySQL](queries.sql), [MongoDB](mongodb.js), [Neo4j](neo4j.cypher) | Revised SQL executed as event_app; alternatives remain unexecuted designs |
| Describe migration to both alternatives | [Migration plan](database.md#migration-plan): IDs, hashes, dates, mapping, validation and rollback | Designed, not performed |
| Docker Compose development environment | [Compose](../compose.yml), [startup guide](../README.md), [clean-clone check](verification.md) | Fresh clone, setup, build and tests passed |
| Cloud production environment for app and database | [Production Compose](../compose.production.yml), [shared-server override](../compose.server.yml), [cloud runbook](deployment.md), [checks](verification.md) | Five-table migration, HTTPS, login and data preservation passed 9 December |
| Reflection synopsis of 3–5 standard pages | `SYNOPSIS.md` and the final Word/PDF in the Databases 2 school folder; 7,200–12,000 characters including spaces and references | Word/PDF update records the revised model and dated checks; own review remains |

Before the five-table extension, the local integration run passed all eight scenarios on 8 December (9 reported tests including the enclosing test, 9 passes and 0 failures, about 13.2 seconds). It used a scratch database and account, leaving the application data untouched. Separately, only the dates of the 20 local synthetic events were moved forward for the demonstration; snapshots confirmed that all other fields, users and bookings were unchanged. The local homepage, Copenhagen filter and health endpoint then returned HTTP 200. See [verification](verification.md) for the dated evidence and revised checks.

The local backup/restore check from 18 November preserved 20 users, 20 events and 30 bookings. Cloud checks on 2 December preserved 21/20/30, including all exact field values; the extra user is one synthetic demo account. The exact off-server backup was recovered in a separate database and checked again after restart. Recovery is a supporting safety check from the teaching material, not an extra named DOCX submission. The cloud checks were not repeated on 8 December. Earlier measurements and browser checks retain their original dates in `verification.md`.

## Working decision and remaining submission work

On 22 November, Valdemar asked for a reasoned working decision without contacting the teachers. The newer, specific project DOCX takes priority: 20 rows per entity where possible, MySQL implemented, MongoDB/Neo4j designs and a migration description. The older introduction's 100 rows, three implementations, migrator app and AI integration remain supplementary earlier material. They do not trigger additional features. This prioritization is not a claim of separate teacher approval.

The catalogue and WISEflow were checked on 19 November: the reflection synopsis is 3–5 standard pages, and submission closes on 10 December 2026 at 12:00. The synopsis is in Danish to follow the catalogue's examination language; code, README and technical documentation stay in English. The final Word/PDF was prepared on 2 December with the cloud results included; Valdemar must review the reflection and code. The same dated cloud results are recorded in [verification.md](verification.md). The source was pushed to a private GitHub repository on 22 November; examiner access must be arranged before the examination. Hosting uses the Google Cloud free trial with an Ubuntu server and Docker Compose. Azure is not required by the assignment. Server access and public HTTPS were verified on 2 December; this documentation update does not repeat those cloud checks.

The local teaching material supports the existing approach: *Transactions and concurrency*, pp. 10–12 (explicit rollback), `locks.sql` and the paired deadlock examples; *Performance Optimization*, p. 52 (EXPLAIN and before/after measurement); *Database Security*, pp. 14, 20–22 and 32–34 (hashing, permissions and parameters). Its p. 45 also motivates backup/restore checks before production. These references add explanation, not new submission requirements.

The 9 December changes are deliberately uncommitted. Valdemar will review, commit and push them himself; the existing GitHub branch does not yet include this working-copy update.
