# ClubFlow AI Assistant Rules & Project Constraints (PA#5 — Harness & Final Build)

This document establishes the strict rules, technical stack, automated quality gates, API contract workflow, security/testing rules, design tokens, and verification procedures for AI coding assistants and team members working on **ClubFlow** (React 19 + Vite front end in `client/`, Express + PostgreSQL back end in `server/`, and root quality harness).

---

## 1. Project Overview & Scope
- **Project**: ClubFlow — Centralized Student Club Recruitment Management System.
- **Milestone**: PA#5 — Harness, Automated Gates, CI & Final Build supporting the full main flow (`C1`–`C11`), business rules (`R1`–`R8`), security requirements (`S1`–`S5`), and production integration (`client/dist/` + `server/`).
- **Semester Scope**:
  - One club, one active recruitment campaign at a time, and one interview date per campaign.
  - Pre-provisioned demo accounts for all 3 roles (`exec`, `studentA` with applications `A01` and `A02`, `studentB` with `A03`, `int-content`, `int-comms` — as documented in `docs/api/README.md` and `server/src/db/seed.js`).
  - **Out of Scope (*Not Building*)**: University account verification / SSO, self-service registration/password recovery, multiple clubs or concurrent campaigns, dynamic room creation, AI CV screening, audit trails, chat/payments.
- **Main Flow (`C1`–`C11`)**:
  - **C1 (Visitor)**: View published campaign details, dates, instructions, departments, and positions with quotas/requirements; `Apply` prompts sign-in.
  - **C2 (Everyone)**: Sign in with demo account, land on role home (or return to original protected route), and sign out.
  - **C3 (Executive)**: Create/configure campaign (details, opening/closing dates, instructions, departments/positions with quotas, descriptions, requirements — add/remove rows); `Save as Draft`, `Preview Campaign`, `Publish Campaign` (stay on page with inline errors if invalid).
  - **C4 (Executive)**: Interview setup: assign interviewers to one or more positions, enter available slots, select rooms from list, set one campaign slot duration (`15`, `20`, or `30` minutes).
  - **C5 (Applicant)**: Apply with fixed form (student info, PDF CV ≤ 5 MB, motivation statement ≤ 300 words, availability from club slots). Applying for a second position works (`A01` & `A02`); duplicate application for the same position opens the existing application; closed campaign shows an error and keeps entered values.
  - **C6 (Applicant)**: `My applications` — one row per own application showing CV screening status, confirmed interview time & room, and published final result.
  - **C7 (Executive)**: Application review: API-driven statistics, search (debounced or cancellable), filter, sort, pagination, CSV export; side-by-side drawer with CV & statement (list stays readable); internal note (Executive-only); `Shortlist Candidate` / `Reject` updates only that application; closing drawer preserves filters; `Continue to Interview Scheduling` enabled once ≥ 1 application is shortlisted.
  - **C8 (Executive)**: Interview scheduling: choose date, time window, and duration, then generate draft (`Proposed`, `Unassigned` with reason, or `Conflict` naming overlapping entity). `Edit`, `Resolve`, and `+ Assign Slot` update & recheck; `Save Changes` keeps draft; export timetable.
  - **C9 (Executive)**: `Approve & Confirm Schedule` summary; refused while any shortlisted application is `Unassigned` or `Conflict` (naming them) or before applications close/are reviewed; once confirmed, campaign and schedule become read-only (`Confirmed` state, editing/regeneration disabled).
  - **C10 (Interviewer)**: View only assigned interviews and CVs of assigned applications; submit one assessment per interview.
  - **C11 (Executive, then Applicant)**: Executive records `Pass` or `Fail` for each application and publishes results; Applicant sees the result on that application and receives an in-app notification.

---

## 2. Technical Stack & Architecture
- **Backend (`server/`)**:
  - **Runtime & Database**: Node.js 22 (ESM) + PostgreSQL (`postgres:17` target in grading environment).
  - **Server Stack**: `express`, `pg`, `bcryptjs`, `jsonwebtoken`, `multer`, `zod`, `dotenv`.
  - **Test Stack**: Built-in `node --test` (`node:test`, `node:assert/strict`) + `supertest`.
  - **Install Script Restriction**: Grading runs **`npm ci --ignore-scripts`** in an offline `node:22-slim` container. **Forbidden** to add any package that relies on native compilation or install scripts (e.g., `bcrypt`, `sharp`, `better-sqlite3`, or ORMs that download engines).
  - **Configuration & Persistence**: Environment variables loaded from `server/.env` (created locally from `server/.env.example`, never committed). Database schema is defined in `server/src/db/schema.sql` and seeded idempotently via `server/src/db/seed.js`.
