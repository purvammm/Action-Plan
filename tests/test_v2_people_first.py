"""v2 acceptance tests (brief section 6). People first, vacancies optional, all on fictional .example data.

Job connectors stay disabled and the jobs table stays empty unless a test says otherwise.
"""
import json
import re
import sqlite3

import pytest

from reachdesk import batches, config, optional, portability, services
from reachdesk.data.roles_seed import QUERY_TEMPLATES
from reachdesk.demo_people import provider_http
from reachdesk.discovery import store as jstore
from reachdesk.drafting import enquiry, quality
from reachdesk.people import eligibility as el
from reachdesk.people.rank import score_person
from reachdesk.people.roles import classify_title, role_by_id
from reachdesk.people.search import PeopleSearch


def person(env, name):
    return env.db.one("SELECT * FROM contacts WHERE name=?", (name,))


def emp(env, name):
    return env.db.one("SELECT * FROM employers WHERE name=?", (name,))


def approve_purpose(env, c):
    env.db.execute("UPDATE contacts SET purpose_approved=1 WHERE id=?", (c["id"],))


# ------------------------------------------------------------------------------------------------ discovery
def test_search_across_countries_with_job_connectors_off_and_no_jobs(env, capsys):
    assert env.db.get_setting("job_search")["enabled"] is False
    assert env.db.scalar("SELECT COUNT(*) FROM jobs") == 0
    calls = []
    ps, rid, out = env.people_search(fetch_calls=calls)
    assert out["status"] == "finished" and out["failed"] == 0
    assert env.db.scalar("SELECT COUNT(*) FROM jobs") == 0                       # no vacancy stored, none invented
    assert not [u for u in calls if "greenhouse" in u or "lever.co" in u or "ashbyhq" in u or "jobtechdev" in u]
    countries = {r["c"] for r in env.db.all("SELECT DISTINCT COALESCE(c.country, e.hq_country) AS c FROM contacts c "
                                           "JOIN employers e ON e.id=c.employer_id")}
    assert {"IN", "SE"} <= countries                                            # India and overseas
    remote_teams = env.db.all("SELECT name, remote_label FROM employers WHERE remote_label IN ('worldwide','india_supported')")
    assert {r["name"] for r in remote_teams} >= {"Orbit Remote", "Kestrel Cloud"}  # overseas remote teams
    # A company with no openings at all and more than three relevant people.
    sab = emp(env, "Sabarmati Systems")
    from reachdesk.demo_people import SITES
    assert b"no open positions right now" in SITES["https://sabarmati.example/careers"]   # the company says so
    assert env.db.scalar("SELECT COUNT(*) FROM jobs WHERE employer_id=?", (sab["id"],)) == 0
    people = env.db.all("SELECT name, title, contact_type FROM contacts WHERE employer_id=? AND kind='person'", (sab["id"],))
    assert len(people) >= 6
    relevant = [p for p in people if p["contact_type"] != "other"]
    assert len(relevant) > 3
    print(f"\nSabarmati Systems (no openings): {len(relevant)} relevant people:",
          ", ".join(f"{p['name']} ({p['contact_type']})" for p in relevant))
    # Inferred addresses are never stored on a contact; the Himalayas directory pages were never fetched.
    assert not [u for u in calls if "himalayas.app/companies/" in u]


def test_manager_found_email_sourced_enquiry_written_and_simulated_without_a_job(env, capsys):
    env.people_search()
    rohan = person(env, "Rohan Shah")
    assert rohan["contact_type"] == "engineering_manager" and rohan["team"] == "java"
    assert rohan["email"] == "rohan.shah@sabarmati.example" and rohan["email_class"] == "published"
    ev = env.db.one("SELECT * FROM evidence WHERE id=?", (rohan["email_evidence_id"],))
    assert ev["source_url"] == "https://sabarmati.example/team" and ev["job_id"] is None
    assert rohan["route_state"] == "confirmed"                  # a team-page address: you decide the purpose
    with pytest.raises(ValueError):
        batches.freeze(env.db, env.keys, env.paths, [services.generate_draft(env.db, rohan["id"])["id"]], "simulation")
    approve_purpose(env, rohan)
    d = services.generate_draft(env.db, rohan["id"], role_id="java_developer")
    assert d["job_id"] is None and d["mode"] == "people" and d["view"] == "india" and d["style"] == "manager"
    assert d["subject"] == "Is your Java team hiring?"
    assert d["body"] == ("Hi Rohan,\n\nI'd love to join your Java team at Sabarmati Systems. Do you have any openings now "
                         "or coming up soon?\n\nI'd be happy to send over my résumé.\n\nThanks,\nPurvam Prajapati")
    v, res = env.freeze_approve([d["id"]])
    assert res["approvals_created"] == 1 and v["items"][0]["to_addr"] == rohan["email"]
    sent = env.run_sender(env.worker(), 60 * 24 * 2)
    assert [r["status"] for r in sent] == ["accepted"]
    att = env.db.one("SELECT * FROM send_attempts")
    item = env.db.one("SELECT * FROM batch_items WHERE id=?", (att["item_id"],))
    assert item["job_id"] is None and item["view"] == "india" and item["subject_style"] == "team_hiring"
    assert env.db.scalar("SELECT COUNT(*) FROM jobs") == 0
    # A sent draft stays in the record: it cannot be edited or rejected afterwards.
    for change in (lambda: services.edit_draft(env.db, d["id"], subject="x", body="y"),
                   lambda: services.reject_draft(env.db, d["id"])):
        with pytest.raises(ValueError):
            change()
    assert env.db.one("SELECT state FROM drafts WHERE id=?", (d["id"],))["state"] == "sent"
    print(f"\nSIMULATED (no job record): To {item['to_addr']}\nSubject: {item['subject']}\n\n{item['body']}")


