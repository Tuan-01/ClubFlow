## PA2  

### 2026-11-08 — Project constraints and technical brief specification
Tool: Antigravity
Asked for: Analyze the project brief and rubric to formalize AGENTS.md rules and engineering brief.md.
Kept: The 3-screen Club Executive flow, 4px spacing scale, and the identification of all 8 anti-patterns from the "Fix these" list.
Changed: Switched the suggested Tailwind CDN framework to zero-dependency plain CSS so the prototype loads completely offline and buildless.
Rejected: Rejected client-side hash routing (`/#/review`); enforced relative file navigation (`<a href="application-review.html">`) and form actions so navigation works with JavaScript turned off.

### 2026-11-08 — Screen 1: Campaign creation wizard (index.html)
Tool: Antigravity
Asked for: Build Screen 1 using our team's bespoke 4-step wizard interface with draft saving and validation.
Kept: The 4-step flow (Basic Info, Dates, Positions, Instructions), purple palette, and local draft saving via localStorage.
Changed: Upgraded base font size from 14px to 16px to pass Criterion 4; increased button heights at 360px to >= 44px for tap target compliance.
Rejected: Rejected the assistant's attempt to flatten the wizard into a generic single-page form; kept our team's step-by-step layout.

### 2026-11-08 — Screen 2: Candidate review grid and inspection drawer (application-review.html)
Tool: Antigravity
Asked for: Implement Screen 2 with candidate cards, filter bar, and side inspection drawer.
Kept: The card grid layout, realistic Vietnamese applicant profiles, status badges, and detail drawer layout.
Changed: Removed `@media (max-width: 1100px) { .layout.open #list { display: none } }` which hid the applicant list when opening the drawer; DevTools check caught this, so we changed it to vertical stacking so both list and drawer stay visible. Added explicit `<label for="q">` and `<label for="dNote">` after DevTools Accessibility audit showed unlabelled inputs.
Rejected: Rejected "Verified Student" badges because university account verification is explicitly out of project scope.

### 2026-11-08 — Screen 3: Timetable matrix and conflict scheduling (interview-scheduling.html)
Tool: Antigravity
Asked for: Implement Screen 3 interview timetable, parameters setup, and collision detection.
Kept: Parameters card (dates, 20-min slots, rooms), timetable matrix, edit drawer, and confirmation modal.
Changed: Corrected summary math: updated badges and table rows to exactly 8 Shortlisted = 6 Proposed + 1 Conflict + 1 Unassigned; at 360px DevTools showed table horizontal overflow, so we wrapped the `<table>` in a `.tbl` container with `overflow-x: auto`. Added authentic double-booking conflict for interviewer Nguyễn Thảo Vy at 09:20–09:40 AM.
Rejected: Rejected overlapping interviewers and candidates; enforced strictly distinct applicant and interviewer pools.

### 2026-11-08 — Responsive audit and accessibility verification
Tool: Antigravity
Asked for: Run responsive audits at 360px, 768px, 1280px and W3C Nu HTML Checker across all three pages.
Kept: Semantic landmark tags (`<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`) and 4px-based spacing variables.
Changed: Fixed button tap targets below 44px on mobile viewports; verified `document.documentElement.scrollWidth > document.documentElement.clientWidth === false` at 360px; added missing heading level `<h2>Submitted Applications</h2>` in `application-review.html` after audit caught skipped level `<h1> -> <h3>`.
Rejected: Rejected any use of `overflow-x: hidden` on `body` or wrappers to cheat scroll checks, adhering strictly to Never List rule 4.

### 2026-11-09 — Pure CSS step navigation upgrade and static fallback
Tool: Antigravity
Asked for: Fix index.html wizard display when JavaScript is disabled in DevTools so it stays a 4-step wizard without stacking all panels.
Kept: The 4-step wizard flow, progress indicators, Next/Back buttons, and Publish button on Step 4.
Changed: Replaced JS-dependent step display and `<noscript>` full-page unrolling with a pure CSS radio toggle system (`#step-1` to `#step-4` with `:checked`), allowing step switching without JavaScript; removed the last remaining `!important` declaration in `application-review.html` to reach 0 `!important` across the repository.
Rejected: Rejected keeping the old `<noscript>` fallback style that dumped all 4 steps into a long vertical stack, preserving the authentic step-by-step UX when tested with JavaScript disabled.  

## PA#3

### 2026-11-25 - Update AGENTS.md rules for React and API contract  
Tool: Antigravity  
Asked for: Update AGENTS.md from PA#2 static HTML rules to PA#3 React + Vite + API contract architecture and Never List  
Kept: Semantic HTML standards, 4px spacing scale, WCAG AA contrast, 360/768/1280px breakpoints, and PA#2 "Fix these" prohibitions  
Changed: None  
Rejected: None  

### 2026-11-25 — Draft FRONTEND.md (Part 1) and map C11 Executive route
Tool: Antigravity
Asked for: Create `FRONTEND.md` in English covering team details, run commands, demo accounts, initial `BrowserRouter` routes (`C2`, `C3`, `C4`, `C7`, `C8`, `C9`) with Phase 2 placeholders, library choices, and pending steps.
Kept: Team roster, demo account table (`exec`, `studentA`, `int-content`, `int-comms`), `BrowserRouter` route structure, and the Member 1 / Member 2 task split.
Changed: Checking the draft against step C11 in `PA3-rubric.pdf` showed that no Executive route was assigned to record `Pass`/`Fail` decisions or publish results (only `/applications/A01` was mapped to C11, while `/executive/scheduling` turns read-only after C9). Added `/executive/results` (noted as `after C9` with a fallback message when opened early) to the `Routes` table and updated the `Not done` section before authoring `docs/api/`.
Rejected: Rejected placing C11 result entry inside `/executive/applications` or `/executive/scheduling`, as doing so would mix CV screening (`C7`) and the read-only confirmed schedule (`C9`) with final result publication.

### 2026-11-25 — Write the REST API contract in docs/api/
Tool: Antigravity
Asked for: Author the English API contract in `docs/api/` (`README.md` and `01-auth.md` through `05-interviews-and-results.md`) covering steps C1–C11 prior to building `mock/` or `client/`, formatted for `contract-check.mjs`.
Kept: Base path `/api`, Bearer token scheme matching the `FRONTEND.md` demo accounts, single error shape (`{"error": {"code", "message", "fields"}}`), 31 endpoints across the 5 numbered resource files, consistent campaign dates (`2026-11-10` to `2026-11-30`, interview `2026-12-07`), distinct applicant and interviewer pools, and `## Changes` sections.
Changed: None; reviewed `docs/api/README.md` and `01-auth.md` against `PA3-rubric.pdf` ("The contract") and `contract-check-README.md` (status codes, error schema, role permissions, and `{{token:...}}` syntax). Automated verification against `contract-check.mjs` is deferred until `mock/server.mjs` is written.
Rejected: None.

