# Lab 03: Run SeatSaathi with Compose

SeatSaathi runs on one VM, `ss-vm-01`, with Docker Compose. Priya has found three faults in the team's Compose file: bookings fail after a reboot, ticket PDFs never appear, and every deploy waits ten seconds for the PDF worker and then loses the ticket it was rendering. Your job: run the stack, find each fault with evidence, fix it, and prove the result with `verify.sh`.

- **Time:** 60 minutes
- **Environment:** Docker Engine 29 with Compose 5.8 (WSL 2 Ubuntu, Linux or macOS with Docker Engine)
- **Peak memory:** about 1.6 GB with the `core` and `obs` profiles running (estimate; CI measures it with `labs/infra/peak-mem.sh`)
- **Feeds:** portfolio project P1

## Done when

- `docker compose up --wait` brings the `core` profile up healthy within 90 seconds from a clean clone, and every core service has a healthcheck;
- the file defines `core` and `obs` profiles and has no top-level `version`;
- PostgreSQL is attached only to an internal network, and only `web` publishes a port, on `127.0.0.1`;
- a seat is booked end to end through `web` (`POST /api/bookings`, then `GET /api/bookings/<id>`);
- `docker compose stop ticket-pdf-worker` finishes in under 5 seconds;
- `./verify.sh` prints `PASS`.

## What you need

- Docker Engine 29, the Compose plugin 5.8 and buildx: `docker compose version` prints v5.8.x.
- `jq` and `curl`: `sudo apt-get install -y jq curl`.
- The repository on the Linux side (for example `~/seatsaathi-course`), never under `/mnt/c`.
- About 6 GB of free disk and 2 GB of free memory.
- Docker Engine rather than Docker Desktop: Desktop's file sharing maps file ownership and can hide the second fault.

## Files

| Path | What it is |
|---|---|
| `starter/` | The team's Compose project with the three faults: `compose.yaml`, `.env`, `web/nginx.conf`, `prometheus/prometheus.yml` |
| `solution/` | The reviewed project; CI runs `verify.sh` against it |
| `break.sh` | Copies `starter/` into `work/`, your working copy (`--force` starts again) |
| `verify.sh`, `verify.ps1` | The checks; `verify.ps1` runs `verify.sh` inside WSL from PowerShell |
| `expected-output.txt` | What a passing run looks like |
| `answers.md`, `unseal.sh` | The sealed answers; print them with `./unseal.sh` after you have tried |
| `cleanup.sh` | Removes the stack, its volumes and `work/`; keeps the images |

## Steps

1. **Build the images** (the Compose file uses `pull_policy: never`):
   ```bash
   cd ~/seatsaathi-course/labs/m03-compose
   ../apps/build-images.sh --no-push
   docker image ls 'localhost:5001/seatsaathi/*'
   ```
2. **Plant the faults and read the file:**
   ```bash
   ./break.sh && cd work
   docker compose config --profiles
   docker compose config --services
   ```
3. **Start the core profile and read the failure:**
   ```bash
   docker compose up --wait --wait-timeout 60
   docker compose ps -a
   ```
4. **Fault 1, evidence:** `docker compose logs booking-api --tail 40`, then prove that the service name resolves: `docker run --rm --network ss-m03_data nicolaka/netshoot:v0.17 dig +short postgres`. Fix the JDBC URL.
5. **Fault 2, evidence:**
   ```bash
   docker inspect --format '{{json .State.Health.Log}}' ss-m03-ticket-pdf-worker-1 | jq -r '.[-1].Output'
   docker compose exec -T ticket-pdf-worker id
   ls -ldn tickets
   ```
   If the worker keeps restarting, `docker compose run --rm --no-deps --entrypoint id ticket-pdf-worker` shows its UID from a fresh container. Fix the mount, then remove the root-owned folder without sudo: `docker run --rm -v "$PWD:/w" busybox:1.37 rm -rf /w/tickets`.
6. **Bring it up healthy:** `docker compose up --wait --wait-timeout 90 && docker compose ps`.
7. **Book a seat through `web`:**
   ```bash
   curl -s "http://127.0.0.1:8080/api/seats?route=BLR-PNQ&date=2027-03-14" | jq . | head -20
   curl -s -X POST http://127.0.0.1:8080/api/bookings -H 'Content-Type: application/json' \
     -d '{"route":"BLR-PNQ","date":"2027-03-14","seat":"L12","customer":"Kavya"}' | tee booking.json | jq .
   curl -s "http://127.0.0.1:8080/api/bookings/$(jq -r '.id // .bookingId' booking.json)" | jq .
   ```
