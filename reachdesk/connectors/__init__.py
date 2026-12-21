"""Source connectors for people-first discovery, each with a visible status.

Free connectors work without keys. Paid or account-based connectors are off by default with a zero budget and
a zero spending limit; a missing key or an exhausted quota leaves the free path running.
"""
from __future__ import annotations

import json
import os

from ..util import clock
from ..util.text import jdumps, jloads

CHECKED_ON = "2026-12-20"

CONNECTORS: list[dict] = [
    {"id": "remoteintech", "label": "Remote In Tech directory", "kind": "free", "finds": "companies, remote policy, region",
     "docs": "https://github.com/remoteintech/remote-jobs",
     "terms": "Community directory (ISC licence). One archive download per run. Profiles are leads; domains are "
              "confirmed on the employer's own homepage.", "cost": "free"},
    {"id": "himalayas", "label": "Himalayas public API (companies hiring remotely)", "kind": "free",
     "finds": "companies, listing-level location and time-zone restrictions", "docs": "https://himalayas.app/api",
     "terms": "Public JSON API used within its documented limits (clause 30A, API terms 113). The company directory "
              "web pages answer automated clients with a bot challenge, so ReachDesk does not fetch them; it links "
              "to them for you. Listing data counts for that listing only.", "cost": "free (no key)"},
    {"id": "directory_pages", "label": "Directory pages you add", "kind": "free",
     "finds": "companies from association, accelerator, tech-park and business-directory pages",
     "docs": "docs/SOURCES.md#directory-pages", "terms": "robots.txt checked for every page; only outbound company "
                                                        "links are read.", "cost": "free"},
    {"id": "websites", "label": "Company websites", "kind": "free",
     "finds": "people and titles, published work addresses, remote policy, no-contact instructions",
     "docs": "docs/SOURCES.md#company-websites", "terms": "robots.txt, per-host pacing and Retry-After respected; "
                                                         "page budget per company; cached.", "cost": "free"},
    {"id": "search_api", "label": "Brave Search API", "kind": "paid", "finds": "team, author and speaker pages by title",
     "docs": "https://api-dashboard.search.brave.com/documentation/pricing", "key_env": ["BRAVE_SEARCH_API_KEY"],
     "terms": "Prepaid credits; $5.00 per 1,000 web requests with $5 free credit monthly (checked 2026-12-20).",
     "cost": "paid (prepaid credits)"},
    {"id": "hunter", "label": "Hunter Domain Search", "kind": "paid",
     "finds": "names, positions and addresses per domain with provenance (found or inferred) and source URLs",
     "docs": "https://hunter.io/api-documentation/v2#domain-search", "key_env": ["HUNTER_API_KEY"],
     "terms": "Credits per request (X-Credits-Used). Free plan: 50 credits/month, at most 10 results per domain. "
              "Starter $49/month (2,000), Growth $149 (10,000), Scale $299 (25,000), checked 2026-12-20.",
     "cost": "credits"},
    {"id": "apollo_search", "label": "Apollo People Search", "kind": "account",
     "finds": "first names, obfuscated surnames and titles by title, location and employer domain (no addresses)",
     "docs": "https://docs.apollo.io/reference/people-api-search", "key_env": ["APOLLO_API_KEY"],
     "terms": "0 credits. Needs an Apollo account registered with a work email; internal use only (Apollo API terms). "
              "Display limit 50,000 records, 100 per page.", "cost": "0 credits (account needed)"},
    {"id": "apollo_enrich", "label": "Apollo People Enrichment", "kind": "paid",
     "finds": "work address and email status for one Apollo person", "docs": "https://docs.apollo.io/docs/enrich-people-data",
     "key_env": ["APOLLO_API_KEY"],
     "terms": "1 credit per person when an email is returned; personal email and phone reveal are always off "
              "(phone would add 8 credits).", "cost": "credits"},
    {"id": "snov", "label": "Snov.io domain prospects", "kind": "paid",
     "finds": "prospects by domain and position (up to 10 positions per request), then their addresses",
     "docs": "https://snov.io/api", "key_env": ["SNOV_CLIENT_ID", "SNOV_CLIENT_SECRET"],
     "terms": "OAuth client credentials; 60 requests/minute; 1 credit per unique prospects request and 1 per prospect "
              "email. Free plans need test access from Snov.io (book a demo). CSV exports can be imported as leads.",
     "cost": "credits"},
    {"id": "job_feeds", "label": "Vacancy feeds (optional job search)", "kind": "free",
     "finds": "vacancies and contacts named in them (Greenhouse, Lever, Ashby, SmartRecruiters, JobTech, Remotive, Arbeitnow)",
     "docs": "docs/SOURCES.md#optional-job-search", "terms": "Off by default in people searches.", "cost": "free"},
    {"id": "manual", "label": "LinkedIn, Naukri, Indeed, Glassdoor, Himalayas company pages", "kind": "manual",
     "finds": "nothing automatically", "docs": "docs/SOURCES.md#not-automated",
     "terms": "Sign-in walls, bot challenges or terms that do not allow automated collection. ReachDesk builds links "
              "you open yourself; these are not integrations.", "cost": "—"},
]
BY_ID = {c["id"]: c for c in CONNECTORS}