### 2026-11-25 — Implement in-memory mock server and seed data (mock/)
Tool: Antigravity
Asked for: Build `mock/server.mjs` and `mock/data/*.json` using only Node built-in modules to match `docs/api/` across all four `MOCK_MODE` settings, without altering `docs/api/`.
Kept: Zero-dependency Node server (`node:http`, `node:fs`, `node:path`, `node:url`), `mock/data/` seed JSON (`users.json`, `campaign.json`, `interviewSetup.json`, `applications.json`) with distinct applicant and interviewer records, `MOCK_MODE` handling (`normal`, `slow`, `error`, `empty`), and deterministic `token-<userId>` tokens.
Changed: None; verified via `git status` that `docs/api/` remained untouched and checked `mock/server.mjs` imports and `mock/data/users.json` seed separation. Local execution of `contract-check.mjs` against `http://localhost:3001` is left to run outside the sandbox before committing `mock/`.
Rejected: None.

### 2026-11-25 — Fix array-item shape examples in 05-interviews-and-results.md
Tool: Antigravity
Asked for: Resolve the two `contract-check.mjs` failures reported on `GET /api/results` (`05-interviews-and-results.md:301`) and `GET /api/applications/mine` (`05-interviews-and-results.md:554`), and log the change in `## Changes`.
Kept: Mock server behavior returning `assessment: null` for unassessed candidates (`A03`–`A06`) and `interview: null` for rejected application `A09`.
Changed: `contract-check.mjs` failed because both contract examples showed only the first array element (`A01`, with non-null `assessment` and `interview` objects) followed by `, …`, causing trailing `null` items (`items[2..5]` and `applications[2]`) to mismatch the first element's object shape. Updated `05-interviews-and-results.md` to show `A01`, `A02`, and `A03` (`assessment: null`, followed by `, …`) for `GET /api/results`, and `A01`, `A02`, and `A09` (`interview: null`) for `GET /api/applications/mine`, with a matching note under `## Changes`.
Rejected: Rejected fabricating fake assessments for `A03`–`A06` or an interview for rejected `A09` in `mock/server.mjs` just to match an incomplete example template.

### 2026-11-25 — Initialize React client, Vite proxy, CSS tokens, AuthContext & Login (Task 5 · Step C2)
Tool: Antigravity
Asked for:
```text
Read AGENTS.md, FRONTEND.md, `docs/api/01-auth.md`, and PA2/styles.css.
Initialize React + Vite (JSX) with `react-router-dom` (`BrowserRouter`) in `client/` in Folder PA3 (do NOT edit `docs/api/` or `mock/`):
- Proxy `/api` to `http://localhost:3001` in both `server.proxy` and `preview.proxy` in `client/vite.config.js`.
- Port PA2/styles.css tokens + loading/error/empty/inline-error styles + >=44px tap targets at 360px.
- Build relative `/api` client (Bearer token, AbortSignal, `{status, message, fields}` errors), `AuthContext` + `useAuth()`, `ProtectedRoute` (redirect to `/login` and back, role check), and 404 screen.
- Build semantic Layout (landmarks, `<Link>`, unique `<title>` and single `<h1>`, no template footer), Login screen (C2, visible `<label>`s, demo quick-fill, sign-out), and stub routes for Member 2 (`/`, `/apply`, `/applications`, `/applications/:id`, `/interviewer/interviews`).
```
Kept: React 19 + Vite + `BrowserRouter` scaffold, `server.proxy` and `preview.proxy` forwarding `/api` to `http://localhost:3001`, PA#2 CSS design tokens (4px spacing scale, 16px body text, WCAG AA contrast, 0 `!important`, >=44px tap targets), relative `/api` client with Bearer token and `AbortSignal`, `ProtectedRoute` redirect-and-return and role guard, semantic `Layout` landmarks, `NotFoundPage`, `LoginPage` (C2) with 4 demo quick-fill accounts and inline validation, and Member 2 stub routes.
Changed: Fixed three defects caught during Task 5 verification:
1. `client/src/context/AuthContext.jsx`: Added `skipRestoreTokenRef` in `login()` (and cleared it in `retrySession()`/`logout()`) so `useEffect([token, restoreAttempt])` no longer fires a redundant `GET /api/auth/me` immediately after `POST /api/auth/login` already returned the user (preventing a duplicate 2s loading flash under `MOCK_MODE=slow` and avoiding a false 500 session-error block under `MOCK_MODE=error`).
2. `client/src/components/Layout.jsx`: Added a `signingOut` in-flight guard and `disabled` state to the topbar `Sign Out` button to prevent duplicate `POST /api/auth/logout` requests on rapid double-clicks.
3. `client/src/styles/index.css` & `client/src/pages/LoginPage.jsx`: Added `.badge-wrap` (`white-space: normal; overflow-wrap: anywhere; max-width: 100%`) on the `Return to ...` badge and changed `.alert-content` `min-width` to `min(200px, 100%)` to prevent horizontal overflow on narrow `360px` viewports.
Rejected: Rejected firing a redundant `GET /api/auth/me` after `POST /api/auth/login` already resolved the user, leaving the topbar `Sign Out` button unguarded against double-submission, and keeping `white-space: nowrap` without width bounds on dynamic redirect-path badges at `360px`.

### 2026-11-25 — Build Executive C3 & C4 screens (Prompt 6)
Tool: Antigravity
Asked for:
```text
Read AGENTS.md, `docs/api/02-campaigns.md`, and PA2/index.html.
Build Executive C3 (`/executive/campaign`) and C4 (`/executive/interview-setup`) in `client/src/` in Folder PA3 (do NOT edit `docs/api/` or `mock/`):
- Include Loading, Error + in-page Retry, Empty states, unique `<title>` & `<h1>`, and responsive layout (360/768/1280px).
- C3: campaign form with dynamic department/position rows (add/remove), `Save as Draft`, `Preview Campaign`, and `Publish Campaign`. Show visible `<label>`s, inline + API 400 per-field errors (reachable via Tab, including inside position rows), keep values on error, and block double submit.
- C4: assign interviewers to positions, manage slots, select rooms, and pick slot duration (`15`, `20`, or `30` min). Lock both screens as read-only if schedule is Confirmed.
```
Kept: `ExecutiveCampaignPage` (`/executive/campaign`, step C3) with dynamic position rows, `Save as Draft`, `Preview Campaign`, `Publish Campaign`, and inline/400 validation; `ExecutiveInterviewSetupPage` (`/executive/interview-setup`, step C4) with slot duration (`15`/`20`/`30`), room selection, interviewer position/slot checkboxes, and custom slot input; Loading/Error (with in-page Retry)/Empty states; read-only lock when schedule is Confirmed; and responsive CSS with `>=44px` tap targets and 0 `!important`.
Changed: Fixed three defects found during C3/C4 verification:
1. `client/src/pages/ExecutiveInterviewSetupPage.jsx`: Filtered `iv.positionIds` against `setup.positions` and `selectedRoomIds` against `setup.rooms` inside `setupToFormState` so removing a campaign position in C3 no longer leaves a hidden stale position ID that blocks saving C4.
2. `client/src/pages/ExecutiveInterviewSetupPage.jsx`: Handled `Enter` via `onKeyDown` on the custom slot input (`iv-${ivIdx}-custom-slot`) to add the custom slot instead of accidentally submitting the outer interview-setup form.
3. `client/src/pages/ExecutiveCampaignPage.jsx`: Compared `publishedAt` and `draftSavedAt` timestamps for the campaign summary stat card so published campaigns display `Published` instead of `Saved / Draft` when an older `draftSavedAt` exists.
Rejected: Rejected keeping unpruned stale `positionIds` in C4 form state after C3 edits, allowing `Enter` inside the custom-slot input to trigger full-form submission, and prioritizing an older `draftSavedAt` over `publishedAt` in the C3 status card.

