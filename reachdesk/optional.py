"""Optional paid or external services. All OFF by default with a zero budget.

* Contact enrichment: Hunter Domain Search (source-backed addresses only; pattern guesses are never used).
  Results are research leads. An address becomes usable only after the discovery service independently fetches one
  of the supporting pages and finds the exact address there (normal sealed evidence).
* Model adapter: OpenAI-compatible chat endpoint you configure. Proposes subject/body text only.
* Search API: Brave Search API. Returns URLs that are queued for the normal permitted-page checks.

API keys come from environment variables only (never the database, logs, exports or the browser).
Every call needs an explicit confirmation, a positive budget and is recorded in the usage ledger.
"""
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from urllib.parse import urlencode, urlsplit

from .util import clock
from .util.text import jdumps, random_id


class ServiceDisabled(RuntimeError):
    pass


class BudgetExceeded(RuntimeError):
    pass


def _used(db, service: str) -> float:
    return float(db.scalar("SELECT COALESCE(SUM(units), 0) FROM usage_ledger WHERE service=?", (service,)) or 0)


def _record(db, service: str, units: float, cost: float | None, detail: dict) -> None:
    db.execute("INSERT INTO usage_ledger(service, at, units, cost_estimate, detail) VALUES(?,?,?,?,?)",
               (service, clock.now_iso(), units, cost, jdumps(detail)))
    db.audit("user", f"external.{service}", "usage", None, {"units": units, **{k: v for k, v in detail.items() if k != "query"}})


def default_http(method: str, url: str, headers: dict, body: bytes | None = None, timeout: float = 30.0):
    import requests

    r = requests.request(method, url, headers=headers, data=body, timeout=timeout)
    return r.status_code, {k.lower(): v for k, v in r.headers.items()}, r.content


# ------------------------------------------------------------------------------------------ enrichment
@dataclass
class EnrichmentCandidate:
    address: str
    kind: str
    position: str | None
    department: str | None
    confidence: int | None
    sources: list


class HunterDomainSearch:
    service = "hunter_domain_search"
    endpoint = "https://api.hunter.io/v2/domain-search"
    docs = "https://hunter.io/api-documentation/v2#domain-search"

    def __init__(self, db, http=default_http, api_key: str | None = None):
        self.db, self.http = db, http
        self.api_key = api_key or os.environ.get("HUNTER_API_KEY")

    def settings(self) -> dict:
        return (self.db.get_setting("enrichment") or {}).get("hunter", {})

    def preview(self, domain: str) -> dict:
        s = self.settings()
        return {"service": "Hunter Domain Search", "will_send": {"domain": domain, "limit": 10, "type": "personal+generic"},
                "will_not_send": ["your profile", "drafts", "other contacts", "your Gmail account"],
                "credit_cost": "Hunter bills credits per request (read from the X-Credits-Used response header); "
                               "repeat searches in the same billing period can be free.",
                "budget_credits": s.get("budget_credits", 0), "used_credits": _used(self.db, self.service),
                "enabled": bool(s.get("enabled")), "docs": self.docs,
                "prices_checked": "2026-12-19: Free $0 (50 credits/month), Starter $49/month (2,000 credits), "
                                  "Growth $149/month (10,000), Scale $299/month (25,000). Nothing is bought by ReachDesk."}

    def run(self, domain: str, *, confirm: bool, employer_id: str | None = None) -> dict:
        s = self.settings()
        if not s.get("enabled"):
            raise ServiceDisabled("Hunter enrichment is off (Settings → Optional services)")
        if not confirm:
            raise ServiceDisabled("each external call needs your explicit confirmation")
        if not self.api_key:
            raise ServiceDisabled("set HUNTER_API_KEY in the environment of the ReachDesk process; keys are never stored")
        budget = float(s.get("budget_credits") or 0)
        used = _used(self.db, self.service)
        if budget <= 0 or used + 1 > budget:
            raise BudgetExceeded(f"budget {budget:g} credits, used {used:g}")
        if not domain or "/" in domain or " " in domain:
            raise ValueError("give a bare domain such as example.com")
        url = self.endpoint + "?" + urlencode({"domain": domain, "limit": 10})
        status, headers, body = self.http("GET", url, {"X-API-KEY": self.api_key, "Accept": "application/json"})
        units = float(headers.get("x-credits-used") or (1 if status == 200 else 0))
        _record(self.db, self.service, units, None, {"domain": domain, "status": status})
        if status != 200:
            raise RuntimeError(f"Hunter returned HTTP {status}")
        data = json.loads(body.decode("utf-8")).get("data", {})
        kept, dropped = [], 0
        for e in data.get("emails", []) or []:
            sources = [x for x in (e.get("sources") or []) if str(x.get("uri", "")).startswith(("https://", "http://"))]
            if not sources:
                dropped += 1          # no reviewable supporting page: treated like a pattern guess and dropped
                continue
            cand = EnrichmentCandidate(address=e.get("value"), kind=e.get("type") or "unknown", position=e.get("position"),
                                       department=e.get("department"), confidence=e.get("confidence"), sources=sources[:5])
            kept.append(cand)
            self.db.execute("INSERT INTO leads_inbox(id, kind, payload, state, note, created_at) VALUES(?,?,?,?,?,?)",
                            (random_id("lead"), "enrichment_candidate",
                             jdumps({"address": cand.address, "domain": domain, "employer_id": employer_id,
                                     "provider": "hunter", "position": cand.position, "department": cand.department,
                                     "sources": cand.sources}),
                             "needs_retrieval", "provider-only match: usable only after ReachDesk finds it on a supporting page",
                             clock.now_iso()))
            for src in cand.sources[:2]:
                host = (urlsplit(src["uri"]).hostname or "").lower()
                if host == domain or host.endswith("." + domain):
                    self.db.execute("INSERT INTO fetch_tasks(id, kind, url, employer_id, requested_by, created_at) VALUES(?,?,?,?,?,?)",
                                    (random_id("task"), "page", src["uri"], employer_id, "enrichment source check", clock.now_iso()))
        return {"kept": len(kept), "dropped_without_sources": dropped, "credits_used": units,
                "note": "Candidates are leads only. Supporting pages on the employer's own site were queued for the normal checks."}


