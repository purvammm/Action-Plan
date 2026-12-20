-- ReachDesk 0.3 (cloud): saved searches with schedules, durable run leases, run-to-person links, owner sign-in,
-- dashboard checkpoints, Gmail web connection requests, service heartbeats, backup records and imported history.
-- Additive only: nothing existing is dropped or rewritten. db.migrate() copies the database first.

-- ---------------------------------------------------------------- saved searches and their schedules
-- A schedule owns its filters (normalized Find people parameters) and creates runs. Each run snapshots the
-- filters it used, so editing a schedule never changes what a past run means.
CREATE TABLE search_schedules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  search_version INTEGER NOT NULL DEFAULT 1,
  params TEXT NOT NULL,
  repeat INTEGER NOT NULL DEFAULT 0,
  interval_minutes INTEGER NOT NULL DEFAULT 360,
  state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active','paused','cancelled')),
  stop_after_current INTEGER NOT NULL DEFAULT 0,
  next_due_at TEXT,
  last_run_id TEXT,
  last_completed_at TEXT,
  last_result TEXT NOT NULL DEFAULT '{}',
  paused_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX ix_search_schedules_due ON search_schedules(state, repeat, next_due_at);

-- One row per run a schedule started. The unique key makes a duplicate timer event, a second tab or a retry
-- claim the same occurrence instead of starting a second copy.
CREATE TABLE schedule_occurrences (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES search_schedules(id) ON DELETE CASCADE,
  scheduled_for_utc TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('manual','scheduled','catch_up')),
  run_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  UNIQUE (schedule_id, scheduled_for_utc)
);

-- Pagination that later runs continue from (for example the next Himalayas page for a role).
CREATE TABLE schedule_cursors (
  schedule_id TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (schedule_id, key)
);

-- ---------------------------------------------------------------- durable run handoff
ALTER TABLE runs ADD COLUMN schedule_id TEXT;
ALTER TABLE runs ADD COLUMN scheduled_for_utc TEXT;
ALTER TABLE runs ADD COLUMN queued_at TEXT;
ALTER TABLE runs ADD COLUMN lease_owner TEXT;
ALTER TABLE runs ADD COLUMN lease_expires_at TEXT;
ALTER TABLE runs ADD COLUMN heartbeat_at TEXT;
ALTER TABLE runs ADD COLUMN fencing INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN last_slice_at TEXT;
ALTER TABLE runs ADD COLUMN next_eligible_at TEXT;
ALTER TABLE runs ADD COLUMN cancel_requested INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN outcome TEXT;
ALTER TABLE runs ADD COLUMN outcome_detail TEXT;
-- What a run cost: bytes downloaded, HTTP requests made and seconds the worker spent on it.
ALTER TABLE runs ADD COLUMN fetch_bytes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN fetch_requests INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN busy_seconds REAL NOT NULL DEFAULT 0;
CREATE INDEX ix_runs_queue ON runs(kind, status, pause_requested, next_eligible_at);
CREATE INDEX ix_runs_schedule ON runs(schedule_id, status);

ALTER TABLE search_tasks ADD COLUMN claimed_by TEXT;
ALTER TABLE search_tasks ADD COLUMN claimed_at TEXT;
CREATE INDEX ix_search_tasks_due ON search_tasks(run_id, stage, state, next_at);
CREATE INDEX ix_search_tasks_finished ON search_tasks(kind, state, finished_at);

-- Which people each run found or checked again. A person counts once per run and once overall.
CREATE TABLE run_people (
  run_id TEXT NOT NULL,
  contact_id TEXT NOT NULL,
  relation TEXT NOT NULL CHECK (relation IN ('new','refreshed')),
  at TEXT NOT NULL,
  PRIMARY KEY (run_id, contact_id)
);
CREATE INDEX ix_run_people_contact ON run_people(contact_id);
CREATE INDEX ix_run_people_at ON run_people(at);

