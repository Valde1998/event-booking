# Event Booking

[Private source repository](https://github.com/Valde1998/event-booking)

A small Databases 2 project. Users can register, find events by city, book one seat and cancel their own bookings.

Built with Node.js, Express, EJS and MySQL. There are three tables: `users`, `events` and `bookings`.

## Run locally

Requires Node.js 24 and Docker Compose. On this Windows computer, open PowerShell in the project folder:

```powershell
npm run setup
wsl -d WashWorld-OLA-Rootless -u ola
```

Then run these commands in WSL. Keep the terminal open while using the app:

```sh
cd /mnt/c/Users/valde/Documents/GitHub/event-booking
systemctl --user start docker
docker context use rootless
docker compose up -d --build
docker compose --profile tools run --build --rm tools
```

On other computers, run `npm run setup` and the two Compose commands from the project folder.

Open http://localhost:3000. Demo login: **emma@example.com** / **DemoBooking2026!** (`DEMO_PASSWORD` in `.env`). Or register your own account.

The seed creates 20 users, 20 events and 30 bookings. Running it again keeps existing data. Times are shown in UTC. `docker compose down` stops the app and keeps its data.

## Check the database

```sh
docker compose --profile tools run --build --rm tools npm test
docker compose --profile tools run --build --rm tools npm run measure
```

Tests use a separate temporary database. The index measurement uses temporary rows.

To follow the code, start with `database/schema.sql`, then `src/bookings.js` (transactions) and `src/app.js` (routes). Keep `.env` out of GitHub; it contains generated secrets.

- [Database design, alternatives and migration](docs/database.md)
- [Requirements and remaining work](docs/requirements.md)
- [Test results](docs/verification.md)
- [Cloud setup](docs/deployment.md) — prepared, not deployed yet.
