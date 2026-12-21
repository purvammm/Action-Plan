"""Optional paid or account-based services. All OFF by default with a zero budget and a zero spending limit.

* Hunter Domain Search: people, positions and addresses per domain, each with provenance ("found" on public pages,
  or "inferred" from a name pattern) and source URLs. Found addresses with sources become provider-reported;
  inferred ones are shown with that label and never used.
* Apollo People Search: first names, obfuscated surnames and titles. It returns no addresses (0 credits).
* Apollo People Enrichment: one person's work address and email status (credits). Personal email and phone reveal
  are always off.
* Snov.io: prospects by domain and position, then their addresses (credits). Documented REST API.
* Brave Search API: web results for title searches on a company's own site (prepaid credits).
* Model adapter: an OpenAI-compatible endpoint you configure. Proposes wording only; every check re-runs.

Keys come from environment variables only (never the database, logs, exports or the browser). Every call needs a
positive budget, is recorded in the usage ledger and stops at the budget. ReachDesk never buys credits, starts a
trial or falls back to a paid service on its own. Provider deliverability results say nothing about whether
contacting someone is appropriate; that decision is separate.
"""
from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass, field
from urllib.parse import urlencode, urlsplit

from .util import clock
from .util.text import jdumps


class ServiceDisabled(RuntimeError):
    pass


class BudgetExceeded(RuntimeError):
    pass


class QuotaExhausted(BudgetExceeded):
    """The provider itself reports no remaining credits or quota (HTTP 402/429 or a quota error)."""


def used_units(db, service: str) -> float:
    return float(db.scalar("SELECT COALESCE(SUM(units), 0) FROM usage_ledger WHERE service=?", (service,)) or 0)


_used = used_units


def _record(db, service: str, units: float, cost: float | None, detail: dict) -> None:
    db.execute("INSERT INTO usage_ledger(service, at, units, cost_estimate, detail) VALUES(?,?,?,?,?)",
               (service, clock.now_iso(), units, cost, jdumps(detail)))
    db.audit("user", f"external.{service}", "usage", None, {"units": units, **{k: v for k, v in detail.items() if k != "query"}})


def default_http(method: str, url: str, headers: dict, body: bytes | None = None, timeout: float = 30.0):
    if os.environ.get("REACHDESK_TEST_MODE") == "1":
        raise ServiceDisabled("network calls to paid services are disabled in test mode; inject a fake transport")
    import requests

    r = requests.request(method, url, headers=headers, data=body, timeout=timeout)
    return r.status_code, {k.lower(): v for k, v in r.headers.items()}, r.content


@dataclass
class ProviderResult:
    records: list
    raw: str
    endpoint: str
    units: float = 0.0
    total: int | None = None
    status: int = 200
    extra: dict = field(default_factory=dict)


def _quota_error(status: int, body: bytes) -> bool:
    if status in (402, 429):
        return True
    text = (body or b"")[:2000].decode("utf-8", errors="replace").lower()
    return status in (400, 403) and any(w in text for w in ("quota", "credits", "insufficient", "usage limit",
                                                               "rate limit", "upgrade", "exceeded"))


def _mark_quota(db, connector: str, detail: str) -> None:
    from .connectors import set_state

    set_state(db, connector, "quota_exhausted", detail)


class _Provider:
    service = "base"
    connector = "base"
    key_env: tuple = ()

    def __init__(self, db, http=default_http, api_key: str | None = None):
        self.db, self.http = db, http
        self.api_key = api_key if api_key is not None else (os.environ.get(self.key_env[0]) if self.key_env else None)

    def cfg(self) -> dict:
        raise NotImplementedError

    def budget(self) -> float:
        raise NotImplementedError

    def guard(self, confirm: bool, units: float = 1.0, run_cap: float | None = None, run_used: float = 0.0) -> None:
        if not self.cfg().get("enabled"):
            raise ServiceDisabled(f"{self.connector} is off (Settings → Connectors)")
        if not confirm:
            raise ServiceDisabled("each external call needs your explicit confirmation")
        if not self.api_key:
            raise ServiceDisabled(f"set {' and '.join(self.key_env)} in the environment of the ReachDesk process; "
                                  "keys are never stored")
        budget = float(self.budget() or 0)
        used = used_units(self.db, self.service)
        if budget <= 0 or used + units > budget:
            raise BudgetExceeded(f"budget {budget:g}, used {used:g}")
        if run_cap is not None and run_used + units > run_cap:
            raise BudgetExceeded(f"this search's limit of {run_cap:g} reached")


