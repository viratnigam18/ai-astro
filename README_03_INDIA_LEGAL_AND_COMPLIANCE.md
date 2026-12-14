# README 03 — India Legal Boundaries & Compliance Action Plan

> **Important:** This is an engineering/product risk checklist, not legal advice and not a determination that any feature is lawful. Indian securities rules, exchange circulars, broker terms and data licences change. Have qualified Indian securities counsel review the exact user journey, feature wording, pricing, marketing, data flows and contracts before offering the product to users.
>
> **Research date:** 9 December 2026. Re-check all linked primary sources before each launch and at least quarterly.

## 1. The key rule

Regulatory treatment depends on what the product actually does, how it is marketed, who receives the service, whether it gives security-specific or personalised recommendations, how it is paid for and whether it executes orders. Calling a service “astrology”, “AI”, “education”, “signals” or “not financial advice” does not by itself remove an activity from applicable securities regulation.

SEBI's February 2026 Research Analyst Master Circular states that research recommendations relating to specific securities are assessed by the substance of the activity; its FAQ says a security-specific buy/sell/hold recommendation is not outside RA regulation merely because the methodology is technical analysis. Do not assume astrology-based methodology is exempt either. Obtain a written legal classification for the actual product.

## 2. Feature-by-feature risk map (not a legal ruling)

| Proposed feature | Main issue to investigate | Safe engineering posture before legal sign-off |
|---|---|---|
| General astrology education, chart calculation and calendar | Usually distinct from securities advice when kept genuinely separate | May be prototyped; obtain astrology-library licence and privacy consent |
| General market education and market-wide facts | Data licence, exchange/vendor terms and product framing | Use synthetic/demo data or an authorised source; avoid security-specific advice |
| Display of specific stock prices/charts to many users | Market-data licence and redistribution rights | Do not use personal broker API data as a public feed; obtain a commercial multi-user data licence |
| Technical indicators on named stocks | May become security-specific research depending on output and presentation | Keep internal/demo until counsel reviews; use traceable calculations and licensed data |
| Named-stock BUY / SELL / HOLD or price targets | Research Analyst (RA) framework may apply | Feature OFF; do not publish to customers until the appropriate registration/exemption/partner route is confirmed |
| Recommendations personalised to a person's holdings, goals, risk tolerance or birth chart | Investment Adviser (IA) framework may apply; overlap with RA depends on service | Feature OFF; obtain legal classification and implement risk profiling, suitability and required client processes if applicable |
| AI-generated investment advice | AI does not remove the regulated activity | Treat as the firm's responsibility; review IA AI-use disclosure, data security and record-keeping requirements |
| User clicks a broker-controlled button to place an order | Broker platform/API terms, third-party platform and exchange requirements | Mock only until broker confirms the exact flow and required approvals in writing |
| Automated/algo order execution | SEBI retail algo framework, exchange implementation, broker controls and registration/tagging | OFF; use paper trading only until all approvals and controls are confirmed |
| Holding client money/securities or operating a pooled account | Additional intermediary/custody/collective investment concerns | Do not build or accept funds/securities; refer to counsel and regulated entities |

## 3. RA and IA questions to take to securities counsel

### Research Analyst (RA)

Ask counsel whether stock-specific research, screening, signals, model portfolios, paid alerts or AI-generated reports constitute research services under the SEBI (Research Analysts) Regulations, 2014, as amended, and the SEBI Master Circular for Research Analysts dated 6 February 2026.

If the activity is regulated, establish the correct registration or permitted route before launch. Confirm eligibility, certification, RAASB process, fees/deposit, disclosures, research methodology, conflict management, record keeping, advertising rules, client agreements, audit and grievance requirements.

### Investment Adviser (IA)

Ask counsel whether tailoring recommendations to a user's birth chart, portfolio, goals, financial situation or risk tolerance constitutes investment advice under the IA Regulations. If applicable, confirm registration and required risk profiling, suitability, client consent/agreement, fees, disclosures, records, audits and grievance processes.

