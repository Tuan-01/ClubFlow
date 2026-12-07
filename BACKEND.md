# ClubFlow Back-End Guide (`PA#4`)

Production Express + PostgreSQL back end in `server/` serving the ClubFlow API contract (`docs/api/`) and backing the React front end (`client/dist/`).

---

## 1. Team

| Student ID | Full Name | Primary Responsibilities |
|---|---|---|
| `23127487` | Thôi Đặng Trường Thọ | `04-scheduling`, `05-interviews-and-results`, Security `S4` tests, frontend integration (`client/dist/`), documentation & packaging |
| `24127579` | Nguyễn Thành Tuân | Server architecture, PostgreSQL schema & idempotent seed, `01-auth`, `02-campaigns`, `03-applications` (`R1–R4`, `S1–S3`, `S5`) |

---

## 2. How to Run It

- **Database**: PostgreSQL **17** (`postgres:17`), accessed exclusively via `DATABASE_URL`.
- **Runtime**: Node.js **22** (`node:22-slim`, ESM). All dependencies are pure JavaScript so offline installation with `--ignore-scripts` succeeds without native compilation.

Run all commands inside `server/`:

```sh
cd server
npm ci --ignore-scripts
cp .env.example .env
# Edit .env to set DATABASE_URL (PostgreSQL 17 database) and a long random JWT_SECRET
npm run seed
npm start
```

Run the automated test suite (against the database configured in `DATABASE_URL`, completely offline):

```sh
cd server
npm test
```

Serve the rebuilt React front end (`client/dist/`) proxying `/api` to `http://localhost:3001`:

```sh
cd client
npx vite preview
```

### Environment Variables (`server/.env.example`)

