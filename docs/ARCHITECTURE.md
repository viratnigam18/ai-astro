# AstroTrade — System Architecture

> **Status:** Phase 0 Baseline Architecture (Proposed — subject to client, legal, licensing, and broker confirmations)  
> **Scope:** Informational, educational, and mock/paper-trading MVP architecture. Live brokerage, live order execution, public stock picks, and personalised financial advice are **disabled by default (`false`)** and blocked at the server boundary.

---

## 1. Architectural Principles

1. **Compliance & Safety by Construction:** Regulatory boundaries (`PUBLIC_RECOMMENDATIONS_ENABLED`, `PERSONALIZED_ADVICE_ENABLED`, `LIVE_BROKER_ENABLED`, `AUTO_TRADING_ENABLED`, `RESEARCH_LAB_ENABLED`) are enforced server-side with fail-closed defaults (`false`). Disclaimers never replace technical gates.
2. **Deterministic Cores, Non-Autonomous AI:** Planetary positions, Muhurat windows, technical indicators, and research backtests run in deterministic, unit-tested TypeScript/domain services. LLMs are strictly restricted to explaining validated, structured JSON outputs via a server-side provider abstraction.
3. **Provenance & Visual Transparency:** Every market quote/candle carries `provider`, `exchange`, `instrumentId`, `eventTimestamp`, `fetchedTimestamp`, `status` (`SIMULATED | DELAYED | LIVE`), and `currency`. Every astrology calculation records `engine`, `engineVersion`, `ayanamsa`, `houseSystem`, `nodeType`, `timezoneSource`, and `calculatedAt`. Demo surfaces display unmistakable `DEMO / SIMULATED` and `NOT A BROKER / NOT LIVE TRADING` indicators.
4. **Provider Abstractions & Strict Module Isolation:** Astrology, Market Data, AI Explanations, and Broker integration sit behind interfaces (`AstrologyProvider`, `MarketDataProvider`, `AIExplanationProvider`, `BrokerAdapter`), starting exclusively with mock/deterministic implementations.
5. **Privacy & Secret Hygiene:** Birth date/time/place are treated as protected personal data under India's DPDP framework. No secrets, broker credentials, or PII appear in client bundles, logs, or unreviewed third-party AI payloads.

---

## 2. Technology Stack Decisions (Phase 0)

