# AstroTrade — Implementation Plan & Phase 0 Audit

> **Current Phase:** Phase 0 — Repository Audit and Project Plan  
> **Rule:** Complete each phase cleanly, verify all acceptance criteria and tests, update docs, and wait for review before starting the next phase. Live trading, broker APIs, and public stock recommendations remain **OFF**.

---

## 1. Phase 0 Repository Audit

### 1.1 Repository & Git State
- **Workspace path:** `X:\imp folder\Real Project\astro x stocks`
- **Remote repository:** `https://github.com/viratnigam18/ai-astro.git` — confirmed **empty** on GitHub (0 remote refs/commits).
- **Local Git initialization:** Initialized local Git repository on branch `main` with `origin` configured to `https://github.com/viratnigam18/ai-astro.git` while preserving all existing starter documentation. No commits pushed yet.
- **Codebase state:** Greenfield (documentation starter pack only). No `package.json`, source code, database migrations, `.env` files, CI workflows, or deployment manifests exist yet.

### 1.2 Existing Files Audited
| File | Purpose | Reuse / Action |
|---|---|---|
| `ANTIGRAVITY_BUILD_PROMPT.md` | Master phased build specification (Phases 0–8) | Keep intact as authoritative engineering spec |
| `README.md` | Starter pack entry point | Update with Phase 0 status, doc links, and disabled features |
| `README_01_PROJECT_KNOWLEDGE.md` | Product brief, modules, stack, MVP criteria | Update with chosen architecture, glossary, data models, and Phase 0 status |
| `README_02_IMPROVEMENTS_AND_ROADMAP.md` | Prioritised backlog, release gates, decision log | Update with Phase 0 completion status and proposed technical decisions |
| `README_03_INDIA_LEGAL_AND_COMPLIANCE.md` | India regulatory, broker, data, DPDP, and licence checklist | Preserve all warnings/links; map technical feature-gate controls |

### 1.3 Local Development Environment Observed
- `git`: `2.47.0.windows.2`
- `node`: `v24.16.0`
- `npm`: `11.13.0`
- `pnpm`: `10.16.1`
- `python`: `3.14.5` (`uv 0.11.29`)
- `docker`: `29.9.2` (can run local PostgreSQL via Docker Compose; native `psql` and `mongod` are not installed)

---

## 2. Phased Implementation Roadmap