# ------------------------------------------------------------------------------------------ model adapter
class OpenAICompatibleModel:
    service = "model"

    def __init__(self, db, http=default_http, api_key: str | None = None):
        self.db, self.http = db, http
        self.api_key = api_key or os.environ.get("REACHDESK_MODEL_API_KEY")

    def settings(self) -> dict:
        return self.db.get_setting("model_adapter") or {}

    def payload(self, draft: dict, facts: list[dict]) -> dict:
        s = self.settings()
        share = set(s.get("share_fields") or [])
        ctx = {}
        if "job_title" in share:
            ctx["job_title"] = (draft.get("job") or {}).get("title")
        if "employer_name" in share:
            ctx["employer"] = (draft.get("employer") or {}).get("name")
        if "approved_fact_text" in share:
            ctx["facts"] = [f["claim"] for f in facts if f.get("may_appear")][:6]
        if "draft_text" in share:
            ctx["draft_subject"], ctx["draft_body"] = draft["subject"], draft["body"]
        instructions = ("Improve the wording of this short job-enquiry email. Keep every fact; add no new facts, names, "
                        "numbers, links or attachments; keep one question; 55-110 words; plain text. Reply as JSON with "
                        "keys subject and body.")
        return {"model": s.get("model"), "messages": [{"role": "system", "content": instructions},
                                                       {"role": "user", "content": json.dumps(ctx, ensure_ascii=False)}]}

    def propose(self, draft: dict, facts: list[dict], *, confirm: bool) -> dict:
        s = self.settings()
        if not s.get("enabled"):
            raise ServiceDisabled("the model adapter is off (Settings → Optional services)")
        if not confirm:
            raise ServiceDisabled("each external call needs your explicit confirmation")
        endpoint = s.get("endpoint") or ""
        if not endpoint.startswith("https://"):
            raise ServiceDisabled("configure an https endpoint first")
        budget = float(s.get("budget_usd") or 0)
        per_call = float(s.get("cost_per_call_usd") or 0.01)
        if budget <= 0 or _used(self.db, self.service) * per_call + per_call > budget:
            raise BudgetExceeded("model budget exhausted or zero")
        body = json.dumps(self.payload(draft, facts)).encode()
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = "Bearer " + self.api_key
        status, _h, raw = self.http("POST", endpoint, headers, body)
        _record(self.db, self.service, 1, per_call, {"status": status, "model": s.get("model")})
        if status != 200:
            raise RuntimeError(f"model endpoint returned HTTP {status}")
        content = json.loads(raw.decode())["choices"][0]["message"]["content"]
        try:
            out = json.loads(content)
        except ValueError:
            raise RuntimeError("model reply was not JSON with subject and body")
        subject, text = str(out.get("subject", ""))[:200], str(out.get("body", ""))[:5000]
        if not subject or not text:
            raise RuntimeError("model reply missing subject or body")
        return {"subject": subject, "body": text,
                "note": "Proposal only. Saving it re-runs every check; recipients, attachments and approvals are untouched."}


# ------------------------------------------------------------------------------------------ search API
class BraveSearch:
    service = "search_api"
    endpoint = "https://api.search.brave.com/res/v1/web/search"

    def __init__(self, db, http=default_http, api_key: str | None = None):
        self.db, self.http = db, http
        self.api_key = api_key or os.environ.get("BRAVE_SEARCH_API_KEY")

    def run(self, query: str, *, confirm: bool, market: str | None = None, track: str | None = None) -> dict:
        s = self.db.get_setting("search_api") or {}
        if not s.get("enabled") or s.get("provider") != "brave":
            raise ServiceDisabled("the search API is off (Settings → Optional services)")
        if not confirm or not self.api_key:
            raise ServiceDisabled("needs your confirmation and BRAVE_SEARCH_API_KEY in the environment")
        if float(s.get("budget_queries") or 0) <= _used(self.db, self.service):
            raise BudgetExceeded("search budget exhausted or zero")
        url = self.endpoint + "?" + urlencode({"q": query[:300], "count": 10})
        status, _h, raw = self.http("GET", url, {"X-Subscription-Token": self.api_key, "Accept": "application/json"})
        _record(self.db, self.service, 1, None, {"status": status, "query": query[:120]})
        if status != 200:
            raise RuntimeError(f"search API returned HTTP {status}")
        results = (json.loads(raw.decode()).get("web") or {}).get("results", [])
        n = 0
        for r in results:
            u = str(r.get("url") or "")
            if u.startswith("https://"):
                self.db.execute("INSERT INTO fetch_tasks(id, kind, url, requested_by, created_at) VALUES(?,?,?,?,?)",
                                (random_id("task"), "page", u, "search api", clock.now_iso()))
                n += 1
        self.db.execute("INSERT INTO search_log(market, track, query, mode, engine, url, result_count, at) VALUES(?,?,?,?,?,?,?,?)",
                        (market, track, query[:300], "executed", "brave", None, len(results), clock.now_iso()))
        return {"results": len(results), "queued_for_checks": n}