| Layer | Planned Choice | Rationale & Alternatives Considered | Gate / Review Requirement |
|---|---|---|---|
| **Runtime & Package Manager** | Node.js (v24 LTS observed) + `pnpm` (v10.16.1 observed) | Strict lockfile determinism, workspace support if a worker is extracted later, fast installs. | Confirm target CI/hosting Node LTS pin (e.g. Node 22/24). |
| **Frontend + BFF / Backend** | **Next.js (App Router) + TypeScript + React + Tailwind CSS** (Modular Monolith) | Chosen over a separate Express/NestJS backend for MVP: unified TypeScript types and Zod validation across UI and API routes, zero cross-origin/CORS friction, built-in `server-only` boundary enforcement, and easy future extraction of `research-lab` or `broker-adapter` into a standalone service if static-IP egress or CPU workers are needed. | Confirm static egress IP needs only in Phase 7 (broker discovery). |
| **Database (Single Source of Truth)** | **PostgreSQL** (via Docker Compose locally; managed Postgres in deployment) + **Prisma** or **Drizzle ORM** (final ORM lock at Phase 1 start) | Chosen over MongoDB Atlas to avoid polyglot persistence while providing ACID transactions, strict foreign keys (`User` → `ConsentRecord` → `BirthProfile` → `AuditEvent`), idempotency constraints for `PaperOrder`, and structured JSONB for versioned astrology outputs. | Confirm managed Postgres provider and Indian data residency requirement. |
| **Background Jobs** | None in Phases 1–3; PostgreSQL-backed queue (e.g. `pg-boss`) only in Phase 4+ if backtests/scheduled runs exceed request budgets | Avoids adding Redis/RabbitMQ prematurely while keeping asynchronous execution simple inside PostgreSQL. | Triggered only in Phase 4 (`research-lab`). |
| **Charting** | **TradingView Lightweight Charts** (for OHLCV/technical overlays) + accessible SVG/HTML tables (for Vedic charts & Muhurat calendar) | Clean financial charting UX; verify exact Apache-2.0 licence notice and ensure zero misleading TradingView/broker affiliation. | Verify dependency licence in SBOM before Phase 3 install. |
| **Authentication** | Established auth library (e.g. Auth.js / Better Auth) with salted Argon2id/scrypt hashing or vetted OAuth/email flow | Explicitly forbids rolling custom password cryptography or insecure JWT handling. | Security & session TTL review in Phase 1. |
| **Astrology Engine** | `AstrologyProvider` with `MockAstrologyProvider` (Phase 2); real ephemeris deferred | Swiss Ephemeris is dual-licensed (AGPL / Professional License). Real engine activation stays gated behind `REAL_EPHEMERIS_ENABLED=false` until licence is resolved. | Legal/licensing sign-off on AGPL vs Professional License or alternative library. |
| **Market Data** | `MarketDataProvider` with `MockMarketDataProvider` (seeded deterministic NSE/BSE synthetic instruments) | Broker APIs (Zerodha Kite, Upstox) prohibit public/multi-user market-data redistribution. Real data stays gated behind `LIVE_MARKET_DATA_ENABLED=false`. | Commercial multi-user redistribution contract with exchange-authorised vendor. |
| **AI Explanations** | Server-side `AIExplanationProvider` with strict Zod input/output contracts | Prevents price/planet hallucination, prompt injection, and PII leakage; zero trading or broker tools exposed to the model. | Review LLM vendor data-retention / zero-training terms before enabling external calls. |
| **Broker Layer** | `BrokerAdapter` interface with `MockBrokerAdapter` only | `LIVE_BROKER_ENABLED=false` + hard backend guard rejecting any live execution request. | Written broker approval, NSE/SEBI algo/ASP compliance, and static IP confirmation. |

---

## 3. System Context & Trust Boundaries

```mermaid
flowchart LR
    U["User Browser (Next.js React UI)"] -->|HTTPS / Session Cookie| BFF["Next.js Server Routes & Server Actions"]

    subgraph Server["Trusted Server Boundary (src/modules/*)"]
        BFF --> AUTH["auth / users"]
        BFF --> CONSENT["consent / privacy"]
        BFF --> ASTRO["astrology (MockAstrologyProvider)"]
        BFF --> MUH["muhurta (Versioned Rules)"]
        BFF --> MKT["market-data (MockMarketDataProvider)"]
        BFF --> TA["technical-analysis (Deterministic Indicators)"]
        BFF --> PAPER["paper-trading (Simulated Balance & Orders)"]
        BFF --> AI["ai-explanations (Grounded JSON -> Text)"]
        BFF --> ADMIN["audit / admin"]

        GATE_LAB{"Flag: RESEARCH_LAB_ENABLED\n+ Admin Role"} -.->|OFF by default| LAB["research-lab (Walk-Forward Experiments)"]
        GATE_BROKER{"Hard Guard:\nLIVE_BROKER_ENABLED=false"} -.->|Always Rejected| BRK["broker-adapter (MockBrokerAdapter Only)"]

        AUTH & CONSENT & ASTRO & MUH & MKT & TA & PAPER & AI & ADMIN --> DB[("PostgreSQL\nSingle Source of Truth")]
    end

    AI -.->|Sanitised Structured JSON Only\nNo Birth PII / No Tools| LLM["External LLM Provider (Gated)"]
```

### Key Boundary Rules
- **Browser / Client Bundle:** May never import server modules, database clients, AI SDKs, secrets, or raw broker adapters. Renders explicit `DEMO / SIMULATED` and `NOT A BROKER` banners.
- **Birth Profile Isolation:** Stored separately from public/market records; read access restricted to authenticated owner (and audited admin export/deletion workflows), excluded from ordinary logs and external AI prompts unless strictly required, minimised, and consented.
- **Research Lab Isolation:** Guarded by both server-side feature flag (`RESEARCH_LAB_ENABLED=false`) and RBAC (`admin` / `researcher` role). Ordinary users receive `403 Forbidden` / `404`.
- **Live Broker & Recommendation Isolation:** No route returns stock-specific `BUY / SELL / HOLD` signals or calls live broker endpoints. Any live order route rejects fail-closed (`403` / `503` feature disabled) while `LIVE_BROKER_ENABLED=false`.

