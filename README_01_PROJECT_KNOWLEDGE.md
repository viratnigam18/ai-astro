# README 01 — Project Brief & Essential Knowledge

> **Project working name:** AstroTrade (placeholder; confirm the product name with the client)  
> **Market:** India, initially NSE/BSE cash equities only  
> **Document status:** Phases 0–8 Engineering Prototype Implemented & Verified (mock/simulated only — client, legal, licensing, and broker confirmations still required before public/live deployment).  
> **Related specs:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) | [`docs/ASTROLOGY_LICENSING.md`](docs/ASTROLOGY_LICENSING.md) | [`docs/BROKER_DISCOVERY_PACK.md`](docs/BROKER_DISCOVERY_PACK.md) | [`docs/PRODUCTION_READINESS_REVIEW.md`](docs/PRODUCTION_READINESS_REVIEW.md) | [`CHANGELOG.md`](CHANGELOG.md)

## 1. Product vision

Build a web platform that brings together:

1. **Vedic astrology calculations** based on a user's birth date, exact birth time and birthplace.
2. **Auspicious-time / Muhurat information** calculated using clearly documented astrological rules.
3. **Stock-market information and analysis** using properly licensed data and deterministic indicators.
4. **An experimental research layer** that studies how astrology-derived features and market features compare. Do not imply that astrology predicts returns or guarantees profitable trades.
5. **Broker connectivity in a later phase**, only after the broker and relevant exchange/regulatory approvals are confirmed in writing.

The first release is an informational and research MVP. It is **not** a brokerage, investment adviser, research analyst service, portfolio manager, custodian or live auto-trading service.

## 2. Product principles

- Correctness before visual polish; provenance and timestamps must be visible for calculated and market values.
- Keep astrology calculations, market analysis, AI explanations and order execution as separate modules.
- Use deterministic, testable code for planetary positions, Muhurat rules and technical indicators.
- Use an LLM only to explain already-computed, structured results. Never ask an LLM to invent live prices, compute planetary coordinates, decide order quantity or directly place trades.
- Never label a feature “SEBI approved”, “guaranteed”, “risk-free”, “sure-shot” or “accurate prediction” without a legally and factually supportable basis.
- Every demo value must be labelled **DEMO / SIMULATED**. Never represent mock data as live market data.
- Make live recommendations and live order execution feature-flagged OFF by default.
- Do not store broker passwords, OTPs, TOTP seeds or raw API secrets in the browser, logs or database.

## 3. Intended user journey

1. Visitor reads product scope, risk statement and privacy notice.
2. User creates an account and gives consent for the specific processing of birth details.
3. User enters birth date, birth time, birthplace and time-zone/location details.
4. Astrology service calculates the selected chart system and displays the selected settings (e.g. ayanamsa, house system, time-zone source, calculation timestamp).
5. User views general market dashboards powered by an approved data source, or clearly marked sample data in development.
6. User can inspect educational chart indicators and historical research results.
7. In a later, separately approved release, a permitted regulated recommendation workflow and/or broker connection may be considered.

## 4. Core modules

### A. Identity, consent and profile

- Authentication and account recovery.
- Birth details: date, local birth time, birthplace and coordinates/time-zone resolution.
- Clear purpose-specific consent, privacy notice, consent history and account deletion request path.
- Collect only fields that are necessary. Do not request PAN, bank details or broker credentials in the astrology onboarding flow.

### B. Astrology calculation service

- Use a vetted ephemeris/calculation library with a confirmed commercial licence compatible with the product's distribution model.
- Make the chosen calculation conventions configurable and visible: sidereal/tropical, ayanamsa, house system, node type, location source and time-zone handling.
- Handle historical time-zone/DST changes and ambiguous birth times. Never silently assume noon or local timezone.
- Store calculation inputs, engine/library version, settings and output timestamp so results can be reproduced.
- Implement Muhurat rules as explicit, versioned rules with explanatory references and tests. Do not have an LLM invent rules.
- **Licensing warning:** Swiss Ephemeris is dual-licensed under AGPL or a Professional License. Review and choose the correct licence before distributing software or activating a public service. See [`docs/ASTROLOGY_LICENSING.md`](docs/ASTROLOGY_LICENSING.md) and the official licensing information linked in README 03. (`REAL_EPHEMERIS_ENABLED=false` stays locked until confirmed.)

### C. Market data service

- Use a provider interface so the app is not coupled to a single vendor.
- Start with seeded synthetic data or a provider sandbox. Clearly identify simulated values.
- Before any production feed, obtain written confirmation that the selected vendor permits the exact use: display to multiple end users, storage, derived analytics, historical retention, commercial use and redistribution.
- Broker API market data must not be assumed to be redistributable. Upstox's published API policy and Zerodha's Kite terms contain restrictions on displaying/redistributing their API market data.
- Every quote/candle must carry provider, exchange, instrument identifier, timestamp, delay/live status and currency.

### D. Market analysis service

Possible educational/research indicators (subject to product and regulatory review):

