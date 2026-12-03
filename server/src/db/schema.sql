CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('executive', 'applicant', 'interviewer')),
  student_id TEXT
);

CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  club_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  opening_date TEXT NOT NULL DEFAULT '',
  closing_date TEXT NOT NULL DEFAULT '',
  interview_date TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'closed')) DEFAULT 'draft',
  draft_saved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  results_published BOOLEAN NOT NULL DEFAULT FALSE,
  results_published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS positions (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  department TEXT NOT NULL,
  title TEXT NOT NULL,
  quota INTEGER NOT NULL CHECK (quota >= 0),
  description TEXT NOT NULL DEFAULT '',
  requirements TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS interview_setups (
  campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
  slot_duration_minutes INTEGER NOT NULL CHECK (slot_duration_minutes IN (15, 20, 30)) DEFAULT 20,
  selected_room_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  available_slots JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS interviewer_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  position_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  available_slots JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  applicant_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position_id TEXT NOT NULL REFERENCES positions(id) ON DELETE RESTRICT,
  position_title TEXT NOT NULL,
  department TEXT NOT NULL,
  full_name TEXT NOT NULL,
  student_id TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  major TEXT NOT NULL,
  year_of_study INTEGER NOT NULL CHECK (year_of_study BETWEEN 1 AND 6),
  motivation_statement TEXT NOT NULL,
  word_count INTEGER NOT NULL CHECK (word_count >= 1),
  availability_slots JSONB NOT NULL DEFAULT '[]'::jsonb,
  cv_file_name TEXT NOT NULL,
  cv_storage_key TEXT NOT NULL,
  cv_file_size_bytes INTEGER NOT NULL CHECK (cv_file_size_bytes > 0),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  screening_status TEXT NOT NULL CHECK (screening_status IN ('submitted', 'shortlisted', 'rejected')) DEFAULT 'submitted',
  internal_note TEXT NOT NULL DEFAULT '',
  final_result TEXT NOT NULL CHECK (final_result IN ('pending', 'pass', 'fail')) DEFAULT 'pending',
  decision_note TEXT NOT NULL DEFAULT '',
  result_published_at TIMESTAMPTZ,
  UNIQUE (campaign_id, applicant_id, position_id)
);

CREATE TABLE IF NOT EXISTS schedules (
  campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('not_generated', 'draft', 'confirmed')) DEFAULT 'not_generated',
  saved_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  interview_date TEXT NOT NULL DEFAULT '2026-12-07',
  window_start TEXT NOT NULL DEFAULT '09:00',
  window_end TEXT NOT NULL DEFAULT '12:00',
  slot_duration_minutes INTEGER NOT NULL CHECK (slot_duration_minutes IN (15, 20, 30)) DEFAULT 20
);

CREATE TABLE IF NOT EXISTS schedule_assignments (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  applicant_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position_id TEXT NOT NULL REFERENCES positions(id) ON DELETE RESTRICT,
  date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  interviewer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('proposed', 'conflict', 'unassigned')),
  reason TEXT NOT NULL DEFAULT '',
  conflict_with JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  interview_id TEXT NOT NULL UNIQUE REFERENCES schedule_assignments(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  interviewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  recommendation TEXT NOT NULL CHECK (recommendation IN ('recommend', 'conditional', 'not_recommend')),
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 10),
  feedback TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT REFERENCES applications(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