---

## 4. Planned Repository & Module Layout

```text
astro x stocks/
├── ANTIGRAVITY_BUILD_PROMPT.md
├── CHANGELOG.md
├── README.md
├── README_01_PROJECT_KNOWLEDGE.md
├── README_02_IMPROVEMENTS_AND_ROADMAP.md
├── README_03_INDIA_LEGAL_AND_COMPLIANCE.md
├── docs/
│   ├── ARCHITECTURE.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── BROKER_DISCOVERY_PACK.md        # Planned in Phase 7
├── prisma/ (or drizzle/)               # Planned in Phase 1 (PostgreSQL schema & migrations)
├── src/
│   ├── app/                            # Next.js App Router pages & API route handlers
│   ├── components/                     # Shared UI components, compliance banners, DEMO tags
│   ├── lib/                            # Config/env validation (Zod), feature flags, logger (PII redacting)
│   └── modules/
│       ├── auth/                       # Authentication, sessions, RBAC guards
│       ├── users/                      # Minimal user account management
│       ├── consent/                    # Consent capture, versioning, withdrawal
│       ├── privacy/                    # Data export (JSON) & deletion workflow
│       ├── astrology/                  # AstrologyProvider, MockAstrologyProvider, timezone/coord validation
│       ├── muhurta/                    # Versioned MuhuratRuleSet definitions & evaluator
│       ├── market-data/                # MarketDataProvider, MockMarketDataProvider, provenance types
│       ├── technical-analysis/         # Pure deterministic SMA, EMA, RSI, MACD, BB, ATR
│       ├── research-lab/               # Internal experiment runner, walk-forward evaluation (flagged OFF)
│       ├── ai-explanations/            # AIExplanationProvider, schema validator, hallucination guards
│       ├── paper-trading/              # Simulated balances, order state machine, idempotency
│       ├── broker-adapter/             # BrokerAdapter interface + MockBrokerAdapter + fail-closed guard
│       └── audit/                      # Append-only AuditEvent writer & admin viewer
└── tests/                              # Unit, integration, negative/security, and E2E suites
```

---

## 5. Core Provider Contracts & Domain Models

### Provider Interfaces (Defined in Phases 2–7)
- `AstrologyProvider`:
  - `calculateChart(input: BirthInput, settings: AstrologySettings): Promise<AstrologyCalculationResult>`
  - Must return `engineName`, `engineVersion`, `settings`, `calculatedAt`, `warnings` (e.g. approximate birth time, timezone ambiguity), and normalized chart positions.
- `MarketDataProvider`:
  - `listInstruments(filter?): Promise<MarketInstrument[]>`
  - `getQuote(instrumentId: string): Promise<MarketQuote>`
  - `getOHLCV(instrumentId: string, range: DateRange, interval: BarInterval): Promise<OHLCVSeries>`
  - Every response requires `provider`, `exchange`, `instrumentId`, `eventTimestamp`, `fetchedTimestamp`, `status` (`SIMULATED | DELAYED | LIVE`), and `currency`.
- `AIExplanationProvider`:
  - `explain(context: GroundedExplanationInput): Promise<ValidatedAIExplanation>`
  - Input and output validated strictly via Zod schemas; rejects invented prices, targets, returns, or unverified planetary coordinates.
- `BrokerAdapter`:
  - `getCapabilities(): BrokerCapabilities`
  - `placeOrder(request: OrderRequest): Promise<OrderAck>` — `MockBrokerAdapter` only; any live call path checks `LIVE_BROKER_ENABLED === true` AND throws a hard guard error when disabled.

