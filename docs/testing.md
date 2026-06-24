# Testing — local load tests

Artillery scenarios in [`testing/`](../testing/) exercise the **full local stack** (LocalStack API Gateway → Lambdas → PostgreSQL / Redis). They verify that read and purchase paths work under concurrent traffic.

These are **local integration load tests**, not production performance benchmarks. LocalStack runs on your laptop and degrades quickly under heavy load — that reflects the dev environment, not necessarily a bug in the application. **Load, stress, and spike tests cannot meaningfully benchmark the app on LocalStack** — see [What local deployment cannot benchmark](#what-local-deployment-cannot-benchmark).

## Table of contents

- [Prerequisites](#prerequisites)
- [Test profiles](#test-profiles)
  - [What each profile is for](#what-each-profile-is-for)
- [Scenarios](#scenarios)
  - [Read scenario](#read-scenario)
  - [Purchase scenario](#purchase-scenario)
- [Commands](#commands)
- [Interpreting results](#interpreting-results)
  - [Smoke — pass criteria](#smoke--pass-criteria)
  - [Light — pass criteria](#light--pass-criteria)
  - [Load — expectations on LocalStack](#load--expectations-on-localstack)
- [What local deployment cannot benchmark](#what-local-deployment-cannot-benchmark)
- [Why local load tests behave differently from production](#why-local-load-tests-behave-differently-from-production)
- [Recovery after a heavy run](#recovery-after-a-heavy-run)
- [Configuration reference](#configuration-reference)
- [Suggested workflow](#suggested-workflow)
- [Reports](testing-reports.md) — recorded smoke, light, and load run summaries

## Prerequisites

1. **Backend running** — follow [Run locally](../README.md#1-backend-api-server) in the README (Docker Compose up, deploy finished).
2. **Node.js** — `v24.17.0` (see [`.nvmrc`](../.nvmrc)).
3. **Install test dependencies** (once):

```bash
cd testing
npm install
```

Quick sanity check before running tests:

```bash
curl http://localapi.execute-api.localhost.localstack.cloud:4566/local/api/flash-sales
```

## Test profiles

Each scenario defines three Artillery **environments** (select with `-e smoke`, `-e light`, or `-e load`):

| Profile | Purpose | Read | Purchase |
|---------|---------|------|----------|
| **`smoke`** | Verify the happy path works | 1 virtual user | 1 virtual user |
| **`light`** | Routine local concurrency check | 2 users/sec × 20s | 2 users/sec × 20s |
| **`load`** | Push the local stack hard | 20 users/sec × 30s | Ramp 5→30 over 10s, then 30/sec × 30s |

### What each profile is for

- **Smoke** — run after deploy or when debugging. One user walks the full scenario; all HTTP calls should return expected status codes.
- **Light** — recommended for day-to-day local testing. Enough concurrency to catch integration issues without overwhelming LocalStack.
- **Load** — optional stress on the dev stack. Expect slow responses, timeouts, or a wedged LocalStack on a laptop. Use only when you are prepared to recover the stack afterward.

For terminology: smoke and light are **load tests** at low intensity. The `load` profile is closer to a **stress test** against LocalStack, not against AWS.

## Scenarios

### Read scenario

File: [`testing/scenarios/read.yml`](../testing/scenarios/read.yml)

Simulates browsing: list flash sales, then open one detail page.

1. `GET /local/api/flash-sales` — expect `200`, capture the first flash sale id
2. `GET /local/api/flash-sales/{id}` — expect `200`

### Purchase scenario

File: [`testing/scenarios/purchase.yml`](../testing/scenarios/purchase.yml)

Simulates a full purchase attempt:

1. `GET /local/api/flash-sales` — list and capture flash sale id
2. `GET /local/api/flash-sales/{id}` — detail and capture first product id
3. `POST /local/api/purchase` — unique `userIdentifier` per user via [`testing/processors/helpers.js`](../testing/processors/helpers.js)

The purchase step expects **`200`** (success) or **`400`** (out of stock, already purchased, sale not active, etc.). The scenario treats both as passing responses.

## Commands

From the `testing/` directory:

```bash
# Smoke (start here)
npm run smoke:read
npm run smoke:purchase

# Light load (recommended for local dev)
npm run light:read
npm run light:purchase

# Heavy load (may slow or break the local stack)
npm run load:read
npm run load:purchase
npm run load:purchase:report   # JSON report + HTML summary in testing/reports/
```

The `stress:*` scripts are aliases for `load:*` (kept for backward compatibility). They run the **same profiles** — there is no separate stress configuration.

> **Do not use `load:*` or `stress:*` to benchmark the application locally.** See [What local deployment cannot benchmark](#what-local-deployment-cannot-benchmark).

## Interpreting results

### Smoke — pass criteria

| Metric | Expected |
|--------|----------|
| `vusers.failed` | `0` |
| `vusers.completed` | equals `vusers.created` (1) |
| `http.codes.200` | 2 for read; 2+ for purchase (two GETs always `200`; POST `200` or `400`) |
| Response times | typically sub-second per request on a healthy stack |

A passing smoke read run: 1 user completed, 2× `200`, 0 failures, ~400 ms session length.

### Light — pass criteria

| Metric | Expected |
|--------|----------|
| `vusers.failed` | `0` (or very low) |
| Most users completed | majority of ~40 spawned users finish |
| No mass `ERR_SOCKET_TIMEOUT` | timeouts indicate overload, not necessarily an application bug |

### Load — expectations on LocalStack

Heavy runs often **fail locally** with `ERR_SOCKET_TIMEOUT` while the stack is saturated. These tests run against **LocalStack on a laptop**, not API Gateway + Lambda on **AWS**.

**When `load:read` or `load:purchase` fails with mass timeouts: this is environment saturation, not a broken API.** Smoke and light passing on the same stack confirms both paths work at reasonable local concurrency. The failure pattern does not mean the application is incorrect — it means the emulated local stack cannot sustain 20–30 users/sec (purchase is heavier: three HTTP steps plus Redis and PostgreSQL writes).

Recorded examples: [`load:read`](testing-reports.md#load--read-loadread) (595/600 failed) and [`load:purchase`](testing-reports.md#load--purchase-loadpurchase) (1071/1075 failed) in Testing reports.

If the frontend or `curl` stops working after a load run, restart the stack (see [Recovery after a heavy run](#recovery-after-a-heavy-run)).

## What local deployment cannot benchmark

The local stack runs **LocalStack** (emulated API Gateway + Lambda) in Docker on a **single machine**. It is the right place to prove **correctness** and **light concurrency**; it is the **wrong place** to measure production capacity.

### Test types and local viability

| Test type | Defined in repo? | Useful on LocalStack? | Why |
|-----------|------------------|----------------------|-----|
| **Smoke** | `smoke` profile | **Yes** | One user; verifies happy path after deploy |
| **Light load** | `light` profile | **Yes** | ~2 users/sec; catches integration issues without saturating the laptop |
| **Load** | `load` profile | **No (as a benchmark)** | 20–30 users/sec overwhelms emulation; results reflect laptop limits |
| **Stress** | `stress:*` (= `load:*`) | **No (as a benchmark)** | Same as load — alias only, not a distinct profile |
| **Spike** | Not configured | **No** | Sudden bursts fail even faster; no spike scenario exists yet |
| **Soak** | Not configured | **No** | Long-running sustained load is impractical locally |

### Recorded local `load` failures (expected)

These runs failed with mass `ERR_SOCKET_TIMEOUT` — **environment saturation, not broken APIs**:

| Command | Completed | Failed | Takeaway |
|---------|-----------|--------|----------|
| `load:read` | 5 / 600 | 595 | Read API works (smoke/light passed); LocalStack cannot sustain 20 users/sec |
| `load:purchase` | 4 / 1075 | 1071 | Purchase API works (smoke/light passed); 30 users/sec + writes collapses the stack |

Full metrics: [Testing reports](testing-reports.md).

**When `load:read` fails: this is environment saturation, not a broken read API.**  
**When `load:purchase` fails: this is environment saturation, not a broken purchase API.**

The same application code on **AWS** (managed API Gateway, Lambda, RDS, ElastiCache) is what the architecture targets for real traffic. LocalStack cannot substitute for that runtime.

### What to run locally vs on AWS

| Goal | Run locally | Run on AWS |
|------|-------------|------------|
| Endpoints work after deploy | `smoke:*` | — |
| Modest concurrent traffic | `light:*` | Optional |
| Capacity / P95 / P99 under load | **No** — not meaningful | **Yes** — `load` profile or higher |
| Stress until failure | **No** | **Yes** |
| Spike (sale opens, traffic burst) | **No** — no profile; would fail locally anyway | **Yes** |
| Soak (hours of steady load) | **No** | **Yes** |

### Practical rule

- **Local sign-off:** `smoke:*` + `light:*` only.
- **`load:*` / `stress:*` locally:** optional one-off to observe LocalStack breaking; **not** a pass/fail gate for the app.
- **Real benchmarking:** deploy to AWS and run load/stress/spike/soak there.

## Why local load tests behave differently from production

Every request goes through LocalStack emulation:

```
Artillery → API Gateway (LocalStack) → orchestrator Lambda → service Lambda → PostgreSQL / Redis
```

On a laptop, Lambda runs as extra Docker containers sharing CPU and RAM with Postgres, Redis, LocalStack, and your IDE. See [Why AWS is faster and more efficient than LocalStack](architecture.md#why-aws-is-faster-and-more-efficient-than-localstack) in the architecture doc.

**Use local tests for correctness and light concurrency. Use a deployed AWS stack for real load, stress, spike, and soak testing.**

## Recovery after a heavy run

If the API stops responding (timeouts, `403`, or the frontend cannot load data):

```bash
cd backend

docker compose restart localstack
docker rm -f $(docker ps -aq --filter "name=localstack-lambda") 2>/dev/null
```

Then confirm with `curl` or, from `testing/`, `npm run smoke:read`. Full teardown steps are in the README [Teardown](../README.md#teardown) section.

## Configuration reference

| File | Role |
|------|------|
| [`testing/scenarios/read.yml`](../testing/scenarios/read.yml) | Read scenario and phase definitions |
| [`testing/scenarios/purchase.yml`](../testing/scenarios/purchase.yml) | Purchase scenario and phase definitions |
| [`testing/processors/helpers.js`](../testing/processors/helpers.js) | Generates a unique `userIdentifier` per virtual user |
| [`testing/package.json`](../testing/package.json) | npm scripts |

Custom processor functions used in a scenario flow (e.g. `- function: uniqueUser`) must call Artillery’s `next()` callback when finished — otherwise the virtual user hangs and the next step (usually `POST /purchase`) never runs. See `uniqueUser` in [`helpers.js`](../testing/processors/helpers.js) for the required `(context, events, next)` signature.

To change spawn rate or duration, edit the `phases` block under the target environment in the YAML files:

- `arrivalCount` — total virtual users to spawn during the phase
- `arrivalRate` — new virtual users per second
- `rampTo` — end rate for a linear ramp (purchase `load` profile only)
- `duration` — phase length in seconds

The HTTP timeout is **30 seconds** (`config.http.timeout` in each scenario file).

## Suggested workflow

1. Deploy backend → `npm run smoke:read` → `npm run smoke:purchase`
2. Before merging or a demo → `npm run light:read` and/or `npm run light:purchase`
3. Skip `load:*` and `stress:*` for routine local work — they cannot benchmark the app under LocalStack (see [What local deployment cannot benchmark](#what-local-deployment-cannot-benchmark))
4. For capacity or spike testing → deploy to **AWS** and run Artillery (or equivalent) against the production-shaped stack