def test_remote_labels_supported_worldwide_unclear_and_excluded(env, capsys):
    env.people_search()
    labels = {r["name"]: r["remote_label"] for r in env.db.all("SELECT name, remote_label FROM employers")}
    assert labels["Kestrel Cloud"] == "india_supported"         # its own page beats the APAC directory tag
    assert labels["Orbit Remote"] == "worldwide"
    assert labels["Driftwood Data"] == "india_unclear"          # remote, nothing about India
    assert labels["Maple Ledger"] == "india_excluded"           # "must be based in the United States or Canada"
    assert labels["Prairie Pay"] == "india_excluded"            # directory region: americas
    assert labels["Quiet Corp"] == "india_unclear"              # one listing never decides
    qc = emp(env, "Quiet Corp")
    assert "One listing does not show" in qc["remote_label_basis"]
    kes = emp(env, "Kestrel Cloud")
    assert "We hire engineers in India" in kes["remote_label_basis"]
    # Prairie Pay stays visible but was not crawled for the remote campaign.
    pp = emp(env, "Prairie Pay")
    assert pp["people_checked_at"] is None
    rows = services.remote_rows(env.db, {})
    assert {"Prairie Pay", "Maple Ledger", "Quiet Corp"} <= {r["name"] for r in rows["rows"]}
    # Excluded from the Remote-from-India campaign, at draft time and at freeze time.
    grace = person(env, "Grace Lee")
    approve_purpose(env, grace)
    with pytest.raises(ValueError):
        services.generate_draft(env.db, grace["id"], view="remote")
    d = services.generate_draft(env.db, grace["id"], view="overseas")
    env.db.execute("UPDATE drafts SET view='remote' WHERE id=?", (d["id"],))
    p = batches.plan(env.db, env.keys, [d["id"]], "simulation")
    assert not p["included"] and "geo_mismatch" in {r["code"] for r in p["excluded"][0]["reasons"]}
    # Uncertain remote leads stay visible and get the polite remote question.
    noah = person(env, "Noah Brooks")
    approve_purpose(env, noah)
    dd = services.generate_draft(env.db, noah["id"], view="remote", role_id="data_analyst")
    assert "where I could work remotely from India?" in dd["body"]
    # Time-zone and employment rules are recorded separately when stated.
    orbit = emp(env, "Orbit Remote")
    assert "employer of record" in (orbit["employment_rules"] or "")
    print("\nREMOTE LABELS:", json.dumps(labels, indent=1))


def test_locations_recorded_separately(env):
    env.people_search()
    sab = emp(env, "Sabarmati Systems")
    assert sab["hq_country"] == "IN" and "IN" in json.loads(sab["team_locations"])
    priya = person(env, "Priya Menon")
    assert priya["location"] == "Lisbon, Portugal" and priya["country"] == "PT"   # recipient location
    orbit = emp(env, "Orbit Remote")
    assert orbit["hq_country"] is None and orbit["remote_label"] == "worldwide"   # HQ unknown, permitted: worldwide
    mei = person(env, "Mei Tan")
    assert mei["country"] == "SG"


def test_duplicates_across_sources_roles_and_runs(env):
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 20}})
    env.db.set_setting("connectors", {"apollo_search": {"enabled": True, "budget_requests": 20}})
    http = provider_http()
    import os
    os.environ["HUNTER_API_KEY"] = os.environ["APOLLO_API_KEY"] = "fixture-key"
    try:
        env.people_search({"sources": ["remoteintech", "himalayas", "websites", "registry", "hunter", "apollo_search"]},
                          http=http)
        env.people_search({"sources": ["remoteintech", "websites", "registry"], "force": True}, register=False)
    finally:
        os.environ.pop("HUNTER_API_KEY")
        os.environ.pop("APOLLO_API_KEY")
    ana = env.db.all("SELECT * FROM contacts WHERE name LIKE 'Ana Li%'")
    assert len(ana) == 1                                        # team page + author page + Hunter + Apollo
    kinds = {r["source_kind"] for r in env.db.all("SELECT source_kind FROM contact_sources WHERE contact_id=?", (ana[0]["id"],))}
    assert {"page", "provider:hunter", "provider:apollo"} <= kinds
    assert ana[0]["email"] == "ana.lima@orbitremote.example" and ana[0]["email_class"] == "published"
    assert env.db.scalar("SELECT COUNT(*) FROM contacts WHERE email_key='priya.menon@orbitremote.example'") == 1
    marco = env.db.all("SELECT * FROM contacts WHERE name LIKE 'Marco%'")
    assert len(marco) == 1 and marco[0]["name"] == "Marco Rossi"   # Apollo's obfuscated name merged with Hunter's


def test_missing_work_email_keeps_person_with_best_official_route(env):
    env.people_search()
    for name in ("Nisha Iyer", "Vikram Rao"):
        p = person(env, name)
        assert p and p["email"] is None and p["email_class"] == "unavailable"
        route = json.loads(p["best_route"])
        assert route["kind"] == "recruiting_inbox" and "talent@sabarmati.example" in route["label"]
        with pytest.raises(ValueError):
            services.generate_draft(env.db, p["id"])
    inbox = env.db.one("SELECT * FROM contacts WHERE email='talent@sabarmati.example'")
    assert inbox["kind"] == "inbox" and inbox["route_state"] == "published" and inbox["contact_type"] == "recruiting_inbox"
    d = services.generate_draft(env.db, inbox["id"], role_id="qa_engineer")
    assert d["body"].startswith("Hello,\n\nI'm interested in joining Sabarmati Systems as a QA engineer.")


def test_exhausted_provider_credits_leave_free_discovery_working(env):
    import os
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 5}})
    os.environ["HUNTER_API_KEY"] = "fixture-key"
    from reachdesk.connectors import status_all
    try:
        ps, rid, out = env.people_search({"sources": ["remoteintech", "websites", "registry", "hunter"]},
                                         http=provider_http(exhausted={"*"}))
        st = {c["id"]: c for c in status_all(env.db)}
    finally:
        os.environ.pop("HUNTER_API_KEY")
    assert st["hunter"]["status"] == "quota_exhausted"
    hunter_tasks = env.db.all("SELECT state, result FROM search_tasks WHERE run_id=? AND kind='hunter' AND target=?",
                              (rid, emp(env, "Orbit Remote")["id"]))
    assert hunter_tasks and all(t["state"] in ("skipped", "failed") for t in hunter_tasks)
    assert person(env, "Priya Menon")["email"] == "priya.menon@orbitremote.example"   # free crawl still worked
    assert out["status"] == "finished"
    # A zero budget or no key: the connector is simply not usable, and the free path still runs.
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 0}})
    assert {c["id"]: c for c in status_all(env.db)}["hunter"]["status"] in ("needs_key", "budget_zero")