| Phase | Scope & Deliverables | Key Dependencies | Primary Risks | Acceptance Criteria |
|---|---|---|---|---|
| **Phase 0** *(Current)* | Repo audit, git remote setup, architecture spec (`docs/ARCHITECTURE.md`), implementation plan (`docs/IMPLEMENTATION_PLAN.md`), `CHANGELOG.md`, updated `README.md` + `README_01..03`, client/legal questions list. | None | Proceeding into code without resolving architecture & regulatory boundaries. | No product code written prematurely; architecture, plan, assumptions, blockers, and client questions documented. |
| **Phase 1** | Scaffold Next.js + TypeScript + Tailwind CSS (`pnpm`), Docker Postgres + schema migrations, `.env.example` (names only), auth/session + RBAC, consent capture, onboarding & birth-details form with validation, profile/privacy export & deletion UX, core navigation shell (Overview, Astrology, Muhurat, Market Overview, Settings) with synthetic/sample states, `DEMO` / `NOT LIVE` banners, empty/loading/error states. | Phase 0 sign-off; choice of Prisma vs Drizzle and Auth library. | Weak session/auth config or collecting unconsented PII. | Responsive desktop/mobile UI; forms validate; zero secrets in frontend; all market values labelled `DEMO / SIMULATED`; type-check, lint, unit, and build pass. |
| **Phase 2** | `AstrologyProvider` interface, `MockAstrologyProvider`, documented settings (`ayanamsa`, `houseSystem`, `nodeType`, coords, historical TZ), `AstrologyCalculation` persistence, edge-case handling (unknown birth time, ambiguous place, invalid coords, DST/historical TZ), versioned `MuhurtaRuleSet` engine + tests, licence gate doc for Swiss Ephemeris vs alternatives. | Phase 1 DB & BirthProfile; client tradition settings; legal licence review for real ephemeris. | Unlicensed AGPL contamination if Swiss Ephemeris added early; silent timezone errors. | Deterministic mock calculation & Muhurat tests pass; edge-case negative tests pass; real ephemeris remains gated behind `REAL_EPHEMERIS_ENABLED=false`. |
| **Phase 3** | `MarketDataProvider` interface, `MockMarketDataProvider` with seeded NSE/BSE synthetic fixtures, full provenance schema (`provider`, `exchange`, `instrumentId`, timestamps, `status`, `currency`), deterministic indicators (SMA, EMA, RSI, MACD, Bollinger Bands, ATR) + tests, handling stale/missing candles, holidays, corporate actions, chart library UI integration. | Phase 1 UI shell; chart library licence verification. | Presenting synthetic charts as live prices; using restricted broker API feeds. | Market views run 100% on mock data; provenance visible; indicator unit & stale-data negative tests pass; zero vendor term violations. |
| **Phase 4** | Internal-only `research-lab` (gated behind `RESEARCH_LAB_ENABLED=false` + `admin`/`researcher` role): `ResearchExperiment` & `ExperimentRun` registry, point-in-time feature separation, walk-forward/out-of-sample split, cost/slippage/tax assumptions, uncertainty/drawdown/sample-size metrics, baseline comparisons, `EXPERIMENTAL / NOT VALIDATED` labels. | Phases 2 & 3 deterministic providers. | Look-ahead bias, survivorship bias, overfitting, leaking internal signals to public users. | Reproducible runs with code/rule/dataset versions; negative RBAC tests confirm ordinary users cannot access; zero public BUY/SELL outputs. |
| **Phase 5** | Server-side `AIExplanationProvider` with mock + configurable adapter, strict JSON input/output Zod contracts, prompt/model versioning (`AIExplanation`), PII minimisation (no birth details sent externally unless disclosed/contracted), hallucination & prompt-injection negative tests. | Phases 2 & 3 structured outputs. | LLM fabricating prices/targets/planetary coordinates or receiving PII/broker tools. | Explanations strictly grounded in structured inputs; missing/stale data surfaced; hallucination & tool-isolation negative tests pass. |
| **Phase 6** | Paper trading & order simulation: `PaperAccount`, `PaperOrder` lifecycle (`created` → `accepted` → `partially_filled` / `filled` / `rejected` / `cancelled` / `expired`), `PaperTrade`, fake INR balance, idempotency/duplicate-order prevention, user confirmation, documented simulated fees/slippage, `PAPER / SIMULATED` badges. | Phases 1 & 3 (`MockMarketDataProvider`). | Users confusing paper trades with real orders; race conditions / duplicate fills. | End-to-end simulated order workflow works; duplicate/invalid order negative tests pass; zero real funds or broker endpoints touched. |
| **Phase 7** | Broker integration **discovery only**: `BrokerAdapter` interface + `MockBrokerAdapter`, `LIVE_BROKER_ENABLED=false` hard backend guard + fail-closed negative tests, `docs/BROKER_DISCOVERY_PACK.md` (auth, OAuth, token encryption, static IP, NSE/SEBI algo/ASP rules, audit trail, recorded broker docs check dates), formal broker outreach templates. | Legal counsel input; target broker selection. | Writing live order execution prematurely or storing passwords/OTPs/TOTP. | Mock adapter + hard fail-closed tests pass; discovery pack ready for broker/legal review; zero live execution code active. |
| **Phase 8** | Production-readiness review (NOT live-trading approval): threat model, pen-test plan, DPDP privacy/retention/deletion audit, key rotation, audit & incident response runbooks, backup/restore drill, load/rate-limit tests, WCAG/mobile review, legal & vendor written-approval checklist verification. | All prior phases + external legal/security sign-off. | Launching without written counsel/vendor/broker clearances. | All release-gate checklists audited; live trading remains OFF until separate explicit authorisation post-sign-off. |

---

## 3. Cross-Phase Testing & Verification Strategy

Starting in Phase 1, every phase must run and report:
1. **Static Checks:** TypeScript (`tsc --noEmit`), ESLint, Prettier/format check, Next.js production build.
2. **Unit & Domain Tests:** Astrology settings/edge cases, Muhurat rules, technical indicators, Zod schema validation, AI grounding validator, paper-order state transitions.
3. **Integration Tests:** API route handlers + PostgreSQL persistence, auth/session/RBAC boundaries, audit log creation, consent withdrawal & export/deletion.
4. **Mandatory Negative / Fail-Closed Tests:**
   - Attempted live order placement / live broker route -> **must always fail closed**.
   - Unauthorised ordinary-user access to `research-lab` / `admin` -> **403/blocked**.
   - Stale market data or missing candles -> explicit stale/error state (never silent fallback to fake live).
   - Invalid/unknown birth time, ambiguous timezone, out-of-range coordinates -> explicit warning/validation failure.
   - Missing provider credentials -> graceful error without exposing secret names/values or crashing client.
   - AI hallucination attempt (invented stock price, target, return, planet coordinate) -> schema/grounding guard rejection.
