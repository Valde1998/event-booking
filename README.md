# Event Booking

[Live app](https://event.35.214.235.227.sslip.io/) · [Private source repository](https://github.com/Valde1998/event-booking)

The app and MySQL run on an Ubuntu server with Docker Compose and HTTPS. On 2 December, cloud login, booking/cancellation, persistence and recovery from an off-server backup passed. See [the recorded checks](docs/verification.md). The demo login below is for local use; register a new account on the live app.

A small Databases 2 project. Users can register, find events by city, book one seat and cancel their own bookings.

Built with Node.js, Express, EJS and MySQL. There are three tables: `users`, `events` and `bookings`.

Author: Valdemar Degn Thyboe Christensen (`Valde1998`). Individual project.
Codex helped with much of the code, configuration, tests and documentation.

## Daily start

This computer is already configured. Open the existing Linux environment from PowerShell:

```powershell
wsl -d WashWorld-OLA-Rootless -u ola --cd /mnt/c/Users/valde/Documents/GitHub/event-booking
```

Then run in WSL and keep that terminal open while using the app:

```sh
systemctl --user start docker
docker context use rootless
docker compose up -d
```

Open http://localhost:3000. Demo login: **emma@example.com** / **DemoBooking2026!**. After source changes, use `docker compose up -d --build`. Setup and seeding below are first-time steps. Start with [MIN-GUIDE.md](MIN-GUIDE.md) for a short Danish explanation and demo order.

## First-time setup

Requires Node.js 24 and Docker Compose. Follow this section on a new computer or checkout. On this Windows computer, open PowerShell in the project folder:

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

Open http://localhost:3000 and use the demo login above, or register your own account. The seed password is `DEMO_PASSWORD` in `.env`.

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
- [Cloud setup and backup](docs/deployment.md)
