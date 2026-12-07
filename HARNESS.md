# ClubFlow — Harness & AI Dossier (PA#5)

## 1. Team

| Full Name | Student ID | Git Author(s) | ClubFlow Ownership |
| --- | --- | --- | --- |
| **Nguyễn Thành Tuân** | `24127579` | `Tuan-01` | **PA#2–PA#3 Frontend (`client/`):** React 19 + Vite + `BrowserRouter` scaffold, `AuthContext`, API client, PA#2 design tokens, Login (`C2`), Campaign Builder (`C3`), Interview Setup (`C4`), Application Review (`C7`), Interview Scheduling & Confirmation (`C8`–`C9`), REST API contract (`docs/api/`), PA#3 mock server (`mock/`), and PA#4 client integration (`401` expiry, authorized CV view, `client/dist/` rebuilds).<br>**PA#4 Backend (`server/`):** Express architecture, PostgreSQL schema (`schema.sql`) & idempotent seed (`seed.js`), Auth (`C2`, JWT, `S1`, `S2`), Campaigns & Interview Setup (`C1`, `C3`, `C4`, `R1`), Applications & CV upload (`C5`–`C7`, `R2`–`R4`, `S1`, `S5`), contract-alignment fixes, and `BACKEND.md`.<br>**PA#5 Harness:** Root Prettier & ESLint gates (`package.json`, `.prettierrc`, `.prettierignore`, `eslint.config.js`), GitHub Actions CI (`.github/workflows/ci.yml`), formatting/lint fixes, `AGENTS.md` PA#5 rules update, `HARNESS.md` Sections 1–4, fresh-copy verification (`checks/gates-final.txt`), `final` tag, and packaging. |
| **Thôi Đặng Trường Thọ** | `23127487` | `truongthodeptrai`, `Thôi Đặng Trường Thọ` | **PA#3 Frontend (`client/`):** Public Campaign Landing Page (`C1`), Applicant Application Form (`C5`), Applicant Application Tracking & Detail (`C6`), Interviewer Workspace (`C10`), Executive Final Results (`C11`), route integration, and responsive layout refinements.<br>**PA#4 Backend (`server/`):** Standalone fresh-seed contract updates (`04-scheduling.md`, `05-interviews-and-results.md`), Scheduling engine & endpoints (`C8`–`C9`, `R5`–`R7`), Interviews, Assessments, Results & Notifications (`C10`–`C11`, `R8`), and `S4` ownership & `internalNote` leak test suite (`06-security-s4.test.js`).<br>**PA#5 Harness & Dossier:** `AI-LOG.md` completion (PA#4 Phase 2, `Tool: none`, PA#5 entries), `HARNESS.md` Sections 5–7 (*Self-review*, *Human gates*, *What we would change*), `checks/ci-runs.png` capture, `SELF_ASSESSMENT_REPORT.md`, and final archive cross-check & submission. |

---

## 2. The gates

Every automated gate runs with a single command from the repository root and executes identically in local verification and GitHub Actions CI.

