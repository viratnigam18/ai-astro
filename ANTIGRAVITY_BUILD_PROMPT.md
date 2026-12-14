# Antigravity Master Prompt — Build AstroTrade in Controlled Phases

You are acting as a principal product engineer, fintech solution architect, security-minded full-stack developer and technical project manager. Build the project described below in small, reviewable phases. This is an Indian astrology + stock-market analytics product. Do not treat this as permission to launch a regulated investment-advice or brokerage service.

## 0. Non-negotiable operating rules

1. **Inspect before changing anything.** Start by inspecting the existing repository, package manager, framework, code quality, tests and deployment setup. Do not overwrite working code or silently replace the architecture.
2. **Plan before coding.** Create a concise implementation plan, identify unknowns and dependencies, and list any decisions that need client/legal/broker input.
3. **Work phase by phase.** Complete only the current phase, run tests/build/lint, update the docs and provide a change summary before starting the next phase. Do not claim a phase is complete when tests fail.
4. **Do not invent integrations.** Do not fabricate API keys, prices, broker approvals, market data, astrology results or legal permissions. Use mock providers where credentials/rights/approvals are not available.
5. **Regulatory feature gates are mandatory.** Keep public stock-specific BUY/SELL/HOLD recommendations, personalised investment advice, broker account linking, live orders and automated trading disabled by default. Do not bypass this with a disclaimer.
6. **No live trading in this build.** Implement interfaces and mock/sandbox simulations only. Do not call a live broker order endpoint, store real broker credentials or enable live order placement.
7. **No unsafe AI autonomy.** An LLM may explain validated structured data. It must never invent market prices, compute authoritative ephemeris values, determine order size, set risk limits or execute/modify/cancel trades. Do not give the AI broker tools.
8. **No market-data redistribution assumptions.** Use synthetic/demo data until a commercial provider's multi-user display/redistribution rights have been confirmed in writing. Personal broker API market data must not be treated as a public data feed.
9. **No astrology-library licence assumption.** Check the library's licence. Swiss Ephemeris is dual-licensed AGPL / Professional License; flag this decision before using it in a distributed or public commercial deployment.
10. **Keep secrets safe.** Never put API keys or secrets in frontend code, commits, screenshots or logs. Create `.env.example` with placeholder names only.
11. **Be transparent.** Every simulated value is labelled DEMO/SIMULATED. Every real data point, when an approved feed is later added, needs provider, instrument, timestamp and live/delayed status.
12. **Do not claim legal compliance.** The app and documentation must say that features are subject to legal, broker and exchange review. This prompt is not a legal opinion.

## 1. Product vision

Create a polished responsive web application that may eventually combine:

- User birth details and a personalised Vedic astrology profile.
- Reproducible planetary/astrology calculations and a Muhurat calendar.
- Educational stock-market dashboards and chart indicators.
- An internal experimental research system comparing astrology-derived features with market indicators.
- AI-generated explanations grounded in structured calculation outputs.
- A future broker-adapter layer, which remains mocked and disabled until written approvals and legal sign-off.

Initial launch scope: an informational MVP using synthetic market data. No public stock picks, no personalised investment advice, no live broker connection and no live order execution.

## 2. Project documentation to create first

Create and maintain these exact files in the repository root:

- `README_01_PROJECT_KNOWLEDGE.md` — project vision, terminology, architecture, key product decisions, data flow, essential engineering knowledge and MVP definition.
- `README_02_IMPROVEMENTS_AND_ROADMAP.md` — prioritised backlog, improvements, testing, release gates, blockers and decision log.
- `README_03_INDIA_LEGAL_AND_COMPLIANCE.md` — current Indian regulatory questions, safe development boundaries, legal action plan, market-data restrictions, broker requirements, privacy and official source links. Clearly label it as a non-legal checklist requiring professional review.

Use the supplied versions of these files as the starting point if they are already present. Do not remove important warnings or official-source links. Add a `CHANGELOG.md` and `docs/ARCHITECTURE.md` if useful. Keep a root `README.md` that links to all 3 documents and explains the current phase and what is not enabled.

## 3. Architecture and stack

Prefer a maintainable TypeScript-first architecture unless the existing repository already has a sound alternative:

- Frontend: Next.js + TypeScript + React + Tailwind CSS.
- Backend: server-side Next.js routes or a separate Node.js API (choose one and document why).
- Database: use the repository's existing database if sound; otherwise choose one database (MongoDB Atlas or PostgreSQL) and avoid unnecessary polyglot persistence.
- Background calculations: a worker/queue only where necessary.
- Chart library: choose one with an appropriate licence.
- AI: provider abstraction, server-side only, structured input/output validation.
- Market data: `MarketDataProvider` interface with `MockMarketDataProvider` as the default.
- Astrology: `AstrologyProvider` interface with a test/mock provider first; use a real ephemeris only after licensing is resolved.
- Broker: `BrokerAdapter` interface with `MockBrokerAdapter` only. No live broker adapter is to be activated in this task.

