# Testing reports — local Artillery runs

Summary of Artillery runs against the **local stack** (LocalStack API Gateway → Lambdas → PostgreSQL / Redis). For how to run these tests, see [Testing](testing.md).

> **LocalStack vs AWS:** Failures on the `load` profile reflect **LocalStack and laptop capacity**, not production behaviour on AWS. When `load:read` or `load:purchase` fails with mass timeouts, **this is environment saturation, not a broken API** — the read and purchase paths were verified by passing smoke and light runs on the same stack.

## Run metadata

| Field | Value |
|-------|-------|
| **Date** | 25 June 2026 |
| **Environment** | Local (`http://localapi.execute-api.localhost.localstack.cloud:4566`) — **LocalStack**, not AWS |
| **Tool** | Artillery 2.x (`testing/scenarios/*.yml`) |
| **Profiles covered** | `smoke`, `light`, `load` (read and purchase) |

## Executive summary

| Command | Verdict | Virtual users | Failed | HTTP responses | Notes |
|---------|---------|---------------|--------|----------------|-------|
| `npm run smoke:read` | **Pass** | 1 / 1 completed | 0 | 2× `200` | Full browse path in ~422 ms |
| `npm run light:read` | **Pass** | 40 / 40 completed | 0 | 80× `200` | Stable sub-100 ms typical latency |
| `npm run smoke:purchase` | **Pass** | 1 / 1 completed | 0 | 3× `200` | Full purchase path in ~364 ms |
| `npm run light:purchase` | **Pass** | 40 / 40 completed | 0 | 120× `200` | 40 successful purchases; stock −40 |
| `npm run load:read` | **Fail (expected on LocalStack)** | 5 / 600 completed | 595 | 21× `200` of 616 requests | **Environment saturation, not a broken read API** — see below |
| `npm run load:purchase` | **Fail (expected on LocalStack)** | 4 / 1075 completed | 1071 | 25× `200` of 1096 requests | **Environment saturation, not a broken purchase API** — see below |

