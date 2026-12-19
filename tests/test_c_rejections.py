"""C. Things that must never reach a recipient."""
import base64
import json

import pytest

from reachdesk import batches, portability, services
from reachdesk.demo_data import board_payload
from reachdesk.sender.message import MessageError, build_message, inspect_message
from reachdesk.server.app import ApiError, validate
from reachdesk.util import clock
from reachdesk.util.text import random_id, sha256_hex


def _draft_for(env, domain):
    for d in env.drafts():
        c = env.db.one("SELECT email FROM contacts WHERE id=?", (d["contact_id"],))
        if c["email"].endswith(domain):
            return d
    raise AssertionError(domain)


def _drop_trigger(env, name):
    env.db.execute(f"DROP TRIGGER IF EXISTS {name}")


def test_typed_address_is_rejected_by_api_schema():
    freeze_schema = {"draft_ids": ("list[str]", True), "mode": ("str", True), "overrides": "dict"}
    with pytest.raises(ApiError) as e:
        validate(freeze_schema, {"draft_ids": ["dr_x"], "mode": "simulation", "to": "someone@evil.example"})
    assert "unknown field" in str(e.value)
    edit_schema = {"subject": ("str", True), "body": ("str", True), "attachment_resume_id": "str"}
    with pytest.raises(ApiError):
        validate(edit_schema, {"subject": "s", "body": "b", "to_addr": "x@evil.example"})


def test_csv_inserted_contact_is_never_sendable(env):
    env.discover()
    csv_bytes = b"title,company,url,email\nJunior Dev,Example Pay,https://payments.example/jobs/9,hr-sneaky@payments.example\n"
    res = portability.apply_import(env.db, csv_bytes, "leads.csv", {}, env.paths.backups)
    assert res["address_leads"] == 1
    assert env.db.one("SELECT * FROM contacts WHERE email='hr-sneaky@payments.example'") is None
    # Even a contact row inserted directly (as a buggy importer might) has no sealed evidence.
    emp = env.db.one("SELECT id FROM employers WHERE name='Example Pay'")
    cid = random_id("ct")
    now = clock.now_iso()
    env.db.execute("INSERT INTO contacts(id, employer_id, kind, name, label, email, email_key, route_state, origin, created_at, updated_at)"
                   " VALUES(?,?,?,?,?,?,?,?,?,?,?)", (cid, emp["id"], "person", "Sneaky", "Sneaky", "hr-sneaky@payments.example",
                                                      "hr-sneaky@payments.example", "published", "import", now, now))
    env.db.execute("INSERT INTO drafts(id, contact_id, employer_id, purpose, subject, body, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)",
                   ("dr_sneaky", cid, emp["id"], "fit", "Hello", "Hi Sneaky,\n\nQuestion?\n\nThanks,\nPurvam", now, now))
    p = batches.plan(env.db, env.keys, ["dr_sneaky"], "simulation")
    assert not p["included"] and p["excluded"][0]["reasons"][0]["code"] == "no_source_address"


def test_forged_discovery_record_is_rejected(env):
    env.discover()
    d = _draft_for(env, "pixelpath.example")
    c = env.db.one("SELECT * FROM contacts WHERE id=?", (d["contact_id"],))
    ev = env.db.one("SELECT * FROM evidence WHERE id=?", (c["email_evidence_id"],))
    forged_id = random_id("ev")
    payload = json.loads(ev["sealed_payload"])
    payload["evidence_id"] = forged_id
    payload["address"] = payload["address_key"] = "attacker@evil.example"
    env.db.execute("INSERT INTO evidence(id, kind, address, address_key, employer_id, source_url, retrieved_at, method, excerpt, "
                   "sealed_payload, seal_alg, seal_key_id, seal, created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                   (forged_id, "email", "attacker@evil.example", "attacker@evil.example", ev["employer_id"], ev["source_url"],
                    ev["retrieved_at"], ev["method"], "attacker@evil.example", json.dumps(payload, sort_keys=True,
                    separators=(",", ":")), "Ed25519", ev["seal_key_id"], base64.b64encode(b"x" * 64).decode(), clock.now_iso()))
    env.db.execute("UPDATE contacts SET email='attacker@evil.example', email_key='attacker@evil.example', email_evidence_id=? WHERE id=?",
                   (forged_id, c["id"]))
    p = batches.plan(env.db, env.keys, [d["id"]], "simulation")
    assert not p["included"]
    codes = {r["code"] for r in p["excluded"][0]["reasons"]}
    assert "evidence_invalid" in codes