8. **Fault 3, evidence:** `time docker compose stop ticket-pdf-worker`, `docker compose ps -a ticket-pdf-worker`, then `docker compose start ticket-pdf-worker && docker compose top ticket-pdf-worker`. Fix the worker, recreate it with `docker compose up -d --wait ticket-pdf-worker` and time the stop again.
9. **Check the network design:**
   ```bash
   docker compose ps --format json | jq -s -r 'flatten[] | [.Service, ([.Publishers[]? | select(.PublishedPort > 0) | "\(.URL):\(.PublishedPort)"] | join(","))] | @tsv'
   docker network inspect ss-m03_data --format '{{.Name}} internal={{.Internal}}'
   ```
10. **Add the obs profile** (name both profiles: `--profile` replaces `COMPOSE_PROFILES` from `.env`):
    ```bash
    docker compose --profile core --profile obs up --wait --wait-timeout 90
    docker compose --profile obs exec -T prometheus wget -qO- http://127.0.0.1:9090/api/v1/targets | jq -r '.data.activeTargets[] | "\(.labels.job)\t\(.health)"'
    ```
11. **Verify:** `cd .. && ./verify.sh`

The course app's lab page explains every step and what to look for in the output.

## Verify

```bash
./verify.sh            # checks work/
./verify.sh solution   # checks the reference solution
```

`verify.sh` recreates the stack from scratch: it removes the `ss-m03` containers and volumes, pre-pulls the public images, then times `docker compose up --detach --wait --wait-timeout 90`. It checks the file (no `version`, both profiles, healthchecks, no `localhost` database URL, no shell wrapper or `SS_IGNORE_SIGTERM` on the worker, a named volume for tickets), the published ports through `docker compose ps --format json`, that PostgreSQL is only on internal networks, a booking round trip through `web`, that the worker can write its folder, and that `docker compose stop ticket-pdf-worker` takes under 5 seconds without exit code 137. Each check prints `PASS:` or `FAIL:`; the last line is `PASS` or `FAIL`, and the exit code is 0 or 1.

CI (Ubuntu 24.04) runs, from the repository root:

```bash
labs/apps/build-images.sh --no-push
labs/m03-compose/verify.sh solution
labs/m03-compose/cleanup.sh
```

## If something goes wrong

| Symptom | Cause | Fix |
|---|---|---|
| `No such image: localhost:5001/seatsaathi/…` | The images were never built; `pull_policy: never` stops Compose from trying a registry | Run `../apps/build-images.sh --no-push` from this folder |
| `Bind for 127.0.0.1:8080 failed: port is already allocated` | Another stack or host process uses 8080 | `docker ps --filter publish=8080`, stop it, or set `WEB_PORT=18080` in `work/.env` |
| The worker still takes 10 s to stop | The `entrypoint:` override is still there, or the container was not recreated | Delete the override, run `docker compose up -d --wait ticket-pdf-worker`, check `docker compose top ticket-pdf-worker` |

## Clean-up

```bash
./cleanup.sh
docker system df
```

Everything runs locally, so there is no cloud cost. `cleanup.sh` keeps the SeatSaathi images for later labs.

## Reflection

Which of the three faults would Kubernetes have caught or prevented for you, and which would have hurt in exactly the same way after the move?

## Interface assumptions (for maintainers)

The lab runs the shared images from `labs/apps/` and assumes the following about them. If `labs/apps/compose.yaml` differs, align `starter/` and `solution/` with it.

- Images and tags are those in `src/content/SCENARIO.md`, built locally by `labs/apps/build-images.sh --no-push`.
- `seat-search` and `booking-api` use Spring Boot's DataSource and Redis auto-configuration, so the standard variables `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `SPRING_DATA_REDIS_HOST` and `SPRING_DATA_REDIS_PORT` override their defaults; Actuator listens on 8081 with the readiness group, and the images contain `wget` for the Compose healthcheck.
- `ticket-pdf-worker` runs as UID 10001, its image contains `python3` and a `/data/tickets` folder owned by that UID, it reads `VALKEY_HOST`, `VALKEY_PORT` and `TICKETS_DIR`, serves metrics on 9102, exits promptly on SIGTERM unless `SS_IGNORE_SIGTERM=true`, and starts with `python -m ticket_pdf_worker` (used only by the faulty entrypoint in `starter/`).
- `web` is built on an Alpine-based `nginx-unprivileged` image (it needs `wget` for its healthcheck) and serves its static files from `/usr/share/nginx/html`; the lab mounts its own `nginx.conf` with the `/api/seats` and `/api/bookings` routes.
- `POST /api/bookings` accepts `{"route","date","seat","customer"}` and returns the booking ID as `id` or `bookingId` (or in a `Location` header); `verify.sh` takes another body from `SS_BOOKING_JSON`.