- SMA / EMA
- RSI
- MACD
- Bollinger Bands
- ATR / volatility
- Volume and price trend summaries
- Fundamental data only where the source and licence allow it

Keep formula implementations deterministic and unit-tested. Show the data period, parameters, last updated time and known limitations. Do not use an LLM as the source of market data or a calculation engine.

### E. Experimental combined research engine

- Treat astrology-derived features and market features as separate datasets.
- Start with historical, point-in-time data and pre-defined hypotheses.
- Prevent look-ahead bias, survivorship bias, leakage, overfitting and incorrect corporate-action treatment.
- Include transaction costs, slippage, taxes/charges assumptions and out-of-sample testing in any backtest.
- Record the rule/model version and dataset version for every experiment.
- Keep this engine internal/research-only until qualified legal counsel determines what can be shown to users and what registration/partner arrangements are required.
- Do not show instrument-specific BUY / SELL / HOLD recommendations to public users merely because a disclaimer is present.

### F. AI explanation service

- Input: structured, validated astrology output + structured, timestamped market analysis + approved prompt template.
- Output: plain-language explanation of what the data says, its limitations and missing/stale data.
- AI must not make up prices, planetary positions, source citations, confidence scores or performance claims.
- AI must not independently generate an executable order or call broker APIs.
- Log model/version, prompt version and structured input references, while minimising personal data sent to third-party AI providers.

### G. Broker adapter (future, OFF by default)

- Create only an interface and a mock adapter during MVP.
- Each user must authenticate directly with the broker using the broker's documented authorisation flow.
- Never collect or store broker login passwords, OTPs or TOTP secrets.
- Use server-side secrets and encrypted token storage only if the broker's approved integration model permits it.
- Before production, obtain written broker confirmation for third-party platform use, onboarding, scopes, order flow, market-data use, static IP, rate limits, audit logs and exchange approval/empanelment requirements.
- Do not implement live order placement or automated trading until the compliance gate in README 03 is signed off.

### H. Planned module boundaries & data flow (Phase 0 design)

To enforce strict compliance, privacy, and testability boundaries, the codebase is structured under `src/modules/*` with clear server-only separation (full diagram and schemas in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)):

| Module | Responsibility & Boundary |
|---|---|
| `auth` / `users` | Established auth library session management, RBAC (`user`, `researcher`, `admin`), minimal profile |
| `consent` / `privacy` | Purpose-specific `ConsentRecord` tracking, JSON data export, account deletion workflow |
| `astrology` | `AstrologyProvider` interface + deterministic `MockAstrologyProvider` (real ephemeris gated by licence) |
| `muhurta` | Versioned `MuhurtaRuleSet` rules and explicit rationale (never LLM-invented) |
| `market-data` | `MarketDataProvider` interface + seeded `MockMarketDataProvider` with full provenance fields |
| `technical-analysis` | Pure deterministic SMA, EMA, RSI, MACD, Bollinger Bands, ATR functions with parameter metadata |
| `research-lab` | Internal walk-forward / out-of-sample experiments gated behind `RESEARCH_LAB_ENABLED=false` + admin role |
| `ai-explanations` | Server-only `AIExplanationProvider` converting validated structured JSON into plain-language explanations |
| `paper-trading` | Phase 6 simulated INR cash account, `PaperOrder` lifecycle, idempotency, estimated fee/slippage labels |
| `broker-adapter` | `BrokerAdapter` + `MockBrokerAdapter` only; hard backend guard rejecting live orders while `LIVE_BROKER_ENABLED=false` |
| `audit` / `admin` | Append-only `AuditEvent` records (redacting PII, secrets, and tokens) |

**Core data flow:**
1. User authenticates and grants explicit `ConsentRecord` before submitting `BirthProfile` details (date, local birth time, time certainty, birthplace, resolved IANA timezone/coords).
2. Server-side `astrology` and `muhurta` modules generate reproducible, versioned outputs (`AstrologyCalculation`) persisted in PostgreSQL.
3. Server-side `market-data` (`MockMarketDataProvider`) serves synthetic NSE/BSE quotes/candles carrying provenance (`provider`, `exchange`, `instrumentId`, timestamps, `SIMULATED` status, `INR`), and `technical-analysis` computes deterministic indicators.
4. `ai-explanations` receives only sanitised, schema-validated structured outputs (never unconsented birth PII or broker tools) and validates the generated explanation against hallucination checks before display.
5. `paper-trading` simulates practice orders against synthetic market state only; `broker-adapter` rejects all live order requests fail-closed.

### I. Core domain terminology

