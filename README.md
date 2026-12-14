# Event Booking

[Live app](https://event.35.214.235.227.sslip.io/) · [Private source repository](https://github.com/Valde1998/event-booking)

The app and MySQL run on an Ubuntu server with Docker Compose and HTTPS. 

After signing in, use **My profile** to save or edit your home city and bio.

## Local database in MySQL Workbench

Start the local project with `docker compose up -d`. The local override makes
MySQL available on this computer at `127.0.0.1:13306`.

Create a Standard TCP/IP connection with default schema `event_booking`.
Use `root` with `MYSQL_ROOT_PASSWORD` from your private `.env`, or `event_app`
with `DB_PASSWORD`. The production commands use explicit Compose files and
do not include this local override.
