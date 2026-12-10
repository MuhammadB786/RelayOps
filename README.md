# RelayOps — Maintenance & Reliability

**[Open RelayOps](https://relayops-app.vercel.app)** · sign in with GitHub · invite-only workspaces

RelayOps runs on Vercel (Next.js) with Supabase for sign-in, the Postgres database and file storage, all on free tiers.

RelayOps turns an equipment issue into assigned work, documented completion, and a verified repair. It is the full-stack successor to [SmartMaint AI](https://github.com/MuhammadB786/smartmaint-ai/tree/508b408328fb1849764c16af0645d10ee580a940), originally a single-file systems-analysis prototype.

## Screenshots

Captured from the deployed RelayOps application using the sample equipment and simulated readings. Click any image to view it at full size.

### Operations overview

![RelayOps operations overview with asset status, attention queue, work orders, signals, and activity](assets/relayops/overview.jpg)

| Work orders | Equipment register |
| --- | --- |
| ![RelayOps work orders with priorities, assignments, due dates, and workflow status](assets/relayops/work-orders.jpg) | ![RelayOps asset register with equipment locations, criticality, status, and open tasks](assets/relayops/assets.jpg) |

| Condition monitoring | Maintenance reports |
| --- | --- |
| ![RelayOps condition monitoring with simulated temperature and vibration readings and explainable thresholds](assets/relayops/condition-monitoring.jpg) | ![RelayOps maintenance reports showing verified repairs, recorded costs, labor, and data provenance](assets/relayops/reports.jpg) |

<details>
<summary>Model lab — benchmark evaluation and explainable inference</summary>

![RelayOps model lab showing held-out metrics, a confusion matrix, inference controls, baseline comparison, and known limitations](assets/relayops/model-lab.jpg)

The model lab presents a synthetic-data benchmark, not a validated production failure predictor. Metrics and limitations are displayed as measured.

</details>

## Product website

`site/` is the public product page: plain HTML, CSS and JS with no build step, deployed to Vercel with `site` as the root directory. Its live demo posts real NASA C-MAPSS engine windows to the [RelayOps ML API](https://relayops-ml.vercel.app/docs) through a same-origin rewrite in `site/vercel.json`. `site/engines.json` holds those windows and the pre-scored results shown when the API does not answer. The layout uses a trimmed copy of the MIT-licensed taste-skill kit in `site/assets`.

## What is implemented

- Shared SQL-backed workspaces and authenticated identity through the private Sites host.
- Owner, manager, technician and viewer roles, enforced server-side on every mutation.
- Equipment register, detail pages, maintenance history, equipment links and downloadable QR labels.
- Work orders with assignment, priority, due date, checklists, completion notes, labor hours, recorded cost, comments and file evidence.
- Enforced lifecycle: Open → In progress → Awaiting verification → Done. Repairs require completed checklists and notes; managers verify closure. Recovery never closes repair work.
- Sensor configuration, manual readings, validated CSV ingestion, historical readings and explicit provenance.
- Explainable upper-threshold, disconnected and stale-signal alerts. Sensor alerts are not time-to-failure predictions.
- Scenario lab: overheating, vibration, disconnection, recovery, and pausable six-second playback.
- Recurring preventive plans and on-demand generation of due work. Active-source uniqueness is enforced in SQL.
- Recorded-cost and labor reports, CSV export with spreadsheet-formula protection, and JSON workspace snapshots.
- Text documentation with source-excerpt retrieval, plus original document attachments.
- Structured rules-based draft assistance. An optional OpenAI Responses adapter supports strict structured output, review, bounded requests, failure handling, and a per-user request limit when credentials are configured.
- Activity history, recipient-bound expiring invitation codes, owner-controlled member roles, and workspace isolation.
- Responsive interface, keyboard focus states, native modal focus handling, skip link, text status labels, chart data tables, pausable simulation and reduced-motion support. Accessibility conformance has not been independently certified.
- Reproducible trained classifier benchmark with frozen artifact, ordered holdout evaluation, baseline, confusion matrix, decision paths, source attribution and model limitations.

## Architecture

React 19 and TypeScript → authenticated Next.js route handlers on Vercel → Supabase Postgres (through the Supavisor transaction pooler) and Supabase Storage. Sign-in is Supabase Auth with GitHub, so every account has a verified email; invitations are bound to that email. No private credential enters the browser bundle. Zod validates incoming records and AI-generated drafts. SQL migrations are committed under `supabase/migrations/`.

Records are scoped to a workspace; membership is checked before each read or write. Record versions prevent lost updates. A unique partial index prevents multiple open orders for a given source. Work-order history is retained rather than deleted.

Server routes connect as a dedicated `relayops_app` Postgres role. The tables have row-level security on and no grants to the public `anon` and `authenticated` roles, so the Supabase Data API cannot read them. Attachments live in a private `files` bucket; uploads and downloads use the signed-in user's session, and Storage policies check workspace membership again (viewers can read but not upload).

`lib/db.ts` is a small D1-shaped wrapper over Postgres (`prepare/bind/first/all/run`, and `batch()` as one transaction), which kept the route logic unchanged when the app moved off Cloudflare D1.

## Develop

Requires Node.js 22.13 or later.

```sh
npm ci
cp .env.example .env.local   # fill in the values
npm run dev
```

Environment variables:

| Name | Where | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | all | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | all | the project's publishable key |
| `DATABASE_URL` | server only | `postgresql://relayops_app.<project-ref>:<password>@<pooler-host>:6543/postgres` (pooler host from Supabase → Connect → Transaction pooler) |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | server only, optional | enables **Draft with AI** |

Database setup: run the files in `supabase/migrations/` in order (Supabase SQL editor or `supabase db push`), then set the `relayops_app` password with `alter role relayops_app password '...'`. In Supabase Auth, enable the GitHub provider (callback `https://<project-ref>.supabase.co/auth/v1/callback`) and add your site URL and `<site>/auth/callback` to the redirect allow list.

`GET /api/health` reports whether the database answers and whether GitHub sign-in is enabled.

Create a workspace, then choose **Load sample workspace** to explore six sample assets. Sample records and simulated readings are labeled. A normal new workspace starts empty.

## Validation

```sh
npm run typecheck
npm test
```

Unit tests cover permission boundaries, state transitions, sensor states, CSV quoting and formula safety, AI-provider output handling using mocked responses, the Postgres placeholder translation, and benchmark artifact integrity.

## Trained model and evaluation

`npm run model:train` reproduces `lib/generated/benchmark.json` from the bundled source CSV.

Dataset: **AI4I 2020 Predictive Maintenance Dataset** (2020), UCI Machine Learning Repository, DOI [10.24432/C5HS5C](https://doi.org/10.24432/C5HS5C), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original CSV is included under `data/ai4i2020/`. See [UCI](https://archive.ics.uci.edu/dataset/601/ai4i+2020+predictive+maintenance+dataset).

This is a SYNTHETIC dataset, not facility field data. A class-weighted CART classifier is trained on rows 1–6000, tuned on 6001–8000, and evaluated on held-out rows 8001–10000. Failure-mode target columns, IDs and product identifiers are excluded as predictors. Derived physical features use only measurements. The committed artifact includes the source checksum and full method.

Held-out result: precision 25.8%, recall 64.1%, F1 36.8%, accuracy 95.7%; 25 true positives, 72 false positives, 14 false negatives and 1889 true negatives. Always-normal baseline accuracy is 98.05% with zero failure recall. These results reveal a substantial false-alarm problem and do not support autonomous deployment. They are displayed honestly, rather than hidden behind accuracy alone.

The classifier does not estimate remaining useful life, predict a future failure horizon, or control live work orders. Leaf scores are not calibrated probabilities. Real deployment needs suitable equipment data, outcome labels, validation across equipment, and operational acceptance testing.

## Optional generative drafting

Secret names: `OPENAI_API_KEY`, optional `OPENAI_MODEL` (default `gpt-5-mini`). Set them as Vercel environment variables (or in an ignored `.env.local` for local development), never in source. They are not set on the free deployment, so the button is hidden there. Do not copy credentials into chat, docs, commits or client code.

The UI offers **Draft with AI** only when a key is configured. It sends only the entered notes to OpenAI, with response storage disabled. Generated details are validated and remain an unsaved draft requiring human review. The labeled rules-based assistant remains separately available. Provider-contract tests are mocked; a successful live request must be verified separately once credentials are provisioned.

## Operating limits and remaining external setup

- Anyone with a GitHub account can sign in and create their own workspace. Existing workspaces are reachable only through an invitation code sent to the invitee's GitHub email.
- Supabase free projects pause after a week without activity; restore from the Supabase dashboard.
- Preventive work is generated on demand. Unattended scheduling and real device/MQTT ingestion require a configured scheduler/device integration; playback is browser-driven test behavior.
- No automatic email invitation or notification service is connected; invitation codes are created for the owner to share.
- Knowledge search indexes supplied text, not OCR of attached PDFs.
- Reports use entered costs and verified work; there are no fabricated savings or downtime-reduction claims.
- Current workspace response is bounded to the latest 10,000 operational records, latest 2,000 sensor readings, and latest 500 activity events. Add server-side pagination and archival for larger deployments.
- Workspace snapshots include attachment metadata; download original files separately. A tested disaster-recovery restore procedure is not provided by the snapshot UI.
- This build is a usable application foundation with automated and browser checks, not an assertion of production certification, perfect security, or field reliability.

## Resume framing

> Built RelayOps, a full-stack maintenance management application with shared SQL workspaces, server-enforced roles, auditable repair verification, QR equipment access, CSV sensor ingestion and file evidence.

> Developed a reproducible predictive-maintenance classifier benchmark with ordered holdout evaluation, baseline comparison, confusion-matrix reporting and explainable decision paths.

Only add live-user counts, operational savings, accessibility conformance or production impact after measuring and verifying those claims.

Author: Muhammad Mustafa. Original concept and systems-analysis foundation: SmartMaint AI.