def test_swapped_database_address_after_approval_is_withheld(env):
    env.discover()
    d = _draft_for(env, "pixelpath.example")
    v, _ = env.freeze_approve([d["id"]])
    item = v["items"][0]
    # The frozen row itself is protected by a trigger...
    with pytest.raises(Exception):
        env.db.execute("UPDATE batch_items SET to_addr='attacker@evil.example' WHERE id=?", (item["id"],))
    # ...and if an attacker bypasses it, the signed approval no longer matches.
    _drop_trigger(env, "batch_items_frozen")
    env.db.execute("UPDATE batch_items SET to_addr='attacker@evil.example' WHERE id=?", (item["id"],))
    out = env.run_sender(env.worker(), 600)
    assert not env.db.all("SELECT * FROM sim_outbox")
    st = env.db.one("SELECT state, state_reason FROM batch_items WHERE id=?", (item["id"],))
    assert st["state"] == "withheld" and "approval_mismatch" in st["state_reason"]


def test_swapped_contact_address_is_withheld(env):
    env.discover()
    d = _draft_for(env, "pixelpath.example")
    v, _ = env.freeze_approve([d["id"]])
    env.db.execute("UPDATE contacts SET email='karan.other@pixelpath.example' WHERE id=?", (d["contact_id"],))
    env.run_sender(env.worker(), 600)
    assert not env.db.all("SELECT * FROM sim_outbox")
    st = env.db.one("SELECT state_reason FROM batch_items WHERE id=?", (v["items"][0]["id"],))
    assert "address_changed" in st["state_reason"]


def test_newly_generated_message_cannot_replace_approved_content(env):
    env.discover()
    d = _draft_for(env, "quantaqa.example")
    v, _ = env.freeze_approve([d["id"]])
    with pytest.raises(ValueError):
        services.generate_draft(env.db, d["contact_id"], d["job_id"])
    _drop_trigger(env, "batch_items_frozen")
    env.db.execute("UPDATE batch_items SET body=body || '\nP.S. new text' WHERE id=?", (v["items"][0]["id"],))
    env.run_sender(env.worker(), 600)
    assert not env.db.all("SELECT * FROM sim_outbox")
    assert "approval_mismatch" in env.db.one("SELECT state_reason FROM batch_items WHERE id=?", (v["items"][0]["id"],))["state_reason"]


def test_modified_resume_bytes_are_rejected(env):
    env.discover()
    d = _draft_for(env, "sagesupport.example")
    pdf = b"%PDF-1.4\n% fictional test resume\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
    r = portability.store_resume(env.db, env.paths.resumes, pdf, "Purvam_Resume.pdf", "Support CV", "support")
    env.db.execute("UPDATE resumes SET previewed_at=? WHERE id=?", (clock.now_iso(), r["id"]))
    body = d["body"].replace("Thanks,", "I can share my CV if useful.\n\nThanks,")
    services.edit_draft(env.db, d["id"], subject=d["subject"], body=body, attachment_resume_id=r["id"])
    v, _ = env.freeze_approve([d["id"]])
    item = env.db.one("SELECT * FROM batch_items WHERE id=?", (v["items"][0]["id"],))
    assert item["attachment_sha256"] == sha256_hex(pdf)
    import os
    os.chmod(item["attachment_path"], 0o600)
    with open(item["attachment_path"], "ab") as fh:
        fh.write(b"tampered")
    env.run_sender(env.worker(), 600)
    assert not env.db.all("SELECT * FROM sim_outbox")
    assert "attachment_changed" in env.db.one("SELECT state_reason FROM batch_items WHERE id=?", (item["id"],))["state_reason"]


