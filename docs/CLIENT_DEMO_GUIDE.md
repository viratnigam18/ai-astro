# AstroTrade — User & Client Demo Guide

## 1. What AstroTrade Is (Plain-Language Overview)

**AstroTrade** is a **compliance-gated full-stack prototype** combining:
1. **Vedic Astrology & Muhurat Tools** — birth profile management (with historical timezone/DST checks and explicit time-certainty warnings) plus deterministic, versioned Muhurat calendar windows.
2. **Educational Stock-Market Analytics** — synthetic NSE/BSE instrument data (`NIFTY50`, `RELIANCE`, `TCS`, `HDFCBANK`, `INFY`, `SBIN`), candlestick charts (`lightweight-charts`, Apache-2.0), and deterministic technical indicators (`SMA`, `EMA`, `RSI`, `MACD`, `Bollinger Bands`, `ATR`).
3. **Grounded AI Explanations** — plain-language summaries strictly validated against structured outputs with anti-hallucination guards, zero birth-PII leakage, and zero broker tools.
4. **Simulated Paper Trading** — practice order entry (`MARKET` and `LIMIT`) using a fake ₹1,000,000 INR balance, idempotency protection, and simulated fee/slippage estimates.
5. **Internal Research Lab & Compliance Gates** — walk-forward out-of-sample testing locked behind `RESEARCH_LAB_ENABLED=false` and admin/researcher role checks, plus a hard fail-closed guard (`LIVE_BROKER_ENABLED=false`) blocking all live broker orders.

### What It Is NOT (Important for Client Framing)
- **Not a SEBI-registered Investment Adviser (IA) or Research Analyst (RA)**
- **No live market feeds** (all quotes/candles are synthetic fixtures tagged `DEMO / SIMULATED`)
- **No live broker linking or live order placement** (`LIVE_BROKER_ENABLED=false`, `AUTO_TRADING_ENABLED=false`)
- **No public stock-specific BUY / SELL / HOLD recommendations** (`PUBLIC_RECOMMENDATIONS_ENABLED=false`)
- **No production ephemeris licence active yet** (`REAL_EPHEMERIS_ENABLED=false` — uses deterministic mock fixtures pending Swiss Ephemeris AGPL vs Professional License choice)

---

## 2. How to Start & Use Locally

Open a terminal in `X:\imp folder\Real Project\astro x stocks`:

```powershell
# 1. (Optional) Create local env file from template
copy .env.example .env.local

# 2. Apply PostgreSQL migrations and seed synthetic instruments + Muhurat rules
pnpm db:migrate
pnpm db:seed

# 3. Start the application
pnpm dev
```

Open **`http://localhost:3000`** in your browser.
- No Docker setup is required for quick demos because `.env.example` defaults to zero-setup embedded PostgreSQL (`pglite://.local-pgdata`).
- To run against Docker PostgreSQL instead, start Docker Desktop, run `docker compose up -d`, and set `DATABASE_URL="postgresql://astrotrade:astrotrade_dev_only@localhost:5432/astrotrade"` in `.env.local`.

---

## 3. Recommended 5-Minute Client Walkthrough Script

### Step 1: Overview & Compliance Posture (`/`)
- Point out the persistent **`DEMO / SIMULATED`** and **`NOT A BROKER / NOT LIVE`** header badges.
- Show the **Mandatory Feature Gate Posture** card proving that Live Broker, Algo Orders, Public Recommendations, Personalised Advice, Live Market Feeds, Real Ephemeris, and Research Lab are all locked **OFF (`false`)** server-side.

### Step 2: Account Creation & DPDP Privacy Consent (`/register` -> `/onboarding`)
- Click **Create Account**, fill in Name, Email, and Password, and highlight the explicit Scope Notice & Privacy consent checkbox (no PAN, bank, or broker logins asked).
- On `/onboarding`, show a city preset (e.g., **Mumbai, IN**), explain the **Birth Time Accuracy** selector (`Exact`, `Approximate`, `Unknown`), unambiguous IANA timezone (`Asia/Kolkata`), and explicit DPDP `birth_data_processing` consent checkbox, then click **Save Birth Profile**.

### Step 3: Reproducible Astrology & Versioned Muhurat (`/astrology` & `/muhurta`)
- On `/astrology`, select conventions (`Sidereal`, `Lahiri`, `Whole Sign`, `True Node`) and click **Calculate & Persist Chart**.
- Point out the engine label (`MockAstrologyProvider`), UTC offset resolution, SHA-256 snapshot hash, warnings, and saved snapshot history.
- Open `/muhurta`, pick a date/location, switch between `v1.0.0` and `v1.1.0 (+ Choghadiya)`, and click **Evaluate Day** to show sunrise/sunset-anchored Rahu Kaal, Abhijit Muhurat, and Choghadiya slots with explicit rationales.

### Step 4: Synthetic Markets, Indicators & Grounded AI (`/markets` & `/indicators`)
- Open `/markets`, click different instruments (`NIFTY50`, `RELIANCE`, `TCS`), toggle **Test Stale Quote**, and cycle the **Ready / Loading / Empty / Error** buttons to demonstrate fail-closed error handling.
- Open `/indicators`, inspect SMA/EMA/RSI/MACD/Bollinger/ATR parameters, and click **Explain NIFTY50 Metrics** to demonstrate the **Grounded AI Explanation** panel (showing observed facts, timestamps, simulated/mock caveats, and prompt/model version).

### Step 5: Simulated Paper Trading & Live-Order Kill Switch (`/paper-trading`)
- Show the **₹1,000,000 fake INR** balance and `PAPER / SIMULATED` badges.
- Check the confirmation box and submit a simulated `MARKET` or `LIMIT` order.
- Click **Verify Live-Order Kill Switch** at the bottom to demonstrate that `/api/broker/live-order` immediately returns **HTTP 403 Blocked**.

### Step 6: Privacy Rights & Gated Research Lab (`/settings` & `/research`)
- On `/settings`, demonstrate toggling purpose-specific consent, clicking **Export My Data (JSON)**, and the confirmation-guarded permanent deletion workflow.
- Open `/research` to show that ordinary users are strictly blocked (**DISABLED / ADMIN ONLY**).

---

## 4. Key Client Decisions to Confirm After the Demo

Use [`docs/IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md#L83-L105) during your client meeting to confirm:
1. Final product name, target launch audience, and language scope.
2. Preferred Vedic tradition defaults (ayanamsa, house system, node type, Muhurat rules) and qualified domain expert for chart sign-off.
3. Ephemeris licensing choice (Swiss Ephemeris Professional License vs AGPL vs alternative).
4. Regulatory path with Indian securities counsel (educational MVP vs SEBI RA/IA registration or partner).
5. Commercial multi-user market-data vendor and future broker target(s) + hosting region.
