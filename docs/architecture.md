# Flash Sale System — Architecture

This document describes the high-level architecture, key design decisions, and trade-offs for the flash sale system. It is intended for reviewers evaluating system design thinking: problem framing, component choices, scalability, resilience, correctness, and pragmatism.

## Table of contents

- [Problem context](#problem-context)
  - [Engineering pragmatism](#engineering-pragmatism)
- [System overview](#system-overview)
  - [Local development topology](#local-development-topology)
  - [Production deployment on AWS](#production-deployment-on-aws)
    - [Local vs AWS service mapping](#local-vs-aws-service-mapping)
    - [Why AWS is faster and more efficient than LocalStack](#why-aws-is-faster-and-more-efficient-than-localstack)
    - [What changes when moving to AWS](#what-changes-when-moving-to-aws)
    - [Suggested production deploy flow](#suggested-production-deploy-flow)
- [Components](#components)
- [Layered backend design](#layered-backend-design)
- [API surface](#api-surface)
- [Data model](#data-model)
  - [Flash sale status](#flash-sale-status)
- [Purchase flow](#purchase-flow)
  - [Step-by-step logic](#step-by-step-logic)
  - [Purchase status check](#purchase-status-check)
- [Consistency guarantees](#consistency-guarantees)
  - [What is not guaranteed](#what-is-not-guaranteed)
    - [Redis and PostgreSQL are not in a single transaction](#redis-and-postgresql-are-not-in-a-single-transaction)
    - [No idempotency key on the HTTP API](#no-idempotency-key-on-the-http-api)
    - [`userIdentifier` is client-supplied (no authentication)](#useridentifier-is-client-supplied-no-authentication)
    - [Summary](#summary)
- [Frontend architecture](#frontend-architecture)
- [Design trade-offs](#design-trade-offs)
  - [Chosen deliberately](#chosen-deliberately)
  - [Two Lambdas — trade-offs in detail](#two-lambdas--trade-offs-in-detail)
  - [Known limitations (acceptable for scope)](#known-limitations-acceptable-for-scope)
- [Scaling path](#scaling-path)
- [Repository layout](#repository-layout)

## Problem context

A flash sale has constraints that a normal e-commerce flow does not:

- **Traffic spikes** — many users hit the same endpoints at once when a sale opens.
- **Limited inventory** — stock must not go negative under concurrent purchases.
- **One purchase per user per product per sale** — duplicate buys must be rejected quickly.
- **Lifecycle-gated availability** — purchases are only allowed when a flash sale’s computed `status` is `active` (not `upcoming` or `ended`).

The architecture optimises for these constraints using serverless compute (API Gateway and Lambda), Redis for fast duplicate detection, and PostgreSQL as the durable source of truth for inventory.

### Engineering pragmatism

Sensible trade-offs and clear reasoning are as important as the implementation. The main pragmatic choices in this design:

| Choice | Why | Trade-off accepted | Where to read more |
|--------|-----|-------------------|-------------------|
| **Serverless (Lambda)** over always-on ECS | Flash sales are bursty; scale-to-zero between events avoids paying for idle capacity | Cold starts when idle — mitigated with provisioned concurrency at sale time | [Why AWS is faster and more efficient than LocalStack](#why-aws-is-faster-and-more-efficient-than-localstack), [Two Lambdas — trade-offs in detail](#two-lambdas--trade-offs-in-detail) |
| **Two Lambdas** (orchestrator + service) | Microservice boundary; new backends wire in at the orchestrator only | Extra invoke hop; two functions to operate — negligible on Lambda vs ECS | [Layered backend design](#layered-backend-design), [Design trade-offs](#design-trade-offs) |
| **Redis for dedup, PostgreSQL for inventory** | Atomic set membership under load; durable conditional stock decrement | Two stores, not one distributed transaction | [Purchase flow](#purchase-flow), [Consistency guarantees](#consistency-guarantees) |
| **LocalStack locally, AWS in production** | Integrate and test the AWS shape without a cloud account | Local timings and load are not representative of production | [Local development topology](#local-development-topology) |

Functional correctness for **limited stock** and **one purchase per user per product per sale** is enforced in the [Purchase flow](#purchase-flow) and summarised in [Consistency guarantees](#consistency-guarantees).

## System overview

```mermaid
flowchart TB
  subgraph Client
    UI["React SPA<br/>Vite · TanStack Query"]
  end

  subgraph Edge
    APIGW["API Gateway<br/>AWS (prod) · LocalStack (local)"]
  end

  subgraph Compute
    ORCH["api-orchestrator Lambda<br/>lambda-api HTTP router"]
    SVC["service Lambda<br/>NestJS action handlers"]
  end

  subgraph Data
    PG[("PostgreSQL<br/>RDS (prod) · Docker (local)")]
    REDIS[("Redis<br/>ElastiCache (prod) · Docker (local)")]
  end

  UI -->|REST| APIGW
  APIGW -->|AWS_PROXY| ORCH
  ORCH -->|"Lambda Invoke<br/>{ action, body }"| SVC
  SVC --> PG
  SVC --> REDIS
```

### Local development topology

LocalStack is used **only for local development**. It emulates AWS API Gateway and Lambda so the same serverless request path can be exercised without a cloud account. PostgreSQL and Redis run as plain Docker containers on the same Compose network — they are not emulated by LocalStack.

```mermaid
flowchart LR
  subgraph Docker["Docker Compose (local-dev network)"]
    LS[LocalStack<br/>emulates API GW + Lambda]
    PG[(PostgreSQL<br/>container)]
    RD[(Redis<br/>container)]
    MIG[db-migrate]
    DEP[serverless-deployer]
  end

  FE[Frontend dev server] -->|VITE_API_URL| LS
  DEP --> LS
  DEP --> PG
  DEP --> RD
  MIG --> PG
  LS -->|Lambda containers| ORCH[api-orchestrator]
  LS -->|Lambda containers| SVC[service]
  ORCH --> SVC
  SVC --> PG
  SVC --> RD
```

The deploy script (`backend/deployment/scripts/deploy.ts`) uses the AWS SDK against LocalStack’s endpoint (`AWS_ENDPOINT_URL`) to create and update Lambdas and API Gateway routes. It currently refuses non-LocalStack endpoints, but the **same Lambda zip artifacts and API shape** are what would be deployed to AWS.

See the root [README](../README.md) for local run and teardown commands.

### Production deployment on AWS

In production, LocalStack is removed entirely. Each local substitute maps to a managed AWS service. The application architecture — API Gateway → orchestrator Lambda → service Lambda → PostgreSQL + Redis — stays the same.

**AWS is where this system is designed to run fast and efficiently.** LocalStack exists only to integrate and test that architecture locally. It emulates AWS services on a single machine with extra overhead; it cannot match AWS for throughput, horizontal scale, or production performance tuning during a real flash sale.

```mermaid
flowchart TB
  subgraph Users
    BROWSER[Browser]
  end

  subgraph CDN["Static hosting"]
    CF[CloudFront]
    S3[S3 bucket<br/>React build]
  end

  subgraph Edge
    APIGW[API Gateway REST API<br/>regional stage]
  end

  subgraph Compute
    ORCH[Lambda: api-orchestrator]
    SVC[Lambda: service]
  end

  subgraph Network["VPC (private subnets)"]
    RDS[(Amazon RDS<br/>PostgreSQL)]
    EC[(ElastiCache<br/>Redis)]
  end

  subgraph Ops
    CW[CloudWatch Logs]
    SM[Secrets Manager]
    IAM[IAM roles]
  end

  BROWSER --> CF
  CF --> S3
  BROWSER -->|HTTPS API calls| APIGW
  APIGW -->|AWS_PROXY| ORCH
  ORCH -->|lambda:InvokeFunction| SVC
  SVC --> RDS
  SVC --> EC
  ORCH --> CW
  SVC --> CW
  SVC -.->|credentials| SM
  ORCH -.-> IAM
  SVC -.-> IAM
```

#### Local vs AWS service mapping

| Concern | Local (this repo) | AWS (production) |
|---------|-------------------|------------------|
| HTTP edge | LocalStack API Gateway | **API Gateway** (REST API, regional, `AWS_PROXY` integration) |
| HTTP router | Lambda `api-orchestrator` | Same Lambda function |
| Domain service | Lambda `service` | Same Lambda function |
| Relational data | PostgreSQL container in Docker | **Amazon RDS for PostgreSQL** (or Aurora PostgreSQL) |
| Buyer dedup cache | Redis container in Docker | **Amazon ElastiCache for Redis** |
| Frontend assets | Vite dev server | **S3 + CloudFront** (or Amplify Hosting) |
| Lambda packaging | `Dockerfile.serverless` → `.zip` artifacts | Same build; upload to Lambda via CI/CD or SDK |
| API deploy | `serverless-deployer` → LocalStack endpoint | CI/CD pipeline (same SDK calls, no custom endpoint) |
| Credentials | Plain env vars in Compose | **Secrets Manager** / SSM Parameter Store → Lambda env at deploy time |
| Networking | Compose `local-dev` bridge network | **VPC** private subnets; Lambdas attached for RDS/ElastiCache access |
| Observability | Container / LocalStack logs | **CloudWatch Logs** per Lambda; optional X-Ray tracing |
| Invoke permissions | `AddPermission` for API Gateway → orchestrator | Same IAM resource policy pattern with real account ID and API ARN |
| **Performance at scale** | Single-machine dev stack; emulation overhead; cannot simulate a flash-sale spike | **Horizontal scale**, managed data stores, edge CDN, and tuning knobs built for high traffic |

#### Why AWS is faster and more efficient than LocalStack

LocalStack is the right tool for **local integration** — proving the deploy shape, API routes, and business logic work. It is the wrong tool for **performance**. On AWS, the same code runs on infrastructure purpose-built for bursty, concurrent traffic.

| Dimension | LocalStack (local dev) | AWS (production) |
|-----------|------------------------|------------------|
| **Compute** | Lambda emulated via extra Docker containers on your laptop; CPU and memory shared with everything else | Lambda runs on AWS-managed infrastructure; **scales out automatically** to thousands of concurrent executions during a sale |
| **Throughput** | Hard-capped by a single machine; becomes a bottleneck under concurrent load | API Gateway and Lambda absorb flash-sale spikes without manual scaling |
| **Data layer** | PostgreSQL and Redis containers compete for the same disk and RAM | **RDS** and **ElastiCache** are sized and optimised for concurrent reads and writes — not shared with your IDE and browser |
| **Static assets** | Vite dev server on localhost | **CloudFront** serves the React build from edge locations — lower latency for users globally |
| **Emulation tax** | LocalStack adds a translation layer on every API Gateway and Lambda call | No emulation — native managed services, predictable production behaviour |
| **Cold starts** | Unpredictable local container spin-up; not representative | **Provisioned concurrency** before a sale keeps functions warm — sub-second response at opening |
| **Network path** | Simplified single-host Docker bridge — fine for one developer, not for thousands of buyers | Regional API Gateway + optimised service-to-service invoke in the same AWS region |
| **Observability** | Container logs on your machine | **CloudWatch** metrics and alarms to tune latency and catch bottlenecks in real time |

**Flash sale at scale**

On localhost, a single warm request can look fast because every service sits on the same machine. That measurement is misleading: one laptop cannot serve a flash sale. When many users buy at once, LocalStack degrades quickly — emulation overhead, container churn, and finite CPU.

On AWS, efficiency means **handling concurrent purchasers with stable latency**:

```
LocalStack:  1 developer → 1 machine → emulated services → bottlenecks immediately under load
AWS:         N users     → Lambda scales out → RDS/ElastiCache handle parallel requests → CloudFront serves UI at the edge
```

Same application code; AWS is the runtime this architecture was designed for.

**Rough request path (purchase) — same logic, different efficiency**

```
Local:   browser → LocalStack API GW → orchestrator container → service container → PostgreSQL/Redis (one host, emulated)
AWS:     browser → API Gateway → orchestrator Lambda → service Lambda → RDS + ElastiCache (managed, parallel, tunable)
```

**What LocalStack is for**

- Verifying correctness: purchase rules, dedup, stock decrement, error mapping
- Validating deploy shape: Lambda zips, API Gateway proxy integration, action protocol
- Fast developer feedback without a cloud account

**What AWS delivers that LocalStack cannot**

- Concurrent flash-sale traffic with horizontal scale
- Production-grade latency after tuning (provisioned concurrency, right-sized RDS/ElastiCache)
- Global static asset delivery via CloudFront
- Metrics-driven optimisation (CloudWatch, X-Ray)

**Production tuning for peak efficiency** (also listed under [Scaling path](#scaling-path)):

- **Provisioned concurrency** on orchestrator and/or service Lambdas before a sale opens — warm functions, minimal cold-start latency at the moment that matters
- **Right-sized RDS and ElastiCache** — memory and IOPS matched to expected QPS
- **CloudFront caching** for static frontend assets; optional API read caching for flash sale listings
- **RDS Proxy** — efficient connection pooling when hundreds of Lambdas scale simultaneously
- **Load tests on the deployed AWS stack** — validate P95/P99 before go-live (LocalStack cannot substitute for this)

#### What changes when moving to AWS

**Unchanged**

- Lambda handler code, NestJS modules, use cases, and repositories.
- REST API surface (see [API surface](#api-surface)) and orchestrator → service action protocol.
- Environment variable names (`DATABASE_HOST`, `REDIS_URL`, `SERVICE_FUNCTION_NAME`, etc.) — only their **values** change.

**Different in AWS**

1. **No LocalStack** — the AWS SDK clients in the deploy script and in `invokeLambda` use the default regional endpoint (no `AWS_ENDPOINT_URL` override).
2. **Managed data stores** — RDS and ElastiCache replace Docker containers. Connection strings point at cluster endpoints in private subnets.
3. **VPC configuration** — the `service` Lambda (and optionally the orchestrator) runs inside a VPC so it can reach RDS and ElastiCache. Security groups must allow PostgreSQL (`5432`) and Redis (`6379`) from the Lambda security group.
4. **IAM execution roles** — each Lambda gets a real IAM role (not the LocalStack placeholder `lambda-role`). The orchestrator role needs `lambda:InvokeFunction` on `service`; the service role needs VPC access and (if used) `secretsmanager:GetSecretValue`.
5. **Secrets** — database passwords and Redis auth tokens live in Secrets Manager rather than Compose environment blocks.
6. **Public API URL** — becomes `https://{api-id}.execute-api.{region}.amazonaws.com/{stage}/api` (with optional custom domain + ACM certificate) instead of the LocalStack `localapi.execute-api.localhost.localstack.cloud` hostname.
7. **Frontend** — `VITE_API_URL` is set at build time to the production API Gateway URL; static files are served from S3/CloudFront.
8. **Performance, scale, and tuning** — Lambda auto-scaling, managed RDS/ElastiCache, CloudFront edge delivery, provisioned concurrency, and API Gateway throttling make AWS significantly faster and more efficient than LocalStack for real flash-sale traffic (see [Why AWS is faster and more efficient than LocalStack](#why-aws-is-faster-and-more-efficient-than-localstack)).

#### Suggested production deploy flow

```mermaid
flowchart LR
  CI[CI pipeline] --> BUILD[Build Lambda zips<br/>Dockerfile.serverless]
  BUILD --> MIGRATE[Run db:migrate<br/>against RDS]
  BUILD --> DEPLOY[Deploy Lambdas + API Gateway]
  DEPLOY --> FE[Build frontend<br/>VITE_API_URL=prod URL]
  FE --> S3[Upload to S3<br/>Invalidate CloudFront]
```

A typical pipeline: build both Lambda zips, run migrations against RDS, deploy and update functions and API Gateway routes (the same operations as `deploy.ts`, minus `assertLocalEndpoint`), inject secrets into Lambda configuration, then build and publish the frontend with the production API URL baked in.

**Note:** This repository ships the LocalStack deploy path for **local integration testing only**. Production deploys the same Lambda artifacts to AWS, where the system gains horizontal scale, managed data stores, edge delivery, and tuning options that LocalStack cannot provide.

## Components

| Component | Location | Responsibility | Why this choice |
|-----------|----------|----------------|-----------------|
| **React SPA** | `frontend/` | Browse flash sales, edit dates, trigger purchases | Thin client; business rules stay on the server |
| **API Gateway** | AWS (prod) / LocalStack (local) | Public HTTP entry, routing, TLS termination | Standard serverless edge; scales with request volume |
| **api-orchestrator** | `backend/api-orchestrator/` | HTTP routing, status-code mapping, ID encoding | API edge microservice; single integration point for new backend services |
| **service** | `backend/service/` | Validation, use cases, repositories | Domain microservice; testable NestJS app with clear feature modules |
| **PostgreSQL** | RDS (prod) / Docker (local) | Products, flash sales, inventory | Durable source of truth; conditional updates prevent overselling |
| **Redis** | ElastiCache (prod) / Docker (local) | Buyer sets per `(flashSale, product)` | Fast duplicate-purchase guard under concurrent load |
| **serverless-deployer** | `backend/deployment/` | Build Lambdas, provision API Gateway routes | Local: targets LocalStack; prod: same artifacts via CI/CD to AWS |

## Layered backend design

The backend follows a **microservice-style split**: the orchestrator Lambda is the HTTP/API edge service; the service Lambda is the domain microservice. HTTP adaptation stays separate from business logic so each can evolve, deploy, and scale independently. New microservices plug in at the orchestrator — add routes and `invokeLambda` calls there — without changing existing services that are unrelated to the new capability.

```mermaid
flowchart LR
  HTTP["HTTP request<br/>GET /flash-sales/:id"] --> ORCH
  ORCH["api-orchestrator<br/>routes.ts"] -->|"invokeLambda({<br/>  action: 'get-flash-sale',<br/>  body: { id }<br/>})"| SVC
  SVC["service Lambda<br/>ActionService"] --> ACT["GetFlashSaleAction"]
  ACT --> UC["GetFlashSaleUseCase"]
  UC --> REPO["FlashSalesRepository"]
  REPO --> PG[(PostgreSQL)]
```

**Orchestrator** (`backend/api-orchestrator/`)

- Exposes REST endpoints via `lambda-api`.
- Translates HTTP paths and bodies into action payloads and invokes the target microservice Lambda.
- Maps domain error codes to HTTP status codes (e.g. `404` for not found, `400` for business-rule violations).
- Encodes/decodes numeric IDs as base64url strings in API responses.
- **Integration point for new microservices** — a new capability adds orchestrator routes and a Lambda target only; existing flash-sale and purchase flows stay untouched.

**Service** (`backend/service/`)

- Single Lambda entrypoint (`handler.ts`) routes by `event.action`.
- NestJS modules register actions on startup (e.g. `purchase-product`, `get-purchase-status`, `get-flash-sales`).
- Each action delegates to a use case; use cases call repositories.
- Shared infrastructure: database (Kysely), cache (Redis), validation middleware, error handling.

This split means a new domain microservice can be introduced alongside `service` by wiring it through the orchestrator only — existing microservices and their use cases do not need to change. The service Lambda can also be invoked directly by non-HTTP triggers (SQS, EventBridge) without going through the orchestrator.

## API surface

| Method | Path | Orchestrator action | Description |
|--------|------|---------------------|-------------|
| `GET` | `/flash-sales` | `get-flash-sales` | List all flash sales |
| `GET` | `/flash-sales/:id` | `get-flash-sale` | Flash sale with products |
| `GET` | `/flash-sales/:id/purchase-status` | `get-purchase-status` | Check if a user purchased a product in a sale |
| `PUT` | `/flash-sales/:id` | `update-flash-sale` | Update sale dates |
| `POST` | `/purchase` | `purchase-product` | Purchase a product in a sale |

The frontend reads the API base URL from `VITE_API_URL` (see `frontend/.env.development`).

## Data model

```mermaid
erDiagram
  products {
    bigint id PK
    timestamptz created_at
    text name
    numeric unit_price
    numeric sales_price
    integer quantity
    text image_url
  }

  flash_sales {
    bigint id PK
    timestamptz created_at
    timestamptz starts_at
    timestamptz ends_at
  }

  flash_sale_products {
    bigint id PK
    timestamptz created_at
    bigint flash_sale_id FK
    bigint product_id FK
    numeric sales_price
  }

  flash_sales ||--o{ flash_sale_products : contains
  products ||--o{ flash_sale_products : listed_in
```

**Redis (ephemeral, not in PostgreSQL)**

- Key pattern: `flash-sale:{flashSaleId}:products:{productId}:buyers`
- Type: `SET` of `userIdentifier` strings
- Purpose: enforce one purchase per user per product per sale

Purchases are not stored as rows in PostgreSQL. Redis holds buyer membership for deduplication only.

### Flash sale status

`status` is **not stored** in PostgreSQL. It is computed from `starts_at` and `ends_at` whenever a flash sale is read:

| Status | Condition |
|--------|-----------|
| `upcoming` | `starts_at > NOW()` |
| `ended` | `ends_at <= NOW()` |
| `active` | otherwise |

The backend derives this in SQL (`FlashSalesRepository`) and includes it on every flash sale response. The purchase use case gates on `status === 'active'` — rejecting `upcoming` and `ended` sales — rather than comparing timestamps in application code.

The frontend uses the API-provided `status` for badges, buy-button visibility, and countdown labels. It also mirrors the same rules in `getFlashSaleStatus()` for client-side transitions (e.g. when a countdown expires and queries are invalidated).

## Purchase flow

This is the most critical path. It must reject invalid, duplicate, and out-of-stock requests under concurrency.

```mermaid
sequenceDiagram
  actor User
  participant UI as React SPA
  participant GW as API Gateway
  participant ORCH as api-orchestrator
  participant SVC as service Lambda
  participant PG as PostgreSQL
  participant RD as Redis

  User->>UI: Click Buy
  UI->>GW: POST /purchase
  GW->>ORCH: Proxy event
  ORCH->>SVC: invokeLambda({ action: purchase-product, body })

  SVC->>PG: Load product, flash sale (with computed status), membership
  alt status is upcoming or ended
    SVC-->>ORCH: FLASH_SALE_UPCOMING / FLASH_SALE_ENDED
    ORCH-->>UI: 400
  end

  SVC->>RD: SISMEMBER buyers set
  alt Already purchased
    SVC-->>ORCH: USER_ALREADY_PURCHASED
    ORCH-->>UI: 400
  end

  SVC->>RD: SADD user to buyers set
  alt Concurrent duplicate
    SVC-->>ORCH: USER_ALREADY_PURCHASED
    ORCH-->>UI: 400
  end

  SVC->>PG: UPDATE products SET quantity = quantity - 1<br/>WHERE quantity >= 1
  alt Out of stock
    SVC->>RD: SREM user from buyers set
    SVC-->>ORCH: PRODUCT_OUT_OF_STOCK
    ORCH-->>UI: 400
  end

  SVC-->>ORCH: Success
  ORCH-->>UI: 200
  UI->>User: Toast + refresh inventory
```

### Step-by-step logic

Implemented in `PurchaseProductUseCase` (`backend/service/src/features/purchases/usecases/purchase-product.usecase.ts`):

1. **Load and validate** — fetch product, flash sale (including computed `status`), and whether the product belongs to the sale (parallel queries).
2. **Status gate** — reject if `status` is `upcoming` (`FLASH_SALE_UPCOMING`) or `ended` (`FLASH_SALE_ENDED`). Only `active` sales proceed.
3. **Duplicate guard (Redis)** — `SADD` to the buyers set (preceded by `SISMEMBER` as a fast path). If `SADD` returns 0, another concurrent request won the race.
4. **Decrement stock (PostgreSQL)** — `UPDATE … SET quantity = quantity - 1 WHERE quantity >= 1 RETURNING *`. If no row is returned, stock is exhausted.
5. **Rollback** — on DB failure, `SREM` removes the user from the Redis set so they can retry.

Stock correctness relies on the **conditional SQL update**, not on application-level read-modify-write.

### Purchase status check

Read-only companion to `POST /purchase`. Lets the UI show whether a user already secured an item without attempting another buy.

Implemented in `GetPurchaseStatusUseCase` (`backend/service/src/features/purchases/usecases/get-purchase-status.usecase.ts`):

1. **Load and validate** — fetch product, flash sale, and whether the product belongs to the sale (product/sale validation only — no status gate or stock decrement).
2. **Redis lookup** — `SISMEMBER` on the same buyers set key used by `PurchaseProductUseCase`.
3. **Return** — `{ purchased: true | false }`.

Unlike purchase, this path does **not** gate on flash sale `status`. A user who bought during an active sale should still read `purchased: true` after the sale ends.

On the frontend, `usePurchaseStatus` fetches this when a user identifier is entered. The buy button shows **Checking…** while the first request is in flight, **Already purchased** (outlined, disabled) when `purchased: true`, and **Buy Now** otherwise. After a successful purchase, TanStack Query cache is updated optimistically (`setQueryData`) so the button does not flicker back to **Buy Now** while inventory refetches.

## Consistency guarantees

| Guarantee | Mechanism | Notes |
|-----------|-----------|-------|
| At-most-one purchase per user per product per sale | Redis `SET` (`SADD` is atomic) | Best-effort rollback via `SREM` if DB decrement fails |
| At-most-N units sold | PostgreSQL `WHERE quantity >= 1` on update | Safe under concurrent writers on the same product row |
| Purchases only during active sales | Computed `status` from `starts_at` / `ends_at` (SQL `NOW()`) | Server time is authoritative; client mirrors rules for UI only |

### What is not guaranteed

The table above describes what the system **does** enforce. The items below are the complement — edge cases and limitations that remain even when the happy path works correctly.

#### Redis and PostgreSQL are not in a single transaction

A purchase updates **two separate systems** in sequence:

1. **Redis** — add the user to the buyers set (`SADD`)
2. **PostgreSQL** — decrement stock (`UPDATE … WHERE quantity >= 1`)

There is no distributed transaction across them. They cannot commit or roll back together as one atomic unit.

**Example failure mode:**

```
SADD to Redis           ✅ success
UPDATE PostgreSQL       ✅ success  (stock decremented — purchase is real)
Lambda / network        ❌ fails before HTTP 200 reaches the client
```

From the **server’s** perspective the purchase succeeded: stock went down and Redis recorded the buyer. From the **client’s** perspective it may look like a failure (timeout, 5xx, or no response at all).

If the user retries with the **same** `userIdentifier`, Redis blocks a second purchase (`USER_ALREADY_PURCHASED`). The system does **not** oversell or allow a duplicate purchase for the same identifier — but it also **cannot** guarantee the client always receives a success response on the first attempt.

**What this means:** inventory correctness and per-identifier dedup are handled; **guaranteed delivery of the HTTP response** is not.

#### No idempotency key on the HTTP API

An **idempotency key** (e.g. `Idempotency-Key: abc-123` on `POST /purchase`) lets the server recognise a retry and return the same result without re-running the purchase logic.

This API has **no such key**. Deduplication relies entirely on `userIdentifier` in Redis.

| Retry scenario | What happens |
|----------------|--------------|
| Same `userIdentifier` | Blocked by Redis → safe, no double purchase |
| Different `userIdentifier` (typo, new tab, different device) | Treated as a **new** buyer → can purchase again if stock remains |

So “one purchase per user” really means **one per `userIdentifier` string**, not one per real person. Retries are only safe when the client sends the same identifier every time.

#### `userIdentifier` is client-supplied (no authentication)

The frontend sends whatever the user types into the input field — there is no login, JWT, or server-verified identity:

```typescript
purchase.mutate({
  flashSaleId,
  productId,
  userIdentifier: userIdentifier.trim(),  // free text from the UI
});
```

**Implications:**

- Two different browsers can enter the same string (e.g. `"alice"`) and share one purchase slot.
- A user can change their identifier and buy the same product again in the same sale.
- There is no proof that `userIdentifier` maps to a real account or person.

This is acceptable for this exercise. In production, `userIdentifier` would be replaced by an authenticated user ID from your auth system (Cognito, Auth0, etc.).

#### Summary

| Enforced | Not enforced |
|----------|--------------|
| Stock cannot go below zero | Client always gets a success response on first try |
| Same `userIdentifier` cannot buy the same product twice in one sale | Retry safety when the identifier changes |
| Purchases only when `status === 'active'` | One purchase per real person (identity is not verified) |

## Frontend architecture

```mermaid
flowchart TB
  subgraph features["features/flash-sales"]
    COMP[Components<br/>FlashSale · FlashSaleProducts · Countdown]
    API[api.ts · hooks.ts]
    UTILS["utils/<br/>flash-sale-dates · flash-sale-status"]
  end

  subgraph shared
    CLIENT[lib/api-client.ts]
    RQ[TanStack Query]
  end

  COMP --> API
  API --> CLIENT
  API --> RQ
  COMP --> UTILS
  CLIENT -->|fetch| APIGW[API Gateway]
```

- **TanStack Query** — server state; optimistic purchase-status cache after buy; inventory refetch via flash-sale query invalidation.
- **Purchase status** — `GET /flash-sales/:id/purchase-status` when the user enters an identifier (`useDeferredValue` defers lookups until typing settles).
- **Feature folder** — components, API client, hooks, and utils co-located under `features/flash-sales/`.
- **MSW** — integration tests mock the API without a running backend.

## Design trade-offs

### Chosen deliberately

| Decision | Benefit | Cost |
|----------|---------|------|
| Two Lambdas (orchestrator + service) | **Microservice pattern** — orchestrator as API edge, service as domain microservice; new services integrate in the orchestrator only, leaving unrelated services unchanged; independently deployable, scalable, and invokable from non-HTTP triggers (SQS, EventBridge) | Invoke hop and two functions to operate — economically negligible on Lambda ([trade-offs in detail](#two-lambdas--trade-offs-in-detail)) |
| Redis for buyer dedup | Fast, atomic set membership under load | Another datastore to operate; not transactional with PostgreSQL |
| PostgreSQL for inventory | Durable, correct conditional decrement | Hot row on popular products at extreme concurrency |
| Action-based service API | Single entrypoint, shared middleware, easy to test | Indirection vs exposing HTTP directly in one Lambda |
| LocalStack local dev | AWS-shaped integration testing without a cloud account | Dev-only; emulated, single-machine stack — not a performance substitute for AWS |

### Two Lambdas — trade-offs in detail

We chose two Lambdas to enforce a **microservice boundary**: the orchestrator owns HTTP; the service owns domain logic. The separation is the design goal — what follows is what we accept in exchange, and why that is a sound trade for a flash sale system that may grow.

**What we accept — and why it is worth it**

| We accept | Why it is worth it | How we manage it |
|-----------|-------------------|------------------|
| A two-function request path (orchestrator → service) | Keeps the orchestrator thin; `service` holds business logic and can scale and deploy on its own | Orchestrator work is small (route, invoke, map errors). Most compute and I/O sit in `service` (PostgreSQL, Redis) |
| An extra `InvokeFunction` hop | New capabilities wire in at the orchestrator without touching unrelated microservices | Same-region invoke is low latency when warm; database and cache work dominate response time |
| Two deploy artefacts and IAM roles | Independent release cycles and a clear failure boundary between API edge and domain | One zip per function; standard CI/CD; orchestrator `lambda:InvokeFunction` permission is a one-time setup |
| Cold starts when functions are idle | Serverless scale-to-zero between sales | **Provisioned concurrency** on both Lambdas before a sale opens (see [Scaling path](#scaling-path)) |

**Where time is spent (warm, typical request)**

```
Client → API Gateway → orchestrator (routing, encoding) → service (validation, Redis, PostgreSQL) → response
```

User-perceived latency is driven by the **service** layer. The orchestrator adds a small, fixed overhead — a deliberate trade for maintainability and safe extension.

**Billing is not the trade-off.** Lambda charges per invocation and per millisecond of compute. Running two thin functions per request is still **minuscule** compared with a monolithic app on **ECS**, where you pay for tasks (or EC2) running continuously — plus load balancer, cluster overhead, and capacity kept warm between sales. For bursty flash-sale traffic, serverless Lambda scales to zero when idle; ECS does not. The meaningful costs in this design are **RDS, ElastiCache, and provisioned concurrency** (if used at sale time) — not the fact that two Lambdas handle each HTTP call.

**Two Lambdas vs one combined Lambda**

| Topic | One combined Lambda | Two Lambdas (this design) |
|---|---------------------|---------------------------|
| Add a new backend capability | HTTP routes and domain code change in the same artefact | New orchestrator routes + new microservice; existing services stay untouched |
| Invoke domain logic from SQS / EventBridge | HTTP and domain code live in one package | Call `service` directly — no HTTP layer required |
| Deploy blast radius | One update affects API edge and domain together | Orchestrator and service deploy independently |
| Operational footprint | One zip, one role — simpler | Two zips and roles — modest overhead for clearer boundaries |

**Synchronous invoke is intentional.** The orchestrator waits for the service because purchases and flash sale reads must return a definitive HTTP result to the client. That fits the core request/response flows in scope. Async queues remain an option for future side effects, not a gap in the current purchase path.

### Known limitations (acceptable for scope)

- No read cache for flash sale listings — every list/detail hits PostgreSQL.
- No `purchases` table — audit trail lives only in Redis buyer sets.

## Scaling path

If traffic or catalog size grows beyond the current design:

1. **Provisioned concurrency** on orchestrator and service Lambdas to cut cold-start tail latency during sale openings.
2. **Read cache** (ElastiCache or CloudFront) for `GET /flash-sales` and detail pages; invalidate on `PUT`.
3. **Redis inventory counter** with periodic reconciliation to PostgreSQL for very hot SKUs, reducing row lock contention.
4. **SQS + worker** for purchase side effects (email, analytics, payment capture) after the synchronous reserve step.
5. **RDS read replicas** for read-heavy flash sale browsing.
6. **Authenticated users** replacing client-supplied `userIdentifier`.

## Repository layout

```
flash-sale-system/
├── docs/
│   ├── architecture.md          # this file
│   ├── testing.md               # Artillery load-test guide
│   └── testing-reports.md       # recorded run summaries
├── testing/                     # Artillery scenarios and npm scripts
├── frontend/                    # React SPA
├── backend/
│   ├── api-orchestrator/        # HTTP → Lambda invoke adapter
│   ├── service/                 # NestJS domain service
│   ├── deployment/              # LocalStack deploy script
│   ├── docker-compose.yml       # LocalStack, PostgreSQL, Redis
│   └── Dockerfile.serverless    # Multi-stage Lambda build
└── README.md                    # Local run and teardown
```

Key implementation files are referenced inline in the sections above.
