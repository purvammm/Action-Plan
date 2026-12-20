"""Write a private starter report from a ReachDesk data folder (REACHDESK_HOME).

People first: companies, people, work addresses, Remote from India labels and the first review queue. Vacancies
appear only as a count for the optional job search.

Output (private; contains names and work addresses): report.md, people.csv, contacts.csv and a JSON backup.
Usage:  REACHDESK_HOME=... python scripts/starter_report.py OUTPUT_DIR
Nothing is sent. A one-item simulation batch is frozen to show the approval screen, then cancelled.
"""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from reachdesk import batches, portability, services  # noqa: E402
from reachdesk.app_context import make_context  # noqa: E402
from reachdesk.data import geo  # noqa: E402
from reachdesk.people.eligibility import LABELS  # noqa: E402
from reachdesk.util import clock  # noqa: E402

COUNT_LABELS = [("companies_found", "Companies found"), ("companies_checked", "…whose own pages were checked for people"),
                ("people_found", "People found (named)"), ("team_inboxes", "Team inboxes found"),
                ("work_emails_located", "Work emails located (sealed, with source)"),
                ("eligible_recipients", "Eligible recipients (address and purpose decided)"),
                ("needs_your_decision", "Need your decision on purpose"),
                ("inferred_addresses_not_used", "Inferred or unsupported addresses (shown, never used)"),
                ("drafts", "Drafts"), ("approvals", "Approvals"), ("replies", "Replies recorded"),
                ("useful_replies", "Useful replies"), ("jobs_in_database", "Vacancies stored (optional job search)")]


def md_table(headers, rows) -> str:
    out = ["| " + " | ".join(headers) + " |", "|" + "---|" * len(headers)]
    for r in rows:
        out.append("| " + " | ".join(str(x if x is not None else "").replace("|", "/").replace("\n", " ") for x in r) + " |")
    return "\n".join(out)


def country(code: str | None) -> str:
    if not code or code == "?":
        return "not stated"
    return "Worldwide" if code == "WW" else geo.country_name(code)


def authority(value: str | None) -> str:
    if not value or value == "not_stated":
        return "not stated (never inferred from seniority)"
    return value.replace("_", " ")


def all_people(db) -> list[dict]:
    rows, page = [], 1
    while True:
        res = services.people_rows(db, {"limit": 500, "page": page, "sort": "relevance"})
        rows += res["rows"]
        if page >= (res["pages"] or 1):
            return rows
        page += 1


