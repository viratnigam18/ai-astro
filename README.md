# AstroTrade — Compliance-Gated Prototype

This repository is a **phased, compliance-gated prototype** for an Indian Vedic astrology + stock-market analytics and educational platform.

## Current status

- **Build status:** **Phases 0–8 Implemented & Verified** (Safe Educational & Simulated MVP, Mock Astrology/Muhurat, Deterministic Indicators, Gated Research Lab, Grounded AI Explanations, Simulated Paper Trading, Mock Broker Discovery & Production-Readiness Review).
- **Remote repository:** `https://github.com/viratnigam18/ai-astro.git` (`main` branch).
- **Live execution posture:** **ALL regulated, live-broker, live-data, public-recommendation, and unlicensed-ephemeris gates remain `false` (OFF).**

## Read these first

1. [`README_01_PROJECT_KNOWLEDGE.md`](README_01_PROJECT_KNOWLEDGE.md) — product vision, terminology, architecture, module boundaries, data flow, stack decisions and MVP definition.
2. [`README_02_IMPROVEMENTS_AND_ROADMAP.md`](README_02_IMPROVEMENTS_AND_ROADMAP.md) — prioritised backlog, testing/release gates, blockers and decision log.
3. [`README_03_INDIA_LEGAL_AND_COMPLIANCE.md`](README_03_INDIA_LEGAL_AND_COMPLIANCE.md) — Indian regulatory checklist (non-legal guidance requiring qualified counsel), broker/data constraints and official-source links.
4. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system architecture, provider contracts, data models and trust boundaries.
5. [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) — phased roadmap, verification strategy, blockers and client questions.
6. [`docs/ASTROLOGY_LICENSING.md`](docs/ASTROLOGY_LICENSING.md) — Swiss Ephemeris AGPL vs Professional License gate.
7. [`docs/BROKER_DISCOVERY_PACK.md`](docs/BROKER_DISCOVERY_PACK.md) — Phase 7 provider-neutral broker discovery pack (mock-only).
8. [`docs/PRODUCTION_READINESS_REVIEW.md`](docs/PRODUCTION_READINESS_REVIEW.md) — Phase 8 threat model, DPDP review, backup/incident playbook & approval checklist.
9. [`docs/CLIENT_DEMO_GUIDE.md`](docs/CLIENT_DEMO_GUIDE.md) — plain-language overview, local usage instructions, and 5-minute client demo walkthrough.
10. [`ANTIGRAVITY_BUILD_PROMPT.md`](ANTIGRAVITY_BUILD_PROMPT.md) — master phased engineering prompt.
11. [`CHANGELOG.md`](CHANGELOG.md) — phase-by-phase change history.

## Local development & verification

```bash
cp .env.example .env.local
pnpm install
pnpm db:migrate
pnpm dev
```

- Uses zero-setup embedded PostgreSQL (`pglite://.local-pgdata`) by default, or PostgreSQL 16 via `docker compose up -d` when `DATABASE_URL` points to `postgresql://...`.
- Quality checks: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`, and `pnpm test:e2e`.

## Explicitly not enabled

- Public stock-specific buy/sell/hold recommendations (`PUBLIC_RECOMMENDATIONS_ENABLED=false`).
- Personalised investment advice (`PERSONALIZED_ADVICE_ENABLED=false`).
- Internal research lab for ordinary users (`RESEARCH_LAB_ENABLED=false`).
- Live broker account linking (`LIVE_BROKER_ENABLED=false`).
- Live order placement or automated trading (`AUTO_TRADING_ENABLED=false`).
- Redistribution of personal broker API or unlicensed market data (`LIVE_MARKET_DATA_ENABLED=false`).
- Unlicensed ephemeris distribution (`REAL_EPHEMERIS_ENABLED=false`).
- Holding customer funds or securities.

These remain blocked until the exact business model has been reviewed by qualified Indian securities counsel and the required registrations, vendor rights, software licences, broker/exchange approvals and controls are documented.

## Project rule

Never remove a regulatory warning, turn simulated data into a fake live feed, expose credentials, or enable a live order path just to make a demo look complete.