def set_state(db, connector: str, status: str, detail: str | None = None, counts: dict | None = None,
              error: str | None = None, success: bool = False, conn=None) -> None:
    now = clock.now_iso()
    sql = ("INSERT INTO connector_state(connector, status, detail, last_checked_at, last_success_at, last_error, last_counts) "
           "VALUES(?,?,?,?,?,?,?) ON CONFLICT(connector) DO UPDATE SET status=excluded.status, detail=excluded.detail, "
           "last_checked_at=excluded.last_checked_at, last_success_at=COALESCE(excluded.last_success_at, last_success_at), "
           "last_error=COALESCE(excluded.last_error, last_error), last_counts=excluded.last_counts")
    params = (connector, status, (detail or "")[:400] or None, now, now if success else None, (error or "")[:400] or None,
              jdumps(counts or {}))
    if conn is not None:
        conn.execute(sql, params)
    else:
        db.execute(sql, params)


def key_names() -> list[str]:
    return sorted({k for m in CONNECTORS for k in m.get("key_env") or []})


def keys_present_names() -> list[str]:
    """Names (never values) of the provider keys this process can see. On a server only the people-search service
    holds them; it reports the names in its heartbeat so the settings page can say whether a key is installed."""
    return [k for k in key_names() if os.environ.get(k)]


def _keys_present(meta: dict, elsewhere: set | None = None) -> bool:
    return all(os.environ.get(k) or k in (elsewhere or set()) for k in meta.get("key_env") or [])


def _discovery_key_names(db) -> set:
    if os.environ.get("REACHDESK_MODE") != "cloud":
        return set()
    try:
        row = db.one("SELECT detail FROM service_heartbeats WHERE service='discovery'")
        return set((json.loads(row["detail"] or "{}") or {}).get("keys") or []) if row else set()
    except Exception:  # noqa: BLE001 - no heartbeat table or a malformed row: treat as no keys
        return set()


def status_all(db) -> list[dict]:
    from ..config import merged_setting
    from ..optional import used_units

    conn_cfg = merged_setting(db, "connectors")
    enrichment = merged_setting(db, "enrichment")
    search_api = merged_setting(db, "search_api")
    job_search = merged_setting(db, "job_search")
    states = {r["connector"]: r for r in db.all("SELECT * FROM connector_state")}
    elsewhere = _discovery_key_names(db)
    out = []
    for meta in CONNECTORS:
        cid = meta["id"]
        st = states.get(cid) or {}
        if cid == "hunter":
            cfg = {"enabled": enrichment["hunter"].get("enabled"), "budget": enrichment["hunter"].get("budget_credits", 0)}
            used = used_units(db, "hunter_domain_search")
        elif cid == "search_api":
            cfg = {"enabled": search_api.get("enabled") and search_api.get("provider") == "brave",
                   "budget": search_api.get("budget_queries", 0)}
            used = used_units(db, "search_api")
        elif cid in ("apollo_search", "apollo_enrich", "snov"):
            c = conn_cfg.get(cid, {})
            cfg = {"enabled": c.get("enabled"), "budget": c.get("budget_requests", c.get("budget_credits", 0))}
            used = used_units(db, cid)
        elif cid == "job_feeds":
            cfg = {"enabled": job_search.get("enabled"), "budget": None}
            used = None
        elif cid == "manual":
            cfg = {"enabled": False, "budget": None}
            used = None
        else:
            cfg = {"enabled": conn_cfg.get(cid, {}).get("enabled", True), "budget": None}
            used = None
        if meta["kind"] == "manual":
            status, detail = "manual_only", "manual links only (not an integration)"
        elif not cfg["enabled"]:
            status, detail = "off", "off (default)" if meta["kind"] != "free" or cid == "job_feeds" else "turned off"
        elif meta.get("key_env") and not _keys_present(meta, elsewhere):
            if os.environ.get("REACHDESK_MODE") == "cloud":
                status, detail = "needs_key", f"add the key on the server: sudo reachdesk-admin provider-key {cid.split('_')[0]}"
            else:
                status, detail = "needs_key", "set " + " and ".join(meta["key_env"]) + " in the environment"
        elif cfg["budget"] is not None and float(cfg["budget"] or 0) <= 0:
            status, detail = "budget_zero", "budget is 0; set a budget to allow calls"
        elif cfg["budget"] is not None and used is not None and used >= float(cfg["budget"] or 0):
            status, detail = "quota_exhausted", f"budget used ({used:g} of {float(cfg['budget']):g})"
        elif st.get("status") == "quota_exhausted" and (st.get("last_checked_at") or "") >= (st.get("last_success_at") or ""):
            status, detail = "quota_exhausted", st.get("detail") or "provider reported no remaining quota"
        else:
            status = st.get("status") or "ready"
            detail = st.get("detail") or "ready"
        out.append({**meta, "status": status, "detail": detail, "enabled": bool(cfg["enabled"]),
                    "budget": cfg["budget"], "used": used, "last_checked_at": st.get("last_checked_at"),
                    "last_success_at": st.get("last_success_at"), "last_error": st.get("last_error"),
                    "last_counts": jloads(st.get("last_counts"), {})})
    return out


def connector_usable(db, cid: str) -> bool:
    return next((c for c in status_all(db) if c["id"] == cid), {}).get("status") in ("ready", "ok", "partial", "failed")


def dumps(o) -> str:
    return json.dumps(o, ensure_ascii=False, sort_keys=True)