### Minimum Typed Data Models
1. `User` — minimal identity, role (`user | researcher | admin`), account status, timestamps (no PAN/bank/broker passwords).
2. `ConsentRecord` — `userId`, `purpose`, `policyVersion`, `granted`, `grantedAt`, `withdrawnAt`, `sourceIpHash`.
3. `BirthProfile` — access-restricted birth date, local birth time, time-certainty flag (`exact | approximate | unknown`), birthplace text, resolved latitude/longitude, IANA timezone + historical offset/source.
4. `AstrologyCalculation` — `id`, `userId`, `birthProfileId`, `engineName`, `engineVersion`, `settingsJson` (`ayanamsa`, `houseSystem`, `nodeType`), `inputSnapshotHash`, `outputJson`, `calculatedAt`.
5. `MuhurtaRuleSet` — `id`, `version`, `name`, `rulesJson`, `rationale`, `effectiveFrom`, `isActive`.
6. `MarketInstrument` — `id`, `symbol`, `exchange` (`NSE | BSE`), `name`, `assetClass`, `currency` (`INR`), `isSynthetic`.
7. `MarketQuote` / `OHLCVBar` — price/volume data + provenance (`provider`, `status`, `eventTimestamp`, `fetchedTimestamp`, `isStale`).
8. `IndicatorSnapshot` — `instrumentId`, `indicatorType` (`SMA | EMA | RSI | MACD | BB | ATR`), `parametersJson`, `computedAt`, `valuesJson`, `dataStatus`.
9. `ResearchExperiment` / `ExperimentRun` — hypothesis, `datasetVersion`, `ruleVersion`, `codeVersion`, `splitConfig` (walk-forward/out-of-sample), `costModelJson`, `metricsJson` (drawdown, volatility, sample size, uncertainty), `label` (`EXPERIMENTAL / NOT VALIDATED`).
10. `AIExplanation` — `id`, `promptVersion`, `modelId`, `inputRefIds`, `structuredOutputJson`, `validationPassed`, `createdAt`.
11. `PaperAccount` / `PaperOrder` / `PaperTrade` — simulated `INR` cash balance, positions, idempotency key, order lifecycle (`created`, `accepted`, `partially_filled`, `filled`, `rejected`, `cancelled`, `expired`), estimated simulated fee/slippage notes.
12. `BrokerConnection` — mock-only connection metadata (`userId`, `brokerName`, `mode: 'mock'`, `status`); explicitly forbids storing passwords, OTPs, or TOTP seeds.
13. `AuditEvent` — immutable log of `actorId`, `action`, `resourceType`, `resourceId`, `outcome`, `metadataJson` (redacted), `createdAt`.

---

## 6. Planned Environment Variables & Safety Flags (Names Only)

No `.env` secrets are created or committed. When Phase 1 scaffolds `.env.example`, only placeholder variable names will be included:

| Variable Name | Default / Requirement | Purpose |
|---|---|---|
| `DATABASE_URL` | Local Docker Postgres placeholder | PostgreSQL connection string (server-only) |
| `AUTH_SECRET` | Placeholder (`replace-in-local-env`) | Session signing/encryption key (server-only) |
| `APP_BASE_URL` | `http://localhost:3000` | Auth callback & canonical base URL |
| `PUBLIC_RECOMMENDATIONS_ENABLED` | **`false`** (Mandatory OFF) | Gates any public stock-specific BUY/SELL/HOLD UI/API |
| `PERSONALIZED_ADVICE_ENABLED` | **`false`** (Mandatory OFF) | Gates personalised investment advice workflows |
| `RESEARCH_LAB_ENABLED` | **`false`** (Mandatory OFF) | Gates internal research lab behind admin/developer access |
| `LIVE_BROKER_ENABLED` | **`false`** (Mandatory OFF) | Hard backend kill-switch blocking live broker calls |
| `AUTO_TRADING_ENABLED` | **`false`** (Mandatory OFF) | Hard backend kill-switch blocking automated execution |
| `LIVE_MARKET_DATA_ENABLED` | **`false`** (Mandatory OFF) | Keeps `MockMarketDataProvider` active until commercial licence |
| `REAL_EPHEMERIS_ENABLED` | **`false`** (Mandatory OFF) | Keeps `MockAstrologyProvider` active until ephemeris licence |
| `AI_PROVIDER` | `mock` | Selects `MockAIExplanationProvider` vs external API |
| `AI_API_KEY` | Empty placeholder (server-only) | Optional LLM key in Phase 5+ (never `NEXT_PUBLIC_*`) |
