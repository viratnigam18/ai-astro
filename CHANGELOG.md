# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased] — Phases 0–8 (Compliance-Gated Prototype)

### Prototype India Delayed Market Feed & Supabase Paper Trading Persistence
- Connected `/paper-trading`, `/api/paper/*`, and `/` balance cards to Supabase Postgres with atomic `SECURITY INVOKER` RPC (`execute_paper_order`) and RLS policies while preserving the local Drizzle/PGlite fallback.
- Added opt-in `YahooDelayedMarketDataProvider` (`MARKET_DATA_PROTOTYPE_FEED=yahoo-delayed`, default `mock` in code/tests) in `src/modules/market-data/yahoo-provider.ts` with shared India NSE/BSE catalog (`src/modules/market-data/catalog.ts`), TTL caching, NSE market-hours-aware staleness checks, automatic `MockMarketDataProvider` fallback, explicit `DELAYED` AI/UI disclosures, and mark-to-market simulated P&L on `/paper-trading`. `LIVE_MARKET_DATA_ENABLED` remains locked `false` pending exchange-authorised commercial vendor approval (TrueData).

### Phase 8 — Production-Readiness Review (No Live-Trading Approval)
- Added [`docs/PRODUCTION_READINESS_REVIEW.md`](docs/PRODUCTION_READINESS_REVIEW.md) covering the threat model, penetration test scope, DPDP retention/deletion review, secrets/key rotation, backup/incident playbook, accessibility/load plan, and legal/vendor/broker sign-off gates.
- Added [`.github/workflows/ci.yml`](.github/workflows/ci.yml) CI pipeline (`format:check`, `typecheck`, `lint`, `test`, `pnpm audit --prod`, `build`), [`src/db/seed.ts`](src/db/seed.ts) idempotent seed script (`pnpm db:seed`), and full end-to-end smoke suite [`tests/e2e/full-mvp-smoke.spec.ts`](tests/e2e/full-mvp-smoke.spec.ts).

### Phase 7 — Broker Integration Discovery Only
- Added provider-neutral `BrokerAdapter` and `MockBrokerAdapter` (`src/modules/broker-adapter/*`) with `broker_connections` table (`drizzle/0006_eager_mach_iv.sql`) strictly rejecting passwords/OTPs/TOTP secrets.
- Added hard fail-closed backend guard (`POST /api/broker/live-order` returning `403`, `GET/POST /api/broker/discovery`) and [`docs/BROKER_DISCOVERY_PACK.md`](docs/BROKER_DISCOVERY_PACK.md).

### Phase 6 — Simulated Paper Trading & Order Lifecycle
- Added `paper_accounts`, `paper_positions`, `paper_orders`, and `paper_trades` tables (`drizzle/0005_normal_captain_cross.sql`).
- Implemented idempotent simulated paper trading (`src/modules/paper-trading/*`), API routes (`/api/paper/*`), and `/paper-trading` UI covering `created`, `accepted`, `partially_filled`, `filled`, `rejected`, `cancelled`, and `expired` states with explicit confirmation and estimated fee/slippage disclosures.

### Phase 5 — Grounded AI Explanations
- Added `ai_explanations` table (`drizzle/0004_flawless_hawkeye.sql`) and server-only `AIExplanationProvider` (`src/modules/ai-explanations/*`) with `MockAIExplanationProvider`, strict Zod contracts, PII minimisation, and anti-hallucination validator (`/api/ai/explain` and `/indicators` explainer panel).

### Phase 4 — Internal Research Lab (Gated)
- Added `research_experiments` and `experiment_runs` tables (`drizzle/0003_cynical_luke_cage.sql`), point-in-time walk-forward out-of-sample evaluation engine (`src/modules/research-lab/*`), RBAC + `RESEARCH_LAB_ENABLED` guards (`/api/research/experiments`, `/research`).

### Phase 3 — Market Data Abstraction & Technical Indicators
- Installed `lightweight-charts` (`5.4.0`, `Apache-2.0`) and added `market_instruments` + `indicator_snapshots` tables (`drizzle/0002_demonic_mastermind.sql`).
- Implemented `MarketDataProvider`, seeded `MockMarketDataProvider` (holiday/stale/gap/split metadata), deterministic SMA, EMA, RSI, MACD, Bollinger Bands, and ATR (`src/modules/technical-analysis/*`), `/api/markets/*`, `/markets`, and `/indicators`.

### Phase 2 — Astrology & Muhurat Calculation Foundation
- Added `astrology_calculations` and `muhurta_rule_sets` tables (`drizzle/0001_thankful_captain_midlands.sql`).
- Implemented `AstrologyProvider`, deterministic `MockAstrologyProvider`, historical timezone/DST edge-case resolver (`src/modules/astrology/timezone.ts`), versioned Muhurat rules (`src/modules/muhurta/*`), `/api/astrology/*`, `/api/muhurta`, and [`docs/ASTROLOGY_LICENSING.md`](docs/ASTROLOGY_LICENSING.md).

### Phase 1 — Safe MVP Foundation & Privacy Controls
- Scaffolded Next.js 16 + TypeScript + Tailwind CSS v4 + Drizzle ORM PostgreSQL (`pg` & embedded `@electric-sql/pglite`) + `.env.example` + `docker-compose.yml` (`drizzle/0000_lame_katie_power.sql`).
- Implemented `bcryptjs` + `jose` authentication, DPDP consent ledger, birth profile validation, JSON export, permanent account deletion, PII-redacting audit logs, and responsive fintech UI shell.

### Phase 0 — Repository Audit & Project Plan
- Connected local Git (`main`) to `https://github.com/viratnigam18/ai-astro.git`, audited workspace/toolchain, created [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) & [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md), and updated `README.md` + `README_01..03`.