def test_a_failed_connector_shows_its_status_and_the_rest_keeps_working(env):
    from reachdesk.connectors import remoteintech, status_all
    env.people_overrides[remoteintech.ARCHIVE_URL] = (404, b"Not Found")
    ps, rid, out = env.people_search()
    st = {c["id"]: c for c in status_all(env.db)}
    assert st["remoteintech"]["status"] == "failed" and "HTTP 404" in st["remoteintech"]["detail"]
    assert st["himalayas"]["status"] == "ok"
    assert person(env, "Rohan Shah")["email"] == "rohan.shah@sabarmati.example"     # registry companies still crawled
    del env.people_overrides[remoteintech.ARCHIVE_URL]
    env.people_search(register=False)
    assert {c["id"]: c for c in status_all(env.db)}["remoteintech"]["status"] == "ok"   # retryable, not locked out


def test_opt_out_survives_rediscovery_and_person_stays_visible(env):
    env.people_search()
    imran = person(env, "Imran Patel")
    approve_purpose(env, imran)
    services.record_outcome(env.db, imran["id"], "stop_contacting", "asked not to be contacted")
    env.people_search({"force": True}, register=False)
    imran = person(env, "Imran Patel")
    assert imran["status"] == "do_not_contact"
    rows = services.people_rows(env.db, {"q": "Imran"})["rows"]
    assert rows and "status: do_not_contact" in rows[0]["restrictions"]
    assert imran["id"] not in {c["id"] for c in services.eligible_contacts(env.db)}
    d = services.generate_draft(env.db, imran["id"])
    p = batches.plan(env.db, env.keys, [d["id"]], "simulation")
    assert not p["included"] and {"suppressed", "contact_stopped"} & {r["code"] for r in p["excluded"][0]["reasons"]}


def test_edited_message_after_approval_is_not_sent(env):
    env.people_search()
    a, b = person(env, "Rohan Shah"), person(env, "Elsa Holm")
    approve_purpose(env, a)
    da, db_ = services.generate_draft(env.db, a["id"]), services.generate_draft(env.db, b["id"])
    v, _ = env.freeze_approve([da["id"], db_["id"]])
    services.edit_draft(env.db, db_["id"], subject=db_["subject"], body=db_["body"].replace("Thanks,", "Thank you,"))
    env.run_sender(env.worker(), 60 * 24 * 3)
    sent = [r["to_addr"] for r in env.db.all("SELECT to_addr FROM sim_outbox")]
    assert sent == [a["email"]]
    st = env.db.one("SELECT state FROM batch_items WHERE draft_id=?", (db_["id"],))["state"]
    assert st == "cancelled"


def test_broad_discovery_never_creates_batches_or_sends(env):
    env.people_search()
    services.prepare_review_drafts(env.db)
    assert env.db.scalar("SELECT COUNT(*) FROM batches") == 0
    assert env.db.scalar("SELECT COUNT(*) FROM approvals") == 0
    assert env.db.scalar("SELECT COUNT(*) FROM send_attempts") == 0


# ------------------------------------------------------------------------------------------------ writing
BRIEF = {
    "recruiter": ("Java developer openings at [Company]",
                  "Hi [Name],\n\nI'm interested in joining [Company] as a Java developer. Are there any current or upcoming "
                  "openings for this role?\n\nI'd be happy to share my résumé.\n\nThanks,\nPurvam Prajapati"),
    "manager": ("Is your backend team hiring?",
                "Hi [Name],\n\nI'd love to join your backend team at [Company]. Do you have any openings now or coming up "
                "soon?\n\nI'd be happy to send over my résumé.\n\nThanks,\nPurvam Prajapati"),
    "remote": ("Remote Java roles at [Company]",
               "Hi [Name],\n\nI'd love to join [Company] as a Java developer. Do you have any current or upcoming openings "
               "where I could work remotely from India?\n\nI'd be happy to share my résumé.\n\nThanks,\nPurvam Prajapati"),
    "peer": ("QA openings at [Company]",
             "Hi [Name],\n\nI'm interested in joining [Company] as a QA engineer. Do you know of any current or upcoming "
             "openings on your team?\n\nThanks,\nPurvam Prajapati"),
}
BANNED = re.compile(r"\b(teach\w*|trainer at|faculty|instructor|lecturer|tcs|tata|currently|my (current )?role|"
                    r"experience|transition|switch|move into|fresher|graduate|learn|advice|mentor|opinion|meeting|call\b|"
                    r"chat|portfolio|referral|refer me|applied|application|attached|impressed|passion)\b", re.I)


def test_four_styles_match_the_brief_and_stay_short(env, capsys):
    company = {"name": "Acme", "official_domain": "acme.example", "hq_country": "US"}
    cases = {"recruiter": ({"kind": "person", "name": "Asha Rao", "contact_type": "recruiter"}, "java_developer", "india"),
             "manager": ({"kind": "person", "name": "Ravi Iyer", "contact_type": "engineering_manager", "team": "backend"},
                         "java_developer", "india"),
             "remote": ({"kind": "person", "name": "Maya Cole", "contact_type": "engineering_manager"}, "java_developer",
                        "remote"),
             "peer": ({"kind": "person", "name": "Divya Nair", "contact_type": "developer"}, "qa_engineer", "india")}
    print()
    for style, (ct, role_id, view) in cases.items():
        e = enquiry.compose(contact=ct, employer=company, role=role_by_id(role_id), view=view)
        first = ct["name"].split()[0]
        subj, body = BRIEF[style]
        assert e.subject == subj.replace("[Company]", "Acme"), style
        assert e.body == body.replace("[Company]", "Acme").replace("[Name]", first), style
        q = quality.check(e.subject, e.body, contact=ct, employer=company, role_title=role_by_id(role_id)["title"])
        assert q["ok"] and q["sentences"] <= 3 and q["questions"] == 1 and q["word_count"] <= 40, (style, q)
        assert not BANNED.search(e.body), (style, BANNED.search(e.body))
        assert len(e.subject_options) == 3 and e.subject_options[0]["recommended"]
        print(f"--- {style.upper()} | {e.subject}  (options: {', '.join(o['text'] for o in e.subject_options)})\n{e.body}\n")
    remote = enquiry.compose(contact=cases["remote"][0], employer=company, role=role_by_id("java_developer"), view="remote")
    assert [o["text"] for o in remote.subject_options] == ["Remote Java roles at Acme", "Is your Java team hiring remotely?",
                                                           "Java developer enquiry — remote from India"]
    for i in range(3):     # whichever subject is chosen, the body stays the same and equally direct
        assert enquiry.compose(contact=cases["remote"][0], employer=company, role=role_by_id("java_developer"),
                               view="remote", subject_index=i).body == remote.body


