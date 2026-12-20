"""Backups, CSV export (formula-safe), imports with preview and reversible merge, résumé import, ApplyDesk mapping.

Never exported or imported: approvals, batches as active items, credentials, keys, queued send permissions.
Restoring never restarts an approved campaign and never removes newer suppressions (suppressions are unioned).
Imported addresses never become sendable: they lack a sealed discovery record.
"""
from __future__ import annotations

import csv
import io
import json
import re
import shutil
import sqlite3
import zipfile
from pathlib import Path

from .db import Database
from .util import clock
from .util.text import fold, jdumps, jloads, random_id, sha256_hex, stable_id

BACKUP_FORMAT = "reachdesk-backup"
BACKUP_VERSION = 1
EXPORT_TABLES = ["employers", "sources", "jobs", "contacts", "contact_jobs", "facts", "voice_profile", "drafts",
                 "draft_history", "events", "applications", "reminders", "suppressions", "markets", "policy_checks",
                 "settings", "leads_inbox"]
REDACT_CONTACT_FIELDS = ("name", "label", "email", "email_key", "profile_url", "affiliation_evidence")


def export_backup(db: Database, path: Path, include_evidence: bool = True, compact: bool = False) -> dict:
    """compact=True keeps only openings in your five tracks that are not mismatches (descriptions trimmed)."""
    data = {"format": BACKUP_FORMAT, "version": BACKUP_VERSION, "created_at": clock.now_iso(), "compact": compact,
            "notes": "Approvals, send permissions, credentials and keys are never included.", "tables": {}}
    for t in EXPORT_TABLES:
        if t == "jobs" and compact:
            rows = db.all("SELECT * FROM jobs WHERE (track IN ('software','qa','support','data','training') AND eligibility<>'mismatch') "
                          "OR id IN (SELECT job_id FROM contact_jobs) OR id IN (SELECT job_id FROM drafts WHERE job_id IS NOT NULL)")
            for r in rows:
                r["description"] = (r.get("description") or "")[:4000]
            data["tables"][t] = rows
            continue
        data["tables"][t] = db.all(f"SELECT * FROM {t}")
    if include_evidence:
        # Evidence is exported for reference only; its seals cannot be re-used on another install's keys.
        data["tables"]["evidence_reference"] = db.all("SELECT id, address, employer_id, source_url, retrieved_at, method, excerpt "
                                                       "FROM evidence")
    data["history"] = {"batches": db.all("SELECT id, mode, state, item_count, created_at, approved_at FROM batches"),
                       "send_attempts": db.all("SELECT item_id, mode, to_addr, state, dispatched_at, provider_message_id "
                                               "FROM send_attempts")}
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    db.audit("user", "backup.export", None, None, {"path": path.name, "tables": len(data["tables"])})
    return {"path": str(path), "bytes": path.stat().st_size, "tables": {k: len(v) for k, v in data["tables"].items()}}


def preview_restore(db: Database, path: Path) -> dict:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("format") != BACKUP_FORMAT or int(data.get("version", 0)) > BACKUP_VERSION:
        raise ValueError("not a ReachDesk backup, or from a newer version")
    preview = {"created_at": data.get("created_at"), "tables": {}, "conflicts": [], "ignored": [
        "approvals and active batches (never restored)", "credentials and keys (never in backups)"]}
    for t, rows in data["tables"].items():
        if t not in EXPORT_TABLES:
            preview["ignored"].append(f"table {t}")
            continue
        pk = _pk(t)
        new = upd = 0
        for r in rows:
            if pk is None:
                new += 1
                continue
            cur = db.one(f"SELECT * FROM {t} WHERE {pk}=?", (r.get(pk),))
            if cur is None:
                new += 1
            elif any(cur.get(k) != r.get(k) for k in r):
                upd += 1
                if t in ("contacts",) and cur.get("status") != r.get("status"):
                    preview["conflicts"].append({"table": t, "id": r.get(pk), "field": "status",
                                                 "current": cur.get("status"), "backup": r.get("status"),
                                                 "resolution": "keep current (newer stop/reply states win)"})
        preview["tables"][t] = {"rows": len(rows), "new": new, "changed": upd}
    return preview


def _pk(table: str) -> str | None:
    return {"employers": "id", "sources": "id", "jobs": "id", "contacts": "id", "facts": "id", "drafts": "id",
            "applications": "id", "markets": "code", "policy_checks": "region", "settings": "key",
            "leads_inbox": "id", "voice_profile": "id"}.get(table)


