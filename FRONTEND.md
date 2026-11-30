# ClubFlow — Frontend Documentation (PA#3)

> **Scope note:** This document covers the frontend implementation completed by both team members for PA#3, including the Public, Authentication, Executive, Applicant, and Interviewer interfaces. All steps from C1 to C11 have been implemented.
---

## 1. Team

| Name | Student ID |
|---|---|
| Thôi Đặng Trường Thọ | `23127487` |
| Nguyễn Thành Tuân | `24127579` |

---

## 2. How to run it

1. **Start the mock API server** from the repository root (uses only Node.js built-in modules, no `npm install` needed; listens on `PORT`, default `3001`, and supports `MOCK_MODE=normal|slow|error|empty`):

   ```sh
   node mock/server.mjs
   ```

2. **Install dependencies and start the Vite dev server** in `client/`:

   ```sh
   cd client
   npm ci
   npm run dev
   ```

3. **Build and preview the production bundle** in `client/` (both `server.proxy` and `preview.proxy` in `client/vite.config.js` forward `/api` to `http://localhost:3001`):

   ```sh
   npm run build
   npx vite preview
   ```

---

## 3. Demo accounts

| Name in examples | Role | E-mail | Password |
|---|---|---|---|
| `exec` | Executive | `exec@clubflow.test` | `exec-demo` |
| `studentA` | Applicant | `studenta@clubflow.test` | `studenta-demo` |
| `int-content` | Interviewer | `int-content@clubflow.test` | `int-content-demo` |
| `int-comms` | Interviewer | `int-comms@clubflow.test` | `int-comms-demo` |

> **Notes:**
> - `studentA` starts with two applications in the mock seed data: `A01` (Content) and `A02` (Communications).
> - `int-content` is the Interviewer for Content, and `int-comms` is the Interviewer for Communications.

---

## 4. Routes

All routes use `BrowserRouter` (clean paths without `#`). Any unknown path renders a dedicated Not Found screen.

| Path | Role | Steps (C1–C11) | Endpoints called | Notes |
|---|---|---|---|---|
| `/login` | Public (all roles) | C2 | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` | Member 1: Sign-in with demo account, redirect to role home or original protected route, and sign-out support. |
| `/executive/campaign` | Executive | C3 | `GET /api/campaign`, `PUT /api/campaign/draft`, `POST /api/campaign/publish` | Member 1: Campaign details, timeline, instructions, departments/positions (add/remove rows), Save as Draft, Preview Campaign, and Publish Campaign. |
| `/executive/interview-setup` | Executive | C4 | `GET /api/interview-setup`, `PUT /api/interview-setup` | Member 1: Assign interviewers to positions, configure available slots, choose rooms, and set campaign slot duration (`15`, `20`, or `30` minutes). |
| `/executive/applications` | Executive | C7 | `GET /api/campaign`, `GET /api/applications`, `GET /api/applications/export`, `GET /api/applications/:id`, `GET /api/applications/:id/cv`, `PATCH /api/applications/:id/note`, `PATCH /api/applications/:id/decision`, `POST /api/campaign/close` | Member 1: API-driven statistics, search, filter, sort, pagination, CSV export, side-by-side CV/statement drawer, internal note, Shortlist/Reject, and link to scheduling. |
| `/executive/scheduling` | Executive | C8, C9 | `GET /api/schedule`, `GET /api/interview-setup`, `POST /api/schedule/generate`, `PATCH /api/schedule/assignments/:id`, `PUT /api/schedule`, `GET /api/schedule/export`, `POST /api/schedule/confirm` | Member 1: Draft generation (`Proposed`, `Unassigned`, `Conflict`), `Edit`/`Resolve`/`+ Assign Slot`, `Save Changes`, timetable export, and `Approve & Confirm Schedule` (read-only `Confirmed` state after C9; shows a message if opened before shortlisted candidates exist). |
| `/` | Visitor (Public) | C1 | `GET /api/campaign/public` | Public campaign landing page with campaign status, recruitment timeline, department-grouped positions, quotas, requirements, application instructions, and an Apply path to sign in or continue as an Applicant. Includes loading, retryable error, unpublished-campaign, and empty-position states. |
| `/apply` | Applicant | C5 | `GET /api/campaign/public`, `POST /api/applications`, `GET /api/applications/mine` (only when resolving a duplicate submission) | Applicant application form with API-driven positions and interview slots, student details, PDF CV validation (≤ 5 MB), motivation statement (≤ 300 words), duplicate-application handling, and multipart submission. |
| `/applications` | Applicant | C6 | `GET /api/applications/mine`, `GET /api/notifications`, `PATCH /api/notifications/:id/read` | **Implemented:** `ApplicantApplicationsPage` loads the signed-in applicant’s own records and shows screening status, confirmed interview schedule, and published result. |
| `/applications/A01` | Applicant | C6, C11 | `GET /api/applications/:id`, `GET /api/applications/:id/cv` | **Implemented:** `ApplicantApplicationDetailPage` loads the applicant-owned record, progress, submitted information, CV, availability, interview and final-result state. Published C11 decisions and result notifications appear here after the Executive publishes them. |
| `/interviewer/interviews` | Interviewer | C10 | `GET /api/interviews/mine`, `GET /api/applications/:id/cv`, `POST /api/interviews/:id/assessment` | **Implemented:** Lists only the signed-in interviewer’s confirmed assignments, provides assigned CV access, and supports one validated assessment per interview. |
| `/executive/results` | Executive | C11 | `GET /api/results`, `PATCH /api/results/:applicationId`, `POST /api/results/publish` | **Implemented:** Shows eligible applications and C10 assessment summaries, records a separate `Pass`/`Fail` decision and optional note per application, and publishes only after every eligible application has a saved decision. Shows a C9 confirmation gate and locks decisions after publication. |

---

## 5. Product owner decisions

No separate Product Owner forum posts were relied on beyond the official PA#3 brief (`ClubFlow-final-project-brief.pdf`) and rubric (`PA3-rubric.pdf`). Behavioral choices (applicant view of screening/rejection status without internal notes, duplicate-application handling, C9 schedule confirmation gate, and post-publication read-only lock) follow the brief and `docs/api/`.

---

## 6. Libraries

- `react` — Core UI library for building declarative, state-driven components and shared auth/API context hooks.
- `react-dom` — Mounts and renders the React component tree into the browser DOM.
- `react-router-dom` (`BrowserRouter`) — Client-side routing supporting direct route loads, page reloads, protected-route redirects, role guards, and browser Back/Forward navigation.
- Plain CSS (via Vite) — Zero-dependency stylesheets bundled into the Vite build, reusing PA#2 design tokens (4 px spacing scale, 16 px body text, WCAG AA contrast, responsive `360`/`768`/`1280` px layouts, zero `!important`).

---

## 7. Not done

- All main-flow steps (**C1–C11**) are implemented and wired to the mock API in `client/src/` and built into `client/dist/`.
- Outstanding QA checks (running W3C Nu HTML Validator on rendered HTML of all main screens and explicitly verifying retention of every entered C5 field value after `409 CAMPAIGN_CLOSED`) are recorded in `SELF_ASSESSMENT_REPORT.md`.

