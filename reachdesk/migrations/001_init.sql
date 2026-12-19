-- ReachDesk schema v1. All timestamps are UTC ISO-8601 'YYYY-MM-DDTHH:MM:SSZ'.

CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);

-- ---------------------------------------------------------------- employer registry
CREATE TABLE employers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  official_domain TEXT,
  alias_domains TEXT NOT NULL DEFAULT '[]',
  partner_domains TEXT NOT NULL DEFAULT '[]',
  hq_country TEXT,
  region TEXT,
  sector TEXT,
  careers_url TEXT,
  careers_verified_at TEXT,
  source_permission TEXT NOT NULL DEFAULT 'allowed',
  portal_only INTEGER NOT NULL DEFAULT 0,
  portal_only_evidence TEXT,
  excluded INTEGER NOT NULL DEFAULT 0,
  exclude_reason TEXT,
  notes TEXT,
  last_success_at TEXT,
  last_error TEXT,
  error_count INTEGER NOT NULL DEFAULT 0,
  origin TEXT NOT NULL DEFAULT 'seed',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX ix_employers_domain ON employers(official_domain);
CREATE INDEX ix_employers_name ON employers(name);

CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  employer_id TEXT REFERENCES employers(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  locator TEXT NOT NULL,
  url TEXT,
  label TEXT,
  market TEXT,
  permission TEXT NOT NULL DEFAULT 'allowed',
  permission_note TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  verified INTEGER NOT NULL DEFAULT 0,
  last_checked_at TEXT,
  last_success_at TEXT,
  last_status TEXT,
  last_http INTEGER,
  etag TEXT,
  last_modified TEXT,
  content_hash TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  next_allowed_at TEXT,
  error_history TEXT NOT NULL DEFAULT '[]',
  yield_jobs INTEGER NOT NULL DEFAULT 0,
  yield_contacts INTEGER NOT NULL DEFAULT 0,
  yield_emails INTEGER NOT NULL DEFAULT 0,
  elapsed_ms_total INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(kind, locator)
);
CREATE INDEX ix_sources_employer ON sources(employer_id);

-- ---------------------------------------------------------------- jobs / hiring signals
CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  employer_id TEXT REFERENCES employers(id) ON DELETE CASCADE,
  source_id TEXT REFERENCES sources(id) ON DELETE SET NULL,
  external_id TEXT,
  requisition_id TEXT,
  canonical_url TEXT,
  apply_url TEXT,
  title TEXT NOT NULL,
  team TEXT,
  department TEXT,
  locations TEXT NOT NULL DEFAULT '[]',
  countries TEXT NOT NULL DEFAULT '[]',
  primary_country TEXT,
  primary_city TEXT,
  workplace TEXT,
  remote_scope TEXT,
  employment_type TEXT,
  description TEXT,
  description_lang TEXT,
  summary_en TEXT,
  posted_at TEXT,
  source_updated_at TEXT,
  deadline TEXT,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  last_changed_at TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  record_state TEXT NOT NULL DEFAULT 'new',
  content_hash TEXT,
  track TEXT,
  track_scores TEXT NOT NULL DEFAULT '{}',
  seniority TEXT,
  years_required REAL,
  grad_window TEXT,
  sponsorship TEXT NOT NULL DEFAULT 'not_applicable',
  sponsorship_evidence TEXT,
  relocation TEXT,
  relocation_evidence TEXT,
  flags TEXT NOT NULL DEFAULT '[]',
  languages_required TEXT NOT NULL DEFAULT '[]',
  salary_text TEXT,
  eligibility TEXT NOT NULL DEFAULT 'unknown',
  eligibility_reasons TEXT NOT NULL DEFAULT '[]',
  stretch INTEGER NOT NULL DEFAULT 0,
  dedup_key TEXT,
  duplicate_of TEXT,
  origin TEXT NOT NULL DEFAULT 'feed',
  exploratory INTEGER NOT NULL DEFAULT 0,
  portal_only INTEGER NOT NULL DEFAULT 0,
  portal_only_evidence TEXT,
  saved INTEGER NOT NULL DEFAULT 0,
  excluded INTEGER NOT NULL DEFAULT 0,
  user_note TEXT,
  score INTEGER,
  score_breakdown TEXT
);
CREATE INDEX ix_jobs_employer ON jobs(employer_id);
CREATE INDEX ix_jobs_status ON jobs(status);
CREATE INDEX ix_jobs_track ON jobs(track);
CREATE INDEX ix_jobs_country ON jobs(primary_country);
CREATE INDEX ix_jobs_dedup ON jobs(dedup_key);
CREATE INDEX ix_jobs_posted ON jobs(posted_at);

