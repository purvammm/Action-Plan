"""Write a private starter report from a ReachDesk data folder (REACHDESK_HOME).

Output (private; contains names and work addresses): report.md, CSV files and a JSON backup.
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
from reachdesk.discovery.classify import TRACK_LABELS, TRACKS  # noqa: E402
from reachdesk.util import clock  # noqa: E402
from reachdesk.util.text import jloads  # noqa: E402


def md_table(headers, rows) -> str:
    out = ["| " + " | ".join(headers) + " |", "|" + "---|" * len(headers)]
    for r in rows:
        out.append("| " + " | ".join(str(x).replace("|", "/").replace("\n", " ") for x in r) + " |")
    return "\n".join(out)


def market(row) -> str:
    if row.get("remote_scope") == "india":
        return "IN"
    if row.get("remote_scope") == "worldwide":
        return "WW"
    return row.get("primary_country") or "?"


def main(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    ctx = make_context("server")
    db = ctx.db
    now = clock.now_iso()
    run = db.one("SELECT * FROM runs WHERE kind='refresh' ORDER BY started_at DESC LIMIT 1")
    q1 = lambda sql, a=(): db.scalar(sql, a) or 0  # noqa: E731
    credible = db.all("SELECT j.*, e.name AS employer FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE j.duplicate_of IS NULL "
                      "AND j.status='open' AND j.track IN ('software','qa','support','data','training') "
                      "AND j.eligibility IN ('eligible','stretch','uncertain') AND j.origin<>'exploratory'")
    lines = [f"# ReachDesk private starter report\n\nGenerated {now} from `{ctx.paths.home}`. **Private: contains names and work "
             "addresses. Do not publish.** Nothing was sent; Gmail was never connected.\n"]
    lines.append("## Live counts (actual, from public sources fetched on 19 Dec 2026)\n")
    counts = [
        ("Sources checked (job feeds and searches)", q1("SELECT COUNT(*) FROM sources WHERE last_checked_at IS NOT NULL AND kind<>'page'")),
        ("…of which worked", q1("SELECT COUNT(*) FROM sources WHERE last_status='ok' AND kind<>'page'")),
        ("…of which failed (mostly unknown board tokens, recorded)", q1("SELECT COUNT(*) FROM sources WHERE last_status IN ('error','not_found')")),
        ("Employer pages fetched for contact discovery (path B, robots.txt checked)", q1("SELECT COUNT(*) FROM fetch_tasks WHERE state='done'")),
        ("Distinct employers with at least one opening", q1("SELECT COUNT(DISTINCT employer_id) FROM jobs WHERE origin<>'exploratory'")),
        ("Distinct open openings (all fields)", q1("SELECT COUNT(*) FROM jobs WHERE duplicate_of IS NULL AND status='open' AND origin<>'exploratory'")),
        ("Openings in your five tracks", q1("SELECT COUNT(*) FROM jobs WHERE duplicate_of IS NULL AND status='open' AND track IN ('software','qa','support','data','training')")),
        ("Credible openings (eligible, stretch or uncertain) in your five tracks", len(credible)),
        ("…eligible", sum(1 for j in credible if j["eligibility"] == "eligible")),
        ("…stretch", sum(1 for j in credible if j["eligibility"] == "stretch")),
        ("…uncertain (mostly sponsorship or language unclear)", sum(1 for j in credible if j["eligibility"] == "uncertain")),
        ("Named people identified", q1("SELECT COUNT(*) FROM contacts WHERE kind='person'")),
        ("Team inboxes identified", q1("SELECT COUNT(*) FROM contacts WHERE kind='inbox'")),
        ("Exact work addresses retrieved and sealed (distinct)", q1("SELECT COUNT(*) FROM contacts WHERE email_evidence_id IS NOT NULL")),
        ("…published for candidate questions or applications (eligible route)", q1("SELECT COUNT(*) FROM contacts WHERE route_state='published'")),
        ("…needs review (evidence missing)", q1("SELECT COUNT(*) FROM contacts WHERE route_state='needs_review'")),
        ("Named people with no public address (manual route only)", q1("SELECT COUNT(*) FROM contacts WHERE route_state='no_email'")),
        ("Drafts prepared for your review (one best route per employer)", q1("SELECT COUNT(*) FROM drafts WHERE state='review'")),
        ("Approved / sent", "0 / 0"),
    ]
    lines.append(md_table(["Measure", "Count"], counts))
    lines.append("\nAddresses excluded during discovery (privacy, accommodation, fraud-report, agency, union, legal, sales, "
                 "press, support or portal-only contexts) are not stored. "
                 f"Last run report:\n\n```\n{(run or {}).get('report', '')}\n```\n")

    # coverage
    lines.append("## Coverage by market and track (credible openings / with an eligible email route)\n")
    rows = []
    mk_codes = [m["code"] for m in db.all("SELECT code FROM markets WHERE enabled=1 ORDER BY tier, code")]
    routes = {r["job_id"] for r in db.all("SELECT cj.job_id FROM contact_jobs cj JOIN contacts c ON c.id=cj.contact_id "
                                         "WHERE c.route_state='published' AND c.status='active'")}
    for mk in mk_codes:
        cells = []
        for t in TRACKS:
            js = [j for j in credible if market(j) == mk and j["track"] == t]
            cells.append(f"{len(js)} / {sum(1 for j in js if j['id'] in routes)}")
        rows.append([geo.country_name(mk) if mk != "WW" else "Worldwide remote"] + cells)
    lines.append(md_table(["Market"] + [TRACK_LABELS[t] for t in TRACKS], rows))
    lines.append("\nRussia: hh.ru's API now refuses unauthenticated requests (HTTP 403 on 19 Dec 2026), so Russian coverage "
                 "relies on manual search links in Discover. Several Gulf and Asian employers use ATSs without public APIs; "
                 "add their careers pages in Discover → Add a company.\n")

    # sources that worked / failed
    ok = db.all("SELECT kind, locator, yield_jobs, last_checked_at FROM sources WHERE last_status='ok' AND kind<>'page' ORDER BY yield_jobs DESC LIMIT 25")
    bad = db.all("SELECT kind, locator, last_http, last_checked_at FROM sources WHERE last_status IN ('error','not_found') ORDER BY kind LIMIT 25")
    lines.append("## Source adapters tested on live public endpoints\n")
    lines.append("Working examples (top 25 by openings):\n\n" + md_table(["Adapter", "Board / query", "Openings", "Checked (UTC)"],
                 [[r["kind"], r["locator"], r["yield_jobs"], r["last_checked_at"]] for r in ok]))
    lines.append("\nFailed examples (first 25; all recorded with HTTP status):\n\n" + md_table(["Adapter", "Board", "HTTP", "Checked (UTC)"],
                 [[r["kind"], r["locator"], r["last_http"], r["last_checked_at"]] for r in bad]))
    by_kind = db.all("SELECT kind, COUNT(*) n, SUM(last_status='ok') ok, SUM(yield_jobs) jobs, SUM(yield_emails) emails FROM sources GROUP BY kind")
    lines.append("\nJob discovery versus contact discovery by source:\n\n" + md_table(
        ["Source", "Sources", "Worked", "Openings", "Sealed address retrievals"],
        [[r["kind"], r["n"], r["ok"], r["jobs"] or 0, r["emails"] or 0] for r in by_kind]))

    # review queue
    q = services.review_queue(db)
    lines.append(f"\n## First review queue ({len(q['queue'])} items; {q['total_in_review']} drafts in review)\n")
    lines.append(f"Track counts {q['track_counts']}; gaps {q['gaps'] or 'none'}. {q['note']} Most eligible email routes today are "
                 "Swedish vacancies whose ads list a contact person (Arbetsförmedlingen's open data). Indian postings on the "
                 "job-board APIs rarely publish a recruiter address, so most Indian opportunities appear under "
                 "'apply officially' below.\n")
    rows = []
    for r in q["queue"]:
        rows.append([TRACK_LABELS.get(r["track"], r["track"]), r["employer_name"], r["contact_name"] or r["contact_label"],
                     r["email"], r["primary_country"], r["score"], r["subject"]])
    lines.append(md_table(["Track", "Employer", "Contact", "Address", "Country", "Score", "Subject"], rows))

    # international
    intl = [j for j in credible if market(j) not in ("IN",) and j["sponsorship"] == "explicit_sponsored"]
    intl.sort(key=lambda j: j["posted_at"] or "", reverse=True)
    lines.append(f"\n## Strongest international opportunities: sponsorship stated for the opening ({len(intl)})\n")
    lines.append(md_table(["Employer", "Title", "Where", "Track", "Evidence", "Posting"],
                          [[j["employer"], j["title"], f"{j['primary_city'] or ''} {j['primary_country'] or ''}", j["track"],
                            (j["sponsorship_evidence"] or "")[:120], j["canonical_url"]] for j in intl[:25]]))
    unclear = [j for j in credible if market(j) not in ("IN", "WW") and j["sponsorship"] == "unclear" and j["id"] in routes]
    lines.append(f"\n## Sponsorship unclear, with a published contact to ask ({len(unclear)})\n")
    lines.append(md_table(["Employer", "Title", "Where", "Track", "Relocation", "Posting"],
                          [[j["employer"], j["title"], f"{j['primary_city'] or ''} {j['primary_country'] or ''}", j["track"],
                            j["relocation"] or "not stated", j["canonical_url"]] for j in unclear[:30]]))

    # India application-only
    apps = [a for a in services.application_only(db, 400) if (a.get("primary_country") == "IN" or a.get("remote_scope") == "india")]
    lines.append(f"\n## India: best openings with no usable email (apply officially) — top 40 of {len(apps)}\n")
    lines.append(md_table(["Score", "Employer", "Title", "Track", "Eligibility", "Apply"],
                          [[a["score"]["total"], a["employer_name"], a["title"], a["track"], a["eligibility"],
                            a.get("apply_url") or a.get("canonical_url")] for a in apps[:40]]))

    # exploratory routes from employer pages (path B)
    expl = db.all("SELECT e.name, c.email, c.permitted_purpose, ev.source_url FROM contacts c JOIN employers e ON e.id=c.employer_id "
                  "JOIN evidence ev ON ev.id=c.email_evidence_id WHERE e.origin='path_b' AND c.route_state='published'")
    lines.append(f"\n## Exploratory routes found on Indian employer pages (no vacancy implied) — {len(expl)}\n")
    lines.append(md_table(["Employer", "Published address", "Purpose", "Source page"],
                          [[r["name"], r["email"], r["permitted_purpose"], r["source_url"]] for r in expl]))

    # worked example: prefer a queue item whose draft passed every check
    clean = [r for r in q["queue"] if not (r["quality"] or {}).get("issues")]
    ex = (clean or q["queue"] or [None])[0]
    if ex:
        d = services.get_draft(db, ex["id"])
        c = db.one("SELECT * FROM contacts WHERE id=?", (d["contact_id"],))
        ev = db.one("SELECT * FROM evidence WHERE id=?", (c["email_evidence_id"],))
        job = db.one("SELECT * FROM jobs WHERE id=?", (d["job_id"],))
        cmap = db.all("SELECT c.name, c.label, c.title, c.function, c.route_state, c.permitted_purpose FROM contacts c "
                      "WHERE c.employer_id=?", (c["employer_id"],))
        lines.append("\n## Worked example: source → contact choice → draft → approval screen\n")
        lines.append(f"**1. Source.** {ev['source_url']} retrieved {ev['retrieved_at']} by the discovery service, method "
                     f"`{ev['method']}`, sealed with Ed25519 key `{ev['seal_key_id']}`.\n\n> {ev['excerpt'][:600]}\n")
        lines.append(f"**2. The opening.** {job['title']} — {job['primary_city'] or ''} {job['primary_country'] or ''}; track "
                     f"{job['track']}; eligibility {job['eligibility']} ({'; '.join(jloads(job['eligibility_reasons'], []))}); "
                     f"sponsorship {job['sponsorship']}; posted {job['posted_at']}. Posting: {job['canonical_url']}\n")
        lines.append("**3. Contact map for this employer and why this route.**\n\n" + md_table(
            ["Name / inbox", "Title", "Function", "Route", "Purpose"],
            [[x["name"] or x["label"], x["title"] or "", x["function"] or "", x["route_state"], x["permitted_purpose"] or ""] for x in cmap]))
        lines.append(f"\nChosen: {c['name'] or c['label']} — {'; '.join(jloads(c['route_reasons'], []))}. Score "
                     f"{d['score']}/100: {(d['score_breakdown'] or {}).get('one_line', '')}. Biggest uncertainty: "
                     f"{(d['score_breakdown'] or {}).get('uncertainty', '')}.\n")
        lines.append(f"**4. Draft (local rules, no AI).** Subject: {d['subject']}\n\n```\n{d['body']}\n```\n")
        lines.append("Evidence behind each claim:\n\n" + md_table(["Claim", "Kind", "Source"],
                     [[e["claim"], e["kind"], e.get("source") or ""] for e in d["evidence_panel"]]))
        lines.append(f"\nQuality checks: {[(i['severity'], i['message']) for i in d['quality'].get('issues', [])] or 'no issues'}.\n")
        v = batches.freeze(db, ctx.keys, ctx.paths, [d["id"]], "simulation")
        b, it = v["batch"], v["items"][0]
        lines.append("**5. Approval screen (simulation batch frozen for this report, then cancelled — nothing scheduled).**\n")
        lines.append(md_table(["Field", "Value"], [
            ["Mode", "Simulation — fake transport"], ["Sender account", b["sender_account"]], ["Items", b["item_count"]],
            ["Approve before", b["approve_by"]], ["Freeze digest", b["freeze_digest"]], ["To", it["to_addr"]],
            ["Contact", it["contact_name"]], ["Employer · job", f"{it['employer_name']} · {it['job_title']}"],
            ["Address source", it["source_url"]], ["Scheduled (you)", it["scheduled_user_local"]],
            ["Scheduled (them)", it["scheduled_recipient_local"]], ["Window (them)", it["window_recipient_local"]],
            ["Zone basis", it["tz_basis"]], ["Links", ", ".join(it["links"]) or "none"], ["Attachment", it["attachment"]],
            ["Action button", v["action_label"]]]))
        batches.cancel_batch(db, b["id"], "frozen only to illustrate the approval screen in the starter report", "build")
        services.get_draft(db, d["id"])
    # files
    with open(out_dir / "credible_openings.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["employer", "title", "track", "market", "city", "eligibility", "sponsorship", "relocation", "posted_at", "url", "has_email_route"])
        for j in sorted(credible, key=lambda j: (j["track"], market(j), j["posted_at"] or "")):
            w.writerow([portability.csv_safe(x) for x in [j["employer"], j["title"], j["track"], market(j), j["primary_city"],
                        j["eligibility"], j["sponsorship"], j["relocation"], j["posted_at"], j["canonical_url"], j["id"] in routes]])
    (out_dir / "contacts.csv").write_text(portability.export_csv(db, "contacts"), encoding="utf-8")
    portability.export_backup(db, out_dir / "reachdesk-starter-backup.json", compact=True)
    (out_dir / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({"report": str(out_dir / "report.md"), "credible": len(credible), "queue": len(q["queue"])}, indent=1))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