def test_every_generation_path_follows_the_rules(env):
    env.people_search()
    rohan = person(env, "Rohan Shah")
    approve_purpose(env, rohan)
    d = services.generate_draft(env.db, rohan["id"])
    variants = [services.generate_draft(env.db, rohan["id"], variant=v) for v in ("alternative", "no_resume", "standard")]
    variants += [services.generate_draft(env.db, rohan["id"], style=s) for s in ("recruiter", "peer", "remote")]
    variants += [services.generate_draft(env.db, rohan["id"], view="overseas"), services.generate_draft(env.db, rohan["id"],
                                                                                                       role_id="technical_trainer")]
    for x in [d] + variants:
        assert x["quality"]["ok"], x["quality"]
        assert x["quality"]["sentences"] <= 3 and x["body"].count("?") == 1
        assert not BANNED.search(x["body"].replace("technical trainer", "")), x["body"]
    # The target role "technical trainer" is fine; describing you as a trainer is not.
    bad = services.edit_draft(env.db, d["id"], subject=d["subject"],
                              body=d["body"].replace("I'd love to join", "I'm a technical trainer at TCS and I'd love to join"))
    assert {"backstory"} <= {i["code"] for i in bad["quality"]["issues"] if i["severity"] == "block"}
    p = batches.plan(env.db, env.keys, [d["id"]], "simulation")
    assert not p["included"] and "quality_backstory" in {r["code"] for r in p["excluded"][0]["reasons"]}
    # Follow-up: same rules, off by default, one question, needs a new approval.
    services.generate_draft(env.db, rohan["id"])
    v, _ = env.freeze_approve([d["id"]])
    env.run_sender(env.worker(), 60 * 24 * 2)
    env.db.set_setting("follow_ups_enabled", True)
    env.clock.advance(days=7)
    fu = services.follow_up_draft(env.db, rohan["id"])
    assert fu["quality"]["ok"] and fu["body"].count("?") == 1 and fu["subject"].startswith("Following up:")
    assert not BANNED.search(fu["body"])
    # Model proposals are checked like everything else (no backstory, no meeting requests).
    env.db.set_setting("model_adapter", {**env.db.get_setting("model_adapter"), "enabled": True, "endpoint": "https://llm.example/v1",
                                         "model": "t", "budget_usd": 1.0, "share_fields": ["target_role", "first_name", "draft_text"]})
    reply = {"choices": [{"message": {"content": json.dumps({"subject": "Quick question",
                                                             "body": "Hi Rohan,\n\nAs a trainer at TCS, could we have a call?\n\nThanks,\nPurvam"})}}]}
    m = optional.OpenAICompatibleModel(env.db, http=lambda *a, **k: (200, {}, json.dumps(reply).encode()), api_key="k")
    prop = m.propose(services.get_draft(env.db, fu["id"]), confirm=True)
    saved = services.edit_draft(env.db, fu["id"], subject=prop["subject"], body=prop["body"], actor="model")
    codes = {i["code"] for i in saved["quality"]["issues"] if i["severity"] == "block"}
    assert {"backstory", "asks_for_help", "clickbait_subject"} <= codes
    assert "MODEL" not in optional.MODEL_RULES and "Never make it longer" in optional.MODEL_RULES


def test_quality_blocks_unsupported_claims_and_placeholders(env):
    ct, co = {"kind": "person", "name": "Asha Rao"}, {"name": "Acme"}
    base = "I'm interested in joining Acme as a Java developer. Are there any current or upcoming openings for this role?"
    cases = {"placeholder": "Hi {first},\n\n" + base, "vacancy_claim": f"Hi Asha,\n\nI saw your job posting. {base}",
             "application_claim": f"Hi Asha,\n\nI applied last week. {base}", "attachment_claim": f"Hi Asha,\n\n{base}\n\nMy résumé is attached.",
             "asks_for_help": f"Hi Asha,\n\n{base} Could you refer me?", "flattery": f"Hi Asha,\n\nI'm impressed by Acme. {base}",
             "skill_list": f"Hi Asha,\n\nI know Java, Spring and SQL. {base}", "number": f"Hi Asha,\n\nI have 200 ideas. {base}"}
    for code, body in cases.items():
        q = quality.check("Java developer openings at Acme", body + "\n\nThanks,\nPurvam", contact=ct, employer=co,
                          role_title="Java developer")
        assert code in {i["code"] for i in q["issues"] if i["severity"] == "block"}, (code, q["issues"])
    # A short, clear email is never flagged for being short.
    q = quality.check("Java developer openings at Acme", f"Hi Asha,\n\n{base}\n\nThanks,\nPurvam", contact=ct, employer=co,
                      role_title="Java developer")
    assert q["ok"] and not [i for i in q["issues"] if "short" in i["code"] or i["code"] == "generic"]


