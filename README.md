# Gulf Property Alpha

[![CI](https://github.com/radalzubi/gulf-property-alpha/actions/workflows/ci.yml/badge.svg)](https://github.com/radalzubi/gulf-property-alpha/actions/workflows/ci.yml)

**What is due at booking, and how much cash must be available before handover?** I built this Dubai and Abu Dhabi prototype to compare property listings, payment schedules and portfolio exposure. The default workspace uses labeled sample data.

[Run the calculation](examples/payment-plan.ts) · [Inspect the output](examples/payment-plan.json) · [Check the finance tests](tests/finance.test.ts) · [Rad AlZubi](https://github.com/radalzubi)

[![A sample Dubai payment timeline separating booking, construction, handover and later installments](docs/payment-timeline.jpg)](docs/payment-timeline.jpg)

*Sample listing from the local analyzer. The deposit is 20% and the buyer owes an additional 50% during construction. The example below uses a second, simpler schedule.*

## A worked payment schedule

Consider a fictional AED 1,000,000 purchase. The developer requests 20% at booking, 30% after a year and 50% at handover.

| Timing | Payment | Cumulative cash |
|---|---:|---:|
| Booking | AED 200,000 | AED 200,000 |
| Month 12 | AED 300,000 | AED 500,000 |
| Month 24, handover | AED 500,000 | AED 1,000,000 |

The buyer needs AED 200,000 at booking and AED 500,000 before handover. Comparing the full AED 500,000 with a mortgage down payment would overstate the cash needed on day one.

At a 6% effective annual discount rate, the three payments have a present value of **AED 928,017.09**. The 7.20% difference from paying the entire price today reflects payment timing. It excludes rental income, fees, changes in price and construction risk. Remove the final payment and the [calculation](src/lib/finance/index.ts) withholds the estimate until the schedule accounts for the full price.

## Run locally

Use Node.js 24 and npm from the repository root. The example and the in-memory data service require no database or API credentials.

```sh
npm ci
npm run example
DATA_BACKEND=memory npm run dev -- --hostname 127.0.0.1
```

Open the [payment plan analyzer](http://127.0.0.1:3000/payment-plan) or the [sample dashboard](http://127.0.0.1:3000/home). The optional map uses external tiles. The [ingestion adapters](src/ingestion/adapters/) distinguish the configurable Dubai open-data feed from commercial provider stubs. [Repository selection](src/lib/repo/index.ts) controls whether the app uses sample data or PostgreSQL.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm audit
```

The [CI workflow](.github/workflows/ci.yml) compares the worked example with its saved output and smoke-tests the container against sample data.

### Optional: real PostgreSQL + PostGIS

```bash
cp .env.example .env.local            # set DATABASE_URL + DATA_BACKEND=postgres
npm run db:generate                   # (already generated: src/db/migrations/0000_init.sql)
npm run db:migrate                    # ensures PostGIS, applies migrations
npm run db:seed                       # loads labeled SAMPLE data into Postgres
```

### Optional: background ingestion worker

```bash
ENABLE_SCHEDULER=true npm run worker  # node-cron tick; runs due connectors
```

---

## The 12 tabs

1. **Home / Recommended Deals** — ranked opportunities, configurable weight sliders, 8 investor profiles, similarity sets.
2. **Listings Explorer** — dense filterable/sortable table, CSV export, bulk select, dedup/stale flags.
3. **Deal Detail** — sections A–I: summary (field-level provenance), official-data match, price analysis + comps, rental/yield breakdown, payment-plan timeline, developer/project, area/land history, **reason-for-sale** (labeled), and a transparent deal-score explanation.
4. **Map & Heatmap** — MapLibre with listings, deal-score, net-yield and underpriced heatmaps.
5. **Neighborhood Intelligence** — area metrics, price/rent trends, developer mix, under/over-priced buildings, comparison view.
6. **Developer & Project Intelligence** — quality/delivery risk, best/weakest deals, project profiles.
7. **Yield & Rent Analyzer** — full cashflow, levered/unlevered IRR, DSCR, break-even, sensitivity grid, bear/base/bull.
8. **Payment Plan Analyzer** — normalized schedule, cash-exposure, PV deferral benefit, vs-cash and vs-mortgage comparison.
9. **Portfolio Management** — value/equity/debt/LTV, NOI, yields, IRR, concentration, renewals, rule-based actions.
10. **Alerts & Watchlists** — opportunity/risk/portfolio alerts; in-app + email/webhook/WhatsApp-ready architecture.
11. **Data Quality / Source Health** — per-connector health and per-listing confidence/completeness.
12. **Admin / Data Connectors** — run connectors, see setup steps, CSV/Excel import with preview.

## Architecture

- **Next.js 15 (App Router, React 19) + TypeScript**, Tailwind, TanStack Query, MapLibre, Recharts.
- **Repository abstraction** (`src/lib/repo`): in-memory SAMPLE backend (default) or Postgres/Drizzle (`DATA_BACKEND`).
- **Pure engines** (`src/lib/{finance,scoring,recommender,portfolio,provenance}`) — fully unit-tested, backend-agnostic.
- **Ingestion** (`src/ingestion`): adapter framework, real Dubai open-data adapter + credentialed stubs, CSV importers, node-cron worker.
- **Drizzle schema + migrations** (`src/db`) for Postgres + PostGIS.

See `REAL_ESTATE_DASHBOARD_IMPLEMENTATION_PLAN.md` and the `docs/` folder:
[DATA_SOURCES](docs/DATA_SOURCES.md) · [SCORING_MODEL](docs/SCORING_MODEL.md) · [PORTFOLIO_MODEL](docs/PORTFOLIO_MODEL.md) · [INGESTION_ARCHITECTURE](docs/INGESTION_ARCHITECTURE.md) · [ENVIRONMENT_VARIABLES](docs/ENVIRONMENT_VARIABLES.md) · [COMPLIANCE_NOTES](docs/COMPLIANCE_NOTES.md).

## What is mock vs real

- **SAMPLE (mock):** all listings, areas, developers, projects, transactions, rents, payment plans and portfolio in the default backend. Tagged `is_sample` and badged **SAMPLE** in the UI; never silently mixed with real data.
- **Real, no credentials needed:** the **Dubai open-data (Dubai Pulse / DLD)** adapter performs a live fetch when `DLD_OPENDATA_TRANSACTIONS_URL` is set; otherwise reports `not_configured`.
- **Requires credentials (stubbed):** Property Finder, Bayut, Dubizzle, DLD Gateway, Dubai REST, ADREC, Abu Dhabi Rental Index, DARI. They return `not_configured` with setup instructions and never crash the app.

## Compliance (summary)

Portal data only via authorized APIs/feeds — **no scraping**. No private owner contact unless publicly provided & legally usable. Scores are **decision support, not financial advice**. Golden Visa eligibility is a flag requiring legal verification. Full notes in [docs/COMPLIANCE_NOTES.md](docs/COMPLIANCE_NOTES.md).

## Deployment

Cheapest private path: **Supabase (DB) + Vercel (app)** with a custom domain ($0 to start). Cheapest fully-owned: a single small VPS via `docker-compose.yml` (Postgres+PostGIS + app + worker). The app only needs `DATABASE_URL`.
