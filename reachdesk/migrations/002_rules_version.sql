-- Re-assess contacts on unchanged postings when the contact rules improve.
ALTER TABLE sources ADD COLUMN rules_version INTEGER NOT NULL DEFAULT 0;