The February 2026 IA Master Circular states that an IA using AI tools remains responsible for client-data security/confidentiality/integrity, information used to arrive at advice, advice based on AI output and compliance with law; it also requires disclosure of the extent of AI use. An LLM vendor does not take away the IA's responsibility.

Do not assume one registration or partner arrangement automatically covers every feature. Get advice on overlap and the actual commercial arrangement.

## 4. Retail algorithmic trading and broker/exchange requirements

- SEBI issued its “Safer participation of retail investors in Algorithmic trading” circular on 4 February 2025, followed by implementation timeline changes.
- NSE publishes a process for Decision Support Tools / Algorithmic Trading and a consolidated circular dated 30 April 2026 (NSE/INVG/73992). It describes categories and registration workflows, including retail client-direct API/member frontend cases.
- NSE also describes requirements for Internet Based Trading (IBT) and Application Service Providers (ASPs). If the startup supplies software/infrastructure to a broker, ask whether ASP/vendor empanelment or broker-side registration is required.
- Do not assume a strategy is exempt because it runs slowly, is AI-generated, is astrology-based, or requires a user click. Ask the broker/exchange to classify the precise workflow.
- Confirm static-IP, algo tagging, order-per-second thresholds, approval/registration, testing, logging and broker risk-control requirements against the latest broker and exchange notices.

## 5. Broker-specific cautions checked on 9 December 2026

### Zerodha Kite Connect

Official Kite terms say API-created trading platforms are subject to SEBI/exchange norms and approvals where necessary; platforms offered to other Zerodha clients require the required exchange approvals. Kite terms also say fully automated trades without manual intervention require necessary exchange approvals. Kite Connect live market data cannot be displayed to the public at large. Its terms were updated to reference the 20 November 2026 NSE static-IP circular and a “tech-savvy retail client” declaration for qualifying self-developed algos.

**Action:** Contact Zerodha's developer/fintech team and provide a written architecture and user journey. Ask whether the startup's multi-user model, authentication model, order flow, market-data display and vendor role are accepted, and what exchange/broker approvals are required. Do not assume an individual developer API key is a startup-wide integration agreement.

### Upstox API

Its published API Usage Policy says market data from its APIs is for private use and cannot be shown or redistributed to users of another website/app/platform. It also says fetching data only to serve end users without order execution is not allowed under that API use policy; use an exchange-authorised data vendor. The same page says new Business API onboarding is on hold pending regulatory clarification, with no timeline shown on the page checked.

**Action:** Do not build the production business model assuming new Upstox Business API access will be granted. Ask Upstox for written confirmation and monitor the published policy.

### General broker integration requirements

- User must authorise their own broker account through the broker's documented login/OAuth flow.
- Never collect broker passwords, OTPs or TOTP seeds.
- Keep API secrets on the server and use encrypted secret storage.
- Build per-user account isolation, token revocation and audit trails.
- Implement idempotency, duplicate-order prevention, order limits, stale-price checks, trading-session checks and a kill switch only for a future approved trading workflow.
- Treat the broker's order book and execution response as the source of truth, not the AI or local database.

## 6. Market-data licensing

A broker API is not automatically a commercial market-data redistribution licence.

Before showing market data to multiple users, get written rights for:

- live vs delayed quotes;
- exchange/instrument coverage;
- display to users and public website/app distribution;
- derived data and indicator display;
- storage, historical retention and caching;
- backtesting and model training;
- commercial subscription use;
- attribution, display delay and redistribution restrictions.

If the provider's terms say the data is private/personal use only, do not use it to power a shared multi-user dashboard. Use synthetic/demo data during development and an exchange-authorised data vendor for the commercial product, subject to its contract.

## 7. Privacy and birth information

Birth date, exact birth time and birthplace are personal information when linked to an identifiable user. Treat them as protected personal data.

Engineering actions:

- Collect only what is needed and explain each purpose in a clear privacy notice.
- Record consent and provide a way to withdraw it where applicable.
- Limit staff access; encrypt data in transit and at rest.
- Keep personal data out of ordinary application logs and AI prompts unless necessary and disclosed.
- Define retention, deletion, export, breach response and vendor-processing procedures.
- Review data residency, subprocessors, backups and deletion from backups.
- Do not combine birth data with broker/portfolio data unless the user is clearly informed and the processing is legally reviewed.

The Digital Personal Data Protection Act, 2023 and DPDP Rules, 2025 have a phased commencement schedule. Under the 13 November 2025 commencement notification, several core Act provisions (including sections 3–5, 6(1)–(8) and (10), 7–10 and 11–17) are scheduled to commence 18 months after publication, i.e. 13 May 2027; other provisions commenced earlier or after one year. The Rules also have phased dates. Check the official enforcement timeline for the provisions in force on the actual launch date; build privacy-by-design now rather than assuming every provision started on one date.

## 8. Software and astrology library licensing

Swiss Ephemeris is dual-licensed under AGPL or a Professional License. Its official programmer documentation says a developer must choose the licence before distributing software containing it or activating a public service. Under AGPL, obligations can include licensing the whole project under AGPL or a compatible licence; alternatively, obtain the appropriate Professional License.

Do not copy a library into a commercial closed-source product before checking its licence. Maintain a software bill of materials (SBOM) and record licences for every dependency, chart library, font, dataset and model. See [`docs/ASTROLOGY_LICENSING.md`](docs/ASTROLOGY_LICENSING.md) for the Phase 2 licence-gate record keeping `REAL_EPHEMERIS_ENABLED=false`.

## 9. Recommended compliant development path

1. **Build now:** authentication, consent/privacy UX, astrology profile and calendar, mock market dashboard, educational chart indicators, explainability, audit-ready calculation logs and internal research tools.
2. **Use synthetic data in local/dev:** do not redistribute personal broker API data or unlicensed exchange data.
3. **Keep these disabled:** public stock-specific recommendations, personalised financial advice, paid trading signals, broker login, order placement and auto-trading.
4. **Get written legal classification:** ask securities counsel to review screenshots, copy, pricing, marketing, user flows, data sources and the exact AI/astrology logic.
5. **Choose a route:** either (a) obtain the startup's own applicable registration/approvals, or (b) enter a properly scoped arrangement with an appropriately registered entity that genuinely provides/controls the regulated service. A simple disclaimer, referral agreement or logo partnership is not enough.
6. **Obtain vendor rights:** confirm multi-user commercial data display and retention with an authorised market-data provider.
7. **Obtain broker approval:** send the platform architecture and order flow to the broker; get written approval and a list of exchange/ASP/algo requirements.
8. **Run paper trading:** validate strategy logic without live funds; use licensed/synthetic data and include real costs/slippage in backtests.
9. **Production go-live review:** complete security test, privacy review, legal sign-off, broker/exchange approval, incident playbooks and user support before enabling any live feature.

## 10. Phase 0 engineering control mapping (technical guardrails, not legal approval)

To prevent accidental regulatory or licensing violations during Phases 0–8, [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) enforce server-side controls mapped directly to the legal risks above:

| Compliance / Licensing Boundary | Mandatory Flag / Technical Guard | Enforced Behaviour Until Sign-Off |
|---|---|---|
| Named-stock BUY/SELL/HOLD or targets (SEBI RA) | `PUBLIC_RECOMMENDATIONS_ENABLED=false` | No public recommendation endpoints or UI signals; Research Lab isolated |
| Personalised birth-chart/portfolio advice (SEBI IA) | `PERSONALIZED_ADVICE_ENABLED=false` | Astrology outputs are descriptive/educational only; never tied to financial advice |
| Internal research vs public advice separation | `RESEARCH_LAB_ENABLED=false` + RBAC (`admin`/`researcher`) | Ordinary users receive `403`/`404`; outputs marked `EXPERIMENTAL / NOT VALIDATED` |
| Broker linking, static IP, NSE/SEBI retail algo rules | `LIVE_BROKER_ENABLED=false` + `AUTO_TRADING_ENABLED=false` | `MockBrokerAdapter` only; hard backend guard rejects every live order path fail-closed |
| Commercial multi-user market-data redistribution | `LIVE_MARKET_DATA_ENABLED=false` | `MockMarketDataProvider` seeded synthetic data only; visible `DEMO / SIMULATED` badges |
| Swiss Ephemeris AGPL vs Professional License | `REAL_EPHEMERIS_ENABLED=false` | `MockAstrologyProvider` only until licence strategy is selected and documented |
| DPDP Act 2023 / Rules 2025 birth-data protection | `ConsentRecord` + access-restricted `BirthProfile` + log redaction | Purpose-specific consent, data export/deletion workflows, no unconsented PII in AI prompts/logs |
| AI accountability & anti-hallucination | Server-only `AIExplanationProvider` + Zod schema validator + zero tools | AI explains validated structured JSON only; cannot compute prices/planets or call broker APIs |

## 11. Launch-blocker checklist

Do not enable the corresponding feature until every relevant item is checked:

- [ ] Written RA/IA classification from qualified Indian securities counsel.
- [ ] Required SEBI registration, exemption or properly scoped regulated partner confirmed.
- [ ] Current SEBI RA and IA regulations/master circulars reviewed.
- [ ] Broker's written approval for this exact third-party platform use case.
- [ ] Exchange approval/empanelment and algo registration classification resolved.
- [ ] Commercial multi-user market-data rights documented.
- [ ] Astrology library commercial licence confirmed.
- [ ] Privacy notice, consent, retention, deletion and vendor contracts reviewed.
- [ ] AI role, data handling and any IA disclosure requirements documented.
- [ ] Security review and production incident response completed.
- [ ] Risk limits, audit records, consent and kill switch tested for live orders.

## 12. Official sources to re-check

1. [SEBI — Master Circular for Research Analysts (6 February 2026, official PDF)](https://www.sebi.gov.in/sebi_data/attachdocs/feb-2026/1770375507051.pdf)
2. [SEBI — Master Circular for Investment Advisers (6 February 2026)](https://www.sebi.gov.in/legal/master-circulars/feb-2026/master-circular-for-investment-advisers_99569.html)
3. [SEBI — RA Regulations, 2014 (last amended 25 November 2025)](https://www.sebi.gov.in/legal/regulations/nov-2025/securities-and-exchange-board-of-india-research-analysts-regulations-2014-last-amended-on-november-25-2025-_98248.html)
4. [SEBI — Safer participation of retail investors in algorithmic trading (4 February 2025)](https://www.sebi.gov.in/legal/circulars/feb-2025/safer-participation-of-retail-investors-in-algorithmic-trading_91614.html)
5. [NSE — Decision Support Tools / Algorithms Trading](https://www.nseindia.com/static/trade/platform-services-non-neat-decision-support-tools-algorithm-trading)
6. [NSE — Internet Based Trading / ASP requirements](https://www.nseindia.com/static/trade/platform-services-non-neat-internet-based-training)
7. [NSE — Empanelled Algo Providers](https://www.nseindia.com/static/trade/empanelled-algo-providers-exchange)
8. [Zerodha — Kite Connect API documentation](https://kite.trade/docs/connect/v3/)
9. [Zerodha — Kite Connect terms](https://kite.trade/terms/)
10. [Upstox — API Usage Policy](https://upstox.com/developer/api-documentation/api-usage-policy/)
11. [MeitY — Digital Personal Data Protection Rules, 2025 and enforcement timeline](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa); [13 November 2025 Act commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf)
12. [Swiss Ephemeris — official licensing information](https://www.astro.com/swisseph/swephinfo_e.htm)

---

**Document owner:** Product owner + engineering lead + Indian securities counsel  
**Last reviewed:** 9 December 2026  
**Next review:** Before every public release, broker integration or material feature change.