# ------------------------------------------------------------------------------------------------ job independence
def test_unrelated_vacancy_closing_leaves_people_and_conversations_intact(env):
    env.discover()                                   # optional job search, run on purpose here
    asha = env.contact_by_email("asha.rao@payments.example")
    services.record_outcome(env.db, asha["id"], "useful_reply", "Asked me to stay in touch")
    d = services.generate_draft(env.db, env.contact_by_email("karan.mehta@pixelpath.example")["id"])
    assert d["job_id"] is None
    # Every Example Pay posting disappears from its board: the vacancies close.
    env.overrides["https://boards-api.greenhouse.io/v1/boards/examplepay/jobs?content=true"] = (200, {"jobs": [], "meta": {"total": 0}})
    env.discover()
    assert env.db.scalar("SELECT COUNT(*) FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE e.name='Example Pay' "
                         "AND j.status='open'") == 0
    assert env.contact_by_email("asha.rao@payments.example")                # the person stays
    assert env.db.scalar("SELECT COUNT(*) FROM events WHERE contact_id=? AND kind='useful_reply'", (asha["id"],)) == 1
    assert services.get_draft(env.db, d["id"])["state"] == "review"         # an independent draft is untouched
    # A posting that now lists an independently found address for another purpose does not delete the person.
    with env.db.tx() as c:
        c.execute("INSERT INTO contact_sources(contact_id, source_kind, source_ref, retrieved_at, last_seen_at) VALUES(?,?,?,?,?)",
                  (asha["id"], "page", "https://payments.example/team", "x", "x"))
        last = c.execute("SELECT job_id FROM contact_jobs WHERE contact_id=? LIMIT 1", (asha["id"],)).fetchone()["job_id"]
        c.execute("DELETE FROM contact_jobs WHERE contact_id=? AND job_id<>?", (asha["id"], last))
        assert jstore.demote_blocked(c, "asha.rao@payments.example", "privacy", last) == "kept_independent"
    assert env.contact_by_email("asha.rao@payments.example")


def test_no_fake_jobs_from_pages(env):
    from conftest import fixture_transport, HostPacer, SafeFetcher
    from reachdesk.demo_people import people_transport
    from reachdesk.discovery.runner import DiscoveryRunner

    env.people_search()
    runner = DiscoveryRunner(env.db, env.keys, SafeFetcher(transport=people_transport(fixture_transport({})),
                                                           pacer=HostPacer(0)), allow_reserved=True)
    runner_res = runner.process_page("https://sabarmati.example/careers")
    assert runner_res["pages"] == 1 and env.db.scalar("SELECT COUNT(*) FROM jobs") == 0
    assert env.db.scalar("SELECT COUNT(*) FROM jobs WHERE exploratory=1") == 0


def test_ranking_never_rewards_a_vacancy(env):
    env.people_search()
    rohan, sab = person(env, "Rohan Shah"), emp(env, "Sabarmati Systems")
    role = role_by_id("java_developer")
    before = score_person(rohan, sab, role, view="india")
    with env.db.tx() as c:
        for i in range(5):
            c.execute("INSERT INTO jobs(id, employer_id, title, first_seen_at, last_seen_at, status, track, eligibility) "
                      "VALUES(?,?,?,?,?,?,?,?)", (f"job_x{i}", sab["id"], f"Java Developer {i}", "x", "x", "open", "software",
                                                 "eligible"))
    after = score_person(person(env, "Rohan Shah"), emp(env, "Sabarmati Systems"), role, view="india")
    assert before["total"] == after["total"] and after["vacancy_points"] == 0
    assert set(after["parts"]) == {"role", "team", "market", "evidence", "route"}


def test_actual_roles_and_no_hiring_authority_from_seniority():
    assert classify_title("Director of Engineering").hiring_authority == "not_stated"
    assert classify_title("VP Engineering").contact_type == "head_of_department"
    assert classify_title("Senior Software Engineer").contact_type == "developer"
    assert classify_title("Hiring Manager, Backend").hiring_authority == "stated"
    assert classify_title("Talent Acquisition Partner, APAC").contact_type == "talent_acquisition"
    assert classify_title("CTO & Co-founder").contact_type == "cto"
    assert classify_title("Sales Director").contact_type == "other"


def test_no_three_name_cap(env):
    text = "\n".join(f"Our recruiter is Person{chr(65 + i)} Example{chr(65 + i)}" for i in range(8))
    assert len(jstore.named_people_in_text(text)) == 8
    env.people_search()
    orbit = emp(env, "Orbit Remote")
    assert env.db.scalar("SELECT COUNT(*) FROM contacts WHERE employer_id=? AND kind='person'", (orbit["id"],)) > 3


def test_pause_resume_and_incremental_refresh(env):
    ps, rid, _ = env.people_search(run=False)
    calls = {"n": 0}
    real = ps._paused

    def pause_after_two(run_id):
        calls["n"] += 1
        return calls["n"] > 2 or real(run_id)
    ps._paused = pause_after_two
    out = ps.run(rid)
    assert out["status"] == "paused" and out["queued"] > 0
    ps._paused = real
    out = ps.run(rid)
    assert out["status"] == "finished" and out["queued"] == 0
    fetched = []
    ps2, rid2, out2 = env.people_search(fetch_calls=fetched, register=False)
    skipped = env.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE run_id=? AND kind='crawl_skip' AND state='skipped'", (rid2,))
    assert skipped >= 5 and not [u for u in fetched if u.endswith("/team")]   # checked recently: not fetched again


def test_robots_rules_are_respected(env):
    env.people_overrides["https://driftwood.example/robots.txt"] = (200, b"User-agent: *\nDisallow: /team\n")
    fetched = []
    env.people_search(fetch_calls=fetched)
    assert "https://driftwood.example/team" not in fetched
    assert person(env, "Noah Brooks") is None


def test_no_contact_instruction_blocks_the_employer(env):
    env.people_search()
    qw = emp(env, "Quietwater")
    assert qw["no_contact_evidence"] and "do not contact our employees" in qw["no_contact_evidence"].lower()
    ivy = person(env, "Ivy Moss")
    assert ivy["route_state"] == "blocked"
    assert ivy["id"] not in {c["id"] for c in services.eligible_contacts(env.db)}