-- ---------------------------------------------------------------- sealed evidence (discovery only)
CREATE TABLE evidence (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  address TEXT,
  address_key TEXT,
  employer_id TEXT,
  employer_domain TEXT,
  source_id TEXT,
  source_url TEXT NOT NULL,
  retrieved_at TEXT NOT NULL,
  method TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  context_purpose TEXT,
  person_name TEXT,
  person_title TEXT,
  job_id TEXT,
  content_sha256 TEXT,
  sealed_payload TEXT NOT NULL,
  seal_alg TEXT NOT NULL,
  seal_key_id TEXT NOT NULL,
  seal TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX ix_evidence_address ON evidence(address_key);
CREATE INDEX ix_evidence_source ON evidence(source_url);

CREATE TRIGGER evidence_immutable BEFORE UPDATE ON evidence
BEGIN SELECT RAISE(ABORT, 'evidence records are immutable'); END;

-- Each later re-check of a source records whether the sealed address is still present.
CREATE TABLE evidence_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  evidence_id TEXT NOT NULL REFERENCES evidence(id) ON DELETE CASCADE,
  checked_at TEXT NOT NULL,
  present INTEGER NOT NULL,
  source_status TEXT NOT NULL,
  note TEXT
);
CREATE INDEX ix_evidence_checks ON evidence_checks(evidence_id, checked_at);

-- ---------------------------------------------------------------- contacts
CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  employer_id TEXT REFERENCES employers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  name TEXT,
  label TEXT,
  title TEXT,
  function TEXT,
  location TEXT,
  country TEXT,
  timezone TEXT,
  tz_basis TEXT,
  profile_url TEXT,
  affiliation_evidence TEXT,
  email TEXT,
  email_key TEXT,
  email_evidence_id TEXT REFERENCES evidence(id) ON DELETE SET NULL,
  email_origin TEXT,
  route_state TEXT NOT NULL,
  route_reasons TEXT NOT NULL DEFAULT '[]',
  missing_evidence TEXT NOT NULL DEFAULT '[]',
  permitted_purpose TEXT,
  purpose_approved INTEGER NOT NULL DEFAULT 0,
  confidence INTEGER,
  confidence_reasons TEXT NOT NULL DEFAULT '[]',
  next_action TEXT,
  manual_route_url TEXT,
  last_contacted_at TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  possible_duplicate_of TEXT,
  dedup_note TEXT,
  origin TEXT NOT NULL DEFAULT 'discovery',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_contacts_email ON contacts(email_key) WHERE email_key IS NOT NULL;
CREATE INDEX ix_contacts_employer ON contacts(employer_id);
CREATE INDEX ix_contacts_state ON contacts(route_state);

CREATE TABLE contact_jobs (
  contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  relation TEXT NOT NULL,
  evidence_id TEXT,
  PRIMARY KEY (contact_id, job_id)
);
CREATE INDEX ix_contact_jobs_job ON contact_jobs(job_id);

-- ---------------------------------------------------------------- suppression / do-not-contact
CREATE TABLE suppressions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('address','domain','company')),
  value TEXT NOT NULL,
  display TEXT NOT NULL,
  reason TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(kind, value)
);