-- Name-only duplicates folded into the record with the sealed address.
CREATE TABLE merge_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  src_contact_id TEXT NOT NULL,
  dst_contact_id TEXT NOT NULL,
  src_name TEXT,
  reason TEXT,
  run_id TEXT
);
CREATE INDEX ix_merge_log_at ON merge_log(at);
CREATE INDEX ix_merge_log_run ON merge_log(run_id);
CREATE INDEX ix_contacts_first_seen ON contacts(first_seen_at);
CREATE INDEX ix_evidence_created ON evidence(created_at);
CREATE INDEX ix_contact_sources_seen ON contact_sources(last_seen_at);

-- ---------------------------------------------------------------- owner sign-in (cloud mode)
CREATE TABLE owner_credentials (
  id TEXT PRIMARY KEY,
  public_key TEXT NOT NULL,
  sign_count INTEGER NOT NULL DEFAULT 0,
  transports TEXT NOT NULL DEFAULT '[]',
  label TEXT,
  aaguid TEXT,
  backed_up INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE TABLE owner_sessions (
  id_hash TEXT PRIMARY KEY,
  csrf TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  idle_seconds INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  auth_at TEXT NOT NULL,
  auth_method TEXT NOT NULL,
  trusted INTEGER NOT NULL DEFAULT 0,
  device_label TEXT,
  revoked_at TEXT
);

CREATE TABLE auth_challenges (
  id_hash TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  challenge TEXT NOT NULL,
  session_hash TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);

CREATE TABLE enrollment_codes (
  code_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_by TEXT NOT NULL
);

CREATE TABLE recovery_codes (code_hash TEXT PRIMARY KEY, created_at TEXT NOT NULL, used_at TEXT);

CREATE TABLE auth_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  kind TEXT NOT NULL,
  client TEXT NOT NULL,
  ok INTEGER NOT NULL
);
CREATE INDEX ix_auth_attempts ON auth_attempts(kind, client, at);

-- The dashboard's "since your last visit" checkpoint. Only an explicit acknowledgement moves it.
CREATE TABLE owner_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  acknowledged_at TEXT,
  updated_at TEXT
);
INSERT INTO owner_state (id) VALUES (1);

-- ---------------------------------------------------------------- Gmail web authorization (sender-owned)
CREATE TABLE gmail_connect_requests (
  id_hash TEXT PRIMARY KEY,
  session_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  started_at TEXT,
  state_hash TEXT UNIQUE,
  nonce TEXT,
  verifier_enc TEXT,
  cookie_hash TEXT,
  used_at TEXT,
  result TEXT
);

-- Requests the web service leaves for the sender (which alone holds the Gmail token).
CREATE TABLE sender_requests (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('disconnect','revoke','check')),
  created_at TEXT NOT NULL,
  processed_at TEXT,
  result TEXT
);

-- ---------------------------------------------------------------- health, backups, history
CREATE TABLE service_heartbeats (
  service TEXT PRIMARY KEY,
  instance TEXT NOT NULL,
  started_at TEXT NOT NULL,
  heartbeat_at TEXT NOT NULL,
  version TEXT,
  detail TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE backup_log (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  file_name TEXT,
  bytes INTEGER,
  sha256 TEXT,
  schema_version INTEGER,
  counts TEXT,
  uploaded_at TEXT,
  upload_detail TEXT,
  verified_at TEXT,
  error TEXT
);
CREATE INDEX ix_backup_log ON backup_log(kind, finished_at);

-- The exact bytes handed to the transport (digest only; the approved text is in batch_items).
ALTER TABLE send_attempts ADD COLUMN raw_sha256 TEXT;
ALTER TABLE send_attempts ADD COLUMN raw_size INTEGER;

-- Outreach history imported from another ReachDesk (for example your laptop). Read-only history: it never
-- grants authority to send, and it makes the cooldown and "already contacted" checks stricter, never looser.
CREATE TABLE imported_history (
  id TEXT PRIMARY KEY,
  import_id TEXT NOT NULL,
  source_key TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  at TEXT,
  contact_id TEXT,
  employer_id TEXT,
  to_addr TEXT,
  from_addr TEXT,
  subject TEXT,
  body TEXT,
  state TEXT,
  mode TEXT,
  provider_message_id TEXT,
  detail TEXT
);
CREATE INDEX ix_imported_history_contact ON imported_history(contact_id);
CREATE INDEX ix_imported_history_employer ON imported_history(employer_id, at);