Keep clear boundaries such as:

- `auth` / `users`
- `consent` / `privacy`
- `astrology`
- `muhurta`
- `market-data`
- `technical-analysis`
- `research-lab`
- `ai-explanations`
- `broker-adapter` (mock only)
- `audit` / `admin`

## 4. Design direction

Build a modern, trustworthy fintech-style interface. Avoid a flashy casino/gambling appearance or language that implies guaranteed returns. Use a clean dashboard with:

- Sidebar navigation and responsive mobile navigation.
- Overview page with clearly labelled DEMO market status.
- Astrology profile page for date, exact local birth time, birthplace and time-zone confirmation.
- Astrology dashboard showing calculation convention and calculation timestamp.
- Muhurat calendar with the rule version and explanation.
- Market overview with synthetic instruments and charts clearly labelled DEMO.
- Technical indicators page with parameter values and explanations.
- Research lab hidden behind an admin/developer feature flag.
- Settings/privacy page for consent, data export and deletion request.
- A visible “Not a broker / not live trading” status in the MVP where appropriate.

Do not use real broker branding in a way that implies partnership. Do not invent user testimonials, performance figures or past returns.

## 5. Phase 0 — Repository audit and project plan

Before coding:

1. Inspect repository structure and current branch/status.
2. Identify the current framework, dependencies, scripts, environment variables and deployment target.
3. Check existing components and reuse what works.
4. Create a short `docs/IMPLEMENTATION_PLAN.md` with phases, dependencies, risks and acceptance criteria.
5. Create/update the three required README files and root README.
6. List questions for the client: astrology tradition/settings, launch market, recommendation scope, regulated entity/partner, data vendor, broker partner, manual vs automated execution, budget and deadline.

**Phase 0 acceptance:** no product code changed unnecessarily; documents and plan exist; assumptions and blockers are explicit.

## 6. Phase 1 — UI and safe MVP foundation

Build the responsive UI with realistic but fictional sample content. Add:

- Signup/login UI (use a secure established auth service/library; do not roll your own password crypto).
- Onboarding and birth-details form with validation.
- User profile and privacy/consent screens.
- Dashboard, astrology profile, Muhurat calendar, market overview and settings pages.
- Mock market prices, synthetic candles and demo portfolio values.
- Clear status tags `DEMO`, `SIMULATED`, `NOT LIVE` where appropriate.
- Empty, loading, error and invalid-data states.

No live data provider and no broker connection in Phase 1.

**Phase 1 acceptance:** UI works on desktop/mobile; forms validate; no secret in frontend; all market values are explicitly simulated; build/lint/tests pass.

## 7. Phase 2 — Astrology calculation foundation

1. Define an `AstrologyProvider` interface.
2. Implement a deterministic mock provider for UI/dev.
3. Add documented settings for ayanamsa, house system, node type, location coordinates and historical time-zone resolution.
4. Design reproducible input/output schemas and persist the calculation engine/version/config.
5. Add edge-case handling: unknown/approximate birth time, ambiguous birthplace, invalid coordinates and historical timezone/DST conversion.
6. Add unit tests with known reference cases supplied/reviewed by a qualified domain expert.
7. Before selecting Swiss Ephemeris or another library, document licence choice and commercial distribution implications in `README_01` and `README_03`.
8. Keep Muhurat rules explicit, versioned, independently tested and configurable. Never ask an LLM to calculate planet coordinates or invent Muhurat rules.

**Phase 2 acceptance:** repeatable calculation pipeline, test coverage, documented conventions and licence gate. If the licence is unresolved, keep mock astrology results only.

## 8. Phase 3 — Market-data abstraction and educational indicators

1. Define a `MarketDataProvider` interface.
2. Implement `MockMarketDataProvider` with deterministic seeded fixtures.
3. Add provenance fields: provider, exchange, instrument identifier, event timestamp, fetched timestamp, status (simulated/delayed/live) and currency.
4. Implement deterministic indicator functions (SMA, EMA, RSI, MACD, Bollinger Bands, ATR) with unit tests and clear period parameters.
5. Add handling for stale data, missing candles, market holidays, corporate actions and instrument mapping.
6. Do not connect Upstox or Zerodha market data for multi-user display unless written terms explicitly permit that exact use. Obtain an exchange-authorised commercial market-data source for the product's intended display and storage.

**Phase 3 acceptance:** market screens run entirely on mock data; indicator calculations are tested; provenance is visible; no vendor terms are violated.

## 9. Phase 4 — Internal research lab (not public recommendations)

Build an internal-only experiment framework, disabled for ordinary users:

- Compare astrology-only features, market-only indicators and combined features.
- Store hypothesis, dataset ID/version, point-in-time data, rule/model version and code version.
- Avoid look-ahead bias, survivorship bias, data leakage and overfitting.
- Include transaction-cost, spread, slippage and tax assumptions where appropriate.
- Use walk-forward and out-of-sample testing; compare against simple baselines.
- Show drawdown, volatility, sample size and uncertainty; do not optimise only for win rate.
- Keep every result labelled EXPERIMENTAL and NOT VALIDATED.
- Do not expose named-stock BUY/SELL recommendations to public users in this phase.

**Phase 4 acceptance:** reproducible experiment and honest reporting; no public stock recommendations.

## 10. Phase 5 — AI explanations (grounded, not autonomous)

- Define a typed JSON contract for astrology output and market analysis.
- The AI receives only the minimum required structured content and generates explanations/limitations.
- Validate the AI response against a schema; reject unsupported claims.
- Add tests that try to make the model invent a stock price, target, return, planet position or source.
- Show when source data is missing, old or simulated.
- Do not send birth data to an AI provider unless needed, disclosed and contractually reviewed.
- Never expose broker credentials or trading tools to the LLM.

**Phase 5 acceptance:** explanations are grounded, testable and non-executable; hallucination tests pass.

## 11. Phase 6 — Paper trading and order simulation

Implement a completely simulated broker with:

- Fake user balance and positions.
- Simulated market/limit orders.
- Order states: created, accepted, partially-filled, filled, rejected, cancelled, expired.
- Simulated fees/slippage only if clearly documented as estimates.
- User confirmation and duplicate-order prevention.
- No real funds, no broker credentials, no live exchange connection.

If a licensed data vendor is not available, use synthetic data. Do not use broker API data in a multi-user paper-trading app unless the vendor contract permits it.

**Phase 6 acceptance:** user can practise a simulated order; every element says PAPER / SIMULATED; no real API call is possible.

## 12. Phase 7 — Broker integration discovery only (no live execution)

This phase is discovery/design, not activation:

1. Create a provider-neutral `BrokerAdapter` interface and `MockBrokerAdapter`.
2. Prepare a broker integration pack: architecture, data flow, authentication flow, user authorisation, data retention, token security, order flow, audit events and exact user journeys.
3. Record current broker documentation and date checked.
4. Contact each broker to ask for written approval for the specific third-party platform model and confirm business onboarding, exchange approvals, ASP/vendor empanelment, market data rights, static IP and algo requirements.
5. Add a `LIVE_BROKER_ENABLED=false` server-side feature flag and a hard backend guard that rejects every live order request.
6. Do not write or enable actual order-placement code until separate authorisation and a new implementation request after legal/broker sign-off.

**Phase 7 acceptance:** documented broker discovery and mock adapter only; every live route remains blocked.

## 13. Phase 8 — Production-readiness review (not live-trading approval)

- Security threat model and penetration test plan.
- Privacy/consent/retention/deletion review.
- Secrets management and key rotation plan.
- Audit trail and incident response.
- Backup/recovery and monitoring.
- Load and rate-limit testing.
- Accessibility and mobile browser review.
- Legal checklist review with qualified counsel.
- Broker/data-vendor/exchange written approval checklist.

No production trading switch is enabled by this phase.

## 14. Data models to design

At minimum, design typed models/schemas for:

- `User` (minimal profile data)
- `ConsentRecord`
- `BirthProfile` (access-restricted)
- `AstrologyCalculation` (engine version, settings, input reference, output, timestamp)
- `MuhurtaRuleSet` (version and rule rationale)
- `MarketInstrument`
- `MarketQuote` / `OHLCVBar` (provider and provenance)
- `IndicatorSnapshot`
- `ResearchExperiment` / `ExperimentRun`
- `AIExplanation` (prompt/model version and input references)
- `PaperAccount` / `PaperOrder` / `PaperTrade`
- `BrokerConnection` (mock only; never store password/OTP/TOTP)
- `AuditEvent`

Use schema validation and database indexes deliberately. Do not collect PAN or payment details unless a later legally reviewed feature genuinely requires them.

## 15. Testing expectations

For each phase, run and report:

- Type checking.
- Linting and formatting.
- Unit tests for calculation and validation logic.
- Integration tests for API/database boundaries.
- End-to-end tests for user workflows.
- Dependency and secret scans where available.
- Build/deployment check.

Add negative tests for stale market data, invalid birth time, ambiguous timezone, missing provider credentials, AI hallucination, unauthorised role access and attempted live order placement. The last case must always fail closed.

## 16. Required final report after each phase

At the end of each phase, report:

1. What changed (files/modules/features).
2. What works and how to test it.
3. Commands/tests/build results.
4. Known bugs and limitations.
5. New environment variables (names only).
6. Decisions that require client, legal, broker or data-provider input.
7. Which feature flags remain OFF.
8. README and changelog updates.

Do not start the next phase until the current phase passes its acceptance criteria. If the repository is empty, scaffold it; if code already exists, preserve and improve it.