- **Ayanamsa:** Angular offset between the tropical (Western) vernal equinox and the sidereal (Vedic) zodiac (e.g., Lahiri / Chitra Paksha, Raman, KP). Must always be recorded with every calculation.
- **Sidereal vs Tropical Zodiac:** Sidereal aligns planetary longitudes to fixed stars; tropical aligns to seasons. AstroTrade targets Vedic sidereal conventions once confirmed by the client.
- **House System & Node Type:** Mathematical division of the 12 Bhavas (e.g., Whole Sign, Sripati, Placidus) and True vs Mean lunar nodes (Rahu/Ketu); configurable and visibly logged.
- **Muhurat (Muhurta):** Specific auspicious/inauspicious time windows derived from explicit panchang/astronomical rules (e.g., Hora, Choghadiya, Rahu Kaal), stored under versioned `MuhurtaRuleSet` definitions.
- **Provenance:** Mandatory metadata attached to every price/candle (`provider`, `exchange`, `instrumentId`, `eventTimestamp`, `fetchedTimestamp`, `status`, `currency`) so simulated or delayed data can never masquerade as live feeds.
- **Paper Trading:** Strictly simulated order practice using fake INR balances and synthetic/licensed quotes; zero real funds, broker credentials, or exchange routing.
- **RA / IA (SEBI Research Analyst / Investment Adviser):** Indian regulatory classifications under SEBI regulations; public stock recommendations and personalised advice remain strictly disabled unless formally cleared by securities counsel.
- **Fail-Closed Feature Gate:** Server-side control where disabled flags (`false`) unconditionally block restricted routes and return safe error responses rather than falling back to permissive execution.

## 5. Phase 0 chosen technology stack

Choose a boring, maintainable stack and document deviations in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md):

- **Package manager & runtime:** `pnpm` (v10.16.1 observed) on Node.js (v24 LTS observed).
- **Frontend:** Next.js (App Router) + TypeScript + React + Tailwind CSS.
- **Backend:** Next.js server-side Route Handlers and `server-only` TypeScript modules in `src/modules/*` with Zod v4 validation and `bcryptjs` + `jose` HTTP-only session auth.
- **Database:** **PostgreSQL** via Drizzle ORM (`drizzle/` migrations) as the single source of truth — connecting via `pg` to Docker/managed PostgreSQL or via embedded `@electric-sql/pglite` for zero-setup local dev and isolated integration testing.
- **Background jobs:** None required in Phases 1–8; synchronous deterministic engines with persisted calculation snapshots.
- **Charts:** **TradingView Lightweight Charts** (`5.4.0`, verified `Apache-2.0` licence) for OHLCV candlesticks + SMA/Bollinger overlays.
- **AI:** Server-side `AIExplanationProvider` interface with `MockAIExplanationProvider` default and strict Zod input/output validation; no model API keys in client code and zero broker/trading tools exposed.
- **Hosting:** Deployment target supporting server-side secrets, structured logs, health checks, Indian data-residency alignment, and a stable static egress IP if a future Phase 7+ broker requires it.
- **Secrets:** Environment variables / managed secret store; `.env.example` contains placeholder names only, never working credentials. All regulatory/live flags default to `false`.

## 6. Non-functional requirements

- Secure authentication, authorisation and session handling.
- Server-side validation on all inputs.
- Rate limiting, request validation and CSRF/CORS protections as applicable.
- Encryption in transit and at rest; strict access controls for birth details and broker tokens.
- Audit logs for consent changes, admin actions, calculation runs and (in the future) order events.
- Monitoring, error reporting, database backups and recovery tests.
- Accessibility, responsive design and clear loading/empty/error states.
- Unit, integration, end-to-end and security tests.
- No secrets, sensitive personal data or full broker tokens in application logs.

## 7. Key product decisions still to confirm with the client

Full intake checklist is tracked in [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md#L83-L105):

- Product name, target user, business model and launch markets (India NSE/BSE cash equities confirmed as initial scope; language scope TBD).
- Exact Vedic astrology tradition and calculation conventions (ayanamsa, house system, node type, Muhurat panchang rules, domain expert for test-case review).
- Astrology engine licence strategy (Swiss Ephemeris AGPL vs Professional License vs permissively licensed alternative).
- Whether the first public version is strictly astrology/calendar + educational analytics with the Research Lab kept internal-only.
- Whether public stock-specific recommendations are required later, and who will legally provide them (own SEBI RA/IA registration vs regulated partner).
- Whether the eventual broker workflow is user-confirmed order placement or automated strategies.
- Which broker(s) will approve the use case in writing.
- Which commercial market-data provider permits commercial multi-user display, caching, and derived analytics.
- Database/ORM preference (Prisma vs Drizzle) and India-region cloud hosting preference.
- Budget, delivery timeline, security owner and compliance/legal adviser.

## 8. Definition of MVP completion

The MVP is complete when a test user can:

- Create an account and review/accept the privacy notice.
- Save and edit birth details.
- View reproducible astrology calculations with visible conventions and timestamps.
- View a Muhurat calendar based on versioned, testable rules.
- View a market dashboard using mock/sandbox data with visible DEMO labels.
- View educational indicators with explanations and data timestamps.
- Read an AI explanation that only uses supplied structured facts and states limitations.
- Export/delete their profile data through a documented process.

MVP completion does **not** include live financial recommendations, broker account linking, live order placement, auto-trading, custody of money/securities or a claim of regulatory approval.