# ------------------------------------------------------------------------------------------ Hunter
@dataclass
class EnrichmentCandidate:
    address: str
    kind: str
    position: str | None
    department: str | None
    confidence: int | None
    sources: list


def hunter_class(e: dict) -> str:
    """found + public source URLs -> provider_reported; inferred -> inferred; anything else -> unsupported."""
    sources = [x for x in (e.get("sources") or []) if str(x.get("uri", "")).startswith(("https://", "http://"))]
    prov = (e.get("provenance") or "").lower()
    if prov == "inferred":
        return "inferred"
    if prov in ("found", "") and sources:
        return "provider_reported"
    return "unsupported"


class HunterDomainSearch(_Provider):
    service = "hunter_domain_search"
    connector = "hunter"
    endpoint = "https://api.hunter.io/v2/domain-search"
    docs = "https://hunter.io/api-documentation/v2#domain-search"
    key_env = ("HUNTER_API_KEY",)

    def cfg(self) -> dict:
        from .config import merged_setting

        return merged_setting(self.db, "enrichment").get("hunter", {})

    def budget(self) -> float:
        return float(self.cfg().get("budget_credits") or 0)

    def settings(self) -> dict:
        return self.cfg()

    def preview(self, domain: str) -> dict:
        s = self.cfg()
        return {"service": "Hunter Domain Search", "will_send": {"domain": domain, "limit": 10, "type": "personal"},
                "will_not_send": ["your profile", "drafts", "other contacts", "your Gmail account"],
                "credit_cost": "Hunter bills credits per request (X-Credits-Used header); a repeat search in the "
                               "same billing period can be free.",
                "budget_credits": s.get("budget_credits", 0), "used_credits": used_units(self.db, self.service),
                "enabled": bool(s.get("enabled")), "docs": self.docs,
                "prices_checked": "2026-12-20: Free $0 (50 credits/month, 10 results per domain), Starter $49/month "
                                  "(2,000), Growth $149/month (10,000), Scale $299/month (25,000). Nothing is bought."}

    def fetch(self, domain: str, *, confirm: bool, offset: int = 0, limit: int = 10, run_cap: float | None = None,
              run_used: float = 0.0) -> ProviderResult:
        self.guard(confirm, 1.0, run_cap, run_used)
        if not domain or "/" in domain or " " in domain:
            raise ValueError("give a bare domain such as example.com")
        # Personal addresses only: each revealed address costs a credit, and team inboxes are not what ReachDesk counts.
        endpoint = self.endpoint + "?" + urlencode({"domain": domain, "limit": int(limit), "offset": int(offset),
                                                    "type": "personal"})
        status, headers, body = self.http("GET", endpoint, {"X-API-KEY": self.api_key, "Accept": "application/json"})
        units = float(headers.get("x-credits-used") or (1 if status == 200 else 0))
        _record(self.db, self.service, units, None, {"domain": domain, "status": status, "offset": offset})
        if _quota_error(status, body):
            _mark_quota(self.db, self.connector, f"Hunter returned HTTP {status} (no remaining credits or quota)")
            raise QuotaExhausted(f"Hunter returned HTTP {status}: credits or quota exhausted")
        raw = body.decode("utf-8", errors="replace")
        if status == 400 and "pagination" in raw:
            return ProviderResult([], raw, endpoint, units, total=offset, status=status, extra={"end": True})
        if status != 200:
            raise RuntimeError(f"Hunter returned HTTP {status}")
        data = json.loads(raw).get("data", {}) or {}
        meta = json.loads(raw).get("meta", {}) or {}
        recs = []
        for e in data.get("emails", []) or []:
            if not e.get("value"):
                continue
            recs.append({**e, "class": hunter_class(e)})
        return ProviderResult(recs, raw, endpoint, units, total=int(meta.get("results") or len(recs)), status=status,
                              extra={"pattern": data.get("pattern"), "organization": data.get("organization"),
                                     "accept_all": data.get("accept_all")})


