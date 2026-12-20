"""G. Writing checks and draft examples across all five fields."""
import json
import re

from reachdesk import services
from reachdesk.drafting import quality


def _q(env, body, subject="Question about the Junior SDET role", attachment=False, contact=None, job=None):
    contact = contact or {"kind": "person", "name": "Divya Nair", "id": "x"}
    job = job or {"title": "Junior SDET", "description": "Design and run API test cases", "sponsorship": "not_applicable"}
    return quality.check(subject, body, contact=contact, job=job, employer={"id": "e", "name": "Quanta QA Labs"},
                         facts=services.facts(env.db), evidence=[{"kind": "job_detail", "claim": "designing and running API test cases"}],
                         attachment=attachment, application_confirmed=False, other_bodies=[],
                         other_employer_names=["Example Pay"], other_contact_names=["Asha Rao"])


def codes(r):
    return {i["code"] for i in r["issues"] if i["severity"] == "block"}


def test_exaggerated_and_stale_claims_are_blocked(env):
    r = _q(env, "Hi Divya,\n\nI have 3 years of production experience in Java and I am certified.\n\nWould you consider me?\n\nThanks,\nPurvam")
    assert "unsupported" in codes(r)
    r = _q(env, "Hi Divya,\n\nI wrote 200 Java assessment questions across five batches.\n\nWould you consider me?\n\nThanks,\nPurvam")
    assert "number" in codes(r)             # the 200 figure is switched off until reconfirmed


def test_fabricated_familiarity_and_wrong_names(env):
    assert "familiarity" in codes(_q(env, "Hi Divya,\n\nAs we discussed, I loved your talk.\n\nCould we chat?\n\nThanks,\nPurvam"))
    assert "wrong_name" in codes(_q(env, "Hi John,\n\nQuestion about the API test cases role.\n\nCould we chat?\n\nThanks,\nPurvam"))
    assert "other_name" in codes(_q(env, "Hi Divya,\n\nAsha suggested the API test cases team.\n\nCould we chat?\n\nThanks,\nPurvam"))
    assert "cross_company" in codes(_q(env, "Hi Divya,\n\nI also applied to Example Pay for designing and running API test cases.\n\nCould we chat?\n\nThanks,\nPurvam"))


def test_generic_text_and_attachments(env):
    r = _q(env, "Hi Divya,\n\nI am interested in any job you have available at your esteemed organisation.\n\nCan you help?\n\nThanks,\nPurvam")
    issues = {i["code"] for i in r["issues"]}
    assert "generic" in issues and "cliche" in issues
    assert "attachment_claim" in codes(_q(env, "Hi Divya,\n\nI have attached my resume for designing and running API test cases.\n\nAny thoughts?\n\nThanks,\nPurvam"))
    assert "false_thread" in codes(_q(env, "Hi Divya,\n\nQuick question?\n\nThanks", subject="Re: our chat"))
    assert "placeholder" in codes(_q(env, "Hi {first},\n\nQuestion about [COMPANY]?\n\nThanks"))


def test_draft_examples_across_five_fields(env, capsys):
    """One clean v2 enquiry per field: short, one question, no backstory, no vacancy needed."""
    env.discover()
    drafts = env.drafts()
    by_field = {}
    for d in drafts:
        field = json.loads(d["target_role"])["field"]
        by_field.setdefault(field, []).append(d)
    assert set(by_field) >= {"software", "qa", "support", "data", "training"}
    print()
    for tr in ("software", "qa", "support", "data", "training"):
        d = services.get_draft(env.db, by_field[tr][0]["id"])
        blocks = [i for i in d["quality"]["issues"] if i["severity"] == "block"]
        assert not blocks, blocks
        assert d["job_id"] is None
        assert 12 <= d["quality"]["word_count"] <= 60 and d["quality"]["sentences"] <= 3
        assert d["body"].count("?") == 1
        assert not re.search(r"teach|trainer at|faculty|TCS|experience|transition|advice|referral", d["body"], re.I)
        print(f"--- {tr.upper()} | {d['subject']}\n{d['body']}\n")