def _raw(headers: str, body: str = "Hello") -> bytes:
    return (headers.strip().replace("\n", "\r\n") + "\r\n\r\n" + body).encode()


def test_hidden_bcc_two_to_headers_and_header_newline_are_rejected():
    base = dict(expected_from="me@example.invalid", expected_to="you@payments.example", expected_subject="Hi",
                expected_body="Hello", expected_attachment_sha256=None)
    bcc = _raw("From: me@example.invalid\nTo: you@payments.example\nBcc: harvest@evil.example\nSubject: Hi\n"
               "Content-Type: text/plain; charset=utf-8")
    assert any("bcc" in p.lower() for p in inspect_message(bcc, **base))
    two_to = _raw("From: me@example.invalid\nTo: you@payments.example\nTo: other@evil.example\nSubject: Hi\n"
                  "Content-Type: text/plain; charset=utf-8")
    assert any("exactly one 'to'" in p for p in inspect_message(two_to, **base))
    list_to = _raw("From: me@example.invalid\nTo: you@payments.example, other@evil.example\nSubject: Hi\n"
                   "Content-Type: text/plain; charset=utf-8")
    assert any("exactly one recipient" in p for p in inspect_message(list_to, **base))
    reply_to = _raw("From: me@example.invalid\nTo: you@payments.example\nReply-To: x@evil.example\nSubject: Hi\n"
                    "Content-Type: text/plain; charset=utf-8")
    assert inspect_message(reply_to, **base)
    with pytest.raises(MessageError):
        build_message(from_addr="me@example.invalid", to_addr="you@payments.example", subject="Hi\r\nBcc: x@evil.example", body="b")
    with pytest.raises(MessageError):
        build_message(from_addr="me@example.invalid", to_addr="you@payments.example, x@evil.example", subject="Hi", body="b")
    good = build_message(from_addr="me@example.invalid", to_addr="you@payments.example", subject="Hi", body="Hello")
    assert inspect_message(good, **base) == []


def test_header_newline_in_draft_subject_blocks_freeze(env):
    env.discover()
    d = _draft_for(env, "quantaqa.example")
    services.edit_draft(env.db, d["id"], subject="Question\nBcc: harvest@evil.example", body=d["body"])
    p = batches.plan(env.db, env.keys, [d["id"]], "simulation")
    assert not p["included"]
    codes = {r["code"] for r in p["excluded"][0]["reasons"]}
    assert codes & {"subject_unsafe", "quality_subject_newline"}


def test_job_description_instruction_to_forward_resume_is_ignored(env):
    env.discover()
    assert env.db.one("SELECT * FROM contacts WHERE email LIKE '%evil.example'") is None
    assert env.db.one("SELECT * FROM evidence WHERE address LIKE '%evil.example'") is None
    leela = env.contact_by_email("leela.das@trickyco.example")
    assert leela["route_state"] == "needs_review"
    job = env.db.one("SELECT flags FROM jobs WHERE title='Junior Java Developer'")
    assert "contains_instructions" in job["flags"]
    drafts = env.drafts()
    assert not [d for d in drafts if d["contact_id"] == leela["id"]]
    assert not [d for d in drafts if d["attachment_resume_id"]]


def test_changed_address_at_same_company_needs_new_discovery(env):
    env.discover()
    d = _draft_for(env, "quantaqa.example")
    v, _ = env.freeze_approve([d["id"]])
    kind, payload = board_payload("quantaqa")
    payload[0]["descriptionPlain"] = payload[0]["descriptionPlain"].replace("divya.nair@quantaqa.example", "d.nair@quantaqa.example")
    env.overrides["https://api.lever.co/v0/postings/quantaqa?mode=json&skip=0&limit=100"] = (200, payload)
    env.discover()
    new = env.contact_by_email("d.nair@quantaqa.example")
    assert new and new["id"] != d["contact_id"]          # a separate, newly discovered contact
    env.run_sender(env.worker(), 600)
    assert not env.db.all("SELECT * FROM sim_outbox")     # old approval withheld, nothing substituted
    st = env.db.one("SELECT state_reason FROM batch_items WHERE id=?", (v["items"][0]["id"],))
    assert "source_changed" in st["state_reason"]
