# Phase 8 — Production-Readiness Review (Not Live-Trading Approval)

> **Important:** Completing this production-readiness review validates engineering hygiene, privacy controls, and safety boundaries for the **informational / simulated prototype**. **It does NOT enable live trading, public stock recommendations, personalised financial advice, or unlicensed market/ephemeris data.**

---

## 1. Security Threat Model & Mitigation Matrix

| Threat / Attack Vector | Target Boundary | Implemented Engineering Control | Pre-Production Verification |
|---|---|---|---|
| **Account Takeover / Weak Crypto** | `auth` / `users` | `bcryptjs` salted hashing, HS256 HTTP-only `SameSite=Lax` cookies via `jose`, DB existence check on every request, production `AUTH_SECRET` length guard (`>=32` chars). | Unit/integration tests (`phase1-auth-privacy.test.ts`); add rate limiting & MFA before public beta. |
| **Privilege Escalation to Research Lab** | `research-lab` | Server flag `RESEARCH_LAB_ENABLED=false` + explicit RBAC (`requireRole(['admin', 'researcher'])`). | Integration negative test (`phase4-research-rbac.test.ts`) confirms ordinary users get `403`. |
| **Live Order Bypass / Spoofing** | `broker-adapter` | Hard backend guard `LIVE_BROKER_ENABLED=false`, `MockBrokerAdapter.placeLiveOrder()` always throws `403`, `/api/broker/live-order` logs and rejects fail-closed. | Integration negative test (`phase7-broker-guard.test.ts`) verifies fail-closed even if env overridden. |
| **Birth PII Leakage (Logs / LLMs)** | `logger`, `ai-explanations` | Recursive log redaction (`redactSensitiveData`) + `SanitizedAstrologySummary` stripping `birthDate`, `birthTime`, `birthPlace`, `latitude`, `longitude` before AI context assembly. | Unit/integration tests (`phase1-validation.test.ts`, `phase5-ai-db.test.ts`). |
| **AI Hallucination & Prompt Injection** | `ai-explanations` | Deterministic Zod output contract + numeric/currency/degree grounding check + forbidden recommendation phrase filter + zero broker tools in runtime. | Adversarial hallucination tests (`phase5-ai-grounding.test.ts`, `phase5-ai-db.test.ts`). |
| **Duplicate / Replay Paper Orders** | `paper-trading` | DB unique index `(account_id, idempotency_key)` + transactional order/balance update + explicit `userConfirmed: true`. | Integration test (`phase6-paper-trading.test.ts`). |
| **XSS / CSRF / Form Query Leaks** | Next.js UI & Forms | Explicit `method="post"` on auth/birth/delete forms, `useHydrated()` submit guard, React auto-escaping, HTTP-only `SameSite=Lax` cookies, `poweredByHeader: false`. | Playwright E2E + CSP header review before public deploy. |

### Penetration Testing Scope (Before Closed Beta — Release Gate 2)
1. Authenticated & unauthenticated fuzzing of all `/api/*` endpoints (IDOR checks on `birth_profiles`, `astrology_calculations`, `paper_orders`).
2. Session fixation, cookie tampering, and account-deletion token invalidation checks.
3. Prompt-injection & adversarial JSON payload fuzzing against `AIExplanationProvider`.
4. Rate-limiting and brute-force lockout validation on `/api/auth/login` and `/api/auth/register`.

---

## 2. Privacy, DPDP Act 2023 / Rules 2025 & Data Lifecycle Review

- **Purpose-Specific Consent:** Recorded immutably in `consent_records` (`terms_privacy`, `birth_data_processing`, `educational_analytics`) with policy version `2026-12-v1`. Birth profile creation/update fails closed (`403`) without active consent.
- **Portability & Erasure:** `GET /api/privacy/export` exports full user JSON; `DELETE /api/privacy/account` requires password + `DELETE MY ACCOUNT`, cascades `birth_profiles` and `consent_records`, and disassociates `audit_events` actor references.
- **Pending Operational Items Before Public Beta:**
  - Define PostgreSQL encrypted automated snapshot retention window and backup-purge SLA for deleted users.
  - Finalize privacy notice wording with Indian counsel aligned to DPDP Rules 2025 phased commencement schedule (noting 13 May 2027 commencement for key Act provisions per 13 Nov 2025 notification).
  - Verify Indian data-residency cloud region (e.g., Mumbai `ap-south-1` / `asia-south1`) and subprocessor DPAs.

---

## 3. Secrets Management & Key Rotation Plan

- **Current Baseline:** `.env.example` holds placeholder names only; zero credentials committed; `AUTH_SECRET` validated at startup in production.
- **Rotation Runbook:**
  1. Store `DATABASE_URL`, `AUTH_SECRET`, and any future `AI_API_KEY` in a managed secrets vault (Cloud Secret Manager / Vault / KMS), never in frontend `NEXT_PUBLIC_*` vars.
  2. Rotate `AUTH_SECRET` quarterly or immediately on suspected exposure (invalidating active JWT sessions safely).
  3. Rotate database credentials and verify zero plaintext secrets in logs or container images.

---

## 4. Audit Trail, Observability, Backup & Incident Response

- **Audit Coverage:** `audit_events` records registration, login successes/failures, consent grants/withdrawals, birth profile CRUD/blocks, astrology calculations, research experiments, AI rejections/generations, paper order states, and blocked live-broker attempts.
- **Incident / Kill-Switch Playbook:**
  1. **Suspected unauthorized access or regulatory issue:** Verify `PUBLIC_RECOMMENDATIONS_ENABLED=false`, `PERSONALIZED_ADVICE_ENABLED=false`, `LIVE_BROKER_ENABLED=false`, `RESEARCH_LAB_ENABLED=false`.
  2. **Database Recovery Drill:** Before beta, test `pg_dump` / managed PITR restore into a staging PostgreSQL instance and run `pnpm db:migrate` + smoke checks.
  3. **Alerting Targets:** 5xx rate > 1%, repeated `user.login_failed` bursts, any `broker.live_order_blocked` event, or elevated `ai.explanation_rejected` spikes.

---

## 5. Accessibility, Mobile & Performance Review

- **Responsive Navigation:** Tested at desktop and `375x812` mobile viewport via Playwright E2E (`AppShell` mobile drawer).
- **UI States:** Market Overview explicitly supports `Ready`, `Loading`, `Empty`, and `Error` states; forms provide explicit `<label>` bindings, `role="alert"` / `role="status"` live announcements, and tabular numerals.
- **Pre-Beta Tasks:** Run automated axe-core WCAG 2.1 AA audit, k6 load testing on `/api/markets/analysis` & `/api/astrology/calculate`, and add Redis/in-memory rate limiting middleware at edge/reverse proxy.

---

## 6. Legal, Licensing & Approval Sign-Off Summary (All Remain OFF)

| Gate | Status | Blocking Dependency |
|---|---|---|
| **Real Ephemeris (`REAL_EPHEMERIS_ENABLED`)** | **OFF** | Confirm Swiss Ephemeris Professional License vs AGPL vs alternative (`docs/ASTROLOGY_LICENSING.md`). |
| **Live Market Data (`LIVE_MARKET_DATA_ENABLED`)** | **OFF** | Signed commercial multi-user redistribution contract with exchange-authorised vendor. |
| **Public Recommendations / Advice (RA / IA)** | **OFF** | Written SEBI RA/IA legal classification and applicable registration/partner contract. |
| **Broker / Live Orders (`LIVE_BROKER_ENABLED`)** | **OFF** | Written broker approval, NSE/SEBI algo/ASP compliance, static IP, and post-sign-off authorization. |