### 2026-11-26 — Build Executive Application Review (Step C7 · Prompt 7)
Tool: Antigravity
Asked for:
```text
Read AGENTS.md, `docs/api/03-applications.md`, and PA2/application-review.html.
Build Step C7 (`/executive/applications`) in `client/src/` in Folder PA3 (do NOT edit `docs/api/` or `mock/`):
- Fetch `GET /api/applications` with Loading, Error + Retry, and Empty states (KPI counts computed from API, `0` when empty).
- Include debounced search (350ms + AbortController), filters, sort, pagination, and `Export CSV`.
- Show review drawer beside the list (both readable at 360/768/1280px) with CV, statement, internal note, and `Shortlist Candidate` / `Reject`. Decisions update only that application (A01 vs A02 stay independent) without reload and keep active filters when closing the drawer.
- Enable `Continue to Interview Scheduling` `<Link>` once >= 1 application is shortlisted.
```
Kept: `ExecutiveApplicationsPage` (`/executive/applications`, step C7) with API-computed KPI cards, 350ms debounced search with `AbortController`, position/status filters, sorting, pagination (`pageSize=5`), CSV export, side-by-side review drawer (PDF CV viewer/download, statement, internal note, independent `Shortlist Candidate`/`Reject` updates preserving active filters), `Close Applications` action, read-only schedule lock, and `Continue to Interview Scheduling` `<Link>` gated on `shortlisted >= 1`.
Changed: Fixed three defects found during C7 verification:
1. `client/src/pages/ExecutiveApplicationsPage.jsx`: Reset `detail` to `null` and `noteDraft` to `''` when switching `selectedId` so the drawer header no longer displays the previous applicant's name and contact details while loading or if fetching the newly selected application fails.
2. `client/src/styles/index.css`: Updated `.review-layout` base to `minmax(0, 1fr)`, added `min-width: 0` on `.review-layout > *`, and added `overflow-wrap: anywhere` on `.quote-box` to prevent overflow at `360px` (while keeping `.review-layout.drawer-open` scoped at `>= 1280px` so the list uses full width when the drawer is closed).
3. `client/src/pages/ExecutiveApplicationsPage.jsx`: Guarded `aria-describedby="scheduling-gate-hint"` on the disabled `Continue to Interview Scheduling` button so it only references `#scheduling-gate-hint` when that hint element is actually rendered (`!canSchedule && !isLoading && !loadError`).
Rejected: Rejected keeping stale `detail` visible in the drawer header during application switches, keeping an empty 40% right column at `1280px` when the drawer is closed, and pointing `aria-describedby` to an unmounted hint ID during loading/error states.

### 2026-11-26 — Build Executive Interview Scheduling & Confirmation (Steps C8–C9 · Prompt 8)
Tool: Antigravity
Asked for:
```text
Read AGENTS.md, `docs/api/04-scheduling.md`, and PA2/interview-scheduling.html.
Build Steps C8 & C9 (`/executive/scheduling`) in `client/src/` in Folder PA3 (do NOT edit `docs/api/` or `mock/`):
- Fetch `GET /api/schedule` with Loading, Error + Retry, Empty states, `.table-wrap` horizontal scroll wrapper, and API-computed summary counters.
- Parameter form + `Generate Draft`, displaying `Proposed`, `Unassigned` (with reason), and `Conflict` (naming real overlap).
- Support `Edit`/`Resolve`/`+ Assign Slot` modal, `Save Changes`, and `Export Timetable`.
- `Approve & Confirm Schedule` (C9): show summary; refuse confirmation if any row is `Unassigned` or `Conflict` (naming them); once confirmed, show `Confirmed` state and disable editing/saving/regeneration.
```
Kept: `ExecutiveSchedulingPage` (`/executive/scheduling`, steps C8–C9) with Loading/Error (with Retry)/Empty states, parameter form + `Generate Draft`, API-computed summary cards (`totalShortlisted`, `proposedCount`, `conflictCount`, `unassignedCount`), `Needs Attention` list naming conflicts/unassigned reasons, `.table-wrap` scrollable timetable, `Edit`/`Resolve`/`+ Assign Slot` drawer, `Save Changes`, `Export Timetable`, and `Approve & Confirm Schedule` modal locking the schedule to `Confirmed` read-only.
Changed: Fixed five defects caught during C8/C9 review:
1. `client/src/pages/ExecutiveSchedulingPage.jsx`: Added `GET /api/interview-setup` alongside `GET /api/schedule` on load because `GET /api/schedule` does not return `interviewers` or `rooms`, populating the drawer selects with selected rooms and position-eligible interviewers (fixing broken `Edit`/`Resolve`/`+ Assign Slot` dropdowns).
2. `client/src/styles/index.css`: Updated `.sched-layout` to `grid-template-columns: minmax(0, 1fr)` with `.sched-layout > * { min-width: 0; }` so `.table-wrap` scrolls horizontally without expanding the grid and causing page overflow at `360px`/`768px`.
3. `client/src/pages/ExecutiveSchedulingPage.jsx`: Handled `summary.totalShortlisted === 0` (`MOCK_MODE=empty` or before shortlisting) by disabling `Generate Draft` and displaying a clear empty-state message with a `<Link>` to `/executive/applications`.
4. `client/src/pages/ExecutiveSchedulingPage.jsx`: Added client-side validation (`validateGenerateParams`) before calling `POST /api/schedule/generate` and cleared field-level `genErrors` on input change.
5. `client/src/pages/ExecutiveSchedulingPage.jsx`: Handled `onCancel` on `<dialog>` so pressing `Esc` keeps `showConfirmDialog` state in sync, and added a `<Link to="/executive/applications">` inside the `409` error alert when applications still need closing or screening.
Rejected: Rejected reading non-existent `schedule.interviewers`/`schedule.rooms` fields from `/api/schedule`, letting `.data-table` stretch `.sched-layout` past `360px`, leaving `Generate Draft` enabled with `0` shortlisted applicants, skipping client-side validation on generate parameters, and letting native `<dialog>` `Esc` dismissal desync React state.