# ------------------------------------------------------------------------------------------ Apollo
class ApolloPeopleSearch(_Provider):
    service = "apollo_search"
    connector = "apollo_search"
    endpoint = "https://api.apollo.io/api/v1/mixed_people/api_search"
    docs = "https://docs.apollo.io/reference/people-api-search"
    key_env = ("APOLLO_API_KEY",)

    def cfg(self) -> dict:
        from .config import merged_setting

        return merged_setting(self.db, "connectors").get("apollo_search", {})

    def budget(self) -> float:
        return float(self.cfg().get("budget_requests") or 0)

    def fetch(self, *, confirm: bool, domains: list[str] | None = None, titles: list[str] | None = None,
              locations: list[str] | None = None, org_locations: list[str] | None = None, page: int = 1,
              per_page: int = 100, run_cap: float | None = None, run_used: float = 0.0) -> ProviderResult:
        self.guard(confirm, 1.0, run_cap, run_used)
        q: list[tuple[str, str]] = []
        for t in (titles or [])[:50]:
            q.append(("person_titles[]", t))
        if titles:
            q.append(("include_similar_titles", "true"))
        for d in (domains or [])[:1000]:
            q.append(("q_organization_domains_list[]", d))
        for l in (locations or [])[:20]:
            q.append(("person_locations[]", l))
        for l in (org_locations or [])[:20]:
            q.append(("organization_locations[]", l))
        q += [("page", str(int(page))), ("per_page", str(min(int(per_page), 100)))]
        url = self.endpoint + "?" + urlencode(q)
        status, _h, body = self.http("POST", url, {"x-api-key": self.api_key, "Content-Type": "application/json",
                                                   "Cache-Control": "no-cache", "accept": "application/json"}, b"{}")
        _record(self.db, self.service, 1, 0.0, {"status": status, "page": page, "domains": len(domains or [])})
        if _quota_error(status, body):
            _mark_quota(self.db, self.connector, f"Apollo returned HTTP {status}")
            raise QuotaExhausted(f"Apollo returned HTTP {status}")
        if status != 200:
            raise RuntimeError(f"Apollo People Search returned HTTP {status}")
        raw = body.decode("utf-8", errors="replace")
        data = json.loads(raw)
        recs = []
        for p in data.get("people") or []:
            org = p.get("organization") or {}
            recs.append({"id": p.get("id"), "first_name": (p.get("first_name") or "").strip(),
                         "last_name_obfuscated": (p.get("last_name_obfuscated") or "").strip(),
                         "title": (p.get("title") or "").strip() or None, "has_email": bool(p.get("has_email")),
                         "organization_name": org.get("name")})
        return ProviderResult(recs, raw, self.endpoint, 1, total=int(data.get("total_entries") or len(recs)),
                              status=status)


def apollo_email_class(status: str | None) -> str:
    s = (status or "").lower()
    if s == "verified":
        return "provider_reported"
    if s in ("extrapolated", "guessed", "likely to engage"):
        return "inferred"
    return "unsupported"


