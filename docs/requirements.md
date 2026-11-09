# Project requirements

Working source: *Databases2 – Project description* (`Databases2 - Project.docx`, the October copy). This checklist maps its requirements to the project as reviewed on 9 November 2026. It is not a claim that the cloud deployment is complete.

| Requirement | Files and evidence | Status |
| --- | --- | --- |
| Suitable database and related data model | [Database design](database.md), [schema](../database/schema.sql): MySQL, three tables, foreign keys and a unique user/event pair | Implemented |
| At least 20 realistic rows per entity where possible | [Seed](../scripts/seed.js): 20 users, 20 events, 30 bookings; initial counts and non-destructive rerun recorded in [verification](verification.md) | Tested locally |
| Backend integration through ORM or native queries | [Routes](../src/app.js), [connection pool](../src/db.js): parameterized native queries | Tested locally |
| Transactions for related changes | [Booking service](../src/bookings.js): event row lock, commit/rollback; [tests](../test/integration.test.js) cover the last seat, duplicates and cancellation | Tested locally |
| Relevant indexes | [Schema](../database/schema.sql), [measurement](../scripts/measure-index.js), dated EXPLAIN results in [verification](verification.md) | Measured locally |
| Password hashing and SQL injection protection | [Routes](../src/app.js): bcrypt and placeholders; integration tests include hashing and injection attempts | Tested locally; production pending |
| Admin and least-privilege app accounts | [Schema grants](../database/schema.sql), [Compose](../compose.yml): root for setup, `event_app` for the backend; permission tests and actual-account check in [verification](verification.md) | Tested locally; production pending |
| Two alternative database designs | [MongoDB and Neo4j models](database.md), [MongoDB queries](mongodb.js), [Cypher queries](neo4j.cypher) | Designed, not executed |
| Compare integrity, normalization, security and queries | [Comparison](database.md#comparison) | Documented |
| Strong query examples for each design | [MySQL](queries.sql), [MongoDB](mongodb.js), [Neo4j](neo4j.cypher) | MySQL executed; alternatives reviewed only |
| Describe migration to both alternatives | [Migration plan](database.md#migration-plan): IDs, hashes, dates, mapping, validation and rollback | Designed, not performed |
| Docker Compose development environment | [Compose](../compose.yml), [startup guide](../README.md), [verification](verification.md) | Tested locally |
| Cloud production environment for app and database | [Production Compose](../compose.production.yml), [cloud runbook](deployment.md), [HTTPS rehearsal](verification.md) | Local rehearsal passed; cloud deployment outstanding |

The latest recorded integration run passed all eight scenarios on 9 November. Earlier measurements and browser checks retain their original dates in `verification.md`.

## Scope still to confirm

The older `Introduction.pdf` asks for 100 rows, three implemented databases, a migrator app and AI integration. The newer project DOCX asks for 20 rows, two alternative designs and a migration description. The DOCX is the working source; the conflict has not been explicitly resolved by the teacher. Do not treat the older extras as completed or add them as confirmed requirements.

The DOCX does not specify a report length or final submission format. Confirm those and the final deadline in WISEflow. Cloud access, a chosen server and a public DNS name remain the practical prerequisites for completing deployment.

The local teaching material supports the existing approach: *Transactions and concurrency*, pp. 10–12 (explicit rollback), `locks.sql` and the paired deadlock examples; *Performance Optimization*, p. 52 (EXPLAIN and before/after measurement); *Database Security*, pp. 14, 20–22 and 32–34 (hashing, permissions and parameters). Its p. 45 also motivates backup/restore checks before production. These references add explanation, not new submission requirements.