def main(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    ctx = make_context("server")
    db = ctx.db
    s = services.find_summary(db)
    c = s["counts"]
    lines = [f"# ReachDesk private starter report\n\nGenerated {clock.now_iso()} from `{ctx.paths.home}`. **Private: "
             "contains names and work addresses. Do not publish.** Nothing was sent; Gmail was never connected.\n"]
    run = s.get("run")
    if run:
        lines.append(f"Latest Find people run: {run['status']}, started {run['started_at']}, finished "
                     f"{run['finished_at'] or '—'}.\n")
    else:
        lines.append("No Find people run yet. Start one from Find people (or `reachdesk find`).\n")

    lines.append("## Counts (each measured separately)\n")
    lines.append(md_table(["Measure", "Count"], [[label, c.get(key, 0)] for key, label in COUNT_LABELS]))
    lines.append("\nAddress classes: " + ", ".join(f"{k.replace('_', '-')} {v}" for k, v in
                                                   sorted(s["address_classes"].items())) +
                 ". Only published addresses, and provider-reported ones when you allow them and approve the person, "
                 "can reach the send queue.\n")

    lines.append("## By country\n")
    lines.append(md_table(["Country", "Companies", "People", "Work emails"],
                          [[country(r["country"]), r["companies"], r["people"], r["emails"]] for r in s["by_country"]]))
    lines.append("\n## By remote eligibility (Remote from India)\n")
    lines.append(md_table(["Label", "Companies", "People", "Work emails"],
                          [[LABELS.get(r["label"], r["label"]), r["companies"], r["people"], r["emails"]]
                           for r in s["by_remote_label"]]))
    lines.append("\n## By role\n")
    lines.append(md_table(["Contact type", "People", "Work emails"],
                          [[r["role"].replace("_", " "), r["people"], r["emails"]] for r in s["by_role"]]))
    lines.append("\n## By source\n")
    lines.append(md_table(["Source", "People", "With an address"],
                          [[r["source"], r["people"], r["with_address"]] for r in s["by_source"]]))

    remote = services.remote_rows(db, {"limit": 500})["rows"]
    lines.append(f"\n## Remote from India: companies and evidence ({len(remote)})\n")
    lines.append("A listing, a directory tag, “remote” or “APAC” never proves India is accepted; the label comes from the "
                 "strongest source (your override, then the company's own page, then a directory, then a listing).\n")
    lines.append(md_table(["Company", "Label", "Basis", "HQ", "Permitted locations", "People", "Emails"],
                          [[r["name"], r.get("label_text") or LABELS.get(r["remote_label"], r["remote_label"] or "—"),
                            (r["remote_label_basis"] or "")[:160], country(r["hq_country"]),
                            ", ".join(r["permitted_locations"] or []) or "not stated", r["people"], r["emails"]]
                           for r in remote]))

    people = all_people(db)
    lines.append(f"\n## People (top 60 of {len(people)} by relevance; no points are ever given for a vacancy)\n")
    lines.append(md_table(["Name", "Title", "Company", "Country", "Team", "Work email", "Address", "Source", "Checked",
                           "Restrictions", "Last contact"],
                          [[p["name"] or p["label"], p["title"] or "", p["company"], country(p["country"] or p["hq_country"]),
                            p["team"] or "", p["email"] or "—", p["address_label"], p["source_ref"] or "",
                            (p["checked_at"] or "")[:10], "; ".join(p["restrictions"]) or "none",
                            (p["last_contacted_at"] or "")[:10] or "never"] for p in people[:60]]))

    # First review queue: drafts for people whose address and purpose are decided. Nothing is scheduled.
    prepared = services.prepare_review_drafts(db, max_new=60, mode="people")
    review = db.all("SELECT d.id, d.subject, d.score, d.view, d.style, d.quality, c.name, c.label, c.email, "
                    "e.name AS employer FROM drafts d JOIN contacts c ON c.id=d.contact_id JOIN employers e "
                    "ON e.id=d.employer_id WHERE d.state='review' ORDER BY d.score DESC, d.id LIMIT 20")
    lines.append(f"\n## First review queue ({len(review)} shown; {prepared} drafted for this report)\n")
    lines.append("Broad discovery never sends anything. Only the exact items you freeze and approve are scheduled.\n")
    lines.append(md_table(["Company", "To", "Address", "View", "Style", "Relevance", "Subject"],
                          [[r["employer"], r["name"] or r["label"], r["email"], r["view"], r["style"], r["score"],
                            r["subject"]] for r in review]))

    clean = [r for r in review if not any(i.get("severity") == "block" for i in
                                          (json.loads(r["quality"] or "{}").get("issues") or []))]
    example, held = None, []
    for r in clean:   # the first draft every send check would accept today (cooldowns, suppressions, windows)
        plan = batches.plan(db, ctx.keys, [r["id"]], "simulation")
        if plan["included"]:
            example = r
            break
        held += [f"{r['name'] or r['label']}: {x['message']}" for e in plan["excluded"] for x in e["reasons"]][:1]
    if example:
        d = services.get_draft(db, example["id"])
        ct = db.one("SELECT * FROM contacts WHERE id=?", (d["contact_id"],))
        ev = db.one("SELECT * FROM evidence WHERE id=?", (ct["email_evidence_id"],))
        lines.append("\n## Worked example: source → person → enquiry → approval screen\n")
        lines.append(f"**1. Source.** {ev['source_url']} retrieved {ev['retrieved_at']}, method `{ev['method']}`, sealed "
                     f"with key `{ev['seal_key_id']}`.\n\n> {(ev['excerpt'] or '')[:600]}\n")
        lines.append(f"**2. Person.** {ct['name'] or ct['label']}, {ct['title'] or 'no title'} "
                     f"({(ct['contact_type'] or '').replace('_', ' ')}); hiring authority "
                     f"{authority(ct['hiring_authority'])}. No vacancy involved.\n")
        lines.append(f"**3. Enquiry (local rules, no AI).** Subject: {d['subject']}\n\n```\n{d['body']}\n```\n")
        lines.append("Subject options: " + "; ".join(f"{o['text']}{' (recommended)' if o.get('recommended') else ''}"
                                                     for o in d.get("subject_options") or []) + "\n")
        lines.append(f"Checks: {[(i['severity'], i['message']) for i in d['quality'].get('issues', [])] or 'no issues'}.\n")
        v = batches.freeze(db, ctx.keys, ctx.paths, [d["id"]], "simulation")
        b, it = v["batch"], v["items"][0]
        lines.append("**4. Approval screen (simulation batch frozen for this report, then cancelled; nothing scheduled).**\n")
        lines.append(md_table(["Field", "Value"], [
            ["Mode", "Simulation (fake transport)"], ["Sender account", b["sender_account"]], ["Items", b["item_count"]],
            ["Approve before", b["approve_by"]], ["Freeze digest", b["freeze_digest"]], ["To", it["to_addr"]],
            ["Contact", it["contact_name"]], ["Company", it["employer_name"]], ["View", it["view"]],
            ["Address source", it["source_url"]], ["Scheduled (you)", it["scheduled_user_local"]],
            ["Scheduled (them)", it["scheduled_recipient_local"]], ["Window (them)", it["window_recipient_local"]],
            ["Zone basis", it["tz_basis"]], ["Links", ", ".join(it["links"]) or "none"], ["Attachment", it["attachment"]],
            ["Action button", v["action_label"]]]))
        batches.cancel_batch(db, b["id"], "frozen only to illustrate the approval screen in the starter report", "build")
    else:
        lines.append("\nNo draft passes every check today, so there is no worked example. "
                     + (f"Held back: {'; '.join(held[:5])}. " if held else "")
                     + "Decide the purpose for a few people in Find people, then run this again.\n")

    js = db.get_setting("job_search") or {}
    lines.append(f"\n## Job search (optional)\n\nJob search is {'on' if js.get('enabled') else 'off'}. Vacancies stored: "
                 f"{c.get('jobs_in_database', 0)}. Find people never needs a vacancy.\n")

    with open(out_dir / "people.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["name", "title", "company", "country", "team", "contact_type", "work_email", "address_class",
                    "source", "checked_at", "confidence", "restrictions", "last_contacted_at"])
        for p in people:
            w.writerow([portability.csv_safe(x) for x in [
                p["name"] or p["label"], p["title"], p["company"], p["country"] or p["hq_country"], p["team"],
                p["contact_type"], p["email"], p["email_class"], p["source_ref"], p["checked_at"], p["confidence"],
                "; ".join(p["restrictions"]), p["last_contacted_at"]]])
    (out_dir / "contacts.csv").write_text(portability.export_csv(db, "contacts"), encoding="utf-8")
    portability.export_backup(db, out_dir / "reachdesk-starter-backup.json", compact=True)
    (out_dir / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({"report": str(out_dir / "report.md"), "people": len(people), "review_queue": len(review)}, indent=1))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: REACHDESK_HOME=... python scripts/starter_report.py OUTPUT_DIR")
    main(Path(sys.argv[1]))
