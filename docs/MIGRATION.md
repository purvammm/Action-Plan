# Upgrading ReachDesk, and rolling back

## 0.2.0 → 0.3.0 (laptop)

0.3.0 adds cloud mode; on a laptop nothing changes in how you use it. The first time any 0.3.0 command opens the
database it makes a complete copy (`~/.reachdesk/backups/pre-migration-004-YYYYMMDD-HHMMSS.sqlite3`, SQLite's backup
API) and applies `004_cloud.sql` (schema version 3 → 4). The change is additive: saved searches with schedules
(`search_schedules`, `schedule_occurrences`, `schedule_cursors`), lease, attempt, outcome and usage columns on `runs`,
claim columns on `search_tasks`, per-run people and merge records (`run_people`, `merge_log`), owner sign-in tables
(passkeys, sessions, challenges, enrollment and recovery codes, attempts), service heartbeats, backup log, sender
requests and imported history. No existing column changes meaning and no row is deleted.

Upgrade: *Pause all sending*, quit ReachDesk, check out `reachdesk-v2` (or download it), run `./install.sh` again,
start it. Your saved people, drafts and history are where they were; **Saved searches** is new.

Roll back: 0.2.0 runs on the migrated database unchanged (it ignores the new tables and columns; tested by
`test_previous_code_version_runs_on_the_migrated_database`), so checking out the 0.2.0 commit is enough. If you want
the exact 0.2.0 file instead, quit ReachDesk and copy the `pre-migration-004-…` file over
`~/.reachdesk/db/reachdesk.sqlite3` (anything done after the upgrade is not in it).

## Laptop → your own server

The server starts with an empty database (`deploy/install.sh --new`); bringing laptop history is optional and done
with the importer (docs/RUNBOOK.md, section H): dry run first, suppressions and do-not-contact states always win,
past outreach becomes read-only history, and nobody is emailable until discovery finds the address again on the
server. Upgrades on the server use `sudo reachdesk-admin upgrade` (pre-upgrade archive, migration copy, automatic
rollback) and `sudo reachdesk-admin rollback` (docs/RUNBOOK.md, section G).

## 0.1.0 → 0.2.0

0.2.0 keeps your data folder (`~/.reachdesk`, or `REACHDESK_HOME`). The first time any 0.2.0 command opens the
database, it makes a complete copy of it, then applies migration `003_people_first.sql` (schema version 2 → 3).

### What changes in your data

* **Additive schema.** New columns on companies (team locations, remote label and its evidence, permitted
  locations, time-zone and employment rules, candidate and verified domains), contacts (actual role, team,
  hiring authority, address class, first and last seen) and drafts (mode, view, style, target role, subject
  options). New tables: `employer_evidence`, `directory_entries`, `contact_sources`, `candidate_addresses`,
  `people_searches`, `search_tasks`, `page_cache`, `company_lists`, `company_list_members`, `connector_state`.
  Nothing existing is dropped.
* **Placeholder jobs removed.** 0.1.0 created "exploratory" job rows so that addresses found on company pages had
  a vacancy to attach to. They were never vacancies, so the migration deletes them and detaches the drafts and
  contact links that pointed at them. The people, their addresses and their sealed evidence stay. Real vacancies
  from job feeds stay.
* **Address classes.** Contacts with a sealed address become *published*; blocked ones *blocked*; the rest
  *unavailable*. Their purpose state (`published`, `confirmed`, `needs review` …) is unchanged, so anyone who
  needed your decision before still needs it.
* **Backfill on first start** (`services.upgrade_v2`): each contact's actual role is classified from the title, and
  drafts still in review are re-checked against the 0.2.0 writing rules. Drafts written by 0.1.0 usually mention
  your background, so they will show blocking issues: open them and use *Standard wording*, or prepare new drafts.
* **Job search is off** after the upgrade. Turn it on under *Job search (optional)* if you still want vacancy
  feeds. Profile facts are kept but no longer used in emails.
* **Approved items send exactly as approved.** Writing checks run again at freeze and approval, not at send time.
  If an older batch is still scheduled and you no longer want its text, cancel it (or press *Pause all sending*)
  before upgrading.

### Upgrade

1. Press **Pause all sending**, then stop ReachDesk (Ctrl+C in its window).
2. Optional extra copy: `./reachdesk.sh backup` (Windows: `.\reachdesk.bat backup`).
3. Get the 0.2.0 code, for example `git fetch origin && git checkout reachdesk-v2`, or download the branch as a ZIP
   into a new folder.
4. Run the installer again: `./install.sh` (Windows: `powershell -ExecutionPolicy Bypass -File .\install.ps1`).
   Its `setup` step opens the database, makes the copy, applies the migration, runs the backfill and prints
   *Database upgraded; the previous version was saved to …*. (If you skip the installer, `./reachdesk.sh` does the
   same on its first start and prints the same line.)
5. Start ReachDesk: `./reachdesk.sh`.
6. Check: the app opens on **Find people**; your 0.1.0 people appear in the table with address classes;
   `./reachdesk.sh connectors` lists every source and its status.

The copy is `~/.reachdesk/backups/pre-migration-003-YYYYMMDD-HHMMSS.sqlite3`, made with SQLite's backup API
(consistent even while the database is in WAL mode).

### Roll back to 0.1.0

The pre-migration copy is a complete 0.1.0 database. Anything you did in 0.2.0 after the upgrade (new people,
drafts, replies, opt-outs, bounces) is not in it.

1. In 0.2.0, export what you want to keep: Settings → *Export contacts CSV*. Note every person whose status is
   `do_not_contact` or `bounced`, so you can record them again in 0.1.0 before sending anything.
2. Stop ReachDesk.
3. Switch the code back: `git checkout reachdesk` (or use your old 0.1.0 folder).
4. Put the copy back and remove the write-ahead files (pick the newest copy if there are several):

   ```bash
   cp ~/.reachdesk/backups/pre-migration-003-YYYYMMDD-HHMMSS.sqlite3 ~/.reachdesk/db/reachdesk.sqlite3
   rm -f ~/.reachdesk/db/reachdesk.sqlite3-wal ~/.reachdesk/db/reachdesk.sqlite3-shm
   ```

   Windows (PowerShell):

   ```powershell
   Copy-Item "$env:USERPROFILE\.reachdesk\backups\pre-migration-003-YYYYMMDD-HHMMSS.sqlite3" "$env:USERPROFILE\.reachdesk\db\reachdesk.sqlite3" -Force
   Remove-Item "$env:USERPROFILE\.reachdesk\db\reachdesk.sqlite3-wal", "$env:USERPROFILE\.reachdesk\db\reachdesk.sqlite3-shm" -ErrorAction SilentlyContinue
   ```

5. Start 0.1.0 (`./reachdesk.sh`) and re-record the opt-outs and bounces from step 1.

Do not run 0.1.0 on a migrated (version 3) database: it was never tested that way.

### How this was tested

`tests/test_v2_people_first.py::test_migration_from_a_v1_database_keeps_people_and_removes_fake_jobs` builds a
0.1.0 database (migrations 001 and 002) with a person, an exploratory job and a draft, migrates it, and checks that
the job is gone, the draft is detached (`job_id` empty, mode `people`), the person stays with class
*unavailable* and role *engineering manager*, and the pre-migration copy still has schema version 2 and the
original job. The demo and every other test run on freshly migrated databases.