### 2026-11-29 — Build Public Campaign Landing Page (Step C1)
Tool: ChatGPT
Asked for: Implement the approved C1 public campaign layout using the three supplied ClubFlow UI screenshots as visual references, while preserving the existing design system and API contract.
Kept: Existing public route `/`, `GET /api/campaign/public`, shared `apiClient`, `ApiError`, `LoadingState`, `ErrorState`, and `EmptyState`; no changes to `docs/api/` or `mock/`.
Changed: Added `client/src/pages/PublicCampaignPage.jsx` with public navigation, campaign hero/status, recruitment timeline, API-derived department/position/quota summaries, department-grouped position cards with requirements, application instructions, and Apply navigation to `/apply`, allowing the existing `ProtectedRoute` to prompt sign-in and return Applicants to the requested route. Added C1-specific responsive styles to `client/src/styles/index.css`, routed `/` to the new page in `client/src/App.jsx`, and updated `FRONTEND.md` to mark C1 implemented. The page handles loading, retryable API/network errors, `CAMPAIGN_NOT_PUBLISHED` (404), and empty positions.
Rejected: Rejected reusing the Executive `Layout`/sidebar for the public page because C1 is visitor-facing; rejected hardcoded campaign and position content in favor of the public campaign API response.
Verification: Confirmed `GET /api/campaign/public` returns `200` with 4 positions in `MOCK_MODE=normal`, `200` with an empty positions array in `MOCK_MODE=empty`, and the contract-shaped `500` error in `MOCK_MODE=error`. Production build could not be run in this environment because `npm ci` timed out and Vite dependencies were not installed; run `cd client && npm ci && npm run build` locally. The unpublished-campaign `404` branch is implemented from the documented contract but was not manually exercised.


### 2026-11-29 — Build Applicant Application Form (Step C5)
Tool: ChatGPT
Asked for: Continue the ClubFlow Phase 2 applicant workflow by implementing C5 at `/apply`.
Kept: Contract-first behavior from `docs/api/03-applications.md`; applicant-only protected route; shared `Layout`, API client, AuthContext, and PA#2 design tokens; relative API paths; no changes to `docs/api/` or `mock/`.
Changed: Added `client/src/pages/ApplyPage.jsx` with API-loaded campaign positions and public interview slots, student information fields, position summary, PDF type/size/header validation, 300-word motivation limit, selectable availability slots, inline field errors, API 400 mapping, duplicate-application lookup through `GET /api/applications/mine`, campaign-closed handling, submission loading guard, and success state. Connected `/apply` to `ApplyPage`, added responsive C5 styles, and updated `FRONTEND.md`.
Rejected: Rejected calling `GET /api/interview-setup` from the Applicant screen because the documented endpoint is Executive-only; C5 uses the public campaign response's `availableTimeSlots` instead.
Verification: Confirmed `GET /api/campaign/public`, successful multipart submission (`201`), and duplicate submission (`409 DUPLICATE_APPLICATION`) against the mock server; confirmed `MOCK_MODE=empty` returns zero positions/slots and `MOCK_MODE=error` returns `500`. `npm ci` timed out in the sandbox, so the Vite production build could not be regenerated here.

### 2026-11-30 — C5 campaign-closed response regression check
Tool: ChatGPT (guidance); browser DevTools Network panel (manual verification by the team).
Asked for: Verify that the C5 form handles the `409 CAMPAIGN_CLOSED` response after the campaign is closed, and record the result in the project documentation.
Verification: Submitted an application while the campaign was closed and inspected the application POST request in DevTools → Network → Fetch/XHR. The request returned HTTP `409`; the page displayed the campaign-closed submission error: “This recruitment campaign has closed and is no longer accepting applications.” This confirms the expected HTTP status and visible error handling. The user-entered field values remaining in the form after the response have not yet been explicitly confirmed, so that part of the regression check remains open.


## C6 — Applicant application tracking

Tool: ChatGPT
Asked for: Implement the Applicant's application-tracking experience for C6, including an overview of the signed-in applicant's applications and a detail page for each application. Use the existing API contract and shared frontend infrastructure; preserve applicant-only access and do not expose Executive screening notes.
Kept: Existing API endpoints, authenticated API client, Applicant route protection, shared layout and design tokens. No changes to `docs/api/` or `mock/`.
Changed: Added `ApplicantApplicationsPage` at `/applications`, loading only the signed-in applicant’s records from `GET /api/applications/mine`. Added `ApplicantApplicationDetailPage` at `/applications/:id`, loading an owned application from `GET /api/applications/:id`. Added progress, screening status, interview summary, final result, applicant details, motivation statement, submitted CV and selected availability display. CV viewing uses the authenticated `GET /api/applications/:id/cv` request and a temporary browser object URL. Added loading, retryable error, empty and responsive states, and connected the routes in the application.
Rejected / constraints: Did not expose internal screening notes or allow an applicant to access another applicant's records; ownership remains enforced by the API. Did not change the API contract or mock server.


## C10 — Interviewer Workspace implementation

Tool: ChatGPT
Asked for: Implement the C10 Interviewer workspace at `/interviewer/interviews` using the existing API contract. Show only the signed-in interviewer's confirmed interview assignments, provide access to the assigned applicants' CVs, and allow the interviewer to submit one assessment for each assigned interview.
Kept: Existing API specifications, authenticated API client, role-protected routing, shared layout and design tokens. No changes to `docs/api/` or `mock/`.
Changed: Added `client/src/pages/InterviewerInterviewsPage.jsx` and connected it to `/interviewer/interviews` for the Interviewer role. Loads only the signed-in interviewer's confirmed assignments from `GET /api/interviews/mine`; includes loading, retryable error, unconfirmed-schedule, and no-assignment states. Provides CV access through the assigned interview's `cvUrl` using the authenticated API client and blob response. Adds a single assessment form per interview with the contract's recommendation values, integer score from 1–10, and required feedback (maximum 1000 characters). Submits to `POST /api/interviews/:id/assessment`; successful submissions become read-only in the UI.
Rejected / constraints: Did not provide access to unassigned applicants or interviews, and did not expose Executive-only information. The server remains responsible for enforcing the assigned-interviewer access boundary. Did not modify API specifications or mock server behavior.


## C11 — Final Results

Tool: ChatGPT
Asked for: Implement the Executive final-results workspace for C11 using the existing API contract. Allow the Executive to review eligible applications and interviewer assessments, record an independent Pass/Fail decision with an optional note for each application, and publish the results to applicants.
Kept: The `docs/api/` contract and mock server unchanged. Reused the existing authenticated API client, Executive route guard, application shell, design tokens, and C6 applicant result/notification views.
Changed: Added `client/src/pages/ExecutiveResultsPage.jsx`; connected `/executive/results` in `client/src/App.jsx`; added responsive C11 styles in `client/src/styles/index.css`; updated `FRONTEND.md`. The page loads the eligible roster and interviewer assessments, records an independent Pass/Fail decision and optional decision note per application, displays summary counts, blocks publication while decisions are pending, and publishes through the API. It shows a message before C9 schedule confirmation and makes decisions read-only after publication.
Rejected / constraints: Did not expose C10 internal screening notes, alter the API contract, modify mock data/server behavior, or treat an interviewer recommendation as the Executive's final decision. Each application is decided independently, including when one student applied for multiple positions.

