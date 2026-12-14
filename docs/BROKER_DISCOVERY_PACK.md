# Phase 7 — Broker Integration Discovery Pack (Mock Only, No Live Execution)

> **Status:** Discovery & Interface Design Only (`LIVE_BROKER_ENABLED=false`, `AUTO_TRADING_ENABLED=false`)  
> **Critical Rule:** No live broker endpoint, credential vault, or order-execution adapter is active in this codebase. Implementing or activating live orders requires separate authorization **after** written legal, broker, and exchange sign-off.

---

## 1. Adapter Architecture & Hard Backend Guards

- **Interface:** `BrokerAdapter` (`src/modules/broker-adapter/adapter.ts`) defines a provider-neutral contract.
- **Active Implementation:** `MockBrokerAdapter` (`src/modules/broker-adapter/mock-adapter.ts`) returns sandbox capability flags (`liveOrderExecutionSupported: false`, `mode: 'mock'`) and unconditionally throws `BrokerGuardError(403)` if `placeLiveOrder()` is invoked.
- **Kill-Switch Guard:**
  - `LIVE_BROKER_ENABLED` and `AUTO_TRADING_ENABLED` are locked to `false` in `src/lib/env.ts`.
  - `POST /api/broker/live-order` calls `rejectLiveOrderRequest()`, records a redacted `AuditEvent` (`broker.live_order_blocked`), and returns HTTP `403`.
  - `CreateMockBrokerConnectionSchema` uses Zod `.strict()` to reject any payload attempting to send `password`, `otp`, `totp`, `pin`, or `apiSecret`.

---

## 2. Planned Future Authorization, Token & Order Data Flow (Post-Approval Design)

```mermaid
sequenceDiagram
    participant U as Authenticated User
    participant App as AstroTrade Server (Static Egress IP)
    participant B as Broker OAuth / Login Page
    participant Ex as Broker Order API (Future Approved Only)

    U->>App: Click "Link Broker Account" (Future Phase)
    App->>U: Redirect to Broker-Hosted Login/OAuth (No AstroTrade password/OTP form)
    U->>B: Authenticates directly + enters OTP/2FA on Broker Domain
    B->>App: OAuth Request/Authorization Code -> Callback
    App->>Ex: Server-side Code Exchange (API Secret stays on server)
    App->>App: Encrypt user token per userId + write AuditEvent
    Note over U,Ex: Live orders only after explicit user confirmation + Risk/Stale-Price/Session checks + Kill-Switch check
    U->>App: Confirm Order Ticket (Idempotency Key + Human Click)
    App->>Ex: Submit tagged order from Static IP (LLM has ZERO access)
    Ex-->>App: Broker Order ID (Broker Order Book = Source of Truth)
```

### Mandatory Security & Isolation Rules for Any Future Live Phase
1. **Direct Broker Authentication:** Users authenticate only on the broker's official OAuth/login domain. AstroTrade must **never** collect, proxy, or store broker passwords, PINs, OTPs, or TOTP seeds.
2. **Encrypted Per-User Token Storage:** Short-lived session tokens encrypted at rest via envelope encryption (KMS/secret key), strictly keyed to `userId`, revocable immediately on logout or deletion, and scrubbed from logs.
3. **LLM Isolation:** The `ai-explanations` runtime never receives broker tokens, broker tools, or order-submission endpoints.
4. **Execution Safety Checks (Before Future Order Submission):** Idempotency key deduplication, stale-price cutoff, NSE/BSE market-session check, per-order & daily notional caps, explicit human confirmation (or approved algo registration if automated), and global kill switch (`LIVE_BROKER_ENABLED=false`).

---

## 3. Broker & Exchange Documentation Checked (9 December 2026)

| Source / Circular | Checked Date | Key Findings Impacting Architecture |
|---|---|---|
| **SEBI — Safer participation of retail investors in Algorithmic trading** (4 Feb 2025) | 2026-12-09 | Establishes algo tagging, broker risk controls, exchange approval rules, and threshold/static-IP expectations for API-driven orders. |
| **NSE — Decision Support Tools / Algo Trading** & Consolidated Circular (`NSE/INVG/73992`, 30 Apr 2026) | 2026-12-09 | Classifies third-party tools, client-direct APIs, and algo registration workflows; manual vs automated classification must be confirmed with NSE/broker. |
| **NSE — IBT / Application Service Provider (ASP)** | 2026-12-09 | Multi-user third-party platforms serving broker clients may trigger ASP/vendor empanelment or member approval obligations. |
| **Zerodha — Kite Connect v3 Docs & Terms** | 2026-12-09 | Multi-user platforms require exchange/broker approvals; automated trading requires exchange approval; live market data cannot be displayed publicly; references NSE 20 Nov 2026 static-IP circular. |
| **Upstox — API Usage Policy** | 2026-12-09 | Published policy prohibits redistributing/displaying API market data to third-party app users; fetching data solely without execution is barred; new Business API onboarding listed as on hold at check date. |

---

## 4. Broker Written Outreach & Approval Checklist

Before approaching any target broker's fintech/compliance team, prepare and attach:
- [ ] System architecture & trust-boundary diagram (`docs/ARCHITECTURE.md`)
- [ ] Exact multi-user user journey screenshots (onboarding, consent, chart view, order confirmation)
- [ ] Written confirmation on third-party multi-user platform eligibility & business onboarding status
- [ ] Written clarification on whether ASP/vendor empanelment or exchange product approval is required
- [ ] Written classification of manual user-confirmed order routing vs automated/algo execution & algo-ID tagging
- [ ] Static egress IP, rate-limit quotas, webhook/postback URLs, and sandbox test-account details
- [ ] Confirmation that commercial market data comes from an exchange-authorised vendor (not personal broker feeds)