- **Frontend (`client/`)**: React + Vite in `client/` (built output in `client/dist/`).
- **Routing**: React Router using `BrowserRouter`.
  - Every route listed in `FRONTEND.md` must render cleanly when opened directly or reloaded.
  - Unknown paths must render a dedicated Not Found screen.
  - Signed-out visits to protected routes must redirect to sign-in and return to the requested route upon sign-in.
  - Cross-role access to another role's route must be turned away.
  - Screen-to-screen navigation must use React Router links (`<a href>`) or form submission so browser Back/Forward works; never use non-link elements for navigation.
- **Shared State & Auth**:
  - Signed-in user and auth token live in one React Context, accessed through a custom hook; signing out clears both.
  - Every authenticated API request must include `Authorization: Bearer <token>`.
  - Mutations update React state directly from the API response without reloading the page.
- **Styling**: Plain CSS bundled into the Vite build (no unapproved external CSS frameworks or CDNs; zero `!important`).
- **Quality Gates & CI (Repository Root)**:
  - **Root Tooling (`package.json`)**: Prettier (`.prettierrc`, `.prettierignore`) and ESLint 9 flat config (`eslint.config.js` for React 19 JSX + Node.js 22 ESM + `node:test`).
  - **Install (fresh copy)**: `npm ci` (root), `cd server && npm ci --ignore-scripts`, `cd client && npm ci`.
  - **Single-Command Gates (from repository root)**:
    - Formatter check: `npm run format:check` (fix locally with `npm run format`)
    - Linter: `npm run lint`
    - Server tests: `npm test` (equivalent to `cd server && npm test`, running `node --test --test-concurrency=1 "test/**/*.test.js"` against `postgres:17`)
    - Client build: `npm run build` (equivalent to `cd client && npm run build`)
  - **GitHub Actions CI**: `.github/workflows/ci.yml` runs all four gates automatically on every `push` and `pull_request` to `main` using Node.js 22 and a `postgres:17` service.
- **Legacy PA#3 Mock (`mock/`)**: Archived zero-dependency mock ignored by Prettier/ESLint; the final build runs against the Express + PostgreSQL backend in `server/`.
- **Vite Proxy**: `client/vite.config.js` MUST forward `/api` to `http://localhost:3001` in **both** `server.proxy` and `preview.proxy` so `npm run dev` and `npx vite preview` reach the Express server seamlessly.
- **Dependencies**: Do not add any new npm package without explicit user approval, and never add root tooling packages into `server/package.json`.

---

