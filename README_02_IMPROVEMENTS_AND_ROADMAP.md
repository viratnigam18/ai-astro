# README 02 — Improvements, Backlog & Roadmap

> Maintain this file as a prioritised product backlog. Mark an item complete only after code, tests and documentation are merged.  
> **Phase status:** Phases 0–8 Engineering Prototype Implemented & Verified (mock/simulated only). Legal, licensing, vendor, and broker release gates remain blocked pending external sign-off. See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md), [`docs/BROKER_DISCOVERY_PACK.md`](docs/BROKER_DISCOVERY_PACK.md), and [`docs/PRODUCTION_READINESS_REVIEW.md`](docs/PRODUCTION_READINESS_REVIEW.md).

## Phase 0 — Repository Audit & Project Plan (Current Milestone)

- [x] Inspect workspace and connect Git repository (`main` -> `https://github.com/viratnigam18/ai-astro.git`, verified empty remote).
- [x] Audit local runtime/tooling (`node` v24.16.0, `pnpm` 10.16.1, `docker` 29.9.2, `python` 3.14.5) and existing starter docs.
- [x] Document system architecture, module boundaries, provider interfaces, data models, and default-OFF flags in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
- [x] Create phased implementation plan, testing/negative-test expectations, blockers, and client questions in [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md).
- [x] Update `README.md`, `README_01_PROJECT_KNOWLEDGE.md`, `README_02_IMPROVEMENTS_AND_ROADMAP.md`, `README_03_INDIA_LEGAL_AND_COMPLIANCE.md`, and add `CHANGELOG.md`.
- [x] **Phase 0 Gate:** Architecture, plan, READMEs, and open questions established before scaffolding code.

## Priorities

- **P0 — Required before MVP:** correctness, privacy, security, transparent demo data and reliable calculations.
- **P1 — Needed before a wider beta:** data quality, testing, accessibility, monitoring and support workflows.
- **P2 — Future product improvements:** advanced analytics, personalisation and approved integrations.
- **BLOCKED — Do not implement until written approval:** regulated stock recommendations, live broker orders, auto-trading and multi-user redistribution of market data without the required licence.

## P0 — MVP quality

### Product and UX
- [ ] Confirm terminology, language, target audience and supported markets with the client.
- [x] Add onboarding explaining what the platform does and does not do (`/onboarding` + registration consent).
- [x] Clearly distinguish astrology output, market facts, experimental research and AI-generated explanations.
- [x] Show calculation settings, data source and timestamps on relevant screens.
- [x] Make demo/simulated data visually unmistakable (`DEMO / SIMULATED`, `NOT A BROKER`, `PAPER / SIMULATED`).
- [x] Provide accessible forms, validation and clear error messages.

### Astrology correctness
- [ ] Select a calculation library and resolve its commercial/open-source licence before public deployment (`REAL_EPHEMERIS_ENABLED=false` remains gated; see [`docs/ASTROLOGY_LICENSING.md`](docs/ASTROLOGY_LICENSING.md)).
- [x] Document ayanamsa, house system, node settings, coordinate source and time-zone policy.
- [x] Test historical time-zone/DST edge cases, unknown birth time and ambiguous place names (`phase2-astrology-muhurta.test.ts`).
- [ ] Create reference test cases reviewed by a qualified astrologer/domain expert.
- [x] Version Muhurat rules; do not modify historical results silently when rules change (`muhurta_rule_sets` table).

### Market data correctness
- [x] Keep mock and production providers separate (`MarketDataProvider` + `MockMarketDataProvider`, `LIVE_MARKET_DATA_ENABLED=false`).
- [x] Add timestamp, provider, instrument ID, exchange and live/delayed/simulated status to every data response.
- [x] Handle stale quotes, missing candles, market holidays, splits, dividends and symbol changes.
- [ ] Confirm commercial redistribution and derived-data rights in writing before displaying data to multiple users.

### AI safety and quality
- [x] Constrain AI inputs to validated JSON from trusted internal services.
- [x] Require the AI to say when data is missing, stale or contradictory.
- [x] Add hallucination tests for prices, technical indicator values, astrological positions and return claims (`phase5-ai-grounding.test.ts`, `phase5-ai-db.test.ts`).
- [x] Keep AI explanations non-executable; no broker tools or trading credentials in the AI runtime.
- [x] Version prompts and model settings (`ai_explanations` table).

