# Cloud setup

Status: prepared but not deployed. A usable cloud subscription, server and DNS name are still needed. A local Docker run does not satisfy the cloud requirement.

The production setup runs the same app and MySQL on one Linux server. Caddy handles HTTPS. Only ports 80 and 443 are public; MySQL and the Node port stay inside Docker. This keeps the project small, but the server is a single point of failure.

1. Choose a Linux cloud server with Docker Engine, Compose 2.24.4 or newer and persistent disk storage for Docker's volumes. The server runs Node 24, MySQL 8.4 and Caddy 2 containers. Minimum RAM/CPU capacity has not been benchmarked; choose the size against the available budget and check memory/disk use after deployment.
2. Copy the project to the server without `node_modules`, `.env` or `.local`. Set a DNS name to the server's public IP and allow ports 80/443 in its firewall. Restrict administrative SSH access to your own IP. Keep ports 3000/3306 closed publicly and allow outbound access to download container images and obtain TLS certificates.
3. Create a fresh `.env` on that server with `npm run setup` (Node 24 required for this command). Set `DOMAIN` to the DNS name. Use fresh passwords and `SESSION_SECRET`; do not copy the local demo environment.
4. Start MySQL and seed it before opening the web app to visitors. The seed skips a database that already contains data.

```sh
docker compose -f compose.yml -f compose.production.yml up -d --wait db
docker compose -f compose.yml -f compose.production.yml --profile tools run --build --rm tools
docker compose -f compose.yml -f compose.production.yml up -d --build
```

The first seed dates the events relative to that day. A fresh exam deployment therefore gets upcoming events; an old local backup keeps its original dates.

The production seed gives all sample users random passwords. Register a new account through HTTPS. Do not run the local test service on production. The web container receives only the limited `event_app` password; the administrator password is used by MySQL and the separate setup service.

Before recording deployment as complete, open the HTTPS URL, register, book and cancel a seat, then restart the containers and check persistence. Check that MySQL port 3306 and app port 3000 are inaccessible publicly. Record the date and actual URL in `verification.md`.

Run this in a Linux/WSL shell from the project directory to take a consistent InnoDB dump. Avoid schema changes during the dump. Keep backups private: they contain email addresses and password hashes. Store a copy off the server in private storage; a Docker volume alone is not a backup.

```sh
umask 077
mkdir -p ~/event-booking-backups
backup="${HOME}/event-booking-backups/event-booking-$(date -u +%Y%m%dT%H%M%SZ).sql"
docker compose -f compose.yml -f compose.production.yml exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --no-tablespaces --set-gtid-purged=OFF event_booking' \
  > "$backup.partial" && test -s "$backup.partial" && mv "$backup.partial" "$backup"
```

Only a successful command creates the final `.sql` file. A `.partial` file is not a completed backup. This dump contains the application tables and data; database accounts and grants come from `database/schema.sql` when a fresh volume is initialized.

## Check a restore

Use a separate clean project copy with a fresh `.env` (`npm run setup`). Keep the backup outside the repository and set `backup` below to its actual path. These commands start only MySQL, with no public ports, under a new Compose project name.

```sh
backup="$HOME/event-booking-backups/event-booking-YYYYMMDDTHHMMSSZ.sql"
restore_project="event-booking-restore-$(date -u +%Y%m%d%H%M%S)"
docker compose -p "$restore_project" up -d --wait db && \
docker compose -p "$restore_project" exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot event_booking' < "$backup"

docker compose -p "$restore_project" exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot event_booking -e "SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM events) AS events, (SELECT COUNT(*) FROM bookings) AS bookings;"'
docker compose -p "$restore_project" exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_PASSWORD" mysql -uevent_app event_booking' < docs/queries.sql
```

Compare counts and sample records with the backup's source data. The seat consistency query should return no rows. Check a booking and its related user/event, and confirm that hashes and dates were preserved. Restart this test database and check again. Never import a test dump into the live database.

After checking the result, remove only this temporary restore project's containers and volume:

```sh
docker compose -p "$restore_project" down --volumes
```

Record the restore date and results in `verification.md`. A local restore test does not prove that an off-server backup of the deployed database can be recovered; repeat the exercise with that backup before relying on it.

References: [Caddy HTTPS](https://caddyserver.com/docs/automatic-https), [Compose file merging](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/), [MySQL backups](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html), [MySQL restore](https://dev.mysql.com/doc/refman/8.4/en/reloading-sql-format-dumps.html).
