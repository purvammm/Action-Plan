"""B. A 12-item approved batch with one new discovery, one opt-out and one edited draft after approval.
Expect exactly ten simulated sends to the ten unchanged approved addresses, zero replacements, two withheld."""
from reachdesk import services


def test_twelve_item_batch_sends_only_unchanged_approved(env, capsys):
    env.discover()
    drafts = env.drafts()
    assert len(drafts) >= 13
    batch_drafts = drafts[:12]
    v, res = env.freeze_approve([d["id"] for d in batch_drafts])
    assert res["approvals_created"] == 12
    approved = {it["id"]: it["to_addr"] for it in v["items"]}

    # 1) A new discovery after approval (new eligible contact appears) must not fill any slot.
    from reachdesk.demo_data import EMPLOYERS
    EMPLOYERS.append(("latecomer", "greenhouse", "Latecomer Ltd", "latecomer.example", "IN", [
        ("Junior Data Analyst", "Pune, India", "data", "Data",
         "Questions about this role? Contact our recruiter Zoe Paul at zoe.paul@latecomer.example.", None)]))
    try:
        env.discover()
        assert env.contact_by_email("zoe.paul@latecomer.example")["route_state"] == "published"
        # 2) One opt-out recorded after approval.
        opted = v["items"][3]
        services.record_outcome(env.db, opted["contact_id"], "stop_contacting", "asked not to be contacted")
        # 3) One draft edited after approval.
        edited = v["items"][7]
        d = services.get_draft(env.db, edited["draft_id"])
        services.edit_draft(env.db, d["id"], subject=d["subject"], body=d["body"].replace("Thanks,", "Thank you,"))

        results = env.run_sender(env.worker(), 60 * 24 * 4)
    finally:
        EMPLOYERS.pop()

    accepted = [r for r in results if r["status"] == "accepted"]
    sim = env.db.all("SELECT item_id, to_addr FROM sim_outbox ORDER BY accepted_at")
    sent_addrs = [s["to_addr"] for s in sim]
    expected = [a for iid, a in approved.items() if iid not in (opted["id"], edited["id"])]
    print("\nAPPROVED (12):", sorted(approved.values()))
    print("SIMULATED SENDS (%d):" % len(sent_addrs), sorted(sent_addrs))
    print("WITHHELD:", opted["to_addr"], "(opt-out)", "|", edited["to_addr"], "(edited after approval)")
    assert len(accepted) == 10
    assert sorted(sent_addrs) == sorted(expected)
    assert set(sent_addrs) <= set(approved.values())          # zero replacements
    assert "zoe.paul@latecomer.example" not in sent_addrs       # new discovery never fills a slot
    states = {r["id"]: r["state"] for r in env.db.all("SELECT id, state FROM batch_items")}
    assert states[opted["id"]] in ("cancelled", "withheld")
    assert states[edited["id"]] == "cancelled"
    assert sum(1 for s in states.values() if s == "accepted") == 10
    # The edited draft is back in review and needs a fresh approval.
    assert env.db.one("SELECT state FROM drafts WHERE id=?", (edited["draft_id"],))["state"] == "review"