class ApolloEnrichment(_Provider):
    service = "apollo_enrich"
    connector = "apollo_enrich"
    endpoint = "https://api.apollo.io/api/v1/people/match"
    docs = "https://docs.apollo.io/docs/enrich-people-data"
    key_env = ("APOLLO_API_KEY",)

    def cfg(self) -> dict:
        from .config import merged_setting

        return merged_setting(self.db, "connectors").get("apollo_enrich", {})

    def budget(self) -> float:
        return float(self.cfg().get("budget_credits") or 0)

    def fetch(self, person_id: str, *, confirm: bool, run_cap: float | None = None, run_used: float = 0.0) -> ProviderResult:
        self.guard(confirm, 1.0, run_cap, run_used)
        # Personal email and phone reveal are always off: a work address is the only thing requested.
        q = {"id": person_id, "reveal_personal_emails": "false", "reveal_phone_number": "false"}
        url = self.endpoint + "?" + urlencode(q)
        status, _h, body = self.http("POST", url, {"x-api-key": self.api_key, "Content-Type": "application/json",
                                                   "Cache-Control": "no-cache", "accept": "application/json"}, b"{}")
        raw = body.decode("utf-8", errors="replace")
        person = {}
        if status == 200:
            person = (json.loads(raw) or {}).get("person") or {}
        units = 1.0 if person.get("email") else 0.0
        _record(self.db, self.service, units, None, {"status": status})
        if _quota_error(status, body):
            _mark_quota(self.db, self.connector, f"Apollo returned HTTP {status}")
            raise QuotaExhausted(f"Apollo returned HTTP {status}")
        if status != 200:
            raise RuntimeError(f"Apollo enrichment returned HTTP {status}")
        org = person.get("organization") or {}
        rec = {"id": person.get("id"), "name": person.get("name"), "first_name": person.get("first_name"),
               "last_name": person.get("last_name"), "title": person.get("title"), "email": person.get("email"),
               "email_status": person.get("email_status"), "domain": org.get("primary_domain"),
               "city": person.get("city"), "country": person.get("country"), "linkedin_url": person.get("linkedin_url")}
        return ProviderResult([rec], raw, self.endpoint, units, total=1, status=status)