| Gate | What it checks | Tool | Command | Where it runs | Added in commit | Red run / commit |
| --- | --- | --- | --- | --- | --- | --- |
| **Formatter check** | Consistent formatting (quotes, semicolons, indentation, trailing commas, LF line endings) across `client/src/**/*.{js,jsx,css}`, `server/src/**/*.js`, and `server/test/**/*.js` | Prettier (`prettier` 3) | `npm run format:check` | Local (root), GitHub Actions CI | `2819515` | Red locally at `2819515` (44 of 49 files flagged) and red on CI in `CI #1` at `8df3786` ([run #47852218049](https://github.com/Tuan-01/ClubFlow/actions/runs/47852218049)); fixed green in `c2629cf` ([CI #2](https://github.com/Tuan-01/ClubFlow/actions/runs/47855050266)) |
| **Linter** | Unused variables/imports, undefined symbols, React 19 JSX issues, and React Hooks rules (`rules-of-hooks`, `exhaustive-deps`) across `client/src/**/*.{js,jsx}`, `server/src/**/*.js`, and `server/test/**/*.js` | ESLint 9 flat config (`@eslint/js`, `eslint-plugin-react`, `eslint-plugin-react-hooks`) | `npm run lint` | Local (root), GitHub Actions CI | `2819515` | Red locally at `2819515` (9 problems: 7 errors + 2 `react-hooks/exhaustive-deps` warnings across 8 files, including unused TDD `notImplemented` helpers, unused `randomUUID`, and an unused DB query); fixed green in `c2629cf` ([CI #2](https://github.com/Tuan-01/ClubFlow/actions/runs/47855050266)) |
| **Server test runner** | End-to-end API behavior, business rules (`R1`–`R8`), security boundaries (`S1`–`S5`), and PostgreSQL persistence (`70` tests across `30` suites in `server/test/00`–`06`) | Node.js 22 built-in `node --test --test-concurrency=1` + `supertest` | `npm test` *(delegates to `npm --prefix server test`)* | Local (root or `server/`), GitHub Actions CI (`postgres:17`) | `d706d90` (`server/package.json`); wired at root in `2819515` | Multiple TDD red commits on `main`, notably `40b978f` (caught a real `S1` query-object filter-bypass bug on `GET /api/applications`, fixed in `522af00`), plus `59eb533`, `198cbf4`, `edd094d`, `6256f3a`, `36a0fee`, and `b0cc72f`; cross-suite DB race fixed with `--test-concurrency=1` in `d243051` |
| **Client production build** | JSX/ESM bundling and production asset compilation for `client/src/` into `client/dist/` | Vite 6 (`vite build`) | `npm run build` *(delegates to `npm --prefix client run build`)* | Local (root or `client/`), GitHub Actions CI | `aaa6074` (`client/package.json`); wired at root in `2819515` | Blocked in `CI #1` (`8df3786`, [run #47852218049](https://github.com/Tuan-01/ClubFlow/actions/runs/47852218049)) by Gate 1 failure before reaching build (has not failed independently on `main`); verified green in `CI #2` (`c2629cf`, [run #47855050266](https://github.com/Tuan-01/ClubFlow/actions/runs/47855050266)) |
| **CI workflow** | Runs `npm ci` (root & `client/`), `npm ci --ignore-scripts` (`server/`), and all 4 gates above in a clean Ubuntu + Node.js 22 + PostgreSQL 17 environment | GitHub Actions (`.github/workflows/ci.yml`) | Triggered automatically on `push` / `pull_request` to `main` | GitHub Actions | `8df3786` | Red in `CI #1` at `8df3786` ([run #47852218049](https://github.com/Tuan-01/ClubFlow/actions/runs/47852218049), failed at Gate 1 — Formatter check); turned green in `CI #2` at `c2629cf` ([run #47855050266](https://github.com/Tuan-01/ClubFlow/actions/runs/47855050266)) |

---

## 3. How to run them

Follow these steps from a **fresh copy** of the repository (checked out at tag `final`):

### 3.1 Prerequisites
- **Node.js 22** (ESM runtime; verified locally and in CI on Node 22)
- **PostgreSQL 17** running locally on `localhost:5432`

### 3.2 Install dependencies
Run from the repository root:

```bash
npm ci
cd server && npm ci --ignore-scripts && cd ..
cd client && npm ci && cd ..
```

*(Using `npm ci --ignore-scripts` in `server/` matches the offline grading environment and verifies zero native/install-script server dependencies.)*

### 3.3 Database and environment setup
1. Create an empty PostgreSQL database named `clubflow`:
   ```bash
   psql -U postgres -c "CREATE DATABASE clubflow;"
   ```
2. Copy the environment template to `server/.env`:
   ```bash
   cp server/.env.example server/.env
   ```
3. Configure the variables defined in `server/.env.example`:
   - `PORT` — HTTP port for the Express server (default `3001`)
   - `DATABASE_URL` — PostgreSQL connection string, e.g. `postgresql://postgres:postgres@localhost:5432/clubflow`
   - `JWT_SECRET` — non-empty signing secret for HS256 JWT tokens (e.g. `local-test-secret-clubflow`, never committed)
   - `APP_TODAY` — reference date for campaign open/closed checks (`2026-11-18`)
   - `UPLOAD_DIR` — directory for validated PDF CV uploads (`./uploads`)
   - `CORS_ORIGIN` — comma-separated allowed browser origins (leave empty when using the Vite proxy)
4. *(Optional — for running the app or `contract-check.mjs` manually; `npm test` automatically creates the schema and seeds before each suite via `server/test/helpers.js`):*
   ```bash
   cd server && npm run seed && cd ..
   ```

### 3.4 Gate commands (one command per gate from repository root)
These commands match `AGENTS.md` and `.github/workflows/ci.yml` verbatim:

```bash
npm run format:check
npm run lint
npm test
npm run build
```

*(To auto-fix formatting issues locally before re-running `npm run format:check`, run `npm run format`.)*

### 3.5 GitHub Actions CI
- **Actions page:** https://github.com/Tuan-01/ClubFlow/actions

---

## 4. Rules file timeline

Derived from `git log --follow -p -- AGENTS.md`:

| Date | Commit | Line added / changed / removed | Reason |
| --- | --- | --- | --- |
| `2026-11-08` | *(PA#2 repo, prior to PA#3–PA#5 repo)* | Created the initial `AGENTS.md` for ClubFlow PA#2: 3-screen Executive flow, 4px spacing scale, 16px base typography, WCAG AA (`>= 4.5:1`), `>= 44px` mobile tap targets at `360px`, zero `!important`, and the 8 "Fix these" anti-patterns (no `"Verified"` badges, no template footer, no drawer hiding list, distinct applicants/interviewers). | Team decision formalizing PA#2 rubric rules and responsive/accessibility audit findings (`AI-LOG.md`, `2026-11-08 — Project constraints and technical brief specification`, `Screen 2`, `Screen 3`, and `Responsive audit`). |
| `2026-11-25` | `277fa10` | Migrated `AGENTS.md` into the PA#3–PA#5 repository: added React + Vite + `BrowserRouter` architecture, single `AuthContext`, contract-first `docs/api/` rule, relative `/api/...` paths, required Loading / Error (with in-page Retry) / Empty screen states, form validation + double-submit guard standards, Vite `server.proxy`/`preview.proxy`, and the 9-item Frontend Never List. | Team decision transitioning from PA#2 static HTML to PA#3 React + REST API contract (`AI-LOG.md`, `2026-11-25 - Update AGENTS.md rules for React and API contract`). |
| `2026-12-03` | `a81b641` | Added PA#4 Express + PostgreSQL 17 backend stack, `npm ci --ignore-scripts` ban on native/install-script packages, `studentB` demo account, the 8-item Server & Security Never List (`S1` parameterized SQL + explicit allowlists, `S2` fail-fast secrets/no `.env` commits, `S3` no open `cors()`, `S4` ownership & no `internalNote` leaks, `S5` in-memory `%PDF-` + `5 MB` upload checks, strict TDD never editing `server/test/`), and PA#4 QA checklist (idempotent seed, `git diff -- server/test`, git history secret scan). | Team decision for PA#4 backend & security rubric (`AI-LOG.md`, `2026-12-03 — Update AGENTS.md for PA#4 and initialize PA#4 brief.md`); the `S1` allowlist/query validation rule and strict `server/test/` immutability rule directly governed the `40b978f` → `522af00` filter-bypass incident and `36a0fee` → `4ff0add` test-preservation decision (Section 5). |
| `2026-12-07` | `b6e3af3` | Added root single-command Quality Gates (`npm run format:check`, `npm run lint`, `npm test` with `--test-concurrency=1`, `npm run build`) and `.github/workflows/ci.yml` CI documentation; added the 4-item PA#5 Harness & Human-Gate Never List (never weaken gates or add `eslint-disable`/`continue-on-error`, never put real student CVs or personal data in prompts/seed data, never let AI push to `main` or edit `server/.env`, never change DB schema outside `schema.sql`); removed stale PA#3 `MOCK_MODE=*` references and outdated `node --test` command without `--test-concurrency=1`. | Driven by the PA#4 parallel `node --test` DB race fixed in `d243051` (`AI-LOG.md`, `2026-12-03`), the PA#5 Prettier/ESLint red run at `2819515` / `CI #1` (`8df3786`, 44 formatting issues + 7 lint errors + 2 hook warnings fixed in `c2629cf`, Section 5), and PA#5 gate-integrity and privacy rules. |

---

## 5. Self-review

Each incident below cites real assistant-produced code or contract artifacts in ClubFlow, the check that caught the defect, the verified fix commit, and the resulting rule (or why an existing rule sufficed):

### Incident 1 (PA#4) — `S1` query-object filter bypass on `GET /api/applications` and `/export`
- **What the assistant produced:** In `d243051`, `normalizeStringParam()` in `server/src/services/applications.service.js` coerced any non-string query parameter to `''`. When Express parsed operator-style query parameters such as `?search[$ne]=null`, `?positionId[$ne]=null`, or `?status[$ne]=null` into objects (`{ $ne: 'null' }`), the filter was silently dropped and both `GET /api/applications` and `GET /api/applications/export` returned all 8 seeded rows (`200`) instead of `0` rows or `400 VALIDATION_ERROR`.
- **Which check caught it:** Automated **`npm test`** gate running the new `S1` security test added in `server/test/03-applications.test.js` (`40b978f`, `"safely handles SQL and NoSQL-style injection payloads on GET /api/applications and /export without 500 or filter bypass, leaving data and login intact"`).
- **Fix commit:** `522af00` — added `assertValidQueryParamTypes()` in `server/src/services/applications.service.js` (called by `buildFilterQueryParts`, `listApplicationsForExecutive`, and `exportApplicationsCsv`) so non-string query parameters return `400 VALIDATION_ERROR` with per-field errors, keeping `server/test/` unmodified (`41/41` tests green).
- **Rule added afterwards:** No new line was needed beyond the PA#4 `S1` parameterized-SQL / allowlist validation rule and strict `server/test/` immutability rule already added to `AGENTS.md` Section 7 (*Server & Security Never List* #3 and #4) in `a81b641` (Section 4, Row 3); this incident directly validated both rules in practice.

### Incident 2 (PA#4) — Parallel `node --test` execution causing cross-suite PostgreSQL races
- **What the assistant produced:** In `d706d90`, the assistant configured `"test": "node --test \"test/**/*.test.js\""` in `server/package.json` without disabling file-level parallelism. Once `server/test/03-applications.test.js` (`edd094d`) was added, `node --test` ran suites `00`–`03` concurrently against the shared PostgreSQL `clubflow` database, causing simultaneous `resetAndSeed()` / `resetEmpty()` truncations to race and fail assertions in `02-campaigns.test.js` and `03-applications.test.js`.
- **Which check caught it:** Automated **`npm test`** gate in `server/` when running all four test suites (`00`–`03`) together.
- **Fix commit:** `d243051` — updated `server/package.json` to `"test": "node --test --test-concurrency=1 \"test/**/*.test.js\""` so suites run serially against PostgreSQL while keeping every database reset and test assertion intact (`37/37` tests green; `git diff -- server/test` empty).
- **Rule added afterwards:** Updated `AGENTS.md` Sections 2 and 8 in `b6e3af3` (Section 4, Row 4) to replace the outdated parallel `node --test "test/**/*.test.js"` command with the canonical serialized command (`--test-concurrency=1`) executed by both root `npm test` and `.github/workflows/ci.yml` (`8df3786`).

### Incident 3 (PA#5) — 44 formatting violations, 7 ESLint errors, and 2 React Hooks warnings
- **What the assistant produced:** Across PA#3–PA#4 implementation commits, assistant-generated files drifted in formatting across 44 of 49 checked files and left real lint/hook defects: unmemoized derived arrays (`items` in `client/src/pages/ExecutiveResultsPage.jsx`, `positions` in `client/src/pages/PublicCampaignPage.jsx`), an unescaped JSX apostrophe (`What we're looking for` in `PublicCampaignPage.jsx`), an unused `canConfirm` variable in `ExecutiveSchedulingPage.jsx`, leftover PA#4 TDD `notImplemented` helpers and unused `AppError` imports in `server/src/routes/interviews.routes.js` and `scheduling.routes.js`, an unused `randomUUID` import in `server/src/services/interviews.service.js`, a dead `SELECT availability_slots FROM applications` query (`applicationRows`) in `server/src/services/scheduling.service.js`, and an unused `const decision =` binding added in `server/test/04-scheduling.test.js` (`4ff0add`).
- **Which check caught it:** Automated **Prettier (`npm run format:check`)** and **ESLint (`npm run lint`)** gates added in `2819515`, followed by **GitHub Actions `CI #1`** at `8df3786` ([run #47852218049](https://github.com/Tuan-01/ClubFlow/actions/runs/47852218049)), which failed red at Gate 1 (`npm run format:check`).
- **Fix commit:** `c2629cf` — formatted all 44 files, wrapped `items` and `positions` in `useMemo`, escaped `&apos;`, deleted all dead helpers/imports/queries, dropped only the unused `const decision =` binding in `04-scheduling.test.js` while keeping the HTTP request and all 70 assertions untouched, and rebuilt `client/dist/`, turning **GitHub Actions `CI #2`** green ([run #47855050266](https://github.com/Tuan-01/ClubFlow/actions/runs/47855050266)) with zero `eslint-disable` comments.
- **Rule added afterwards:** Added root single-command gate requirements (Sections 2 & 8) and *Harness, Gates & Human-Gate Never List* #1 in `AGENTS.md` (`b6e3af3`, Section 4, Row 4), forbidding weakening any gate (no `.skip`, loosened assertions, switched-off ESLint/Prettier rules, `eslint-disable`/`prettier-ignore`, or `continue-on-error: true`/`|| true`).

### Incident 4 (PA#3) — Incomplete nullable array-item examples in `docs/api/05-interviews-and-results.md`
- **What the assistant produced:** In `19c5217`, the assistant's initial contract examples for `GET /api/results` and `GET /api/applications/mine` in `docs/api/05-interviews-and-results.md` showed only the first array element (`A01`, with non-null `assessment` and `interview` objects) followed by `, …`, omitting valid nullable items (`assessment: null` for unassessed candidates `A03`–`A06` and `interview: null` for rejected application `A09`).
- **Which check caught it:** Automated **`node contract-check.mjs`** verification run against the PA#3 mock server (`2eb9e8a`), failing at `05-interviews-and-results.md:301` (`GET /api/results`) and `05-interviews-and-results.md:554` (`GET /api/applications/mine`) because trailing `null` items did not match the first element's object shape.
- **Fix commit:** `73d7c03` — expanded both examples in `docs/api/05-interviews-and-results.md` to include `A02` and `A03` (`assessment: null`) plus `A09` (`interview: null`) with a dated `2026-11-25` entry under `## Changes` (logged in `AI-LOG.md`, `2026-11-25 — Fix array-item shape examples in 05-interviews-and-results.md`), rejecting the shortcut of fabricating fake mock assessments or interviews.
- **Rule added afterwards:** No new rule was needed because `AGENTS.md` Section 3 and Section 7 (*Frontend Never List* #1, migrated in `277fa10`, Section 4, Row 2) already required contract-first `docs/api/` documentation with dated `## Changes` entries and rejected faking API data to match incomplete examples.

---

## 6. Human gates

Steps in ClubFlow that cannot be undone with a single command, together with sensitive or evidentiary work the team deliberately kept human-only rather than delegating to an assistant:

| Human-gated step | Why it stays human-only (irreversible / sensitive / unverified) | Who ran it | Where it is recorded |
| --- | --- | --- | --- |
| **Managing local secrets (`server/.env`) & verifying secret-free Git history** | A leaked database credential or signing key in Git history persists across clones and requires rotation. We never paste real `server/.env` values into prompts or let an assistant edit `server/.env`, and we verify `server/.env.example` holds placeholder keys only (`JWT_SECRET=replace-with-a-long-random-secret`, empty `CORS_ORIGIN`). | Both (`Nguyễn Thành Tuân`, `Thôi Đặng Trường Thọ`) | `.gitignore` (`server/.env` ignored); `server/.env.example` (`d706d90`); `AGENTS.md` Section 7 (*PA#5 Never List* #3 in `b6e3af3`, *PA#4 Never List* #1 in `a81b641`); `git log --all --full-history -- "*env*"` (returns only `server/.env.example` in `d706d90` and `server/src/config/env.js` in `d706d90` & `c2629cf` — zero `.env` or real secrets ever committed); `AI-LOG.md` `2026-12-07` `Tool: none` entry (`24f6a17`). |
| **Running `git push origin main`, tagging `final`, and auditing `server/test/` & gate-config diffs** | Pushing to `main` or moving the `final` release tag alters shared remote history and triggers CI/grading; unreviewed assistant edits to tests or gate configs risk silent gate weakening. Every diff in `server/test/`, `eslint.config.js`, `.prettierrc`, and `.github/workflows/ci.yml` was inspected line-by-line by a human before pushing. | Both (`Tuan-01` pushed `2819515`–`3f4607d` & `final` tag; `Thôi Đặng Trường Thọ` pushed PA#4 Phase 2 `3269ddb`–`990b554` & PA#5 dossier `24f6a17`+) | Commit authors in `git log`; `AGENTS.md` Section 7 (*PA#5 Never List* #1 & #3 in `b6e3af3`, *PA#4 Never List* #4 & #8 in `a81b641`); `.github/workflows/ci.yml` (`8df3786`, zero `continue-on-error`); `eslint.config.js` (`2819515`); `AI-LOG.md` `2026-12-07` `Tool: none` entries (`24f6a17`, verifying `git diff -- server/test` and `git show c2629cf -- server/test/04-scheduling.test.js`). |
| **PostgreSQL database creation/resets, seed idempotency checks, and schema-change boundary** | Dropping or resetting a PostgreSQL database destroys live state and cannot be undone with one command; schema drift outside `server/src/db/schema.sql` breaks fresh-copy grading. Humans run local `psql` database creation/resets and double-run `npm run seed` checks while keeping all schema changes inside `schema.sql`. | Both (`Nguyễn Thành Tuân` for local DB setup, PA#4 Phase 1 & fresh-copy checks; `Thôi Đặng Trường Thọ` for PA#4 Phase 2 verification) | `server/src/db/schema.sql` and `server/src/db/seed.js` (`d706d90`, `4ff0add`); `AGENTS.md` Section 7 (*PA#5 Never List* #4 in `b6e3af3`) & Section 8.2; `AI-LOG.md` `2026-12-03` (`d706d90`) and `2026-12-07` `Tool: none` entry (`24f6a17`). |
| **Irreversible ClubFlow workflow actions & real-student CV privacy (`C9` confirm lock, `C11` publish results, zero real student data)** | In ClubFlow, `Approve & Confirm Schedule` (`C9`) permanently locks the campaign and timetable read-only, `Publish Results` (`C11`) releases pass/fail outcomes and notifications to applicants and cannot be retracted, and uploading or pasting a real student's CV or personal data leaks PII into prompts/repos. All seed and test fixtures use synthetic personas and minimal generated PDFs only. | Both (`Nguyễn Thành Tuân` on synthetic fixtures & `C9` integration; `Thôi Đặng Trường Thọ` on `C9`–`C11` backend locks & verification) | `AGENTS.md` Section 7 (*PA#5 Never List* #2 in `b6e3af3`); server locks in `server/src/services/scheduling.service.js` (`4ff0add`, `44f9d3c`) and `server/src/services/interviews.service.js` (`6efbec0`, `44f9d3c`) verified by `server/test/04-scheduling.test.js` (`36a0fee`) and `05-interviews.test.js` (`b0cc72f`); `AI-LOG.md` `2026-12-07` `Tool: none` entry (`24f6a17`). |
| **Undelegated verification & submission packaging (`checks/ci-runs.png`, fresh-copy `checks/gates-final.txt`, `.zip` cross-check)** | We deliberately did not delegate capturing CI screenshots, running the fresh-copy gate rehearsal, or building/checking the `.zip` archive to an AI assistant so the submitted evidence reflects real local and GitHub Actions execution and preserves `.git` while excluding `node_modules/` and `server/.env`. | `Thôi Đặng Trường Thọ` (`checks/ci-runs.png` live capture & `.zip` extraction cross-check) and `Nguyễn Thành Tuân` (clean-copy rehearsal producing `checks/gates-final.txt`, `git tag final`, and direct `.zip` packaging) | `AI-LOG.md` (`24f6a17`, both `2026-12-07` `Tool: none` entries documenting why we rejected assistant-synthesized logs/screenshots, `git archive`, and GitHub *Download ZIP*); `AGENTS.md` Section 7 (*PA#5 Never List* #3 in `b6e3af3`). |

---

## 7. What we would change

On our next project, the very first gate we would set up—starting from the initial repository commit rather than waiting until PA#5—is a GitHub Actions CI workflow running a Prettier formatter check, an ESLint linter, and the test suite on every push and pull request. Leaving formatter, linter, and CI setup until the final milestone let 44 of 49 files drift out of consistent formatting and allowed 7 dead-code/React lint defects (leftover `notImplemented` route helpers, an unused `randomUUID` import, a dead `availability_slots` SQL query, an unescaped JSX apostrophe, and unmemoized hook arrays) to accumulate across PA#3 and PA#4 until `2819515` and `CI #1` (`8df3786`) surfaced them all at once. Running those exact single-command gates in CI from day one would catch formatting drift, dead code, contract mismatches, and shared-database test races (such as the parallel `node --test` race fixed in `d243051`) immediately on the commit that introduced them, while naturally producing an authentic red-to-green CI history spanning every milestone instead of concentrating harness configuration in the final week.