### Security and privacy
- [x] Threat-model account takeover, API token theft, prompt injection, data leakage and privilege escalation (`docs/PRODUCTION_READINESS_REVIEW.md`).
- [x] Apply least-privilege access to birth details and all future broker tokens.
- [x] Encrypt sensitive values and redact them from logs (`redactSensitiveData`).
- [x] Add consent history, account deletion and data export workflows (`/settings`, `/api/privacy/*`).
- [ ] Add automated security checks in CI (dependency scan run locally via `pnpm audit`; CI workflow config pending target repo CI setup).

## P1 — Before beta

- [x] Add automated end-to-end tests for onboarding, profile edits, astrology calculations, and paper trading (`tests/e2e/*`).
- [ ] Add observability: structured logs, metrics, traces, uptime checks and alerting (JSON logs implemented; external metrics/alerting pending hosting).
- [x] Add role-based access and an immutable audit trail (`requireRole`, `audit_events`).
- [ ] Add user support, complaint handling and incident response processes (playbook drafted in Phase 8 doc; operational owner pending).
- [x] Preserve the actual birth location's historical local time and timezone resolution (`resolveBirthTimestamp`).
- [ ] Conduct an independent security review / penetration test.
- [ ] Review AI provider data-retention and training policies; minimise personal data sent to the provider (PII minimisation implemented in code; external vendor contract pending).
- [x] Add an experiment registry for research hypotheses, datasets, metrics and reproducibility (`research_experiments` & `experiment_runs`).

## P2 — Research and product enhancements

- [x] Historical analysis of individual astrology features and market outcomes using point-in-time data (mock fixtures only).
- [x] Out-of-sample and walk-forward validation (`runWalkForwardExperiment`).
- [x] Include brokerage charges, taxes, spread, slippage and realistic execution assumptions in backtests.
- [x] Benchmark astrology-only, market-only and combined approaches against simple baselines.
- [x] Report negative, neutral and positive findings; do not cherry-pick winning periods.
- [x] Show uncertainty, drawdowns and sample sizes rather than a single opaque “accuracy” score.
- [ ] Add portfolio visualisations only after account data use is authorised.
- [ ] Add notifications with user-controlled preferences and rate limits.
- [ ] Add multilingual explanations and accessibility enhancements.

## BLOCKED — Legal / broker approval required

- [ ] Public stock-specific BUY / SELL / HOLD recommendations.
- [ ] Personalised investment advice or recommendations based on a user's birth chart, financial situation or portfolio.
- [ ] Paid subscription for research/advice signals.
- [ ] Model portfolios or trade baskets.
- [ ] Third-party broker account linking for a multi-user commercial platform.
- [ ] Display/redistribution of live or historical market data from a broker API to other users.
- [ ] Live order placement, order modification/cancellation on behalf of users.
- [ ] Fully automated order execution.
- [ ] Collecting, holding or transferring customer funds or securities.

Each blocked item requires a written decision from qualified securities counsel and, where relevant, written broker/exchange/vendor approval. A product disclaimer does not clear these blockers.

## Release gates

### Gate 1 — Prototype to MVP
- All sample data is labelled.
- No live broker connection or public specific stock recommendations.
- Data privacy and consent flows reviewed.
- Astrology calculation conventions and licences documented.

### Gate 2 — MVP to closed beta
- Production market-data source and multi-user display rights are documented.
- Security review passed.
- Privacy notice, retention and deletion procedures reviewed.
- Legal review of the beta feature set completed.

### Gate 3 — Recommendation release
- Written legal classification of the exact product and revenue model.
- Appropriate SEBI registration, exemption or regulated partner arrangement confirmed.
- Required risk profiling, suitability, disclosures, client agreements, record keeping, grievance and audit workflows implemented where applicable.
- AI-use disclosures and AI data security responsibilities addressed where applicable.
- All recommendations traceable to dated data, methodology and versioned rationale.

### Gate 4 — Broker / live execution release
- Broker approves the precise third-party platform use case in writing.
- Exchange registration/empanelment and algo classification requirements are satisfied where applicable.
- Production credentials, redirect URLs, static IP and rate limits confirmed with the broker.
- Order lifecycle, consent, duplicate prevention, limits, audit trails, incident controls and kill switch tested.
- No order can be generated or submitted by an LLM.
- Live execution is separately feature-flagged and enabled only after sign-off.

## Phased Execution Roadmap & Mandatory Verification