| Variable | Example Value | Description |
|---|---|---|
| `PORT` | `3001` | TCP port that Express listens on across all interfaces (`app.listen(PORT)`). |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/clubflow` | PostgreSQL 17 connection URI used by `pg.Pool` (required; server fails fast if missing). |
| `JWT_SECRET` | `replace-with-a-long-random-secret` | Secret key used to sign and verify `HS256` JWT tokens (required; server fails fast with exit code `1` if missing). |
| `APP_TODAY` | `2026-11-18` | Reference date (`YYYY-MM-DD`) used to evaluate whether a published campaign's application window is open (`openingDate <= APP_TODAY <= closingDate`). |
| `UPLOAD_DIR` | `./uploads` | Directory outside `server/src/` where validated PDF CVs are stored under generated UUID filenames. |
| `CORS_ORIGIN` | *(empty)* | Optional single allowed origin; when empty, no `Access-Control-Allow-Origin` header is sent (Vite proxy handles `/api`). |

---

## 3. Demo Accounts

`npm run seed` is idempotent on both an empty database and an already-seeded database. All demo passwords are stored strictly as `bcryptjs` hashes in `users.password_hash` (never plaintext). No person is both an applicant and an interviewer.

| Name in examples (`{{token:<name>}}`) | Role | Email | Password | Who |
|---|---|---|---|---|
| `exec` | `executive` | `exec@clubflow.test` | `exec-demo` | Lê Minh Khôi — Club recruitment lead |
| `studentA` | `applicant` | `studenta@clubflow.test` | `studenta-demo` | Nguyễn Minh Anh (`S20241001`) — owns seed applications `A01` (Content) and `A02` (Communications) |
| `studentB` | `applicant` | `studentb@clubflow.test` | `studentb-demo` | Lê Thu Hà (`S20241002`) — owns seed application `A03` (Content, shortlisted) |
| `int-content` | `interviewer` | `int-content@clubflow.test` | `int-content-demo` | Trần Gia Huy — assigned to `pos-content` and `pos-design` |
| `int-comms` | `interviewer` | `int-comms@clubflow.test` | `int-comms-demo` | Hoàng Thảo Vy — assigned to `pos-comms` and `pos-events` |

**Seeded Executive-only `internalNote` on `A01`** (`SEED_A01_INTERNAL_NOTE` in `server/src/db/seed.js`):

```text
Strong campus storytelling sample; verify Tuesday morning availability.
```

---

## 4. Data Model

Defined in `server/src/db/schema.sql` and seeded by `server/src/db/seed.js`:

| Table | Primary Key | Key Columns | Relationships / Constraints |
|---|---|---|---|
| `users` | `id` | `name`, `email` (`UNIQUE`), `password_hash`, `role` (`executive` \| `applicant` \| `interviewer`), `student_id` | Referenced by `interviewer_profiles`, `applications`, `schedule_assignments`, `assessments`, `notifications` |
| `campaigns` | `id` | `name`, `club_name`, `description`, `opening_date`, `closing_date`, `interview_date`, `instructions`, `status` (`draft` \| `published` \| `closed`), `draft_saved_at`, `published_at`, `results_published`, `results_published_at` | One active campaign (`camp-2026-fall`); parent of `positions`, `interview_setups`, `interviewer_profiles`, `applications`, `schedules`, `schedule_assignments` |
| `positions` | `id` | `campaign_id`, `department`, `title`, `quota` (`>= 0`), `description`, `requirements`, `sort_order` | `campaign_id -> campaigns(id) ON DELETE CASCADE` |
| `rooms` | `id` | `name`, `location`, `sort_order` | Pre-configured club rooms (`room-a`, `room-b`, `room-c`) referenced by `schedule_assignments` |
| `interview_setups` | `campaign_id` | `slot_duration_minutes` (`15` \| `20` \| `30`), `selected_room_ids` (`JSONB`), `available_slots` (`JSONB`) | `campaign_id -> campaigns(id) ON DELETE CASCADE` |
| `interviewer_profiles` | `user_id` | `campaign_id`, `position_ids` (`JSONB`), `available_slots` (`JSONB`) | `user_id -> users(id) ON DELETE CASCADE`, `campaign_id -> campaigns(id) ON DELETE CASCADE` |
| `applications` | `id` | `campaign_id`, `applicant_id`, `position_id`, `position_title`, `department`, `full_name`, `student_id`, `email`, `phone`, `major`, `year_of_study` (`1..6`), `motivation_statement`, `word_count`, `availability_slots` (`JSONB`), `cv_file_name`, `cv_storage_key`, `cv_file_size_bytes`, `submitted_at`, `screening_status` (`submitted` \| `shortlisted` \| `rejected`), `internal_note`, `final_result` (`pending` \| `pass` \| `fail`), `decision_note`, `result_published_at` | `campaign_id -> campaigns(id)`, `applicant_id -> users(id)`, `position_id -> positions(id) ON DELETE RESTRICT`, `UNIQUE (campaign_id, applicant_id, position_id)` (enforces `R3`) |
| `schedules` | `campaign_id` | `status` (`not_generated` \| `draft` \| `confirmed`), `saved_at`, `confirmed_at`, `interview_date`, `window_start`, `window_end`, `slot_duration_minutes` | `campaign_id -> campaigns(id) ON DELETE CASCADE` |
| `schedule_assignments` | `id` | `campaign_id`, `application_id` (`UNIQUE`), `applicant_id`, `position_id`, `date`, `start_time`, `end_time`, `interviewer_id`, `room_id`, `status` (`proposed` \| `conflict` \| `unassigned`), `reason`, `conflict_with` (`JSONB`) | `campaign_id -> campaigns(id)`, `application_id -> applications(id) ON DELETE CASCADE`, `applicant_id -> users(id)`, `position_id -> positions(id)`, `interviewer_id -> users(id)`, `room_id -> rooms(id)` |
| `assessments` | `id` | `interview_id` (`UNIQUE`), `application_id` (`UNIQUE`), `interviewer_id`, `recommendation` (`recommend` \| `conditional` \| `not_recommend`), `score` (`1..10`), `feedback`, `submitted_at` | `interview_id -> schedule_assignments(id) ON DELETE CASCADE`, `application_id -> applications(id) ON DELETE CASCADE`, `interviewer_id -> users(id) ON DELETE RESTRICT` (enforces single assessment per interview in `R8`) |
| `notifications` | `id` | `user_id`, `application_id`, `title`, `message`, `is_read`, `created_at` | `user_id -> users(id) ON DELETE CASCADE`, `application_id -> applications(id) ON DELETE CASCADE` |

---

## 5. Rules and Checks (`R1–R8` and `S1–S5`)

### Summary Matrix

| ID | Enforced In (`server/src/`) | Automated Test (`server/test/`) |
|---|---|---|
| **R1** | `server/src/routes/campaigns.routes.js`, `server/src/services/campaigns.service.js` | `server/test/02-campaigns.test.js` — `Rule R1 — POST /api/campaign/publish > rejects invalid draft publish payloads with 400 VALIDATION_ERROR, keeps campaign in draft, and publishes when valid` |
| **R2** | `server/src/services/applications.service.js`, `server/src/utils/upload.js` | `server/test/03-applications.test.js` — `2. Rule R2 — POST /api/applications validation & campaign status > rejects motivationStatement > 300 words and invalid club availability slot with 400 VALIDATION_ERROR without DB/file writes, while accepting valid submission` & `rejects submissions when campaign is closed with 409 CAMPAIGN_CLOSED without DB/file writes, after accepting while open` |
| **R3** | `server/src/services/applications.service.js`, `server/src/db/schema.sql` | `server/test/03-applications.test.js` — `4. Rule R3 — Duplicate Position Prevention & Multi-Position Applications > rejects duplicate submission by studentA for pos-content with 409 DUPLICATE_APPLICATION naming A01 without DB/file writes, and allows applying to pos-design without altering A01 or A02` |
| **R4** | `server/src/services/applications.service.js`, `server/src/routes/applications.routes.js` | `server/test/03-applications.test.js` — `5. Rule R4 — Independent Screening Decisions & Executive-Only Internal Notes > updates only A01 screeningStatus (shortlisted then rejected) and statistics without changing A02, while enforcing role/404/400 checks` & `updates internalNote on A01 only, keeps A02 note empty, never leaks note to studentA, and enforces role/404/400 checks` |
| **R5** | `server/src/services/scheduling.service.js`, `server/src/utils/scheduleEngine.js` | `server/test/04-scheduling.test.js` — `R5 — Schedule generation rules > should schedule only shortlisted applications` |
| **R6** | `server/src/services/scheduling.service.js`, `server/src/utils/scheduleEngine.js` | `server/test/04-scheduling.test.js` — `R6 — Recheck overlap on edit > should mark A01 and A02 as conflict when edited into the same time slot` |
| **R7** | `server/src/services/scheduling.service.js`, `server/src/services/campaigns.service.js`, `server/src/services/applications.service.js` | `server/test/04-scheduling.test.js` — `R7 — Confirmation conditions and lock > should reject confirmation when campaign is not closed`, `should reject confirmation when submitted applications remain`, `should reject confirmation when schedule has unassigned applications`, `should confirm a valid schedule and make it read-only` |
| **R8** | `server/src/services/interviews.service.js`, `server/src/routes/interviews.routes.js` | `server/test/05-interviews.test.js` — `R8 — Interview assessment submission > should reject assessment submission before schedule confirmation`, `should allow only the assigned interviewer to submit an assessment`, `should allow an assigned interviewer to submit only one assessment`; `C11 — Executive results management > should update the final result of one application`, `should reject publishing while pending results remain`, `should publish results and create notifications` |
| **S1** | `server/src/services/auth.service.js`, `server/src/services/applications.service.js` (parameterized `$1..$n` + `ALLOWED_APPLICATION_SORT_COLUMNS`) | `server/test/01-auth.test.js` — `Security S1 — Login injection protection > rejects SQL and NoSQL-style injection payloads without 500 and leaves users table intact`; `server/test/03-applications.test.js` — `6. Security S1 — Parameterized Filtering, Sorting & Search Injection Protection > safely handles SQL and NoSQL-style injection payloads on GET /api/applications and /export without 500 or filter bypass, leaving data and login intact` |
| **S2** | `server/src/config/env.js`, `server/.env.example`, `.gitignore` | `server/test/01-auth.test.js` — `Security S2 — Startup secret enforcement > fails fast with non-zero exit when JWT_SECRET is empty and works normally when JWT_SECRET is set` |
| **S3** | `server/src/app.js`, `server/src/config/env.js` | `server/test/00-smoke.test.js` — `Unknown Origin header does not receive wildcard or reflected CORS header` |
| **S4** | `server/src/middleware/auth.js`, `server/src/services/applications.service.js`, `server/src/services/interviews.service.js`, `server/src/routes/*.routes.js` | `server/test/06-security-s4.test.js` — `S4 — Application ownership and role authorization`, `S4 — Applicant cannot perform Executive operations`, `S4 — internalNote must never leak to applicants or interviewers` |
| **S5** | `server/src/utils/upload.js`, `server/src/services/applications.service.js`, `server/src/middleware/errorHandler.js` | `server/test/03-applications.test.js` — `3. Security S5 — CV Upload Validation & Path Traversal Protection` (all 3 tests: 5 MB + 1 byte, HTML disguised as `cv.pdf`, PDF named `../../index.js`) |

---

### Check `R1` — Campaign publishes only when complete

```http
POST /api/campaign/publish
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "name": "SAB Recruitment 2026",
  "clubName": "Student Activities Board (SAB)",
  "description": "",
  "openingDate": "2026-11-30",
  "closingDate": "2026-11-10",
  "interviewDate": "2026-11-05",
  "instructions": "Submit a PDF CV.",
  "positions": [
    {
      "id": "pos-content",
      "department": "Media & Communications",
      "title": "Content Team Specialist",
      "quota": 0,
      "description": "Write social copy.",
      "requirements": "Strong writing."
    }
  ]
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Campaign cannot be published until all required fields are valid.",
    "fields": {
      "description": "…",
      "closingDate": "…",
      "interviewDate": "…",
      "positions[0].quota": "…"
    }
  }
}
```

---

### Check `R2` — Application checked before stored (invalid slot & closed campaign)

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-design \
  -F "fullName=Nguyễn Minh Anh" \
  -F studentId=S20241001 \
  -F email=studenta@clubflow.test \
  -F phone=0912345678 \
  -F "major=Business IT" \
  -F yearOfStudy=2 \
  -F "motivationStatement=I would love to join the Design team." \
  -F "availabilitySlots=18:00-18:20" \
  -F "cv=@{{file:valid.pdf:100KB}};type=application/pdf"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Application validation failed.",
    "fields": {
      "availabilitySlots": "Availability slots must be selected from the club interview slots."
    }
  }
}
```

Close the campaign first, then confirm submissions are rejected with `409 CAMPAIGN_CLOSED`:

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "campaign": {
    "id": "camp-2026-fall",
    "status": "closed",
    "applicationsOpen": false,
    …
  }
}
```

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-design \
  -F "fullName=Nguyễn Minh Anh" \
  -F studentId=S20241001 \
  -F email=studenta@clubflow.test \
  -F phone=0912345678 \
  -F "major=Business IT" \
  -F yearOfStudy=2 \
  -F "motivationStatement=Submitting after campaign close." \
  -F "availabilitySlots=09:00-09:20" \
  -F "cv=@{{file:valid.pdf:100KB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CAMPAIGN_CLOSED",
    "message": "Applications are closed for this campaign.",
    "fields": {}
  }
}
```

---

### Check `R3` — One application per position (`409` naming `A01`, second position allowed)

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-content \
  -F "fullName=Nguyễn Minh Anh" \
  -F studentId=S20241001 \
  -F email=studenta@clubflow.test \
  -F phone=0912345678 \
  -F "major=Business IT" \
  -F yearOfStudy=2 \
  -F "motivationStatement=Duplicate submission for Content." \
  -F "availabilitySlots=09:00-09:20" \
  -F "cv=@{{file:valid.pdf:100KB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "DUPLICATE_APPLICATION",
    "message": "You have already submitted an application for this position.",
    "fields": {
      "positionId": "An existing application (A01) already exists for Content Team Specialist."
    }
  }
}
```

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-design \
  -F "fullName=Nguyễn Minh Anh" \
  -F studentId=S20241001 \
  -F email=studenta@clubflow.test \
  -F phone=0912345678 \
  -F "major=Business IT" \
  -F yearOfStudy=2 \
  -F "motivationStatement=Applying for a different position in the same campaign." \
  -F "availabilitySlots=09:40-10:00" \
  -F "cv=@{{file:valid.pdf:100KB}};type=application/pdf"
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "application": {
    "id": "A09",
    "positionId": "pos-design",
    "screeningStatus": "submitted",
    …
  }
}
```

---

### Check `R4` — Screening decision and `internalNote` affect only one application

```http
PATCH /api/applications/A01/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "decision": "shortlisted"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "application": {
    "id": "A01",
    "screeningStatus": "shortlisted",
    …
  },
  "statistics": {
    "totalApplications": 8,
    "uniqueApplicants": 7,
    "pendingReview": 2,
    "shortlisted": 5,
    "rejected": 1
  }
}
```

Verify `A02` remains `submitted` and its `internalNote` stays empty:

```http
GET /api/applications/A02
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "application": {
    "id": "A02",
    "screeningStatus": "submitted",
    "internalNote": "",
    …
  }
}
```

---

### Check `R5` — Draft schedule follows brief constraints (only shortlisted, valid interviewer/slot/room, no student overlap, `unassigned` with reason)

Prepare shortlisted applications `A01–A06` and reject `A07`, then generate a tight 20-minute window (`09:00`–`09:20`) to verify both valid assignment placement and `unassigned` with reason (not rejected):

```http
PATCH /api/applications/A01/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "screeningStatus": "shortlisted", …}, "statistics": {…}}
```

```http
PATCH /api/applications/A02/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "screeningStatus": "shortlisted", …}, "statistics": {…}}
```

```http
POST /api/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "date": "2026-12-07",
  "windowStart": "09:00",
  "windowEnd": "09:20",
  "slotDurationMinutes": 20
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "schedule": {
    "status": "draft",
    "summary": {
      "totalShortlisted": 6,
      "scheduledCount": 1,
      "proposedCount": 1,
      "unassignedCount": 5,
      "conflictCount": 0
    },
    "assignments": […]
    …
  }
}
```

---

### Check `R6` — Every edit rechecks applicant, interviewer, and room overlap

Shortlist `A01` and `A02`, generate a full draft (`09:00`–`12:00`), then move `sch-A01` into `09:00`–`09:20` (where `sch-A02` is scheduled for the same student `u-studenta`):

```http
PATCH /api/applications/A01/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "screeningStatus": "shortlisted", …}, "statistics": {…}}
```

```http
PATCH /api/applications/A02/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "screeningStatus": "shortlisted", …}, "statistics": {…}}
```

```http
POST /api/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "date": "2026-12-07",
  "windowStart": "09:00",
  "windowEnd": "12:00",
  "slotDurationMinutes": 20
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", "summary": {"totalShortlisted": 6, "scheduledCount": 6, "proposedCount": 6, "unassignedCount": 0, "conflictCount": 0}, …}}
```

```http
PATCH /api/schedule/assignments/sch-A01
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{
  "startTime": "09:00",
  "endTime": "09:20",
  "interviewerId": "u-int-content",
  "roomId": "room-b"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "schedule": {
    "status": "draft",
    "summary": {
      "totalShortlisted": 6,
      "scheduledCount": 6,
      "proposedCount": 4,
      "unassignedCount": 0,
      "conflictCount": 2
    },
    "conflicts": [
      {
        "type": "applicant",
        "entityName": "Nguyễn Minh Anh",
        "timeSlot": "09:00-09:20",
        "assignmentIds": ["sch-A01", "sch-A02"],
        "message": "Applicant Nguyễn Minh Anh has overlapping interviews (A01 and A02) at 09:00-09:20."
      }
    ],
    "assignments": […]
    …
  }
}
```

---

### Check `R7` — Confirmation conditions and post-confirmation read-only lock

On a fresh seed (campaign still open), confirm is refused with `409 CAMPAIGN_NOT_CLOSED`:

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "CAMPAIGN_NOT_CLOSED",
    "message": "Close the campaign before confirming the schedule.",
    "fields": {}
  }
}
```

Close campaign, screen `A01`, `A02`, `A07`, generate draft, confirm (`200`), and verify post-confirm edits return `409 SCHEDULE_CONFIRMED`:

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "camp-2026-fall", "status": "closed", "applicationsOpen": false, …}}
```

```http
PATCH /api/applications/A01/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "screeningStatus": "shortlisted", …}, "statistics": {…}}
```

```http
PATCH /api/applications/A02/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "screeningStatus": "shortlisted", …}, "statistics": {…}}
```

```http
PATCH /api/applications/A07/decision
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "rejected"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A07", "screeningStatus": "rejected", …}, "statistics": {…}}
```

```http
POST /api/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"date": "2026-12-07", "windowStart": "09:00", "windowEnd": "12:00", "slotDurationMinutes": 20}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", …}}
```

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "confirmed", "isReadOnly": true, …}, "campaign": {"status": "confirmed", "isReadOnly": true, …}}
```

```http
PATCH /api/applications/A01/note
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"internalNote": "Should be locked"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "SCHEDULE_CONFIRMED",
    "message": "Applications are read-only after schedule confirmation.",
    "fields": {}
  }
}
```

---

### Check `R8` — Assessments (assigned interviewer, once, after confirm) and Results/Notifications

Before confirmation, submitting an assessment returns `409 SCHEDULE_NOT_CONFIRMED`:

```http
POST /api/interviews/sch-A01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{"recommendation": "recommend", "score": 9, "feedback": "Too early before C9."}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "SCHEDULE_NOT_CONFIRMED",
    "message": "The interview schedule has not been confirmed.",
    "fields": {}
  }
}
```

After completing the C9 confirmation sequence (`close` → shortlist `A01`, `A02`, reject `A07` → `generate` → `confirm`), assigned interviewer `int-content` submits once (`201`) and a second submission returns `409 ASSESSMENT_ALREADY_SUBMITTED`, then Executive records per-application results (`PATCH /api/results/A01..A06`), publishes (`POST /api/results/publish`), and `studentA` receives `GET /api/notifications`:

```http
POST /api/interviews/sch-A01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{"recommendation": "recommend", "score": 9, "feedback": "Strong storytelling."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"assessment": {"id": "asm-A01", "interviewId": "sch-A01", "applicationId": "A01", "score": 9, …}}
```

```http
POST /api/interviews/sch-A01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{"recommendation": "recommend", "score": 8, "feedback": "Duplicate submit."}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "ASSESSMENT_ALREADY_SUBMITTED",
    "message": "An assessment has already been submitted for this interview.",
    "fields": {}
  }
}
```

---

### Check `S1` — Parameterized Queries & Sort/Filter Allowlist

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "' OR '1'='1",
  "password": "'; DROP TABLE users; --"
}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password.",
    "fields": {}
  }
}
```

```http
GET /api/applications?search=%27%20OR%20%271%27%3D%271&sortBy=id;DROP%20TABLE%20users&sortOrder=desc
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "statistics": {…},
  "pagination": {"page": 1, "pageSize": 10, "totalItems": 0, "totalPages": 0},
  "applications": []
}
```

---

### Check `S2` — No Secrets in Git History & Fail-Fast Without `JWT_SECRET`

Search every commit across all branches for committed `.env` files or leaked secrets:

```sh
git log --all --full-history -- "*env*"
git grep -n "JWT_SECRET" server/src/
```

Start the server with `JWT_SECRET` unset/empty and confirm it exits non-zero with a clear message instead of falling back to a hardcoded secret:

```sh
cd server
JWT_SECRET="" node src/index.js
# Exits with code 1 and stderr:
# Fatal: Missing required environment variable JWT_SECRET. Copy server/.env.example to server/.env and set a strong secret.
```

---

### Check `S3` — Restrictive CORS (No Wildcard `*`, No Reflected `Origin`)

```http
GET /api/campaign/public
Origin: http://attacker.example
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {…}}
```

Verify response headers contain **no** `Access-Control-Allow-Origin: *` and **no** `Access-Control-Allow-Origin: http://attacker.example`.

---

### Check `S4` — Ownership, Role Checks & Zero `internalNote` Leakage

```http
GET /api/applications/A01
Authorization: Bearer {{token:studentB}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to access this application.",
    "fields": {}
  }
}
```

```http
GET /api/applications/A01/cv
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication token is required.",
    "fields": {}
  }
}
```

```http
GET /api/applications/A01
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "application": {
    "id": "A01",
    …
  }
}
```

Verify the response body for `studentA` (and for `int-content` / `int-comms` across all accessible `GET` routes before and after C9 and after assessment submission) never contains the `internalNote` key or the string `"Strong campus storytelling sample; verify Tuesday morning availability."`.

---

### Check `S5` — Upload Type (`%PDF-`), Size Limit (`5 MB`), and Path Traversal Protection

Oversize PDF (`5 MB + 1 byte`) refused with `413` and nothing stored:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-design \
  -F "fullName=Nguyễn Minh Anh" \
  -F studentId=S20241001 \
  -F email=studenta@clubflow.test \
  -F phone=0912345678 \
  -F "major=Business IT" \
  -F yearOfStudy=2 \
  -F "motivationStatement=Oversize CV check." \
  -F "availabilitySlots=09:00-09:20" \
  -F "cv=@{{file:oversize.pdf:6MB}};type=application/pdf"
```

```http
HTTP/1.1 413 Payload Too Large
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "CV file must not exceed 5 MB.",
    "fields": {
      "cv": "CV file must not exceed 5 MB."
    }
  }
}
```

HTML disguised as `cv.pdf` with `Content-Type: application/pdf` refused with `400` and nothing stored:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-design \
  -F "fullName=Nguyễn Minh Anh" \
  -F studentId=S20241001 \
  -F email=studenta@clubflow.test \
  -F phone=0912345678 \
  -F "major=Business IT" \
  -F yearOfStudy=2 \
  -F "motivationStatement=Fake PDF check." \
  -F "availabilitySlots=09:00-09:20" \
  -F "cv=@{{file:fake.html:1KB}};filename=cv.pdf;type=application/pdf"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Application validation failed.",
    "fields": {
      "cv": "CV file must be a valid PDF document."
    }
  }
}
```

Valid PDF named `../../index.js` accepted (`201`), stored under a server-generated `<uuid>.pdf` name inside `UPLOAD_DIR`, and served via `GET /api/applications/A09/cv` with `Content-Type: application/pdf`.

---

## 6. Uploads

- **Accepted file type**: PDF only. Checked in memory (`multer.memoryStorage()`) against the first 5 magic bytes (`%PDF-`) in `server/src/utils/upload.js`, never trusting the client filename or `Content-Type`.
- **Maximum size**: `5 MB` (`5 * 1024 * 1024` bytes), enforced by Multer (`LIMIT_FILE_SIZE` → `413 Payload Too Large` with standard error envelope) and double-checked in `validateUploadedPdf()`. Rejected uploads are never written to disk.
- **Storage location**: Saved on the local filesystem inside `UPLOAD_DIR` (configured in `server/.env`, outside `server/src/`, ignored by Git) under a server-generated `<uuid>.pdf` filename; `resolveStoredPdfPath()` prevents path traversal outside `UPLOAD_DIR`.
- **Who may open CVs (`GET /api/applications/:id/cv`)**:
  - `executive`: any application's CV.
  - `applicant`: only their own applications (`applicant_id === req.user.id`).
  - `interviewer`: only applications assigned to them in a **confirmed** interview schedule (`schedule_status === 'confirmed' && assigned_interviewer_id === req.user.id`).
  - Unauthenticated requests receive `401 UNAUTHORIZED`; all other unauthorized roles/users receive `403 FORBIDDEN`.
  - Stored files are always served with `Content-Type: application/pdf` and `X-Content-Type-Options: nosniff`.

---

## 7. Sign-In

- **Where the front end keeps the token**: `client/src/api/client.js` stores the JWT in `window.localStorage` under the key `clubflow_auth_token`, mirrored into React state inside `client/src/context/AuthContext.jsx`. Every authenticated request attaches `Authorization: Bearer <token>`.
- **Why this choice**: `BrowserRouter` routes must survive direct URL opens and page reloads without dropping the user's session, and the API contract (`docs/api/README.md`) specifies `Authorization: Bearer <token>` on relative `/api` requests proxied through Vite (`server.proxy` and `preview.proxy`). Storing the token in `localStorage` keeps reloads seamless without introducing cookie/CSRF/proxy configuration changes, while the server enforces a short JWT expiry (`<= 24h`), strict `HS256` signature verification, and zero `internalNote`/password exposure. (Trade-off: `localStorage` is readable by JavaScript if XSS were present; in a production deployment with dedicated domain control, an `HttpOnly; SameSite=Lax; Secure` cookie would further reduce token theft risk.)
- **Sign-out and `401` handling**: Clicking **Sign Out** calls `POST /api/auth/logout` and clears both `localStorage` and React auth state. If any authenticated API request (including `GET /api/auth/me` on reload or any in-page action after a `JWT_SECRET` rotation) receives `401`, `client/src/api/client.js` triggers the registered unauthorized handler in `AuthContext`, which immediately clears `localStorage` and React state and redirects the user to `/login` displaying a clear session-expired alert banner.

---

## 8. Product Owner Decisions

All implementation choices follow the official course documents without requiring external PO forum overrides:

- `ClubFlow-final-project-brief.pdf`: single club, one active campaign, one interview date, `15`/`20`/`30`-minute uniform slot length, strict applicant/interviewer pool separation, CV PDF `<= 5 MB`, motivation statement `<= 300` words, Executive-only `internalNote`, and `C1–C11` end-to-end flow.
- `PA4-rubric-express-back-end.pdf`: offline `npm ci --ignore-scripts`, PostgreSQL 17 via `DATABASE_URL`, `APP_TODAY=2026-11-18`, idempotent `npm run seed`, demo accounts including `studentB`, `R1–R8`, `S1–S5`, and `client/dist/` served via relative `/api` proxy.

---

## 9. Not Done

- **Top-level error compatibility keys in `errorHandler.js`**: Earlier test commits `36a0fee` (`04-scheduling.test.js`) and `b0cc72f` (`05-interviews.test.js`) asserted `response.body.code` and `response.body.message` at the top level instead of `response.body.error.code`. To avoid modifying or weakening any previously committed test file in `server/test/`, `server/src/middleware/errorHandler.js` retains top-level `code`, `message`, and `fields` alongside the standard `error: { code, message, fields }` object. All status codes and `error.*` fields match `docs/api/`, while `contract-check.mjs` flags those 3 extra top-level keys on `AppError` error examples (`400`/`401`/`403`/`404`/`409`).
- **Full interactive browser walkthrough after final rebuild**: Automated API tests (`70/70` pass), `vite build` (`client/dist/`), Vite preview `/api` proxy check, PostgreSQL persistence across server restarts without re-seeding, and `JWT_SECRET` rotation `401` checks were executed and passed; full click-by-click visual walkthrough of all `C1–C11` screens in Chromium should be performed on the user's machine during final packaging.