def restore(db: Database, path: Path, snapshot_dir: Path) -> dict:
    """Merge a backup. Takes a file snapshot first so the merge can be undone."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("format") != BACKUP_FORMAT:
        raise ValueError("not a ReachDesk backup")
    snap = snapshot(db, snapshot_dir, "pre-restore")
    counts = {}
    with db.tx() as c:
        for t in EXPORT_TABLES:
            rows = data["tables"].get(t, [])
            pk = _pk(t)
            n = 0
            for r in rows:
                r = dict(r)
                if t == "contacts":
                    cur = c.execute("SELECT * FROM contacts WHERE id=?", (r["id"],)).fetchone()
                    # Restored contacts are never sendable by themselves; keep newer stop states.
                    if cur:
                        continue
                    r["email_evidence_id"] = None
                    r["route_state"] = "needs_review" if r.get("email") else r.get("route_state", "no_email")
                    r["missing_evidence"] = jdumps(["fresh retrieval by discovery (restored record)"])
                    r["email_origin"] = "restore"
                if t == "drafts":
                    r["state"] = "review" if r.get("state") in ("frozen", "scheduled") else r.get("state")
                if t == "suppressions":
                    c.execute("INSERT INTO suppressions(kind, value, display, reason, source, created_at) VALUES(?,?,?,?,?,?) "
                              "ON CONFLICT(kind, value) DO NOTHING", (r["kind"], r["value"], r["display"], r["reason"],
                                                                       "restore", r["created_at"]))
                    n += 1
                    continue
                if pk is None:
                    continue
                if c.execute(f"SELECT 1 FROM {t} WHERE {pk}=?", (r[pk],)).fetchone():
                    continue  # current data wins; restore only fills gaps
                cols = [k for k in r.keys() if k in _columns(c, t)]
                try:
                    c.execute(f"INSERT INTO {t} ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})", [r[k] for k in cols])
                    n += 1
                except sqlite3.IntegrityError:
                    continue
            counts[t] = n
        c.execute("INSERT INTO import_log(id, kind, filename, created_at, summary, snapshot_path) VALUES(?,?,?,?,?,?)",
                  (random_id("imp"), "restore", Path(path).name, clock.now_iso(), jdumps(counts), str(snap)))
    db.audit("user", "backup.restore", None, None, counts)
    return {"inserted": counts, "snapshot": str(snap),
            "note": "No approvals or active batches were restored. Restored contacts need fresh discovery before use."}


def _columns(c, table: str) -> set[str]:
    return {r["name"] for r in c.execute(f"PRAGMA table_info({table})").fetchall()}


def snapshot(db: Database, snapshot_dir: Path, label: str) -> Path:
    snapshot_dir = Path(snapshot_dir)
    snapshot_dir.mkdir(parents=True, exist_ok=True)
    dest = snapshot_dir / f"{label}-{clock.now().strftime('%Y%m%dT%H%M%SZ')}.sqlite3"
    src = sqlite3.connect(str(db.path))
    dst = sqlite3.connect(str(dest))
    with dst:
        src.backup(dst)
    src.close()
    dst.close()
    return dest


def undo_import(db: Database, import_id: str) -> dict:
    row = db.one("SELECT * FROM import_log WHERE id=?", (import_id,))
    if not row or not row["snapshot_path"] or row["undone_at"]:
        raise ValueError("nothing to undo")
    # Suppressions added since the snapshot are preserved across the undo.
    keep = db.all("SELECT * FROM suppressions")
    snap = Path(row["snapshot_path"])
    src = sqlite3.connect(str(snap))
    dst = sqlite3.connect(str(db.path))
    with dst:
        src.backup(dst)
    src.close()
    dst.close()
    for s in keep:
        db.execute("INSERT INTO suppressions(kind, value, display, reason, source, created_at) VALUES(?,?,?,?,?,?) "
                   "ON CONFLICT(kind, value) DO NOTHING", (s["kind"], s["value"], s["display"], s["reason"], s["source"],
                                                          s["created_at"]))
    db.execute("UPDATE import_log SET undone_at=? WHERE id=?", (clock.now_iso(), import_id))
    return {"restored_snapshot": str(snap), "suppressions_kept": len(keep)}


# ------------------------------------------------------------------------------------------- CSV
_FORMULA = ("=", "+", "-", "@", "\t", "\r")


def csv_safe(value) -> str:
    s = "" if value is None else str(value)
    if s.startswith(_FORMULA):
        return "'" + s
    return s


def export_csv(db: Database, table: str, redact: bool = False) -> str:
    allowed = {"jobs": "SELECT j.id, e.name AS employer, j.title, j.track, j.primary_country, j.primary_city, j.status, "
                       "j.eligibility, j.sponsorship, j.posted_at, j.canonical_url FROM jobs j JOIN employers e ON e.id=j.employer_id",
               "contacts": "SELECT c.id, e.name AS employer, c.kind, c.name, c.title, c.function, c.email, c.route_state, "
                           "c.permitted_purpose, c.status, c.last_contacted_at FROM contacts c JOIN employers e ON e.id=c.employer_id",
               "employers": "SELECT id, name, official_domain, hq_country, sector, careers_url, last_success_at FROM employers",
               "results": "SELECT bi.id, bi.contact_name, bi.employer_name, bi.job_title, bi.state, bi.scheduled_utc, b.mode "
                          "FROM batch_items bi JOIN batches b ON b.id=bi.batch_id"}
    if table not in allowed:
        raise ValueError("unknown export")
    rows = db.all(allowed[table])
    buf = io.StringIO()
    if not rows:
        return ""
    w = csv.writer(buf)
    cols = list(rows[0].keys())
    w.writerow(cols)
    for r in rows:
        if redact:
            r = {k: ("[redacted]" if k in ("name", "email", "contact_name") and r.get(k) else v) for k, v in r.items()}
        w.writerow([csv_safe(r[c]) for c in cols])
    return buf.getvalue()


def redacted_export(db: Database, path: Path) -> dict:
    """For moving to another AI account: profile, voice, settings and aggregate counts only. No people or addresses."""
    data = {"format": "reachdesk-redacted", "version": 1, "created_at": clock.now_iso(),
            "facts": [{k: f[k] for k in ("id", "category", "label", "claim", "may_appear", "status", "last_confirmed")}
                      for f in db.all("SELECT * FROM facts")],
            "voice": jloads((db.one("SELECT data FROM voice_profile WHERE id=1") or {}).get("data"), {}),
            "settings": {r["key"]: jloads(r["value"]) for r in db.all("SELECT key, value FROM settings")},
            "markets": db.all("SELECT code, name, tier, enabled FROM markets"),
            "counts": {"employers": db.scalar("SELECT COUNT(*) FROM employers"), "jobs": db.scalar("SELECT COUNT(*) FROM jobs"),
                       "contacts": db.scalar("SELECT COUNT(*) FROM contacts")},
            "excluded": "No names, addresses, evidence excerpts, drafts or outcomes."}
    Path(path).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return {"path": str(path)}


# ------------------------------------------------------------------------------------------- imports
def inspect_import(raw: bytes, filename: str) -> dict:
    """Inspect an ApplyDesk JSON/feed or CSV without changing anything."""
    name = filename.lower()
    if name.endswith(".csv"):
        text = raw.decode("utf-8-sig", errors="replace")
        rows = list(csv.DictReader(io.StringIO(text)))
        return {"kind": "csv", "rows": len(rows), "columns": list(rows[0].keys()) if rows else [],
                "mapping": _guess_mapping(list(rows[0].keys()) if rows else []), "sample": rows[:3]}
    data = json.loads(raw.decode("utf-8", errors="replace"))
    shape = _shape(data)
    jobs = _find_job_list(data)
    cols = sorted({k for j in jobs[:50] for k in j.keys()}) if jobs else []
    return {"kind": "json", "top_level": shape, "detected_format": (data.get("format") or data.get("schema") or
                                                                    data.get("version")) if isinstance(data, dict) else None,
            "job_records": len(jobs), "columns": cols, "mapping": _guess_mapping(cols), "sample": jobs[:2]}


def _shape(data, depth=0):
    if depth > 2:
        return type(data).__name__
    if isinstance(data, dict):
        return {k: _shape(v, depth + 1) for k, v in list(data.items())[:25]}
    if isinstance(data, list):
        return [f"list[{len(data)}]", _shape(data[0], depth + 1) if data else None]
    return type(data).__name__


def _find_job_list(data) -> list[dict]:
    if isinstance(data, list) and data and isinstance(data[0], dict):
        return data
    if isinstance(data, dict):
        for key in ("jobs", "applications", "items", "records", "entries", "opportunities", "data"):
            v = data.get(key)
            if isinstance(v, list) and (not v or isinstance(v[0], dict)):
                return v
        for v in data.values():
            if isinstance(v, list) and v and isinstance(v[0], dict) and any(k in v[0] for k in ("title", "company", "url")):
                return v
    return []


def _guess_mapping(cols: list[str]) -> dict:
    want = {"id": ["id", "job_id", "jobid", "uuid", "key"], "title": ["title", "role", "position", "job_title"],
            "company": ["company", "employer", "organisation", "organization", "company_name"],
            "url": ["url", "link", "job_url", "posting_url", "canonical_url"],
            "location": ["location", "city", "country"], "applied_on": ["applied", "applied_on", "applied_at",
                                                                         "application_date", "date_applied"],
            "status": ["status", "stage", "state"], "notes": ["notes", "note", "comments"],
            "email": ["email", "contact_email", "recruiter_email"], "contact_name": ["contact", "contact_name", "recruiter"]}
    out = {}
    low = {c.lower(): c for c in cols}
    for target, options in want.items():
        for o in options:
            if o in low:
                out[target] = low[o]
                break
    return out


def apply_import(db: Database, raw: bytes, filename: str, mapping: dict, snapshot_dir: Path) -> dict:
    """Import jobs/applications. Original file is never modified. Addresses are stored as unverified leads only."""
    info = inspect_import(raw, filename)
    rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig", errors="replace")))) if info["kind"] == "csv" else \
        _find_job_list(json.loads(raw.decode("utf-8", errors="replace")))
    snap = snapshot(db, snapshot_dir, "pre-import")
    m = {**info["mapping"], **(mapping or {})}
    stats = {"jobs": 0, "applications": 0, "duplicates": 0, "address_leads": 0}
    from .discovery import store

    with db.tx() as c:
        for r in rows:
            title = str(r.get(m.get("title", ""), "") or "").strip()
            company = str(r.get(m.get("company", ""), "") or "").strip()
            url = str(r.get(m.get("url", ""), "") or "").strip()
            if not title or not company:
                continue
            eid = store.find_or_create_employer(c, name=company, domain=store.host_domain(url), origin="import")
            ext = str(r.get(m.get("id", ""), "") or url or sha256_hex(title + company)[:16])
            existing = c.execute("SELECT id FROM jobs WHERE canonical_url=? AND canonical_url<>''", (url,)).fetchone() if url else None
            jid = existing["id"] if existing else stable_id("job", "import", eid, ext)
            if existing:
                stats["duplicates"] += 1
            else:
                now = clock.now_iso()
                c.execute("INSERT OR IGNORE INTO jobs(id, employer_id, external_id, canonical_url, apply_url, title, first_seen_at,"
                          " last_seen_at, status, record_state, origin, locations, countries) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                          (jid, eid, ext, url, url, title[:300], now, now, "open", "new", "import",
                           jdumps([{"raw": str(r.get(m.get("location", ""), "") or "")}]), "[]"))
                stats["jobs"] += 1
            applied = str(r.get(m.get("applied_on", ""), "") or "").strip()
            if applied:
                c.execute("INSERT OR IGNORE INTO applications(id, job_id, employer_id, external_ref, submitted_on, confirmed,"
                          " channel, status, note, origin, created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                          (stable_id("app", jid), jid, eid, ext, applied[:10], 1, "imported", str(r.get(m.get("status", ""), "") or ""),
                           str(r.get(m.get("notes", ""), "") or "")[:500], "import", clock.now_iso()))
                stats["applications"] += 1
            addr = str(r.get(m.get("email", ""), "") or "").strip()
            if addr:
                # Lead only. Never sendable without a fresh, sealed retrieval by discovery.
                c.execute("INSERT INTO leads_inbox(id, kind, payload, state, note, created_at) VALUES(?,?,?,?,?,?)",
                          (random_id("lead"), "imported_address", jdumps({"address": addr, "company": company, "url": url}),
                           "needs_retrieval", "imported address: find it on a permitted source before use", clock.now_iso()))
                stats["address_leads"] += 1
        iid = random_id("imp")
        c.execute("INSERT INTO import_log(id, kind, filename, created_at, summary, snapshot_path) VALUES(?,?,?,?,?,?)",
                  (iid, info["kind"], filename, clock.now_iso(), jdumps(stats), str(snap)))
    db.audit("user", "import.applied", "import", iid, stats)
    return {"import_id": iid, **stats, "snapshot": str(snap)}


# ------------------------------------------------------------------------------------------- résumé
def extract_resume_text(raw: bytes, filename: str) -> str:
    name = filename.lower()
    if name.endswith(".txt") or name.endswith(".md"):
        return raw.decode("utf-8", errors="replace")
    if name.endswith(".docx"):
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            xml = z.read("word/document.xml").decode("utf-8", errors="replace")
        xml = re.sub(r"</w:p>", "\n", xml)
        return re.sub(r"<[^>]+>", "", xml)
    if name.endswith(".pdf"):
        try:
            from pypdf import PdfReader  # optional dependency
        except ImportError:
            raise ValueError("PDF text extraction needs the optional 'pypdf' package; paste the text instead")
        reader = PdfReader(io.BytesIO(raw))
        return "\n".join((p.extract_text() or "") for p in reader.pages[:10])
    raise ValueError("supported: .txt, .md, .docx, .pdf (with pypdf)")


def resume_candidates(db: Database, text: str, source: str) -> dict:
    """Propose fact candidates from résumé text. Nothing is added to the fact bank automatically."""
    lines = [l.strip(" •-*\t") for l in text.split("\n") if 25 <= len(l.strip()) <= 220]
    existing = db.all("SELECT id, claim FROM facts WHERE claim<>''")
    created = []
    for line in lines[:80]:
        f = fold(line)
        match = None
        for e in existing:
            ef = fold(e["claim"])
            overlap = len(set(f.split()) & set(ef.split())) / max(1, len(set(ef.split())))
            if overlap > 0.6:
                match = e
                break
        conflict = None
        nums_line = set(re.findall(r"\d+", line))
        if match:
            nums_fact = set(re.findall(r"\d+", match["claim"]))
            if nums_line and nums_fact and nums_line != nums_fact:
                conflict = f"numbers differ from fact {match['id']}: {sorted(nums_fact)} vs {sorted(nums_line)}"
        cid = stable_id("fc", source, line)
        db.execute("INSERT OR IGNORE INTO fact_candidates(id, claim, source, matched_fact_id, conflict, state, created_at)"
                   " VALUES(?,?,?,?,?,?,?)", (cid, line, source, (match or {}).get("id"), conflict, "pending", clock.now_iso()))
        created.append({"id": cid, "claim": line, "matches": (match or {}).get("id"), "conflict": conflict})
    return {"candidates": created, "note": "Nothing was added. Accept a candidate to create or update a fact."}


def store_resume(db: Database, resumes_dir: Path, raw: bytes, filename: str, label: str, track: str | None) -> dict:
    if not filename.lower().endswith(".pdf") or not raw.startswith(b"%PDF-"):
        raise ValueError("résumé attachments must be PDF files")
    if len(raw) > 5_000_000:
        raise ValueError("résumé larger than 5 MB")
    safe = re.sub(r"[^A-Za-z0-9 ._\-()]", "_", Path(filename).name)[:100]
    if not safe.lower().endswith(".pdf"):
        safe += ".pdf"
    sha = sha256_hex(raw)
    rid = stable_id("cv", sha)
    resumes_dir = Path(resumes_dir)
    resumes_dir.mkdir(parents=True, exist_ok=True)
    dest = resumes_dir / f"{rid}.pdf"
    dest.write_bytes(raw)
    db.execute("INSERT OR IGNORE INTO resumes(id, label, track, filename, sha256, size, stored_path, created_at) VALUES(?,?,?,?,?,?,?,?)",
               (rid, label[:80], track, safe, sha, len(raw), str(dest), clock.now_iso()))
    return db.one("SELECT * FROM resumes WHERE id=?", (rid,))


# ------------------------------------------------------------------------------------------- people exports
_PEOPLE_COLS = {
    "first": ["first name", "first_name", "firstname", "given name"],
    "last": ["last name", "last_name", "lastname", "surname", "family name"],
    "name": ["name", "full name", "full_name", "person", "contact name"],
    "email": ["email", "e-mail", "email address", "work email", "emails"],
    "title": ["position", "title", "job title", "job_title", "role", "headline"],
    "company": ["company", "company name", "company_name", "organization", "organisation", "employer", "account name"],
    "domain": ["domain", "company domain", "website", "company url", "company website", "company_website", "url"],
    "country": ["country", "location", "person location", "city"],
    "linkedin": ["linkedin", "linkedin url", "linkedin_url", "person linkedin url", "profile url", "source page"],
}


def import_people_csv(db: Database, raw: bytes, filename: str, source: str = "csv") -> dict:
    """Import a permitted people export (Snov.io, Hunter or Apollo CSV, or your own list). People and companies
    become leads; any address in a row is kept as an 'unsupported' candidate. An imported row alone can never
    authorise a send: only an address ReachDesk retrieves itself and seals can be approved."""
    from .discovery.contacts import registrable
    from .people import store as pstore

    text = raw.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    cols = {(c or "").strip().lower(): c for c in (reader.fieldnames or [])}
    pick = {k: next((cols[a] for a in aliases if a in cols), None) for k, aliases in _PEOPLE_COLS.items()}
    if not (pick["name"] or pick["first"]) or not (pick["company"] or pick["domain"]):
        raise ValueError("the file needs a name column and a company or domain column")
    stats = {"rows": 0, "people": 0, "companies": 0, "address_leads": 0, "skipped": 0}
    src = re.sub(r"[^a-z0-9_]+", "", source.lower())[:20] or "csv"
    now = clock.now_iso()
    with db.tx() as c:
        for row in reader:
            stats["rows"] += 1
            if stats["rows"] > 20000:
                break
            get = lambda k: (row.get(pick[k]) or "").strip() if pick[k] else ""  # noqa: E731
            name = get("name") or " ".join(x for x in [get("first"), get("last")] if x)
            company = get("company")
            dom_raw = get("domain").lower()
            dom = re.sub(r"^https?://", "", dom_raw).split("/", 1)[0].removeprefix("www.") if dom_raw else ""
            dom = registrable(dom) if re.fullmatch(r"[a-z0-9.\-]+\.[a-z]{2,}", dom or "") else None
            if not name or not (company or dom):
                stats["skipped"] += 1
                continue
            emp = None
            if dom:
                emp = c.execute("SELECT * FROM employers WHERE official_domain=? OR candidate_domain=?", (dom, dom)).fetchone()
            if emp is None and company:
                emp = c.execute("SELECT * FROM employers WHERE lower(name)=lower(?)", (company,)).fetchone()
            if emp is None:
                eid = stable_id("emp", dom or fold(company))
                if not c.execute("SELECT 1 FROM employers WHERE id=?", (eid,)).fetchone():
                    c.execute("INSERT INTO employers(id, name, candidate_domain, domain_status, domain_evidence, origin, "
                              "created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)",
                              (eid, (company or dom)[:120], dom, "candidate" if dom else "needs_domain",
                               f"from imported file {filename[:60]}", f"import:{src}", now, now))
                    stats["companies"] += 1
                emp = c.execute("SELECT * FROM employers WHERE id=?", (eid,)).fetchone()
            cid, created = pstore.upsert_person(c, emp, name=name[:80], title=get("title")[:120] or None,
                                                source_kind=f"import:{src}", source_ref=f"{filename[:80]}#row{stats['rows']}",
                                                excerpt=None, location=get("country")[:60] or None)
            stats["people"] += 1 if created else 0
            addr = get("email").split(",")[0].strip()
            if addr and "@" in addr:
                c.execute("INSERT OR IGNORE INTO candidate_addresses(id, contact_id, employer_id, address, address_key, class,"
                          " provider, sources, retrieved_at, note) VALUES(?,?,?,?,?,?,?,?,?,?)",
                          (random_id("cand"), cid, emp["id"], addr[:200], addr.lower()[:200], "unsupported", f"import:{src}",
                           "[]", now, "imported row; cannot authorise a send"))
                stats["address_leads"] += 1
        c.execute("INSERT INTO import_log(id, kind, filename, created_at, summary) VALUES(?,?,?,?,?)",
                  (random_id("imp"), f"people:{src}", filename[:120], now, jdumps(stats)))
    db.audit("user", "import.people", None, None, stats)
    return stats