-- ---------------------------------------------------------------- profile, voice, resumes
CREATE TABLE facts (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  label TEXT NOT NULL,
  claim TEXT NOT NULL,
  evidence TEXT,
  context TEXT,
  depth TEXT,
  tracks TEXT NOT NULL DEFAULT '[]',
  keywords TEXT NOT NULL DEFAULT '[]',
  may_appear INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'confirmed',
  last_confirmed TEXT,
  source TEXT NOT NULL,
  conflict_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE fact_candidates (
  id TEXT PRIMARY KEY,
  claim TEXT NOT NULL,
  source TEXT NOT NULL,
  matched_fact_id TEXT,
  conflict TEXT,
  state TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

CREATE TABLE voice_profile (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL, updated_at TEXT NOT NULL);

CREATE TABLE resumes (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  track TEXT,
  filename TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  size INTEGER NOT NULL,
  stored_path TEXT NOT NULL,
  previewed_at TEXT,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------- drafts (editable)
CREATE TABLE drafts (
  id TEXT PRIMARY KEY,
  contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  employer_id TEXT,
  purpose TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  alt_subject TEXT,
  alt_body TEXT,
  evidence_panel TEXT NOT NULL DEFAULT '[]',
  quality TEXT NOT NULL DEFAULT '{}',
  attachment_resume_id TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  user_edited INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'review',
  generator TEXT NOT NULL DEFAULT 'local-rules-v1',
  follow_up_of TEXT,
  score INTEGER,
  score_breakdown TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX ix_drafts_contact ON drafts(contact_id);
CREATE INDEX ix_drafts_state ON drafts(state);

CREATE TABLE draft_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  draft_id TEXT NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  edited_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------- batches / approvals / sends
CREATE TABLE batches (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('simulation','live')),
  sender_account TEXT NOT NULL,
  state TEXT NOT NULL,
  item_count INTEGER NOT NULL,
  freeze_digest TEXT NOT NULL,
  created_at TEXT NOT NULL,
  approve_by TEXT NOT NULL,
  approved_at TEXT,
  cancelled_at TEXT,
  cancel_reason TEXT,
  exclusions TEXT NOT NULL DEFAULT '[]',
  summary TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE batch_items (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES batches(id),
  seq INTEGER NOT NULL,
  draft_id TEXT NOT NULL,
  draft_version INTEGER NOT NULL,
  contact_id TEXT NOT NULL,
  employer_id TEXT,
  job_id TEXT,
  purpose TEXT NOT NULL,
  to_addr TEXT NOT NULL,
  evidence_id TEXT NOT NULL,
  evidence_seal_sha256 TEXT NOT NULL,
  contact_name TEXT,
  employer_name TEXT,
  job_title TEXT,
  source_url TEXT,
  from_addr TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  links TEXT NOT NULL DEFAULT '[]',
  attachment_name TEXT,
  attachment_sha256 TEXT,
  attachment_path TEXT,
  attachment_size INTEGER,
  recipient_tz TEXT,
  tz_basis TEXT,
  scheduled_utc TEXT NOT NULL,
  window_start_utc TEXT NOT NULL,
  window_end_utc TEXT NOT NULL,
  item_hash TEXT NOT NULL,
  state TEXT NOT NULL,
  state_reason TEXT,
  claim_worker TEXT,
  claimed_at TEXT,
  updated_at TEXT NOT NULL,
  UNIQUE(batch_id, seq)
);
CREATE INDEX ix_batch_items_state ON batch_items(state, scheduled_utc);
CREATE INDEX ix_batch_items_contact ON batch_items(contact_id);
CREATE INDEX ix_batch_items_employer ON batch_items(employer_id);

CREATE TRIGGER batch_items_frozen BEFORE UPDATE OF
  id, batch_id, seq, draft_id, draft_version, contact_id, employer_id, job_id, purpose, to_addr, evidence_id,
  evidence_seal_sha256, from_addr, subject, body, links, attachment_name, attachment_sha256, attachment_path,
  attachment_size, recipient_tz, scheduled_utc, window_start_utc, window_end_utc, item_hash
ON batch_items
BEGIN SELECT RAISE(ABORT, 'frozen batch item content is immutable'); END;

CREATE TRIGGER batches_frozen BEFORE UPDATE OF id, mode, sender_account, item_count, freeze_digest, created_at ON batches
BEGIN SELECT RAISE(ABORT, 'frozen batch header is immutable'); END;

CREATE TABLE approvals (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES batches(id),
  item_id TEXT NOT NULL UNIQUE REFERENCES batch_items(id),
  nonce TEXT NOT NULL UNIQUE,
  payload TEXT NOT NULL,
  signature TEXT NOT NULL,
  key_id TEXT NOT NULL,
  alg TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  consumed_by TEXT,
  revoked_at TEXT,
  revoke_reason TEXT
);

CREATE TRIGGER approvals_immutable BEFORE UPDATE OF id, batch_id, item_id, nonce, payload, signature, key_id, alg, created_at, expires_at
ON approvals
BEGIN SELECT RAISE(ABORT, 'approval records are immutable'); END;

CREATE TRIGGER approvals_consume_once BEFORE UPDATE OF consumed_at ON approvals
WHEN OLD.consumed_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'approval already consumed'); END;

CREATE TABLE send_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  send_key TEXT NOT NULL UNIQUE,
  item_id TEXT NOT NULL UNIQUE,
  approval_id TEXT NOT NULL UNIQUE,
  worker_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  transport TEXT NOT NULL,
  to_addr TEXT NOT NULL,
  from_addr TEXT NOT NULL,
  employer_id TEXT,
  contact_id TEXT,
  state TEXT NOT NULL,
  checks TEXT NOT NULL DEFAULT '[]',
  provider_message_id TEXT,
  provider_thread_id TEXT,
  provider_detail TEXT,
  error TEXT,
  claimed_at TEXT NOT NULL,
  dispatched_at TEXT,
  finished_at TEXT,
  reconciled_at TEXT,
  reconcile_note TEXT
);
CREATE INDEX ix_send_attempts_time ON send_attempts(dispatched_at);

-- Fake transport outbox (simulation only; cannot deliver mail).
CREATE TABLE sim_outbox (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  to_addr TEXT NOT NULL,
  from_addr TEXT NOT NULL,
  subject TEXT NOT NULL,
  raw_sha256 TEXT NOT NULL,
  raw_size INTEGER NOT NULL,
  accepted_at TEXT NOT NULL
);

CREATE TABLE controls (key TEXT PRIMARY KEY, value TEXT NOT NULL, reason TEXT, updated_at TEXT NOT NULL);
CREATE TABLE company_pauses (employer_id TEXT PRIMARY KEY, reason TEXT NOT NULL, created_at TEXT NOT NULL);

CREATE TABLE worker_lease (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  holder TEXT,
  acquired_at TEXT,
  heartbeat_at TEXT,
  expires_at TEXT,
  pid INTEGER,
  mode TEXT,
  next_due_item TEXT,
  next_due_at TEXT
);
INSERT INTO worker_lease (id) VALUES (1);

-- ---------------------------------------------------------------- audit (append-only)
CREATE TABLE audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail TEXT
);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'audit is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'audit is append-only'); END;

-- ---------------------------------------------------------------- conversations / outcomes
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  contact_id TEXT,
  employer_id TEXT,
  job_id TEXT,
  kind TEXT NOT NULL,
  detail TEXT,
  source TEXT NOT NULL DEFAULT 'manual'
);
CREATE INDEX ix_events_contact ON events(contact_id);
CREATE INDEX ix_events_employer ON events(employer_id);

CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  employer_id TEXT,
  external_ref TEXT,
  submitted_on TEXT,
  confirmed INTEGER NOT NULL DEFAULT 0,
  channel TEXT,
  status TEXT,
  note TEXT,
  origin TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL
);

CREATE TABLE reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id TEXT,
  due_on TEXT NOT NULL,
  kind TEXT NOT NULL,
  note TEXT,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------- discovery runs / coverage / leads
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  pause_requested INTEGER NOT NULL DEFAULT 0,
  params TEXT NOT NULL DEFAULT '{}',
  counts TEXT NOT NULL DEFAULT '{}',
  report TEXT,
  pid INTEGER
);

CREATE TABLE run_sources (
  run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT,
  http_status INTEGER,
  items INTEGER NOT NULL DEFAULT 0,
  new INTEGER NOT NULL DEFAULT 0,
  changed INTEGER NOT NULL DEFAULT 0,
  unchanged INTEGER NOT NULL DEFAULT 0,
  closed INTEGER NOT NULL DEFAULT 0,
  emails INTEGER NOT NULL DEFAULT 0,
  contacts INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  PRIMARY KEY (run_id, source_id)
);

CREATE TABLE retry_queue (
  source_id TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  next_at TEXT NOT NULL,
  last_error TEXT
);

CREATE TABLE fetch_tasks (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  url TEXT NOT NULL,
  employer_id TEXT,
  job_id TEXT,
  requested_by TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT NOT NULL,
  finished_at TEXT,
  result TEXT
);

CREATE TABLE robots_cache (host TEXT PRIMARY KEY, body TEXT, status INTEGER, fetched_at TEXT NOT NULL);

CREATE TABLE markets (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tier INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  cities TEXT NOT NULL DEFAULT '[]',
  local_terms TEXT NOT NULL DEFAULT '[]',
  notes TEXT
);

CREATE TABLE coverage (
  run_id TEXT NOT NULL,
  market TEXT NOT NULL,
  track TEXT NOT NULL,
  searches_executed INTEGER NOT NULL DEFAULT 0,
  searches_suggested INTEGER NOT NULL DEFAULT 0,
  jobs INTEGER NOT NULL DEFAULT 0,
  eligible_jobs INTEGER NOT NULL DEFAULT 0,
  contacts INTEGER NOT NULL DEFAULT 0,
  emails INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  PRIMARY KEY (run_id, market, track)
);

CREATE TABLE search_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT,
  market TEXT,
  track TEXT,
  query TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('executed','suggested')),
  engine TEXT NOT NULL,
  url TEXT,
  result_count INTEGER,
  at TEXT NOT NULL
);

CREATE TABLE leads_inbox (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'new',
  note TEXT,
  created_at TEXT NOT NULL,
  result TEXT
);

-- ---------------------------------------------------------------- compliance notes per region
CREATE TABLE policy_checks (
  region TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  rationale TEXT NOT NULL,
  sources TEXT NOT NULL DEFAULT '[]',
  notices TEXT,
  restrictions TEXT,
  last_checked TEXT,
  checked_by TEXT,
  user_confirmed_at TEXT
);

-- ---------------------------------------------------------------- external-service usage (budgets)
CREATE TABLE usage_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  service TEXT NOT NULL,
  at TEXT NOT NULL,
  units REAL NOT NULL,
  cost_estimate REAL,
  detail TEXT
);

-- ---------------------------------------------------------------- imports (reversible)
CREATE TABLE import_log (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  filename TEXT,
  created_at TEXT NOT NULL,
  summary TEXT NOT NULL,
  snapshot_path TEXT,
  undone_at TEXT
);