# ------------------------------------------------------------------------------------------------ providers
def test_provider_connectors_with_fixtures(env):
    import os
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 10}})
    env.db.set_setting("connectors", {"apollo_search": {"enabled": True, "budget_requests": 10}})
    calls = []
    os.environ["HUNTER_API_KEY"] = os.environ["APOLLO_API_KEY"] = "fixture-key"
    try:
        env.people_search({"sources": ["remoteintech", "websites", "registry", "hunter", "apollo_search"]},
                          http=provider_http(calls))
    finally:
        os.environ.pop("HUNTER_API_KEY")
        os.environ.pop("APOLLO_API_KEY")
    assert all("fixture-key" not in c["url"] for c in calls)               # keys only in headers
    apollo = [c for c in calls if "apollo" in c["url"]]
    assert apollo and all("reveal_personal_emails" not in c["url"] or "=false" in c["url"] for c in apollo)
    # Hunter "inferred" is shown with its label and never stored as a usable address.
    wei = person(env, "Wei Chen")
    assert wei["email"] is None
    assert env.db.one("SELECT class FROM candidate_addresses WHERE address='wei.chen@orbitremote.example'")["class"] == "inferred"
    # Hunter "found" on a third-party page: provider-reported, out of the queue by default.
    marco = person(env, "Marco Rossi")
    assert marco["email_class"] == "provider_reported" and marco["route_state"] == "confirmed"
    approve_purpose(env, marco)
    d = services.generate_draft(env.db, marco["id"])
    p = batches.plan(env.db, env.keys, [d["id"]], "simulation")
    assert not p["included"] and "provider_not_allowed" in {r["code"] for r in p["excluded"][0]["reasons"]}
    env.db.set_setting("allow_provider_reported", True)
    assert batches.plan(env.db, env.keys, [d["id"]], "simulation")["included"]
    # Apollo search adds people (first name, obfuscated surname) but no addresses.
    assert env.db.scalar("SELECT COUNT(*) FROM contact_sources WHERE source_kind='provider:apollo' AND email IS NOT NULL") == 0


SNOV_PROSPECTS = {"sabarmati.example": [
    {"first_name": "Nisha", "last_name": "Verma", "position": "Engineering Manager, Payments",
     "source_page": "https://www.linkedin.example/in/nisha-verma",
     "search_emails_start": "https://api.snov.io/v2/domain-search/prospects/search-emails/start/h1"},
    {"first_name": "Dev", "last_name": "Kumar", "position": "Senior Software Engineer",
     "search_emails_start": "https://api.snov.io/v2/domain-search/prospects/search-emails/start/h2"},
    {"first_name": "Lata", "last_name": "Iyer", "position": "Technical Recruiter",
     "search_emails_start": "https://api.snov.io/v2/domain-search/prospects/search-emails/start/h3"}]}
SNOV_EMAILS = {"h1": [{"email": "nisha.verma@sabarmati.example", "smtp_status": "valid"}],
               "h2": [{"email": "dev.kumar@personalmail.example", "smtp_status": "valid"}],
               "h3": [{"email": "lata.iyer@sabarmati.example", "smtp_status": "unknown"}]}
APOLLO_ORBIT = {"total_entries": 4, "people": [
    {"id": "ap_1", "first_name": "Ana", "last_name_obfuscated": "Li***a", "title": "QA Lead", "has_email": True},
    {"id": "ap_2", "first_name": "Marco", "last_name_obfuscated": "Ro***i", "title": "Engineering Manager, Platform",
     "has_email": True},
    {"id": "ap_3", "first_name": "Lena", "last_name_obfuscated": "Ha***n", "title": "Head of Engineering",
     "has_email": True},
    {"id": "ap_4", "first_name": "Omar", "last_name_obfuscated": "Fa***i", "title": "Engineering Manager",
     "has_email": False}]}
APOLLO_MATCH = {
    "ap_1": {"id": "ap_1", "name": "Ana Lima", "title": "QA Lead", "email": "ana.lima@orbitremote.example",
             "email_status": "verified", "organization": {"primary_domain": "orbitremote.example"}},
    "ap_2": {"id": "ap_2", "name": "Marco Rossi", "title": "Engineering Manager, Platform",
             "email": "marco.rossi@orbitremote.example", "email_status": "verified", "city": "Milan",
             "country": "Italy", "organization": {"primary_domain": "orbitremote.example"}},
    "ap_3": {"id": "ap_3", "name": "Lena Hansen", "title": "Head of Engineering", "email": "lena@personalmail.example",
             "email_status": "verified", "organization": {"primary_domain": "orbitremote.example"}}}
SEARCH_RESULTS = {"sabarmati.example": [
    {"url": "https://sabarmati.example/team", "title": "Leadership and team"},
    {"url": "https://conf.example/speakers/rohan-shah", "title": "Rohan Shah, speaker"}]}


def paid_fixture_http(calls):
    """Fake Snov.io, Apollo (search and enrichment) and Brave Search answers, in the shape their docs give."""
    from urllib.parse import parse_qs, urlsplit
    base, polls = provider_http(), {}

    def ok(data):
        return 200, {}, json.dumps(data).encode()

    def http(method, url, headers, body=None, timeout=30):
        calls.append({"method": method, "url": url, "headers": dict(headers), "body": body or b""})
        parts, q = urlsplit(url), parse_qs(urlsplit(url).query)
        path = parts.path
        if parts.hostname == "api.snov.io":
            if path == "/v1/oauth/access_token":
                return ok({"access_token": "snov-token", "token_type": "Bearer", "expires_in": 3600})
            if headers.get("Authorization") != "Bearer snov-token":
                return 401, {}, b"{}"
            if path == "/v2/domain-search/prospects/start":
                return ok({"data": [], "meta": {"task_hash": "p-" + q["domain"][0]}})
            if path.startswith("/v2/domain-search/prospects/result/"):
                task = path.rsplit("/", 1)[-1]
                polls[task] = polls.get(task, 0) + 1
                if polls[task] == 1:
                    return ok({"data": [], "status": "in progress"})
                data = SNOV_PROSPECTS.get(task[2:], [])
                return ok({"data": data, "meta": {"total_count": len(data)}, "status": "completed"})
            if path.startswith("/v2/domain-search/prospects/search-emails/start/"):
                h = path.rsplit("/", 1)[-1]
                return ok({"data": [], "meta": {"task_hash": "e-" + h},
                           "links": {"result": f"https://api.snov.io/v2/domain-search/prospects/search-emails/result/e-{h}"}})
            if path.startswith("/v2/domain-search/prospects/search-emails/result/"):
                return ok({"data": {"emails": SNOV_EMAILS.get(path.rsplit("/", 1)[-1][2:], [])}, "status": "completed"})
        if parts.hostname == "api.apollo.io" and path.endswith("/people/match"):
            return ok({"person": APOLLO_MATCH.get(q["id"][0], {})})
        if parts.hostname == "api.apollo.io" and (q.get("q_organization_domains_list[]") or [""])[0] == "orbitremote.example":
            return ok(APOLLO_ORBIT)
        if parts.hostname == "api.search.brave.com":
            return ok({"web": {"results": next((v for k, v in SEARCH_RESULTS.items() if k in q["q"][0]), [])}})
        return base(method, url, headers, body, timeout)

    return http


