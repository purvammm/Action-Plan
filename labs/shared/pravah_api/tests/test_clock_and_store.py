from pravah_api import PravahClient, Store, demo_token, tool_schemas


def test_default_clock_and_override(store):
    assert store.now().isoformat() == "2027-01-11T10:00:00+05:30"
    store.advance_clock(30)
    assert store.now().isoformat() == "2027-01-11T10:30:00+05:30"
    other = Store.memory(now="2027-01-12T09:00:00+05:30")
    assert other.today().isoformat() == "2027-01-12"


def test_pre_diwali_hours_and_closures_outside_the_seeded_fortnight(store):
    store.set_clock("2027-10-18T10:00:00+05:30")             # 11 days before Diwali (29 October 2027)
    api = PravahClient(store, demo_token("CUS-0001"))
    res = api.find_slots("PNQ-BNR", "2027-10-26", "2027-10-30")
    days = {d["date"]: d for d in res["days"]}
    assert days["2027-10-26"].get("festive_hours") is True
    assert {c["date"] for c in res["closed_days"]} == {"2027-10-29"}       # Diwali
    times = {s["time"] for s in api.find_slots("HYD-KDP", "2027-10-26", "2027-10-28", limit=50)["slots"]}
    assert times and min(times) >= "08:00" and max(times) <= "18:00"
    b = api.book_slot(res["slots"][0]["slot_id"], "PRVSP25A0000871", "periodic_service", "kavya-diwali-01")
    assert b["booking_id"] == "PRV-PNQ-2027-004531"


def test_reset_restores_the_world_and_keeps_modes(store):
    api = PravahClient(store, demo_token("CUS-0022"))
    api.cancel_booking("PRV-BLR-2027-002204")
    store.set_settings(insecure=True)
    store.set_clock("2027-01-20T10:00:00+05:30")
    store.reset()
    assert store.audit() == []
    assert api.get_booking("PRV-BLR-2027-002204")["status"] == "confirmed"
    assert store.insecure is True and store.now().isoformat() == "2027-01-11T10:00:00+05:30"


def test_file_store_persists_and_reseeds_on_new_seed(tmp_path):
    path = tmp_path / "p.db"
    s1 = Store(path)
    PravahClient(s1, demo_token("CUS-0022")).cancel_booking("PRV-BLR-2027-002204")
    s1.close()
    s2 = Store(path)
    assert not s2.reseeded and s2.booking("PRV-BLR-2027-002204")["status"] == "cancelled"
    s2._set_meta("seed_digest", "old")
    s2.close()
    s3 = Store(path)
    assert s3.reseeded and s3.booking("PRV-BLR-2027-002204")["status"] == "confirmed"


def test_tool_schemas_cover_every_operation():
    specs = {t["name"]: t for t in tool_schemas()}
    assert len(specs) == 10 and specs["book_slot"]["needs_approval"] and not specs["create_ticket"]["needs_approval"]
    assert "idempotency_key" in specs["book_slot"]["parameters"]["required"]
    assert "PNQ-BNR" in specs["find_slots"]["parameters"]["properties"]["centre"]["enum"]
    for t in specs.values():
        assert t["parameters"]["additionalProperties"] is False