5. **E2E & Security Checks:** Playwright critical flows (signup, consent, birth profile, dashboard, paper order), `pnpm audit` dependency check, and secret scan before commits.

---

## 4. Assumptions, Dependencies & Current Blockers

### Explicit Assumptions
- Launch target is India (NSE/BSE cash equities context, INR currency) with an informational/research MVP first.
- Local development will run PostgreSQL via Docker Compose (since native `psql` is not installed locally).
- No real user data, real broker credentials, or live market prices are used during Phases 0–6.

### Active Blockers (Gating Later Phases)
1. **Astrology Library Licence (gates real ephemeris in Phase 2+):** Swiss Ephemeris is AGPL / Professional License; real calculation remains disabled until licence choice is confirmed.
2. **Commercial Market-Data Redistribution Rights (gates live/delayed market feeds in Phase 3+):** Personal broker API feeds (Zerodha Kite, Upstox) cannot power a multi-user platform; requires exchange-authorised data vendor contract.
3. **SEBI RA / IA Legal Classification (gates any public stock recommendations or personalised advice):** Requires written review by qualified Indian securities counsel.
4. **Broker & Exchange Written Approval (gates Phase 7+ live integration):** Requires written broker confirmation, SEBI/NSE algo/ASP classification, static IP compliance, and separate post-MVP authorization.

---

## 5. Questions for the Client (Decision Intake)

Before finalizing Phase 1–2 details and any post-MVP legal/vendor work, please confirm:

1. **Product Identity & Target Market:**
   - What is the final product name (currently placeholder `AstroTrade`)?
   - Who is the primary launch audience (retail learners, astrology enthusiasts, internal researchers), and is Phase 1 launch strictly India (NSE/BSE cash equities) and English-only or multilingual?
2. **Astrology Tradition & Conventions:**
   - Which Vedic conventions should be the default (e.g., Sidereal Lahiri/Chitra Paksha vs KP vs Raman ayanamsa; Whole Sign vs Sripati vs Placidus house system; True vs Mean Rahu/Ketu nodes; specific Muhurat panchang rules such as Hora, Choghadiya, Abhijit, Rahu Kaal)?
   - Who is the qualified Vedic astrology domain expert who will review reference test cases in Phase 2?
   - For the ephemeris engine, are we open to purchasing a Swiss Ephemeris Professional License, releasing under AGPL, or evaluating an alternative permissively licensed ephemeris?
3. **Recommendation & Research Scope:**
   - Is the initial public launch strictly an **educational astrology + market dashboard** (zero stock-specific BUY/SELL/HOLD signals), keeping the Research Lab internal-only?
   - Does the roadmap intend to offer public or personalised recommendations later? If yes, will the company apply for SEBI Research Analyst (RA) / Investment Adviser (IA) registration, or partner with an existing SEBI-registered entity?
4. **Market-Data Vendor:**
   - Which exchange-authorised commercial market-data vendor (with written multi-user display, caching, and derived-indicator rights) is budgeted for post-MVP closed beta?
5. **Broker Partner & Execution Model:**
   - If a future phase adds broker connectivity, which broker(s) are priority targets (e.g. Zerodha, Upstox, Dhan, Angel One, Fyers)?
   - Is the intended future workflow strictly **manual user-confirmed order placement** or **automated/algo execution** (note different SEBI/NSE registration and static-IP requirements)?
6. **Budget, Timeline, Governance & Hosting:**
   - What are the target launch timeline and budget (especially for data vendor fees, Swiss Ephemeris commercial licence, SEBI legal counsel, and managed cloud hosting)?
   - Who are the designated **Product Owner**, **Security Owner**, and **Indian Securities Counsel / Compliance Adviser**?
   - Preferred cloud hosting / database residency (e.g. India region AWS ap-south-1 / GCP asia-south1 / Vercel + managed Postgres)?