def test_snov_apollo_enrichment_and_search_api_with_fixtures(env):
    import os
    from urllib.parse import parse_qs, urlsplit
    from reachdesk.connectors import status_all
    env.db.set_setting("connectors", {"apollo_search": {"enabled": True, "budget_requests": 10},
                                      "apollo_enrich": {"enabled": True, "budget_credits": 5},
                                      "snov": {"enabled": True, "budget_credits": 20}})
    env.db.set_setting("search_api", {"enabled": True, "provider": "brave", "budget_queries": 100})
    keys = {"APOLLO_API_KEY": "apollo-fixture-key", "SNOV_CLIENT_ID": "snov-fixture-id",
            "SNOV_CLIENT_SECRET": "snov-fixture-secret", "BRAVE_SEARCH_API_KEY": "brave-fixture-key"}
    os.environ.update(keys)
    calls, fetched = [], []
    try:
        ps, rid, out = env.people_search({"sources": ["remoteintech", "websites", "registry", "apollo_search",
                                                      "apollo_enrich", "snov", "search_api"]},
                                         http=paid_fixture_http(calls), fetch_calls=fetched)
        st = {c["id"]: c for c in status_all(env.db)}
    finally:
        for k in keys:
            os.environ.pop(k)
    assert out["status"] == "finished"
    # Keys and secrets travel only in headers or the token request body, never in a URL.
    assert not any(v in c["url"] for c in calls for v in keys.values())
    assert st["snov"]["status"] == "ok"

    # Snov.io: token, start, poll until completed, then each prospect's address.
    snov = [c for c in calls if "api.snov.io" in c["url"]]
    assert b"snov-fixture-secret" in snov[0]["body"] and snov[0]["url"].endswith("/v1/oauth/access_token")
    assert sum("/prospects/result/p-sabarmati.example" in c["url"] for c in snov) == 2      # polled once more
    nisha = person(env, "Nisha Verma")
    assert nisha["email"] == "nisha.verma@sabarmati.example"
    assert nisha["email_class"] == "provider_reported" and nisha["route_state"] == "confirmed"
    assert nisha["id"] not in {c["id"] for c in services.eligible_contacts(env.db)}   # off by default
    lata = person(env, "Lata Iyer")                    # SMTP "unknown": a labelled candidate, never usable
    assert lata["email"] is None
    assert env.db.one("SELECT class FROM candidate_addresses WHERE address='lata.iyer@sabarmati.example'")["class"] == \
        "unsupported"
    dev = person(env, "Dev Kumar")                     # personal address dropped; the person stays
    assert dev and dev["email"] is None

    # Apollo enrichment: reveal flags always false; only people Apollo says have an email are enriched.
    match = [parse_qs(urlsplit(c["url"]).query) for c in calls if c["url"].split("?")[0].endswith("/people/match")]
    assert sorted(m["id"][0] for m in match) == ["ap_1", "ap_2", "ap_3"]
    assert all(m["reveal_personal_emails"] == ["false"] and m["reveal_phone_number"] == ["false"] for m in match)
    marco = env.db.all("SELECT * FROM contacts WHERE name LIKE 'Marco%'")
    assert len(marco) == 1 and marco[0]["email"] == "marco.rossi@orbitremote.example"     # merged with "Marco Ro***i"
    assert marco[0]["email_class"] == "provider_reported"
    ana = person(env, "Ana Lima")                      # the address published on her blog page outranks Apollo's
    assert ana["email_class"] == "published"
    lena = env.db.one("SELECT * FROM contacts WHERE name LIKE 'Lena%'")
    assert lena and lena["email"] is None
    for table_, col in (("contacts", "email"), ("candidate_addresses", "address"), ("contact_sources", "email")):
        assert env.db.scalar(f"SELECT COUNT(*) FROM {table_} WHERE {col} LIKE '%personalmail%'") == 0

    # Search API: never asks about vacancies; on-site results are re-checked, off-site ones become leads unfetched.
    queries = [parse_qs(urlsplit(c["url"]).query)["q"][0] for c in calls if "api.search.brave.com" in c["url"]]
    assert queries and not any(re.search(r"\b(jobs?|vacanc\w*|hiring)\b", q, re.I) for q in queries)
    verify = env.db.all("SELECT state FROM search_tasks WHERE run_id=? AND kind='verify_source' AND "
                        "target='https://sabarmati.example/team'", (rid,))
    assert [v["state"] for v in verify] == ["done"]
    lead = env.db.all("SELECT payload FROM leads_inbox WHERE kind='search_result'")
    assert any(json.loads(r["payload"])["url"] == "https://conf.example/speakers/rohan-shah" for r in lead)
    assert not any("conf.example" in u for u in fetched)
    assert env.db.scalar("SELECT COUNT(*) FROM contacts WHERE name='Rohan Shah'") == 1    # no duplicate from re-check

    # Usage is recorded per provider: Snov 1 credit per prospects request and 1 per prospect with an email.
    snov_domains = sum(1 for c in snov if c["url"].split("?")[0].endswith("/prospects/start"))
    assert optional.used_units(env.db, "snov") == snov_domains + 3
    assert optional.used_units(env.db, "apollo_enrich") == 3


