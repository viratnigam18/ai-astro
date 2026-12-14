# Astrology Engine Licensing Gate (`REAL_EPHEMERIS_ENABLED=false`)

> **Status:** Mock deterministic provider (`MockAstrologyProvider`) active for Phase 2. Real ephemeris execution remains gated until written legal/commercial licence confirmation.

## 1. Swiss Ephemeris Dual-Licensing Risk

The standard high-precision astronomical library for Vedic astrology (**Swiss Ephemeris**) is dual-licensed:
1. **GNU Affero General Public License (AGPL):** Requires distributing the complete application source code (including server/SaaS network modifications) under a compatible AGPL licence if deployed as a public service without a commercial licence.
2. **Swiss Ephemeris Professional License:** Commercial closed-source licence purchased from Astrodienst AG prior to public commercial deployment.

## 2. Phase 2 Compliance Decision

- `AstrologyProvider` isolates calculation consumers from any concrete ephemeris package.
- `MockAstrologyProvider` implements deterministic mean-motion J2000 calculations in pure TypeScript under the repository's internal codebase with zero AGPL/GPL dependencies.
- `REAL_EPHEMERIS_ENABLED` is locked to `false` in `src/lib/env.ts` and `getAstrologyProvider()` throws `403` if an unapproved real ephemeris path is requested.

## 3. Options to Confirm Before Enabling Real Ephemeris

1. **Purchase Swiss Ephemeris Professional License** and document receipt/scope in `README_02_IMPROVEMENTS_AND_ROADMAP.md` Decision Log.
2. **Release under AGPL** (only if open-sourcing the full SaaS codebase is intended and counsel approves).
3. **Evaluate a permissively licensed ephemeris alternative** (e.g., MIT/Apache-2.0 VSOP87 / JPL DE / `astronomy-engine` after verifying exact licence, precision vs Swiss Ephemeris, and domain-expert sign-off).
