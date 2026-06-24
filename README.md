# Flash Sale System

Flash sale platform with a **React** frontend, **serverless API** (API Gateway + Lambda), **PostgreSQL**, and **Redis**.

## Table of contents

- [Documentation](#documentation)
- [Prerequisites](#prerequisites)
- [Run locally](#run-locally)
  - [1. Backend (API server)](#1-backend-api-server)
  - [2. Frontend (dev server)](#2-frontend-dev-server)
  - [Configure sale dates](#configure-sale-dates)
- [Tests](#tests)
  - [Unit tests](#unit-tests)
- [Teardown](#teardown)

## Documentation

- [Architecture](docs/architecture.md) — system design, component choices, purchase flow, local vs AWS deployment, and trade-offs.
- [Testing](docs/testing.md) — Artillery smoke, light, and load tests against the local stack.
- [Testing reports](docs/testing-reports.md) — smoke, light, and load run summaries (read and purchase).

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) (Docker Desktop or equivalent) — required for the backend
- [Node.js](https://nodejs.org/) — use the version in [`.nvmrc`](.nvmrc) (`v24.17.0`); [nvm](https://github.com/nvm-sh/nvm) is recommended

## Run locally

Start the **backend first**, then the **frontend** in a second terminal.

### 1. Backend (API server)

From the repo root:

```bash
cd backend

docker compose up -d --wait
docker compose --profile deploy build serverless-deployer
docker compose --profile deploy run --rm serverless-deployer
```

This starts PostgreSQL and Redis, runs database migrations, and deploys the Lambdas and API Gateway to LocalStack.

When deployment finishes, the API is available at:

`http://localapi.execute-api.localhost.localstack.cloud:4566/local/api`

Quick check:

```bash
curl http://localapi.execute-api.localhost.localstack.cloud:4566/local/api/flash-sales
```

Redeploy after backend code changes (rebuilds Lambda zips, then pushes them to LocalStack). From the repo root:

```bash
cd backend
docker compose --profile deploy build serverless-deployer
docker compose --profile deploy run --rm serverless-deployer
```

### 2. Frontend (dev server)

In a **new terminal**, from the repo root:

```bash
cd frontend
npm install
npm run dev
```

Open the URL Vite prints (default: [http://localhost:5173](http://localhost:5173)).

The frontend reads the API base URL from [`frontend/.env.development`](frontend/.env.development):

```
VITE_API_URL=http://localapi.execute-api.localhost.localstack.cloud:4566/local/api
```

That URL is stable across redeploys — you normally do not need to change it.

### Configure sale dates

The initial flash sale window is **fixed in the database seed**, not relative to when you deploy:

- Migration: [`backend/service/src/shared/database/migrations/20260623120100_seed_initial_flash_sale_data.ts`](backend/service/src/shared/database/migrations/20260623120100_seed_initial_flash_sale_data.ts)
- Default range: **2026-06-23 10:00 UTC** → **2026-06-23 12:00 UTC**

`status` (`upcoming`, `active`, or `ended`) is computed from those timestamps and the current time. If the sale is not **active**, the **Buy Now** button is hidden.

You can change the window in the UI without editing the seed or calling the API manually:

1. Start the [frontend](#2-frontend-dev-server) and open the app in your browser.
2. On the flash sale card, click the **pencil** icon next to the date range.
3. Set **Start** and **End** so the current time falls within the range (date + hour).
4. Click **Save**.

The status badge, countdown, and **Buy Now** button update after save. The frontend calls `PUT /flash-sales/:id` with `startsAt` and `endsAt` (ISO 8601). See [Architecture — API surface](docs/architecture.md#api-surface) for the endpoint.

## Tests

Run the commands below from the repo root.

### Unit tests

Backend (no Docker required):

```bash
cd backend/service
npm install
npm test
```

Frontend:

```bash
cd frontend
npm install
npm test
```

For load and stress tests (requires a running backend), see [Testing](docs/testing.md).

## Teardown

LocalStack Lambda containers are not managed by Compose and must be removed before the network can be freed.

```bash
cd backend

docker compose stop localstack
docker rm -f $(docker ps -aq --filter "name=localstack-lambda") 2>/dev/null
docker compose --profile deploy down -v --remove-orphans
docker rmi backend-serverless-deployer 2>/dev/null
```

`db-migrate` and `serverless-deployer` use the `deploy` profile. Teardown must include `--profile deploy` or exited containers like `backend-db-migrate-1` are left behind. `--remove-orphans` cleans up one-off containers created by `compose run`.