def test_imported_row_cannot_authorise_a_send(env):
    env.people_search()
    csv_bytes = ("First name,Last name,Email,Position,Company name,Domain\n"
                 "Zara,Quill,zara.quill@sabarmati.example,Engineering Manager,Sabarmati Systems,sabarmati.example\n").encode()
    res = portability.import_people_csv(env.db, csv_bytes, "snov-export.csv", "snov")
    assert res["people"] == 1 and res["address_leads"] == 1
    z = person(env, "Zara Quill")
    assert z["email"] is None and z["email_class"] == "unavailable"
    assert env.db.one("SELECT class FROM candidate_addresses WHERE address='zara.quill@sabarmati.example'")["class"] == "unsupported"
    with pytest.raises(ValueError):
        services.generate_draft(env.db, z["id"])


def test_search_queries_never_ask_about_vacancies(env):
    ps = PeopleSearch(env.db, env.keys)
    from reachdesk.people.search import normalize_params
    p = normalize_params({"countries": ["SE", "DE"]}, env.db)
    qs = ps.queries({"official_domain": "acme.example", "name": "Acme"}, p)
    assert qs and not [q for q in qs if re.search(r"\b(jobs?|hiring|vacanc\w*|openings?)\b", q, re.I)]
    assert any("rekryterare" in q for q in qs) and any("site:acme.example" in q for q in qs)
    assert len(QUERY_TEMPLATES) >= 3


def test_eligibility_never_trusts_remote_apac_or_one_listing():
    a = el.assess(el.text_signals("We are a remote team hiring across APAC.", scope="company"))
    assert a.label == "india_unclear"
    a = el.assess(el.listing_signals(["India"], [5.5], source_url="https://x.example", checked_at="2026-12-21"))
    assert a.label == "india_unclear"
    a = el.assess(el.text_signals("We hire engineers in India and Brazil.", scope="company"))
    assert a.label == "india_supported"
    a = el.assess(el.text_signals("Remote, but you must be based in the EU.", scope="company"))
    assert a.label == "india_excluded"


# ------------------------------------------------------------------------------------------------ migration
def test_migration_from_a_v1_database_keeps_people_and_removes_fake_jobs(tmp_path):
    from reachdesk.db import Database
    home = tmp_path / "v1home"
    paths = config.get_paths(home)
    raw = sqlite3.connect(str(paths.db))
    for f in ("001_init.sql", "002_rules_version.sql"):
        raw.executescript((config.MIGRATIONS_DIR / f).read_text())
    raw.execute("INSERT INTO meta(key, value) VALUES('schema_version','2')")
    now = "2026-12-19T10:00:00Z"
    raw.execute("INSERT INTO employers(id, name, official_domain, origin, created_at, updated_at) VALUES('emp_a','A','a.example','seed',?,?)", (now, now))
    raw.execute("INSERT INTO jobs(id, employer_id, title, first_seen_at, last_seen_at, status, exploratory, origin) VALUES"
                "('job_ex','emp_a','Exploratory enquiry at A (no vacancy implied)',?,?, 'open', 1, 'exploratory')", (now, now))
    raw.execute("INSERT INTO contacts(id, employer_id, kind, name, label, title, route_state, created_at, updated_at) VALUES"
                "('ct_a','emp_a','person','Lee Park','Lee Park','Engineering Manager','no_email',?,?)", (now, now))
    raw.execute("INSERT INTO contact_jobs(contact_id, job_id, relation) VALUES('ct_a','job_ex','team_peer')")
    raw.execute("INSERT INTO drafts(id, contact_id, job_id, employer_id, purpose, subject, body, created_at, updated_at) VALUES"
                "('dr_a','ct_a','job_ex','emp_a','exploratory','s','b',?,?)", (now, now))
    raw.commit()
    raw.close()
    db = Database(paths.db)
    assert db.migrate() == 4                     # 003 (people first) and 004 (cloud) applied in order
    assert db.last_migration_backup and db.last_migration_backup.exists()
    assert db.scalar("SELECT COUNT(*) FROM jobs") == 0
    assert db.one("SELECT job_id, mode FROM drafts WHERE id='dr_a'") == {"job_id": None, "mode": "people"}
    assert db.one("SELECT email_class FROM contacts WHERE id='ct_a'")["email_class"] == "unavailable"
    services.upgrade_v2(db)
    assert db.one("SELECT contact_type FROM contacts WHERE id='ct_a'")["contact_type"] == "engineering_manager"
    # Rollback: the pre-migration copy is a complete v1 database.
    old = sqlite3.connect(str(db.last_migration_backup))
    assert old.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()[0] == "2"
    assert old.execute("SELECT COUNT(*) FROM jobs WHERE exploratory=1").fetchone()[0] == 1
    old.close()


def test_profile_links_on_a_team_page_go_to_the_right_person():
    """A company's own team page often links each person's LinkedIn profile: keep that link so the owner can message
    them there by hand. LinkedIn itself is never fetched."""
    from reachdesk.discovery.adapters.pages import parse_page
    from reachdesk.people.extract import extract_people

    html = (b"<html><head><title>Team</title></head><body><h2>Our team</h2>"
            b"<div><h3>Aarav Mehta</h3><p>Head of Talent Acquisition</p><a href='https://in.linkedin.com/in/aarav-mehta-12/'>"
            b"<svg></svg></a></div><div><h3>Diya Kapoor</h3><p>Engineering Manager</p>"
            b"<a href='https://www.linkedin.com/in/someone-else'>x</a><a href='https://www.linkedin.com/in/diya-kapoor-9?trk=t'>"
            b"LinkedIn</a></div><div><h3>Kabir Nair</h3><p>Software Engineer</p></div>"
            b"<script type='application/ld+json'>{\"@type\": \"Person\", \"name\": \"Neel Joshi\", \"jobTitle\": \"CTO\", "
            b"\"sameAs\": [\"https://x.example/neel\", \"https://www.linkedin.com/in/neeljoshi\"]}</script></body></html>")
    pg = parse_page("https://lotus.example/team", "https://lotus.example/team", 200, html, "text/html")
    got = {h.name: h.profile_url for h in extract_people(pg)}
    assert got == {"Aarav Mehta": "https://www.linkedin.com/in/aarav-mehta-12",
                   "Diya Kapoor": "https://www.linkedin.com/in/diya-kapoor-9", "Kabir Nair": None,
                   "Neel Joshi": "https://www.linkedin.com/in/neeljoshi"}
