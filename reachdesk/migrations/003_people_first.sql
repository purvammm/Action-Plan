-- ReachDesk v2: people-first discovery. A vacancy is optional everywhere in the people workflow.
-- db.migrate() copies the database to backups/pre-migration-003-*.sqlite3 before this runs on existing data.

-- ---------------------------------------------------------------- employers: locations, remote evidence, domains
ALTER TABLE employers ADD COLUMN team_locations TEXT NOT NULL DEFAULT '[]';
ALTER TABLE employers ADD COLUMN remote_policy TEXT;
ALTER TABLE employers ADD COLUMN remote_label TEXT;
ALTER TABLE employers ADD COLUMN remote_label_basis TEXT;
ALTER TABLE employers ADD COLUMN remote_label_checked_at TEXT;
ALTER TABLE employers ADD COLUMN remote_label_override TEXT;
ALTER TABLE employers ADD COLUMN permitted_locations TEXT NOT NULL DEFAULT '[]';
ALTER TABLE employers ADD COLUMN timezone_rules TEXT;
ALTER TABLE employers ADD COLUMN employment_rules TEXT;
ALTER TABLE employers ADD COLUMN sponsorship TEXT;
ALTER TABLE employers ADD COLUMN sponsorship_evidence TEXT;
ALTER TABLE employers ADD COLUMN domain_status TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE employers ADD COLUMN domain_evidence TEXT;
-- A domain suggested by a directory or listing. It becomes official_domain only after the homepage names the company.
ALTER TABLE employers ADD COLUMN candidate_domain TEXT;
ALTER TABLE employers ADD COLUMN technologies TEXT NOT NULL DEFAULT '[]';
ALTER TABLE employers ADD COLUMN company_size TEXT;
ALTER TABLE employers ADD COLUMN no_contact_evidence TEXT;
ALTER TABLE employers ADD COLUMN people_checked_at TEXT;
ALTER TABLE employers ADD COLUMN directory_checked_at TEXT;

-- Every statement about where an employer hires, what it allows and how to reach it, with its source.
CREATE TABLE employer_evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employer_id TEXT NOT NULL REFERENCES employers(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  value TEXT,
  scope TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  source_url TEXT NOT NULL,
  excerpt TEXT,
  checked_at TEXT NOT NULL,
  UNIQUE(employer_id, kind, source_url, value)
);
CREATE INDEX ix_employer_evidence ON employer_evidence(employer_id, kind);

-- Directory entries are leads with the date each was checked; never proof on their own.
CREATE TABLE directory_entries (
  id TEXT PRIMARY KEY,
  directory TEXT NOT NULL,
  entry_url TEXT NOT NULL,
  employer_id TEXT REFERENCES employers(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  website TEXT,
  careers_url TEXT,
  region TEXT,
  remote_policy TEXT,
  payload TEXT NOT NULL DEFAULT '{}',
  content_sha256 TEXT,
  first_seen_at TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  UNIQUE(directory, entry_url)
);
CREATE INDEX ix_directory_entries_employer ON directory_entries(employer_id);

-- ---------------------------------------------------------------- contacts: actual roles, address class, sources
ALTER TABLE contacts ADD COLUMN contact_type TEXT;
ALTER TABLE contacts ADD COLUMN team TEXT;
ALTER TABLE contacts ADD COLUMN seniority_label TEXT;
ALTER TABLE contacts ADD COLUMN hiring_authority TEXT NOT NULL DEFAULT 'not_stated';
ALTER TABLE contacts ADD COLUMN email_class TEXT;
ALTER TABLE contacts ADD COLUMN deliverability TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE contacts ADD COLUMN best_route TEXT;
ALTER TABLE contacts ADD COLUMN fields TEXT NOT NULL DEFAULT '[]';
ALTER TABLE contacts ADD COLUMN first_seen_at TEXT;
ALTER TABLE contacts ADD COLUMN last_seen_at TEXT;
ALTER TABLE contacts ADD COLUMN relevance INTEGER;
ALTER TABLE contacts ADD COLUMN relevance_breakdown TEXT;
CREATE INDEX ix_contacts_type ON contacts(contact_type);
CREATE INDEX ix_contacts_class ON contacts(email_class);

CREATE TABLE contact_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  source_kind TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  provider_record TEXT,
  name TEXT,
  title TEXT,
  team TEXT,
  location TEXT,
  email TEXT,
  email_class TEXT,
  confidence INTEGER,
  excerpt TEXT,
  retrieved_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  UNIQUE(contact_id, source_kind, source_ref)
);
CREATE INDEX ix_contact_sources_contact ON contact_sources(contact_id);

