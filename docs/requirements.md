# Project requirements

Working source: *Databases2 – Project description* (`Databases2 - Project.docx`, the October copy), supplemented by the course catalogue's synopsis requirements. This checklist was updated on 22 November 2026. Valdemar's individual group is registered in WISEflow. Cloud deployment is still outstanding.

| Requirement | Files and evidence | Status |
| --- | --- | --- |
| Suitable database and related data model | [Database design](database.md), [schema](../database/schema.sql): MySQL, three tables, foreign keys and a unique user/event pair | Implemented |
| At least 20 realistic rows per entity where possible | [Seed](../scripts/seed.js): 20 users, 20 events, 30 bookings; initial counts and non-destructive rerun recorded in [verification](verification.md) | Tested locally |
| Backend integration through ORM or native queries | [Routes](../src/app.js), [connection pool](../src/db.js): parameterized native queries | Tested locally |
| Transactions for related changes | [Booking service](../src/bookings.js): event row lock, commit/rollback; [tests](../test/integration.test.js) cover the last seat, duplicates and cancellation | Tested locally |
| Relevant indexes | [Schema](../database/schema.sql), [measurement](../scripts/measure-index.js), dated EXPLAIN results in [verification](verification.md) | Measured locally |
| Password hashing and SQL injection protection | [Routes](../src/app.js): bcrypt and placeholders; integration tests include hashing and injection attempts | Tested locally; cloud verification pending |
| Admin and least-privilege app accounts | [Schema grants](../database/schema.sql), [Compose](../compose.yml): root for setup, `event_app` for the backend; permission tests and actual-account check in [verification](verification.md) | Tested locally; cloud verification pending |
| Two alternative database designs | [MongoDB and Neo4j models](database.md), [MongoDB queries](mongodb.js), [Cypher queries](neo4j.cypher) | Designed, not executed |
| Compare integrity, normalization, security and queries | [Comparison](database.md#comparison) | Documented |
| Strong query examples for each design | [MySQL](queries.sql), [MongoDB](mongodb.js), [Neo4j](neo4j.cypher) | MySQL executed; alternatives reviewed only |
| Describe migration to both alternatives | [Migration plan](database.md#migration-plan): IDs, hashes, dates, mapping, validation and rollback | Designed, not performed |
| Docker Compose development environment | [Compose](../compose.yml), [startup guide](../README.md), [clean-clone check](verification.md) | Fresh clone, setup, build and tests passed |
| Cloud production environment for app and database | [Production Compose](../compose.production.yml), [cloud runbook](deployment.md), [HTTPS rehearsal](verification.md) | Local rehearsal passed; cloud deployment outstanding |
| Reflection synopsis of 3–5 standard pages | `SYNOPSIS.md` in the Databases 2 school folder; 7,200–12,000 characters including spaces and references | Danish draft with a reflection proposal; own review and cloud results pending |

The latest integration run passed all eight scenarios on 24 November (9 reported tests including the enclosing test). The separate backup/restore check from 18 November preserved all 20 users, 20 events and 30 bookings, including their exact field values. Recovery is a supporting safety check from the teaching material, not an extra named DOCX submission. Earlier measurements and browser checks retain their original dates in `verification.md`.

## Working decision and remaining submission work

On 22 November, Valdemar asked for a reasoned working decision without contacting the teachers. The newer, specific project DOCX takes priority: 20 rows per entity where possible, MySQL implemented, MongoDB/Neo4j designs and a migration description. The older introduction's 100 rows, three implementations, migrator app and AI integration remain supplementary earlier material. They do not trigger additional features. This prioritization is not a claim of separate teacher approval.

The catalogue and WISEflow were checked on 19 November: the reflection synopsis is 3–5 standard pages, and submission closes on 10 December 2026 at 12:00. The synopsis is in Danish to follow the catalogue's examination language; code, README and technical documentation stay in English. A reflection proposal is written; Valdemar must review it and the code. Real cloud results are pending. The source was pushed to a private GitHub repository on 22 November; examiner access must be arranged before the examination. Cloud server access and pricing remain unresolved; the Azure support case was still open with only an automatic acknowledgement on 22 November.

The local teaching material supports the existing approach: *Transactions and concurrency*, pp. 10–12 (explicit rollback), `locks.sql` and the paired deadlock examples; *Performance Optimization*, p. 52 (EXPLAIN and before/after measurement); *Database Security*, pp. 14, 20–22 and 32–34 (hashing, permissions and parameters). Its p. 45 also motivates backup/restore checks before production. These references add explanation, not new submission requirements.
