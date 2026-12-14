# Cloud setup

Live app: [Event Booking](https://event.35.214.235.227.sslip.io/). The five-table migration, data preservation, HTTPS and login were checked on 9 December 2026; see [verification.md](verification.md). The full restore/restart exercise below remains dated 2 December.

## Current server

The app runs on Google Cloud: Ubuntu 24.04.5 LTS, e2-standard-2 (2 vCPU/8 GB RAM), zone europe-west4-c and a 50 GB persistent disk. Docker 29.10.1 and Compose 5.8.1 came from Docker's official apt repository. Commands use `sudo docker`, following the course VPS guide.

Node 24 and MySQL 8.4 run in containers. One shared Caddy serves the three exam apps through separate hostnames. Public web ports are 80/443. Node listens on host loopback `127.0.0.1:3000`; MySQL has no host port. Administrative SSH uses Google IAP with a restricted TCP22 rule, not an unrestricted public SSH rule. No cloud API service account is attached to the VM.

The server uses a fresh private `.env` and three Compose files. The repository's [shared-server override](../compose.server.yml) restores Node's loopback port and puts the standalone proxy behind a profile. Caddy is shared, so the actual server starts only `db` and `web`. Keep the tools profile off except for deliberate initial setup.

On this server, from the project directory:

```sh
event_compose() {
  sudo docker compose -p event-booking-prod -f compose.yml -f compose.production.yml -f compose.server.yml "$@"
}
event_compose ps
event_compose up -d --build db web
```

For a dedicated server running only Event Booking, the existing standalone setup uses two files and its own Caddy. After setting up the fresh database and seed:

```sh
sudo docker compose -p event-booking-prod -f compose.yml -f compose.production.yml up -d --build
```

Use the three-file command above on the shared exam server to avoid a second proxy competing for ports 80/443.

When upgrading an existing five-table database for profile editing, back it up and run the two statements in `database/migrations/002-profile-editing.sql` as root. This adds only INSERT and UPDATE(home_city, bio) on `user_profiles`. It does not change application data. Fresh databases receive these permissions from `database/schema.sql`; the migration runner also applies them when used for an upgrade.

For a fresh deployment, copy code without local `.env`, databases or dependencies. Create new database passwords and `SESSION_SECRET` from `.env.example`, set `DOMAIN`, and start/seed MySQL before starting web. The production seed assigns random sample-user passwords. Its events are dated relative to the first seed day. It skips a database that already contains data; never reseed a live database to refresh dates.

The normal seed has 20 users, 20 profiles, 20 venues, 20 events and 30 bookings. The cloud has **21 users, 20 profiles, 20 venues, 20 events and 30 bookings**, because one synthetic demonstration account was registered through HTTPS. That extra user has no profile. This is demo data, not a higher assignment requirement. New visitors can register; local demo passwords do not work in production.

The server's public IP is ephemeral. Keep the VM running: stop/start may change its IP and hostname. The account remains a free trial. This single server is still a single point of failure.

## Private backup

Use the function above in the server project directory. Avoid schema changes while dumping. SQL backups contain email addresses and password hashes, so keep them outside Git and store a private copy away from the server.

```sh
umask 077
mkdir -p "$HOME/event-booking-backups"
backup="$HOME/event-booking-backups/event-booking-$(date -u +%Y%m%dT%H%M%SZ).sql"
test ! -e "$backup" && test ! -e "$backup.partial" &&
event_compose exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --no-tablespaces --set-gtid-purged=OFF event_booking' \
  < /dev/null > "$backup.partial" && test -s "$backup.partial" && mv "$backup.partial" "$backup"
```

Only a successful dump becomes a final `.sql` file. `/dev/null` prevents Compose from consuming later commands if this runs through an SSH script. A `.partial` file is unfinished. The dump contains app tables/data; fresh database accounts and grants come from `database/schema.sql`.

## Isolated restore

Use a separate project copy with new environment secrets and a new project name/volume. Start only its database. Keep the dump outside the repository and set its actual path below.

```sh
backup="$HOME/event-booking-backups/event-booking-YYYYMMDDTHHMMSSZ.sql"
restore_project="event-booking-restore-$(date -u +%Y%m%d%H%M%S)"
sudo docker compose -p "$restore_project" -f compose.yml up -d --wait db < /dev/null &&
sudo docker compose -p "$restore_project" -f compose.yml exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot event_booking' < "$backup"
```

Never import a test dump into the live database. Compare every table's fields, counts and seat consistency with the source, then restart this test database and compare again. Stop only the restore database afterwards and keep its volume:

```sh
sudo docker compose -p "$restore_project" -f compose.yml stop db < /dev/null
```

On 2 December the exact off-server backup was restored into a separate database. All fields matched before and after a restart. The restore container was stopped and its volume retained. This verifies one recovery, not an automatic backup schedule.

References: [Google IAP](https://docs.cloud.google.com/iap/docs/using-tcp-forwarding), [Caddy HTTPS](https://caddyserver.com/docs/automatic-https), [Compose merging](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/), [MySQL backups](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html), [MySQL restore](https://dev.mysql.com/doc/refman/8.4/en/reloading-sql-format-dumps.html).