-- Inferred (pattern-guessed) and unsupported addresses: shown with their label, never sendable, never sealed.
CREATE TABLE candidate_addresses (
  id TEXT PRIMARY KEY,
  contact_id TEXT REFERENCES contacts(id) ON DELETE CASCADE,
  employer_id TEXT,
  address TEXT NOT NULL,
  address_key TEXT NOT NULL,
  class TEXT NOT NULL CHECK (class IN ('inferred','unsupported','provider_reported')),
  provider TEXT NOT NULL,
  provider_record TEXT,
  confidence INTEGER,
  verification TEXT,
  sources TEXT NOT NULL DEFAULT '[]',
  retrieved_at TEXT NOT NULL,
  note TEXT,
  UNIQUE(address_key, provider)
);
CREATE INDEX ix_candidate_addresses_contact ON candidate_addresses(contact_id);

-- ---------------------------------------------------------------- people searches (pause/resume, incremental, pagination)
CREATE TABLE people_searches (
  id TEXT PRIMARY KEY,
  name TEXT,
  params TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_run_id TEXT
);

CREATE TABLE search_tasks (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  search_id TEXT,
  stage INTEGER NOT NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  employer_id TEXT,
  cursor TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_at TEXT,
  detail TEXT,
  result TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT,
  UNIQUE(run_id, kind, target, cursor)
);
CREATE INDEX ix_search_tasks_run ON search_tasks(run_id, state, stage);

CREATE TABLE page_cache (
  url TEXT PRIMARY KEY,
  employer_id TEXT,
  final_url TEXT,
  status INTEGER,
  content_sha256 TEXT,
  page_kind TEXT,
  fetched_at TEXT NOT NULL,
  rules_version INTEGER NOT NULL DEFAULT 0,
  error TEXT
);

CREATE TABLE company_lists (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL);
CREATE TABLE company_list_members (
  list_id TEXT NOT NULL REFERENCES company_lists(id) ON DELETE CASCADE,
  employer_id TEXT NOT NULL REFERENCES employers(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL,
  PRIMARY KEY (list_id, employer_id)
);

CREATE TABLE connector_state (
  connector TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  detail TEXT,
  last_checked_at TEXT,
  last_success_at TEXT,
  last_error TEXT,
  last_counts TEXT NOT NULL DEFAULT '{}'
);

-- ---------------------------------------------------------------- drafts and frozen items: enquiry metadata
ALTER TABLE drafts ADD COLUMN mode TEXT NOT NULL DEFAULT 'people';
ALTER TABLE drafts ADD COLUMN view TEXT;
ALTER TABLE drafts ADD COLUMN style TEXT;
ALTER TABLE drafts ADD COLUMN target_role TEXT;
ALTER TABLE drafts ADD COLUMN subject_style TEXT;
ALTER TABLE drafts ADD COLUMN subject_options TEXT NOT NULL DEFAULT '[]';
-- Analytics labels. Not part of the signed item hash; `view` is bound separately in new approvals.
ALTER TABLE batch_items ADD COLUMN subject_style TEXT;
ALTER TABLE batch_items ADD COLUMN view TEXT;

-- ---------------------------------------------------------------- vacancy independence for existing data
-- v1 created placeholder "exploratory" jobs so page-found addresses had a vacancy to hang on. They were never
-- vacancies. Detach drafts and contacts from them, then delete them. Contacts and evidence stay.
UPDATE drafts SET job_id = NULL WHERE job_id IN (SELECT id FROM jobs WHERE exploratory = 1);
DELETE FROM contact_jobs WHERE job_id IN (SELECT id FROM jobs WHERE exploratory = 1);
DELETE FROM jobs WHERE exploratory = 1;
UPDATE drafts SET mode = CASE WHEN job_id IS NULL THEN 'people' ELSE 'job' END;

UPDATE contacts SET email_class = CASE
    WHEN route_state = 'blocked' THEN 'blocked'
    WHEN email IS NOT NULL AND email_evidence_id IS NOT NULL THEN 'published'
    ELSE 'unavailable' END
  WHERE email_class IS NULL;
UPDATE contacts SET first_seen_at = created_at, last_seen_at = updated_at WHERE first_seen_at IS NULL;
UPDATE employers SET domain_status = 'verified' WHERE official_domain IS NOT NULL AND origin IN ('seed', 'user', 'path_b');
UPDATE employers SET domain_status = 'candidate' WHERE official_domain IS NOT NULL AND domain_status = 'unknown';