| Phase | Goal | Verification & Negative-Test Gate |
|---|---|---|
| **Phase 0** *(Done)* | Repo audit, architecture, plan, READMEs | Docs/plan complete; zero premature product code |
| **Phase 1** *(Done)* | Next.js + Tailwind UI shell, Postgres schema, auth, consent, birth form, privacy export/delete, `DEMO` tags | Type-check, lint, unit/integration, build, E2E pass; no client secrets |
| **Phase 2** *(Done)* | `AstrologyProvider` (`MockAstrologyProvider`), conventions, historical TZ/DST handling, versioned Muhurat rules | Deterministic & negative edge-case tests pass; ephemeris licence gate OFF |
| **Phase 3** *(Done)* | `MarketDataProvider` (`MockMarketDataProvider`), provenance metadata, SMA/EMA/RSI/MACD/BB/ATR indicators, Lightweight Charts | Indicator accuracy & stale/holiday/split tests pass; `LIVE_MARKET_DATA_ENABLED=false` |
| **Phase 4** *(Done)* | Internal `research-lab` (walk-forward, costs/slippage, `EXPERIMENTAL / NOT VALIDATED`) | Zero-leakage tests & RBAC `403` negative tests pass |
| **Phase 5** *(Done)* | Grounded `AIExplanationProvider` with Zod contracts & hallucination rejection | Hallucination, PII-minimisation & missing-credentials tests pass |
| **Phase 6** *(Done)* | Simulated `paper-trading` (`PaperAccount`, `PaperOrder`, `PaperTrade`, idempotency) | Order-state & duplicate-order negative tests pass; `PAPER / SIMULATED` labels everywhere |
| **Phase 7** *(Done)* | `BrokerAdapter` + `MockBrokerAdapter`, `LIVE_BROKER_ENABLED=false` guard, `docs/BROKER_DISCOVERY_PACK.md` | Hard fail-closed negative tests pass; live order routes always return `403` |
| **Phase 8** *(Done)* | Production-readiness review (`docs/PRODUCTION_READINESS_REVIEW.md`), security/dependency/full-E2E audit | All engineering checks pass; live trading & regulated features remain OFF |

## Decision log

| Date | Decision | Owner | Evidence / link | Review date |
|---|---|---|---|---|
| 2026-12-10 | **Implemented (Phases 1–8):** Drizzle ORM + PostgreSQL (`pg` + `@electric-sql/pglite` zero-setup local dev/tests), `bcryptjs` + `jose` sessions, `lightweight-charts` (`Apache-2.0`) | Engineering Lead | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`package.json`](package.json) | Before Beta |
| 2026-12-10 | **Implemented (Phases 1–8):** All regulated/live/unlicensed flags hard-defaulted to `false` (`LIVE_BROKER_ENABLED`, `AUTO_TRADING_ENABLED`, `PUBLIC_RECOMMENDATIONS_ENABLED`, `PERSONALIZED_ADVICE_ENABLED`, `RESEARCH_LAB_ENABLED`, `LIVE_MARKET_DATA_ENABLED`, `REAL_EPHEMERIS_ENABLED`) | Engineering Lead | [`src/lib/env.ts`](src/lib/env.ts), [`docs/PRODUCTION_READINESS_REVIEW.md`](docs/PRODUCTION_READINESS_REVIEW.md) | Every release gate |
| TBD | Product scope (name, launch audience, tradition, recommendation scope) | Client / Product Owner | [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md#L83-L105) | Before Phase 1 / 2 |
| TBD | Astrology engine and licence (Swiss Ephemeris AGPL vs Professional vs alternative) | Engineering / Legal | [`README_03_INDIA_LEGAL_AND_COMPLIANCE.md`](README_03_INDIA_LEGAL_AND_COMPLIANCE.md#L108-L112) | Before Phase 2 real engine |
| TBD | Market-data vendor and commercial multi-user redistribution rights | Product / Legal | [`README_03_INDIA_LEGAL_AND_COMPLIANCE.md`](README_03_INDIA_LEGAL_AND_COMPLIANCE.md#L75-L90) | Before Phase 3+ live feed |
| TBD | RA / IA regulatory classification | Securities Counsel | [`README_03_INDIA_LEGAL_AND_COMPLIANCE.md`](README_03_INDIA_LEGAL_AND_COMPLIANCE.md#L28-L42) | Before Gate 3 |
| TBD | Broker and exchange approval (Zerodha/Upstox/etc., NSE algo/ASP, static IP) | Product / Broker / Legal | [`README_03_INDIA_LEGAL_AND_COMPLIANCE.md`](README_03_INDIA_LEGAL_AND_COMPLIANCE.md#L44-L74) | Before Phase 7+ live integration |