## 3. API Contract & Data Rules (`docs/api/`)
- **Contract-First**: `docs/api/README.md` and per-resource files in `docs/api/` are the single source of truth. Any contract updates (plus an entry in the affected file's `## Changes` section with date, what changed, and why) must be committed **before** implementing code.
- **Strict Adherence**:
  - Call and implement **only** endpoints, query parameters, request bodies, and response fields documented in `docs/api/`.
  - If an endpoint or field appears missing or mismatched, **stop and report it** — do not silently diverge from `docs/api/`.
- **Relative Paths Only**: All `fetch`/HTTP calls in `client/` MUST use relative `/api/...` paths (never `http://localhost:3001/...`).
- **Zero Hardcoded Data**: Campaigns, positions, applications, interviewers, slots, rooms, schedules, assessments, notifications, and summary counts MUST come from or be computed from API responses.
- **Required Screen States**: Every screen that loads data MUST handle:
  1. **Loading**: clear loading state while fetching, no blank screen.
  2. **Error**: clear error message with an **in-page Retry button** that re-fetches without reloading the page.
  3. **Empty**: explicit empty-state message and `0` counts (never an error or blank area).
- **Request Discipline**: One request per resource loaded; no repeated polling loops while waiting; search inputs must debounce or cancel in-flight requests rather than sending a request per keystroke.

---

## 4. Forms & Validation Standards
Applies to all main-flow forms (sign-in, campaign builder C3, interview setup C4, application form C5, internal note C7, scheduling & slot edit C8, assessment C10, result C11):
- Every `<input>`, `<select>`, and `<textarea>` MUST have a visible `<label>` associated with it (`htmlFor`/`id` or wrapping), including fields inside dynamic position rows.
- Validate against contract limits before sending; after the first submit attempt, show **one inline error message per invalid field** next to the field and linked so `Tab`/assistive tech reaches the message with the field.
- Map API `400` field-level validation errors onto the matching fields.
- Retain all user-entered form values after validation or API errors.
- Guard every submit button against double-submission while a request is in flight.
- **Application Form (C5)**: Reject non-PDF files, files `> 5 MB`, and motivation statements `> 300 words` client-side before sending.

---

## 5. Design System & Tokens (Reused from PA#2)
- **Spacing Scale**: `4px` (`0.25rem`), `8px` (`0.5rem`), `12px` (`0.75rem`), `16px` (`1rem`), `20px` (`1.25rem`), `24px` (`1.5rem`), `32px` (`2rem`), `40px` (`2.5rem`), `48px` (`3rem`). Never use arbitrary pixel magic numbers (e.g., `13px`, `27px`).
- **Typography**:
  - Minimum **`16px` (`1rem`)** on `body` and paragraph text.
  - Metadata/badge text must be at least `12px` and remain legible.
- **Contrast Ratio**: All body text, labels, buttons, and interactive elements MUST pass **WCAG AA (≥ 4.5:1)** contrast against their backgrounds.
- **Visual Hierarchy**: Exactly one visually dominant primary call to action / header per screen.

---

## 6. Responsive, Semantic & Accessibility Standards
- **Breakpoints**: `360px` (mobile), `768px` (tablet), `1280px` (desktop).
- **Horizontal Scroll**: **0 horizontal scroll** at `360px`, `768px`, and `1280px`. Wide data tables must scroll inside their own wrapper (`overflow-x: auto`).
- **Tap Targets**: At `360px`, standalone buttons, form controls, and independent links MUST have a minimum height of **`44px`** (`min-height: 44px`).
- **Landmarks & Headings**:
  - Use semantic landmarks: `<header>`, `<nav>`, `<main>`, `<footer>`.
  - **Exactly one `<h1>`** per screen, with its own accurate screen title.
  - Strict heading hierarchy (`<h1>` → `<h2>` → `<h3>`); never skip heading levels.
- **Interactive Controls**:
  - Use `<a href>` / React Router `<Link>` for navigation; `<button type="button" | "submit">` for actions. Never use clickable `<div>` or `<span>`.
- **Media**: Meaningful `alt` on `<img>`; `aria-hidden="true"` on decorative SVGs.
- **HTML Validity**: Rendered DOM HTML of main screens must pass the **W3C Nu HTML Checker with 0 errors**.
- **Text Wrapping**: Long Vietnamese names and role titles must wrap naturally without overflowing cards or viewports.

---

## 7. Project "Never List" (Strict Prohibitions)

### Harness, Gates & Human-Gate Never List (PA#5)
AI assistants and team members MUST NEVER:
1. **NEVER weaken a gate to go green**: never delete or `.skip` a test, loosen an assertion, switch off a real ESLint/Prettier rule in `eslint.config.js` or `.prettierrc`, add `eslint-disable` / `prettier-ignore` comments, or add `continue-on-error: true` / `|| true` to `.github/workflows/ci.yml`. Any unavoidable exception must state its reason in both the commit message and `HARNESS.md`.
2. **NEVER put a real student's CV or personal data** in any AI prompt, test fixture, or `server/src/db/seed.js` — use synthetic demo personas and minimal generated PDF fixtures only.
3. **NEVER let an AI assistant run `git push` to `main`**, create/move release tags (`final`), or edit real secrets in `server/.env` — these are strictly human-gated steps (`server/.env.example` holds placeholder values only).
4. **NEVER change the database schema outside `server/src/db/schema.sql`** (keep `server/src/db/seed.js` idempotent and in sync with the schema).

### Server & Security Never List (PA#4)
AI assistants and team members MUST NEVER:
1. **NEVER commit `server/.env`** or any real secret, `JWT_SECRET`, password, or database connection string to Git (`S2`). Fail fast at startup if `JWT_SECRET` or `DATABASE_URL` is missing.
2. **NEVER use open `cors()`** (never set `Access-Control-Allow-Origin: *` or echo unapproved/arbitrary `Origin` headers) (`S3`).
3. **NEVER concatenate or interpolate user input into SQL** strings (`S1`) — always use parameterized `$1, $2, ...` queries with `pg`, and validate dynamic `sortBy`/`sortOrder`/filter identifiers against an explicit allowlist.
4. **NEVER edit or weaken existing tests in `server/test/`** to make implementation pass. Follow TDD strictly: commit failing tests first, verify `npm test` fails for the expected reason, implement in `server/src/`, and confirm `git diff -- server/test` is clean.
5. **NEVER add packages requiring install scripts or native compilation** (grading runs `npm ci --ignore-scripts` offline).
6. **NEVER leak `internalNote`** to Applicants or Interviewers, skip role/ownership checks (`S4`), or trust client-supplied `role` / `applicantId`.
7. **NEVER save unvalidated uploads to disk** (`S5`) — check `%PDF-` magic bytes and the `5 MB` limit in memory (`multer.memoryStorage()`) before writing with a generated UUID filename inside `UPLOAD_DIR`.
8. **NEVER rewrite Git history** (`rebase -i`, `commit --amend` on pushed/previous commits, or `merge --squash`) or commit `server/uploads/` or `server/node_modules/`.

### Frontend Never List (PA#3 / Shared)
AI assistants and team members MUST NEVER:
1. **NEVER edit `docs/api/` without documenting changes in `## Changes` and committing contract updates before implementation.**
2. **NEVER use absolute `http://localhost:3001` URLs in `client/`** (always use relative `/api/...` paths).
3. **NEVER hardcode API data or summary counts in components** (all lists, details, and counts must come from or be computed from API data).
4. **NEVER skip loading, error (with in-page Retry), or empty states** on any data screen.
5. **NEVER skip visible `<label>`s, inline/400 field errors, or double-submit guards** on forms.
6. **NEVER re-introduce any "Fix these" bugs**:
   - Mismatched dates across screens (maintain one consistent timeline across all screens).
   - Wrong page titles, top-bar labels, or `<h1>`s (each screen must have its own accurate title and single `<h1>`).
   - Review drawer covering or hiding the application list (both list and drawer must stay readable at every width).
   - Mismatched summary/footer counts (counts must mathematically match the rows returned by the API).
   - Fake `Conflict` rows/banners (every conflict must represent a real time overlap of applicant, interviewer, or room).
   - Overlapping applicants and interviewers (keep applicant and interviewer people strictly distinct).
   - `"Verified"` text or badges (e.g., `"Verified Student"`, `"100% verified"`, `"Verified Attachments"`, `"verified student credentials"` — out of scope).
   - Template footer text (no `"© 2025 ClubFlow"`, `"Privacy Policy"`, `"Terms of Service"`, or `"Support Center"`).
7. **NEVER use `!important`** in custom CSS, fixed container widths without `max-width: 100%`, or `overflow-x: hidden` on `html`/`body` to hide overflow.
8. **NEVER use Lorem Ipsum**, clickable `<div>`s, or skipped heading levels.
9. **NEVER commit `node_modules/`**; always rebuild `client/dist/` after the final frontend change.

---

## 8. Quality Assurance & Verification Checklist
Before declaring any task complete, verify all of the following:

### 1. Automated Quality Gates (Root & CI)
Run every gate from the repository root (identical to `.github/workflows/ci.yml`):
- `npm run format:check` — Prettier passes with 0 formatting warnings across `client/src/`, `server/src/`, and `server/test/`.
- `npm run lint` — ESLint passes with 0 errors and 0 warnings across `client/src/`, `server/src/`, and `server/test/`.
- `npm test` (`cd server && npm test`) — 100% of `node --test --test-concurrency=1 "test/**/*.test.js"` suites pass against `postgres:17`.
- `npm run build` (`cd client && npm run build`) — Vite builds `client/dist/` cleanly.
- Verify `.github/workflows/ci.yml` passes on `main` after human push.

### 2. Server Seed, Offline Install & Test Integrity
- In `server/`: confirm `npm ci --ignore-scripts` works cleanly without build/install scripts.
- Run `npm run seed` twice consecutively on PostgreSQL and confirm both succeed idempotently.
- Run `git diff -- server/test` after every implementation edit to confirm no assertion was weakened or skipped.
- Verify `git log --all --full-history -- "*env*"` contains no committed `.env` or real secrets.

### 3. Contract & End-to-End Integration
- Start the Express server (`npm run seed && npm start` in `server/`) and verify `node contract-check.mjs --base http://localhost:3001` passes against freshly seeded state for each file in `docs/api/`.
- Start Express (`server/`) and `npx vite preview` (`client/`), confirm `/api` proxies to `http://localhost:3001`, and verify `C1`–`C11` end-to-end (including persistence across server restarts without re-seeding, 401 session expiry redirect, and authorized PDF CV viewing).

### 4. Routing, Auth & Console Layout Checks (`360px`, `768px`, `1280px`)
- Open every route in `FRONTEND.md` directly and reload; verify signed-out redirect-and-return, role protection, sign-out cleanup, and 404 screen.
- In browser DevTools Console at `360px`, `768px`, and `1280px`:
```javascript
// Must evaluate to false (0 horizontal scroll):
document.documentElement.scrollWidth > document.documentElement.clientWidth

// Must return [] (no element overflows right edge):
[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth)

// Must match simulated viewport width (e.g. 360):
document.documentElement.clientWidth
```
- Verify standalone buttons and links at `360px` have computed height `>= 44px`, and body/button text meets WCAG AA (`>= 4.5:1`).

### 5. W3C HTML Validation
- Copy the rendered `<html>` from DevTools for each main screen and check it in [W3C Nu HTML Checker](https://validator.w3.org/nu/) — verify **0 errors**.