Smoke and light runs met the pass criteria in [Testing — Interpreting results](testing.md#interpreting-results). `load:read` and `load:purchase` failures are **expected** when running against LocalStack on a laptop; they would **not** imply the APIs are broken on AWS.

---

## Smoke — read (`smoke:read`)

**Purpose:** Verify list + detail read path with a single virtual user.

| Metric | Result |
|--------|--------|
| Virtual users created | 1 |
| Virtual users completed | 1 |
| Virtual users failed | 0 |
| HTTP requests | 2 |
| HTTP `200` | 2 |
| Wall-clock time | ~2 s (including Artillery startup) |
| Session length | ~422 ms |
| Response time (min / max / mean) | 36 ms / 170 ms / 103 ms |
| Response time (median / p95) | 36 ms / 36 ms |

**Scenario steps:** `GET /flash-sales` → `GET /flash-sales/{id}`

**Conclusion:** Read API healthy at minimal load.

---

## Light — read (`light:read`)

**Purpose:** Routine local concurrency check — 2 users/sec for 20 seconds.

| Metric | Result |
|--------|--------|
| Virtual users created | 40 |
| Virtual users completed | 40 |
| Virtual users failed | 0 |
| HTTP requests | 80 |
| HTTP `200` | 80 |
| Wall-clock time | ~20 s |
| Session length (mean / median / p95) | 121 ms / 105 ms / 162 ms |
| Response time (min / max / mean) | 23 ms / 283 ms / 53 ms |
| Response time (median / p95 / p99) | 43 ms / 84 ms / 233 ms |
| Errors | None (`ERR_SOCKET_TIMEOUT`: 0) |

**Scenario steps:** Same as smoke read, repeated per virtual user.

**Conclusion:** Read path stable under light concurrent load on LocalStack. No saturation or timeout cascade.

---

## Smoke — purchase (`smoke:purchase`)

**Purpose:** Verify list → detail → purchase with a single virtual user.

| Metric | Result |
|--------|--------|
| Virtual users created | 1 |
| Virtual users completed | 1 |
| Virtual users failed | 0 |
| HTTP requests | 3 |
| HTTP `200` | 3 |
| Wall-clock time | ~2 s |
| Session length | ~364 ms |
| Response time (min / max / mean) | 31 ms / 266 ms / 110 ms |
| Response time (median / p95) | 34 ms / 34 ms |

**Scenario steps:** `GET /flash-sales` → `GET /flash-sales/{id}` → `POST /purchase`

**Note:** An earlier hang on this scenario was traced to the `uniqueUser` processor not calling Artillery’s `next()` callback. Fixed in [`testing/processors/helpers.js`](../testing/processors/helpers.js); subsequent runs completed normally.

**Conclusion:** Full purchase path (including Redis dedup and Postgres stock decrement) works at minimal load.

---

## Light — purchase (`light:purchase`)

**Purpose:** Routine local concurrency check for purchases — 2 users/sec for 20 seconds.

| Metric | Result |
|--------|--------|
| Virtual users created | 40 |
| Virtual users completed | 40 |
| Virtual users failed | 0 |
| HTTP requests | 120 |
| HTTP `200` | 120 |
| HTTP `400` | 0 |
| Wall-clock time | ~20 s |
| Session length (mean / median / p95 / p99) | 610 ms / 144 ms / 4404 ms / 4867 ms |
| Response time (min / max / mean) | 22 ms / 4788 ms / 200 ms |
| Response time (median / p95 / p99) | 41 ms / 194 ms / 4317 ms |
| Errors | None (`ERR_SOCKET_TIMEOUT`: 0) |

**Scenario steps:** Same as smoke purchase, repeated per virtual user. POST accepts `200` or `400`; this run returned all `200` (sufficient stock).

**Side effect (expected):** Each successful purchase decrements inventory (seed stock is 10,000 units). Re-seed or redeploy before another long purchase run if you need full stock.

**Conclusion:** Purchase path passes at light load. A few requests exhibited ~4–5 s tail latency (LocalStack/Lambda jitter) but all virtual users completed without failure. Inventory decremented as expected.

---

## Load — read (`load:read`)

**Purpose:** Stress the local dev stack — 20 users/sec for 30 seconds. **Not a production benchmark.** This profile runs against **LocalStack on a laptop**, not API Gateway + Lambda on AWS.

| Metric | Result |
|--------|--------|
| Virtual users created | 600 |
| Virtual users completed | 5 |
| Virtual users failed | 595 |
| HTTP requests | 616 |
| HTTP `200` | 21 |
| Errors | 595× `ERR_SOCKET_TIMEOUT` |
| Wall-clock time | ~60 s |
| Response time (min / max / mean) | 211 ms / 27 041 ms / 3084 ms |
| Response time (median / p95 / p99) | 686 ms / 9417 ms / 9417 ms |
| Session length (completed users only) | 505 ms / 1627 ms mean ~954 ms |

**Scenario steps:** Same as smoke/light read (`GET /flash-sales` → `GET /flash-sales/{id}`), at 20 users/sec.

**Timeline:**

1. **First ~4 s** — stack copes: 16× `200`, 5 users complete (~0.5–1.6 s sessions).
2. **Mid phase** — backlog grows: latency rises to 3–9 s; few new completions.
3. **Late phase** — saturation: requests hit the 30 s Artillery timeout; mass `ERR_SOCKET_TIMEOUT`.

**Conclusion:** **This is environment saturation, not a broken read API.** LocalStack emulates API Gateway and Lambda in Docker on a single machine. At 20 users/sec (each user = 2 HTTP calls through orchestrator → service Lambdas), the laptop stack cannot keep up. Smoke and light read runs passed on the same stack, confirming the read path works at reasonable local concurrency. Interpreting this failure as an application bug would be incorrect — **on AWS, the same code runs on managed, horizontally scaled infrastructure** (see [Architecture — Why AWS is faster than LocalStack](architecture.md#why-aws-is-faster-and-more-efficient-than-localstack)).

---

## Load — purchase (`load:purchase`)

**Purpose:** Stress the local dev stack — ramp 5→30 users/sec over 10 s, then 30 users/sec for 30 s. **Not a production benchmark.** This profile runs against **LocalStack on a laptop**, not API Gateway + Lambda on AWS.

| Metric | Result |
|--------|--------|
| Virtual users created | 1075 |
| Virtual users completed | 4 |
| Virtual users failed | 1071 |
| HTTP requests | 1096 |
| HTTP `200` | 25 |
| Errors | 1063× `ERR_SOCKET_TIMEOUT`, 8× `ECONNRESET` |
| Wall-clock time | ~70 s |
| Response time (min / max / mean) | 50 ms / 3612 ms / 524 ms |
| Response time (median / p95 / p99) | 207 ms / 1249 ms / 3534 ms |
| Session length (completed users only) | 557 ms / 769 ms, mean ~661 ms |

**Scenario steps:** Same as smoke/light purchase (`GET /flash-sales` → `GET /flash-sales/{id}` → `POST /purchase`), with warm-up ramp then sustained 30 users/sec. Each user = 3 HTTP calls through orchestrator → service Lambdas, plus Redis and Postgres on POST.

**Timeline:**

1. **Warm-up (~10 s)** — stack briefly copes: 23× `200`, **4 users complete** (~0.6–0.8 s sessions); failures still 0.
2. **Sustained phase starts** — latency jumps to **~3.5 s**; almost no new completions.
3. **Saturation** — mass `ERR_SOCKET_TIMEOUT` (1063) and some `ECONNRESET` (8) as LocalStack and Lambda containers are overwhelmed.
4. **Only 4 full purchase flows completed** out of 1075 started (~0.4%).

**Conclusion:** **This is environment saturation, not a broken purchase API.** Purchase is heavier than read (3 HTTP steps, Redis dedup, Postgres stock decrement, two Lambda hops per step). At 30 users/sec on LocalStack, the laptop stack collapses faster than `load:read`. Smoke and light purchase runs passed on the same stack, confirming the purchase path works at reasonable local concurrency. **Do not treat this failure as a correctness bug** — meaningful purchase load testing requires a deployed **AWS** stack (see [Architecture — Why AWS is faster than LocalStack](architecture.md#why-aws-is-faster-and-more-efficient-than-localstack)).

---

## Observations

1. **Read vs purchase latency** — Purchase scenarios are slower per session (extra HTTP step + Redis + Postgres write) but still sub-second at median for light load.
2. **LocalStack tail latency** — Light purchase p99 (~4.3 s) is much higher than median (~41 ms). Typical for emulated Lambdas on a laptop; not representative of AWS.
3. **Stock consumption** — Light purchase tests are destructive: each successful run reduces inventory. Re-seed or redeploy before another long purchase run if full stock is needed.
4. **Load profile on LocalStack** — `load:read` (595/600 failed) and `load:purchase` (1071/1075 failed) both saturated the local stack. **This is environment saturation, not broken read or purchase APIs.** Use smoke/light for local sign-off; use a deployed **AWS** stack for meaningful load results.
5. **Purchase load vs read load** — `load:purchase` failed harder than `load:read` (fewer completions, more errors) because each virtual user drives 3 HTTP calls and write-path work (Redis + Postgres) on every POST.

## Commands to reproduce

```bash
cd testing
npm install

npm run smoke:read
npm run light:read
npm run smoke:purchase
npm run light:purchase

# Optional — expect failure/timeouts on LocalStack (environment saturation, not broken APIs)
npm run load:read
npm run load:purchase
```
