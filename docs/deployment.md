# Cloud setup

Status: prepared but not deployed. A cloud account/server and domain are still needed. A local Docker run does not satisfy the cloud requirement.

The production setup runs the same app and MySQL on one Linux server. Caddy handles HTTPS. Only ports 80 and 443 are public; MySQL and the Node port stay inside Docker. This keeps the project small, but the server is a single point of failure.

1. Choose a Linux cloud server with Docker Engine and Compose 2.24.4 or newer. Check the provider's price before creating it.
2. Copy the project to the server without `node_modules`, `.env` or `.local`. Set a DNS name to the server's public IP and allow ports 80/443 in its firewall.
3. Create a fresh `.env` on that server with `npm run setup` (Node 24 required for this command). Set `DOMAIN` to the DNS name. Use fresh passwords and `SESSION_SECRET`; do not copy the local demo environment.
4. Start MySQL and seed it before opening the web app to visitors. The seed skips a database that already contains data.

```sh
docker compose -f compose.yml -f compose.production.yml up -d --wait db
docker compose -f compose.yml -f compose.production.yml --profile tools run --build --rm tools
docker compose -f compose.yml -f compose.production.yml up -d --build
```

The production seed gives all sample users random passwords. Register a new account through HTTPS. Do not run the local test service on production. The web container receives only the limited `event_app` password; the administrator password is used by MySQL and the separate setup service.

Before recording deployment as complete, open the HTTPS URL, register, book and cancel a seat, then restart the containers and check persistence. Check that MySQL port 3306 and app port 3000 are inaccessible publicly. Record the date and actual URL in `verification.md`.

Run this from the project directory to take a consistent InnoDB dump. Store a copy off the server in private storage.

```sh
umask 077
mkdir -p ~/event-booking-backups
docker compose -f compose.yml -f compose.production.yml exec -T db sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction event_booking' \
  > "${HOME}/event-booking-backups/event-booking-$(date -u +%Y%m%dT%H%M%SZ).sql"
```

Test the dump on a separate MySQL database before relying on it. Check the event and booking counts and run the seat consistency query in `docs/queries.sql`.

References: [Caddy HTTPS](https://caddyserver.com/docs/automatic-https), [Compose file merging](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/).