# ------------------------------------------------------------------------------------------ Snov.io
class SnovProspects(_Provider):
    service = "snov"
    connector = "snov"
    token_url = "https://api.snov.io/v1/oauth/access_token"
    start_url = "https://api.snov.io/v2/domain-search/prospects/start"
    result_url = "https://api.snov.io/v2/domain-search/prospects/result/{task}"
    docs = "https://snov.io/api"
    key_env = ("SNOV_CLIENT_ID", "SNOV_CLIENT_SECRET")

    def __init__(self, db, http=default_http, client_id: str | None = None, client_secret: str | None = None,
                 sleep=time.sleep):
        super().__init__(db, http, api_key=client_id if client_id is not None else os.environ.get("SNOV_CLIENT_ID"))
        self.client_secret = client_secret if client_secret is not None else os.environ.get("SNOV_CLIENT_SECRET")
        self.sleep = sleep
        self._token = None

    def cfg(self) -> dict:
        from .config import merged_setting

        return merged_setting(self.db, "connectors").get("snov", {})

    def budget(self) -> float:
        return float(self.cfg().get("budget_credits") or 0)

    def _auth(self) -> str:
        if self._token:
            return self._token
        if not self.client_secret:
            raise ServiceDisabled("set SNOV_CLIENT_ID and SNOV_CLIENT_SECRET in the environment")
        body = urlencode({"grant_type": "client_credentials", "client_id": self.api_key,
                          "client_secret": self.client_secret}).encode()
        status, _h, raw = self.http("POST", self.token_url, {"Content-Type": "application/x-www-form-urlencoded"}, body)
        if status != 200:
            raise RuntimeError(f"Snov.io authentication returned HTTP {status}")
        self._token = json.loads(raw.decode()).get("access_token")
        return self._token

    def _poll(self, url: str, headers: dict, tries: int = 6) -> tuple[dict, str]:
        raw = ""
        for i in range(tries):
            status, _h, body = self.http("GET", url, headers)
            raw = body.decode("utf-8", errors="replace")
            if _quota_error(status, body):
                _mark_quota(self.db, self.connector, f"Snov.io returned HTTP {status}")
                raise QuotaExhausted(f"Snov.io returned HTTP {status}")
            if status != 200:
                raise RuntimeError(f"Snov.io returned HTTP {status}")
            data = json.loads(raw)
            if data.get("status") != "in progress":
                return data, raw
            self.sleep(2)
        raise RuntimeError("Snov.io result still in progress; try again later")

    def fetch_prospects(self, domain: str, *, confirm: bool, positions: list[str] | None = None, page: int = 1,
                        run_cap: float | None = None, run_used: float = 0.0) -> ProviderResult:
        self.guard(confirm, 1.0, run_cap, run_used)
        token = self._auth()
        hdr = {"Authorization": f"Bearer {token}"}
        q = [("domain", domain), ("page", str(int(page)))] + [("positions[]", p) for p in (positions or [])[:10]]
        status, _h, body = self.http("POST", self.start_url + "?" + urlencode(q), hdr, b"")
        if _quota_error(status, body):
            _mark_quota(self.db, self.connector, f"Snov.io returned HTTP {status}")
            raise QuotaExhausted(f"Snov.io returned HTTP {status}")
        if status not in (200, 202):
            raise RuntimeError(f"Snov.io returned HTTP {status}")
        # Snov.io charges 1 credit per unique prospects request, even an empty one. Record it as soon as the
        # request is accepted (before polling) so the budget can never be exceeded.
        _record(self.db, self.service, 1, None, {"domain": domain, "page": page, "status": status})
        start = json.loads(body.decode())
        task = (start.get("meta") or {}).get("task_hash")
        data, raw = self._poll(self.result_url.format(task=task), hdr)
        recs = [{"first_name": p.get("first_name"), "last_name": p.get("last_name"), "position": p.get("position"),
                 "source_page": p.get("source_page"), "search_emails_start": p.get("search_emails_start")}
                for p in data.get("data") or []]
        return ProviderResult(recs, raw, f"{self.start_url}?domain={domain}", 1,
                              total=(data.get("meta") or {}).get("total_count"), status=status)

    def fetch_emails(self, search_emails_start: str, *, confirm: bool, run_cap: float | None = None,
                     run_used: float = 0.0) -> ProviderResult:
        self.guard(confirm, 1.0, run_cap, run_used)
        host = (urlsplit(search_emails_start).hostname or "").lower()
        if host != "api.snov.io":
            raise ValueError("unexpected Snov.io URL")
        token = self._auth()
        hdr = {"Authorization": f"Bearer {token}"}
        status, _h, body = self.http("POST", search_emails_start, hdr, b"")
        if _quota_error(status, body):
            _mark_quota(self.db, self.connector, f"Snov.io returned HTTP {status}")
            raise QuotaExhausted(f"Snov.io returned HTTP {status}")
        start = json.loads(body.decode())
        task = (start.get("meta") or {}).get("task_hash")
        result = (start.get("links") or {}).get("result") or \
            f"https://api.snov.io/v2/domain-search/prospects/search-emails/result/{task}"
        data, raw = self._poll(result, hdr)
        emails = [e for e in ((data.get("data") or {}).get("emails") or []) if e.get("email")]
        units = 1.0 if emails else 0.0
        _record(self.db, self.service, units, None, {"status": status})
        return ProviderResult(emails, raw, search_emails_start.split("/start/")[0] + "/start", units, total=len(emails))


# ------------------------------------------------------------------------------------------ model adapter
MODEL_RULES = ("Rewrite this short job enquiry only if it can be clearer. Rules: the writer wants to join the company; "
               "say so in the first sentence. Two or three short sentences. Use the first name, the company and the "
               "one target role. Ask exactly one simple question about current or upcoming openings. Offer a résumé "
               "without saying it is attached. Do not describe the writer's current role, employer, history, "
               "experience level, career change or personal story. Do not ask for advice, mentoring, an opinion, a "
               "meeting, a call, a portfolio review or a referral. Do not invent a vacancy or say they applied. No "
               "flattery, praise, skill lists, sales language, urgency or fake familiarity. Never make it longer. "
               "Reply as JSON with keys subject and body.")


