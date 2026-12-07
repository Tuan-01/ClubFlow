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

*(TODO — Member 2)*

---

## 6. Human gates

*(TODO — Member 2)*

---

## 7. What we would change

*(TODO — Member 2)*