Checks: Source-level review against `docs/api/05-interviews-and-results.md`; production build and browser interaction checks remain to be run in the user's environment if dependencies are unavailable here.

---

## PA#4

### 2026-12-03 — Initialize Express server architecture, PostgreSQL schema, and idempotent seed (`d706d90`)
Tool: Antigravity
Asked for: Scaffold the `server/` Express + PostgreSQL architecture (`express`, `pg`, `bcryptjs`, `jsonwebtoken`, `multer`, `zod`, `dotenv`, `supertest`), `server/.env.example`, `server/src/db/schema.sql`, idempotent `server/src/db/seed.js` (with `exec`, `studentA`, `studentB`, `int-content`, `int-comms` and `A01`–`A08` including `A01`'s seeded `internal_note`), core middleware (`auth.js`, `validate.js`, `errorHandler.js`), upload helper (`upload.js`), `501` route stubs, and smoke tests (`server/test/00-smoke.test.js`).
Kept: Modular `server/src/` layout (`config/`, `db/`, `middleware/`, `routes/`, `services/`, `utils/`), fail-fast startup validation in `env.js` for `DATABASE_URL` and `JWT_SECRET`, `bcryptjs` password hashing, `multer.memoryStorage()` + `%PDF-` magic-byte validation, restrictive CORS (no wildcard `*` or reflected `Origin`), and idempotent `seed.js`.
Changed: Verified `npm run seed` twice consecutively on PostgreSQL 17 and confirmed `00-smoke.test.js` passes (`3/3`). (`server/package.json` initially used `node --test "test/**/*.test.js"` without `--test-concurrency=1`, which later caused cross-file DB races when `03-applications.test.js` was added and was fixed in `d243051`.)
Rejected: Rejected packages requiring native compilation or install scripts (`bcrypt`, `sharp`, `better-sqlite3`) so `npm ci --ignore-scripts` runs offline; rejected committing `server/.env` or `server/uploads/` (excluded in `.gitignore`).

### 2026-12-03 — Update `AGENTS.md` for PA#4 and initialize PA#4 `brief.md` (Prompt 1 · `a81b641`)
Tool: Antigravity
Asked for: Update `AGENTS.md` with the PA#4 server stack, `npm ci --ignore-scripts` restriction, and Server Never List (no `.env` commits, no open `cors()`, no SQL string concatenation, never edit/weaken `server/test/`), and initialize `brief.md` for PA#4 with Prompt 1 (preserving PA#3's `brief.md` in Git history).
Kept: Full PA#4 server stack specification, 8-rule Server & Security Never List, QA verification checklist (idempotent seed, `git diff -- server/test`, git history secret scan), and fresh PA#4 `brief.md`.
Changed: Nothing went wrong; reviewed `AGENTS.md` against `PA4-rubric-express-back-end.pdf` Criteria 8–10 and verified `git diff -- server/test` was empty.
Rejected: Rejected removing shared PA#3 frontend constraints from `AGENTS.md`, keeping both Server and Frontend Never Lists intact for end-to-end integration.

### 2026-12-03 — Update API contract docs for PA#4 and `studentB` (Prompt 2 · `6ed3d49`)
Tool: Antigravity
Asked for: Add `studentB` (`studentb@clubflow.test`, owns `A03`) to `docs/api/README.md`, audit all examples in `docs/api/01-auth.md`, `02-campaigns.md`, and `03-applications.md` against `server/src/db/seed.js` and `contract-check.mjs`, update token description from PA#3 mock tokens to signed JWT (`<= 24h`), and log every change in `## Changes`.
Kept: Existing `/api` routes, standard `{ error: { code, message, fields } }` envelope, `{{token:<name>}}` syntax, and top-to-bottom standalone run order on a fresh seed.
Changed: Auditing `docs/api/03-applications.md` against `server/src/middleware/errorHandler.js` and `server/src/utils/upload.js` caught a PA#3 contract mismatch: one `POST /api/applications` error example combined both a >300-word `motivationStatement` and an oversize `6 MB` CV (`{{file:oversize-cv.pdf:6MB}}`) expecting `400 Bad Request` with both field errors, whereas Multer's in-memory `LIMIT_FILE_SIZE` (`5 MB`) rejects the upload with `413 Payload Too Large` (reporting only `fields.cv`) before the route handler validates `motivationStatement`. Split this into two separate examples (`400 Bad Request` with a 200 KB PDF for >300 words, and `413 Payload Too Large` for the 6 MB PDF), documented `413` in `docs/api/README.md`, updated the new application ID in `POST /api/applications` from `"…"` to `"A09"` to align with `PATCH /api/applications/A09/decision`, clarified identical `401 INVALID_CREDENTIALS` messaging in `01-auth.md`, and recorded all updates under `## Changes` before writing tests or server code. Verified `git diff -- server/test` was empty.
Rejected: Rejected buffering >5 MB uploads past Multer's limit just to merge `413` and `400` field errors into one response.

### 2026-12-03 — Write failing tests for Auth, JWT, S1, and S2 (Prompt 3 · `59eb533`)
Tool: Antigravity
Asked for: Create `server/test/01-auth.test.js` (TDD red phase, without modifying `server/src/` or `00-smoke.test.js`) covering `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `HS256` JWT expiry (`<= 24h`), identical `401` on unknown email/wrong password, ignoring client-supplied `role`, invalid/expired/wrong-secret/`alg:none`/tampered tokens, `S1` login injection payloads, and `S2` startup fail-fast when `JWT_SECRET` is empty.
Kept: 9 tests in `server/test/01-auth.test.js` using `node:test`, `supertest`, `jsonwebtoken`, `spawnSync`, and `helpers.js`.
Changed: Nothing went wrong; ran `npm test` in `server/` and confirmed all 9 new `01-auth.test.js` tests failed for the expected reason (`501 NOT_IMPLEMENTED`) while `00-smoke.test.js` stayed green (`3/3`), and verified `server/src/` was untouched.
Rejected: Rejected writing `401`-only tests without a paired valid `200` login check that could falsely pass before implementation.

### 2026-12-03 — Implement Authentication service and routes (Prompt 4 · `536ac61`)
Tool: Antigravity
Asked for: Implement `server/src/services/auth.service.js` and `server/src/routes/auth.routes.js` using parameterized `pg` queries, `bcryptjs.compare`, `signAuthToken`, `requireAuth`, and `zod` `validateBody` to pass `server/test/01-auth.test.js` without editing `server/test/`.
Kept: Parameterized `findUserByEmail`/`findUserById`, normalized 5-field public user shape (`id`, `name`, `email`, `role`, `studentId` — never returning `password_hash`), unified `401 INVALID_CREDENTIALS` error for unknown email and wrong password, and `zod` schema rejecting blank/non-string payloads (including `{"$ne": null}`) while ignoring extra fields such as `role`.
Changed: Nothing went wrong; ran `git diff -- server/test` (confirmed empty — 0 changes) and `npm test` in `server/` (`12/12` passing across `00-smoke.test.js` and `01-auth.test.js`).
Rejected: Rejected returning different error messages for unknown email vs. wrong password or reading `role` from `req.body`.

### 2026-12-03 — Write failing tests for Campaigns, Interview Setup, and R1 (Prompt 5 · `198cbf4`)
Tool: Antigravity
Asked for: Create `server/test/02-campaigns.test.js` (TDD red phase, without touching `server/src/` or existing tests) covering `GET /api/campaign/public`, `GET /api/campaign`, `PUT /api/campaign/draft`, `POST /api/campaign/publish` (`R1`), `APP_TODAY` `applicationsOpen` evaluation, `POST /api/campaign/close`, unknown/sensitive field rejection/stripping, and `GET/PUT /api/interview-setup`.
Kept: 16 tests in `server/test/02-campaigns.test.js`, pairing every `400`/`403`/`404`/`409` assertion with a valid `200` control request so no test falsely passes against `501` stubs.
Changed: Nothing went wrong; ran `npm test` and verified all 16 new tests in `02-campaigns.test.js` failed on `501 NOT_IMPLEMENTED` while `00`–`01` remained green (`12/12`).
Rejected: Rejected standalone `403` tests that could pass early via existing `requireRole('executive')` middleware on unimplemented routes.

### 2026-12-03 — Implement Campaigns and Interview Setup service and routes (Prompt 6 · `d0c00d7`)
Tool: Antigravity
Asked for: Implement all 7 campaign and interview-setup endpoints in `server/src/services/campaigns.service.js` and `server/src/routes/campaigns.routes.js` enforcing Rule `R1`, `withTransaction`, `isScheduleConfirmed()` (`409 SCHEDULE_CONFIRMED`), `APP_TODAY` window check, and parameterized queries, without modifying `server/test/`.
Kept: `zod` schemas producing per-field `400 VALIDATION_ERROR` keys (`description`, `closingDate`, `interviewDate`, `positions[0].quota`, `slotDurationMinutes`, `selectedRoomIds`), `syncPositions` upsert + safe delete (protecting `applications.position_id` foreign keys), dynamic `09:00`–`12:00` slot generation for `15`/`20`/`30`-minute durations, and stripping of unknown/sensitive fields (`status`, `isReadOnly`).
Changed: Nothing went wrong; ran `git diff -- server/test` (confirmed empty) and `npm test` in `server/` (`28/28` passing across `00`–`02`).
Rejected: Rejected deleting and re-inserting all `positions` rows on draft/publish saves, which would violate foreign-key constraints from existing `applications`.

### 2026-12-03 — Write failing tests for Applications, R2, and S5 (Prompt 7 · `edd094d`)
Tool: Antigravity
Asked for: Create `server/test/03-applications.test.js` (TDD red phase, without modifying `server/src/` or earlier tests) covering read/export (`GET /mine`, `GET /`, `GET /export`, `GET /:id`, `GET /:id/cv`), Rule `R2` (`POST /api/applications` >300 words, invalid club slot, closed campaign — verifying zero DB rows and zero files written to `UPLOAD_DIR`), and Security `S5` (`5 MB + 1 byte` PDF, HTML disguised as `cv.pdf`, and valid PDF named `../../index.js`).
Kept: 9 tests in `server/test/03-applications.test.js` with `UPLOAD_DIR` snapshot assertions and DB count checks ensuring rejected uploads store nothing.
Changed: Nothing went wrong; ran `npm test` and verified all 9 new tests failed on `501 NOT_IMPLEMENTED` while `00`–`02` stayed green (`28/28`).
Rejected: Rejected testing `R2`/`S5` upload rejection without verifying the actual `UPLOAD_DIR` file listing before and after each rejected request.

### 2026-12-03 — Implement Applications endpoints, R2 validation, and S5 upload handling (Prompt 8 · `d243051`)
Tool: Antigravity
Asked for: Implement the 6 read/export/submit application endpoints in `server/src/services/applications.service.js` and `server/src/routes/applications.routes.js` wired to `server/src/utils/upload.js`, enforcing `R2`, `S5`, ownership/role checks, and `internalNote` stripping for non-executives while keeping `PATCH /:id/note` and `PATCH /:id/decision` as `501` stubs, without editing `server/test/`.
Kept: Static `/mine` and `/export` routes registered before `/:id`, in-memory `cvUploadMiddleware` + `validateUploadedPdf` (`%PDF-` magic bytes & `<= 5 MB`) before `saveValidatedPdf` writes a UUID filename into `UPLOAD_DIR`, parameterized SQL filters + `ALLOWED_APPLICATION_SORT_COLUMNS` allowlist, and sequential `A09`+ ID assignment.
Changed: **Real defect caught during `npm test`:** After implementing `03-applications.test.js`, running `npm test` across all four suites (`00`–`03`) triggered concurrent `resetAndSeed()` / `resetEmpty()` calls against the shared PostgreSQL database because `node --test` ran test files in parallel by default, causing cross-suite truncate/seed race failures in `02-campaigns.test.js` and `03-applications.test.js`. Fixed in `server/package.json` (`d243051`) by adding `--test-concurrency=1` (`"test": "node --test --test-concurrency=1 \"test/**/*.test.js\""`). Ran `git diff -- server/test` (confirmed empty — 0 lines changed) and `npm test` (`37/37` passing).
Rejected: Rejected weakening tests or skipping database resets between suites to hide the concurrency race; rejected writing uploaded files to disk before `R2` and `R3` validation succeeded.

### 2026-12-03 — Add failing tests for R3, R4, and S1 search/sort filtering (Prompt 9 · `40b978f`)
Tool: Antigravity
Asked for: Append 3 new test groups (`R3` duplicate-position rejection & multi-position independence, `R4` independent `PATCH /:id/decision` and `PATCH /:id/note` without `internalNote` leakage, and `S1` SQL/NoSQL injection payloads including query-object syntax `[$ne]=null` on `GET /api/applications` and `/export`) to `server/test/03-applications.test.js`, keeping 100% of existing Commit 7 tests intact and not editing `server/src/`.
Kept: 4 new tests appended cleanly (+366 lines, 0 existing lines modified or removed) in `server/test/03-applications.test.js`.
Changed: **Real defect caught by the new `S1` test (`03-applications.test.js`, `"safely handles SQL and NoSQL-style injection payloads on GET /api/applications and /export without 500 or filter bypass, leaving data and login intact"`):** Running `npm test` after adding these tests failed not only on the expected `501 NOT_IMPLEMENTED` stubs for `R4` (`PATCH /:id/decision`, `PATCH /:id/note`), but also caught an **unexpected `S1` filter-bypass bug** in the already-implemented `GET /api/applications` and `GET /api/applications/export` (`d243051`). Express parsed `?search[$ne]=null`, `?positionId[$ne]=null`, and `?status[$ne]=null` as objects (`{ $ne: 'null' }`), and `normalizeStringParam()` coerced non-strings to `''`, silently dropping the filter and returning all 8 seeded rows (`200`) instead of `0` rows or `400 VALIDATION_ERROR`. Committed the failing tests first (`40b978f`) before fixing in Prompt 10.
Rejected: Rejected loosening the `[$ne]=null` filter-bypass assertion in `server/test/03-applications.test.js` to accept ignored non-string query objects.

### 2026-12-04 — Implement R3, R4 (`PATCH /:id/note`, `PATCH /:id/decision`) and harden S1 filtering (Prompt 10 · `522af00`)
Tool: Antigravity
Asked for: Implement `PATCH /api/applications/:id/note` and `PATCH /api/applications/:id/decision` (with `isScheduleConfirmed()` `409` guard, `zod` validation, single-row updates, and recalculated `statistics`), verify `R3` duplicate-position checks, and fix the `S1` non-string query-parameter filter bypass in `server/src/services/applications.service.js` and `server/src/routes/applications.routes.js` without modifying `server/test/`.
Kept: `updateNoteSchema` (`string`, 0–1000 chars), `updateDecisionSchema` (`shortlisted` | `rejected`), transactional `updateApplicationNote` and `updateApplicationDecision` scoped strictly to `WHERE id = $2`, and `ALLOWED_APPLICATION_SORT_COLUMNS` / `ALLOWED_SORT_ORDERS` allowlists.
Changed: Fixed the `S1` query-object filter-bypass defect caught by `03-applications.test.js` (`40b978f`): added `assertValidQueryParamTypes()` in `server/src/services/applications.service.js` (`522af00`) invoked by `buildFilterQueryParts`, `listApplicationsForExecutive`, and `exportApplicationsCsv` so any non-string query param (`search`, `positionId`, `status`, `sortBy`, `sortOrder`, `page`, `pageSize`)—including `[$ne]=null` objects—is rejected with `400 VALIDATION_ERROR` and per-field errors instead of silently coerced to `''`. Verified `git diff -- server/test` was empty (0 changes) and `npm test` in `server/` passed 100% (`41/41`).
Rejected: Rejected silently coercing non-string query objects to empty strings or interpolating any query parameter into SQL.

### 2026-12-04 — Update `04-scheduling.md` and `05-interviews-and-results.md` for standalone fresh-seed execution (`3269ddb`, `b08fe23`)
Tool: ChatGPT / Codex
Asked for: Update `docs/api/04-scheduling.md` and `docs/api/05-interviews-and-results.md` with fresh-seed preparation requests (closing campaign, reviewing `A01`, `A02`, `A07`, generating and confirming the schedule) and log changes in `## Changes` before writing scheduling/interview tests.
Kept: Standalone fresh-seed setup sequences at the top of both contract files and dated `## Changes` entries committed before implementation.
Changed: Later `contract-check.mjs` audit during Step 2.5 caught missing `, …` wildcards on several fresh-seed prep response objects, a trailing comma in `05-interviews-and-results.md` (`GET /api/applications/mine`), and an outdated PA#3 mock-style conflict expectation on fresh-seed `POST /api/schedule/generate`; these were fixed in the follow-up contract-alignment commit with dated `2026-12-07` `## Changes` lines.
Rejected: Rejected running `04` or `05` contract examples assuming prior state from `03-applications.md`.

### 2026-12-04 — Write failing tests and implement Scheduling R5 (`6256f3a`, `65c5428`)
Tool: ChatGPT / Codex
Asked for: Write failing TDD tests in `server/test/04-scheduling.test.js` covering `GET /api/schedule`, `POST /api/schedule/generate` (`R5`), `PUT /api/schedule`, and `GET /api/schedule/export` (`6256f3a`), then implement `server/src/utils/scheduleEngine.js`, `server/src/services/scheduling.service.js`, and `server/src/routes/scheduling.routes.js` (`65c5428`) without modifying `server/test/`.
Kept: Pure time-slot overlap helper (`scheduleEngine.js`), transactional `generateSchedule` assigning only `shortlisted` applications to eligible interviewers, matching slots, and free rooms without overlapping any student, and marking unplaceable rows `unassigned` with a reason.
Changed: Verified `git diff -- server/test` was empty after `65c5428` and `npm test` passed. (Later Step 2.5 `contract-check.mjs` verification caught that `getSchedule()` left `summary` counts at `0`, omitted `studentId`/`positionTitle`, used random UUIDs instead of `sch-<applicationId>`, and returned JSON instead of `text/csv; charset=utf-8` on `/api/schedule/export`; all fixed in Step 2.5 without touching `server/test/`.)
Rejected: Rejected rejecting unplaceable shortlisted applications instead of marking them `unassigned`.

### 2026-12-06 — Write failing tests and implement R6 overlap recheck and R7 confirm lock (`36a0fee`, `4ff0add`)
Tool: ChatGPT / Codex
Asked for: Append failing TDD tests for `R6` (`PATCH /api/schedule/assignments/:id` overlap recheck on `A01` and `A02` at `09:00-09:20`) and `R7` (`POST /api/schedule/confirm` refusals and post-confirm read-only lock) to `server/test/04-scheduling.test.js` (`36a0fee`), then implement `updateAssignment` and `confirmSchedule` (`4ff0add`).
Kept: Transactional assignment update rechecking applicant, interviewer, and room overlaps across all assignments, and confirmation preconditions (`CAMPAIGN_NOT_CLOSED`, `PENDING_SCREENING`, `SCHEDULE_INCOMPLETE`, `SCHEDULE_CONFIRMED`).
Changed: **Real defect caught by `04-scheduling.test.js` (`36a0fee`):** The committed `R7` tests asserted `response.body.code` and `response.body.message` at the top level instead of `response.body.error.code`. Because Rubric Criterion 7 forbids editing or weakening committed test files in `server/test/`, `errorHandler.js` was updated in `4ff0add` to expose top-level `code`, `message`, and `fields` alongside `error: { code, message, fields }` so the original tests stayed 100% unmodified (`git diff -- server/test` empty). Trade-off documented honestly in `BACKEND.md` (`Not done`) and `SELF_ASSESSMENT_REPORT.md` because `contract-check.mjs` reports those 3 extra keys on error examples.
Rejected: Rejected editing or weakening `server/test/04-scheduling.test.js` to make tests pass.

### 2026-12-06 — Write failing tests and implement Interviews, Assessments, Results, and Notifications R8 (`b0cc72f`, `6efbec0`)
Tool: ChatGPT / Codex
Asked for: Create `server/test/05-interviews.test.js` (`b0cc72f`) with failing tests for `C10` (`GET /api/interviews/mine`), `R8` (`POST /api/interviews/:id/assessment` assigned-only, once, post-confirm), `C11` (`GET /api/results`, `PATCH /api/results/:applicationId`, `POST /api/results/publish`), and notifications (`GET /api/notifications`, `PATCH /api/notifications/:id/read`), then implement `server/src/services/interviews.service.js` and `server/src/routes/interviews.routes.js` (`6efbec0`).
Kept: Role-scoped interview listing, `UNIQUE` assessment constraint (`409 ASSESSMENT_ALREADY_SUBMITTED`), independent per-application `Pass`/`Fail` updates, transactional `publishResults` generating `notif-<applicationId>` records, and owner-checked notification reads.
Changed: Verified `git diff -- server/test` was empty and `npm test` passed. (Later Step 2.5 `contract-check.mjs` and UI audit caught that `getMyInterviews()` returned `cvUrl: null` instead of `/api/applications/:id/cv`, `markNotificationRead()` omitted `result`, and `publishResults` returned `fields.pending` as an array instead of a string; all fixed in Step 2.5 while keeping `server/test/` untouched.)
Rejected: Rejected allowing assessment submission before schedule confirmation or allowing duplicate assessments.

### 2026-12-06 — Add comprehensive Security S4 ownership matrix and `internalNote` leak tests (`990b554`)
Tool: ChatGPT / Codex
Asked for: Create `server/test/06-security-s4.test.js` testing the complete `S4` matrix from the rubric (`studentB` denied `A01`, CV, and `GET /api/applications`; unauthenticated CV `401`; `int-comms` denied `A01`, CV, and `sch-A01` assessment while passing positive control on its own interview; `studentA` denied screening/scheduling/results; and scanning all accessible `GET` responses for `studentA`, `int-content`, and `int-comms` before C9, after C9, and after assessment submission for `SEED_A01_INTERNAL_NOTE`).
Kept: All 5 `S4` tests with positive control assertions so none could pass by accident on missing routes.
Changed: Ran full `npm test` (`70/70` passing across `00`–`06`), confirming existing ownership guards and `internalNote` stripping enforced every `S4` case with 0 leaks.
Rejected: Rejected `403`/`404`-only tests without paired positive `200`/`201` controls.

### 2026-12-07 — Step 2.5: Server/contract integration fixes, React client 401/CV/reason integration, and rebuild `client/dist/`
Tool: Antigravity
Asked for: Complete PA#4 from Step 2.5 onward: verify server tests and `contract-check.mjs` across all `docs/api/` files, fix frontend integration (`401` session expiry redirect with message on `JWT_SECRET` rotation, authorized PDF CV viewing for all roles, displaying server reasons for `Unassigned`/`Conflict`/refused `Approve & Confirm`, persistence across restart), rebuild `client/dist/`, and complete Step 2.6–2.7 documentation and clean-copy verification.
Kept: Zero edits to `server/test/` (`git diff -- server/test` verified empty), `70/70` automated tests passing, Vite proxy configuration in `client/vite.config.js`, and existing PA#3 design system/accessibility standards.
Changed: **Real defects caught by running `contract-check.mjs` and reviewing `client/` against `server/`:**
1. `server/src/services/interviews.service.js`: `getMyInterviews()` returned `cvUrl: null`, breaking Interviewer C10 CV viewing in `InterviewerInterviewsPage.jsx`; fixed to `/api/applications/${row.applicationId}/cv`. Also fixed `markNotificationRead()` missing `result` (`05-interviews-and-results.md:968` FAIL), `publishResults()` `fields.pending` returning an array instead of a string (`05-interviews-and-results.md:671` FAIL), and deterministic `asm-<applicationId>` IDs.
2. `server/src/services/scheduling.service.js` & `server/src/routes/scheduling.routes.js`: `contract-check.mjs` on `04-scheduling.md` (`3/14` pass before fix → `12/15` pass after fix) and `05-interviews-and-results.md` (`10/30` → `22/28`) caught hardcoded zero `summary` counts, missing `studentId`/`positionTitle` on assignments, empty `conflicts: []`, random UUID assignment IDs instead of `sch-<applicationId>`, `GET /api/schedule/export` returning JSON instead of `text/csv; charset=utf-8`, missing `409 SCHEDULE_CONFIRMED` guard on `PUT /api/schedule`, missing per-field `400 VALIDATION_ERROR` `fields`, and missing `campaign` object on `POST /api/schedule/confirm`. Fixed all of them while keeping `git diff -- server/test` empty and all `70/70` tests green.
3. `docs/api/04-scheduling.md` & `docs/api/05-interviews-and-results.md`: Fixed invalid trailing comma JSON syntax error (`05-interviews-and-results.md:908`), added missing `, …` wildcards on fresh-seed setup examples, and aligned the R5 generate → R6 conflict edit (`sch-A01` to `09:00-09:20`) → `409` confirm refusal → resolve sequence, logging dated `2026-12-07` entries in `## Changes`.
4. `client/src/api/client.js`, `AuthContext.jsx`, `ProtectedRoute.jsx`, `LoginPage.jsx`: Previously, a `401` on reload silently redirected to `/login` with no notice, and an in-page `401` after `JWT_SECRET` rotation did not clear the token or redirect. Added a global `setUnauthorizedHandler` in `api/client.js` wired to `AuthContext` to clear `localStorage` + React state and display a `Session expired` alert on `/login`, and added `studentB` to the Login quick-fill accounts.
5. `client/src/pages/ApplicantApplicationsPage.jsx`, `InterviewerInterviewsPage.jsx`, `ExecutiveSchedulingPage.jsx`: Added inline PDF Blob preview/download fallbacks alongside authenticated `fetch` + `Blob` CV viewing, surfaced server `reason` directly in scheduling table rows and edit drawers, and enabled clicking `Confirm Schedule` to display the server's exact `409` `error.message` and `error.fields`.
6. Rebuilt `client/dist/` (`vite build` succeeded cleanly) and verified via live test script: Vite preview serves `client/dist/` (`HTTP 200`), proxies `/api/campaign/public` to Express, persists mutations across Express restarts without re-seeding, and returns `401` when Express restarts with a rotated `JWT_SECRET`.
Rejected: Rejected reverting `errorHandler.js` in a way that would break the originally committed `04-scheduling.test.js` (`36a0fee`) and `05-interviews.test.js` (`b0cc72f`) or editing any file in `server/test/`.

### 2026-12-07 — Step 2.6: Author `BACKEND.md`, update `AI-LOG.md` & `brief.md`, and write `SELF_ASSESSMENT_REPORT.md`
Tool: Antigravity
Asked for: Write `PA4/BACKEND.md` (all 9 required English sections including `R1–R8` and `S1–S5` checks and `A01` `internalNote` text), update `AI-LOG.md` and `brief.md` for Phase 2, and write an honest, evidence-backed `PA4/SELF_ASSESSMENT_REPORT.md` for PA#4.
Kept: All 9 `BACKEND.md` sections, exact test names and commit hashes verified from `git log` and `server/test/*.test.js`, and calibrated honest self-assessment scoring.
Changed: Verified all file paths, environment variables in `server/.env.example`, demo accounts in `server/src/db/seed.js`, and git history secret scan (`git log --all --full-history -- "*env*"`) before finalizing documentation.
Rejected: Rejected claiming full `15/15` on Criterion 1 without honestly accounting for the `errorHandler.js` top-level `code`/`message`/`fields` compatibility keys flagged by `contract-check.mjs`.