class OpenAICompatibleModel:
    service = "model"

    def __init__(self, db, http=default_http, api_key: str | None = None):
        self.db, self.http = db, http
        self.api_key = api_key or os.environ.get("REACHDESK_MODEL_API_KEY")

    def settings(self) -> dict:
        return self.db.get_setting("model_adapter") or {}

    def payload(self, draft: dict, facts: list[dict] | None = None) -> dict:
        s = self.settings()
        share = set(s.get("share_fields") or [])
        ctx = {}
        role = (draft.get("target_role_obj") or {}).get("title") if isinstance(draft.get("target_role_obj"), dict) else None
        if "target_role" in share:
            ctx["target_role"] = role
        if "job_title" in share:
            ctx["job_title"] = (draft.get("job") or {}).get("title")
        if "employer_name" in share:
            ctx["employer"] = (draft.get("employer") or {}).get("name")
        if "first_name" in share:
            from .util.text import first_name

            ctx["first_name"] = first_name((draft.get("contact") or {}).get("name"))
        if "draft_text" in share:
            ctx["draft_subject"], ctx["draft_body"] = draft["subject"], draft["body"]
        return {"model": s.get("model"), "messages": [{"role": "system", "content": MODEL_RULES},
                                                       {"role": "user", "content": json.dumps(ctx, ensure_ascii=False)}]}

    def propose(self, draft: dict, facts: list[dict] | None = None, *, confirm: bool) -> dict:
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
        if budget <= 0 or used_units(self.db, self.service) * per_call + per_call > budget:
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
class BraveSearch(_Provider):
    service = "search_api"
    connector = "search_api"
    endpoint = "https://api.search.brave.com/res/v1/web/search"
    key_env = ("BRAVE_SEARCH_API_KEY",)

    def cfg(self) -> dict:
        from .config import merged_setting

        s = merged_setting(self.db, "search_api")
        return {**s, "enabled": bool(s.get("enabled")) and s.get("provider") == "brave"}

    def budget(self) -> float:
        return float(self.cfg().get("budget_queries") or 0)

    def fetch(self, query: str, *, confirm: bool, run_cap: float | None = None, run_used: float = 0.0) -> ProviderResult:
        self.guard(confirm, 1.0, run_cap, run_used)
        url = self.endpoint + "?" + urlencode({"q": query[:300], "count": 10})
        status, _h, raw = self.http("GET", url, {"X-Subscription-Token": self.api_key, "Accept": "application/json"})
        _record(self.db, self.service, 1, None, {"status": status, "query": query[:120]})
        if _quota_error(status, raw):
            _mark_quota(self.db, self.connector, f"search API returned HTTP {status}")
            raise QuotaExhausted(f"search API returned HTTP {status}")
        if status != 200:
            raise RuntimeError(f"search API returned HTTP {status}")
        text = raw.decode("utf-8", errors="replace")
        results = (json.loads(text).get("web") or {}).get("results", [])
        recs = [{"url": str(r.get("url") or ""), "title": r.get("title"), "description": r.get("description")}
                for r in results if str(r.get("url") or "").startswith("https://")]
        self.db.execute("INSERT INTO search_log(market, track, query, mode, engine, url, result_count, at) VALUES(?,?,?,?,?,?,?,?)",
                        (None, None, query[:300], "executed", "brave", None, len(results), clock.now_iso()))
        return ProviderResult(recs, text, self.endpoint, 1, total=len(results), status=status)

    def run(self, query: str, *, confirm: bool, market: str | None = None, track: str | None = None) -> dict:
        res = self.fetch(query, confirm=confirm)
        return {"results": res.total, "urls": [r["url"] for r in res.records]}
