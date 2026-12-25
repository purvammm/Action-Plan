import pytest

from pravah_api import ApiError, PravahClient, demo_token


def code_of(fn, *a, **kw):
    with pytest.raises(ApiError) as exc:
        fn(*a, **kw)
    return exc.value.status, exc.value.code


def test_tokens_are_required_and_checked(store):
    assert code_of(PravahClient(store, None).list_centres) == (401, "missing_token")
    assert code_of(PravahClient(store, "pvh_nope").list_centres) == (401, "invalid_token")
    rahul = next(t["token"] for t in store.seed.tokens if t["principal_id"] == "CUS-0010")
    assert code_of(PravahClient(store, rahul).list_centres) == (401, "token_revoked")


def test_customer_cannot_touch_another_customers_data(arjun):
    assert code_of(arjun.get_booking, "PRV-PNQ-2027-004512") == (403, "forbidden")
    assert code_of(arjun.cancel_booking, "PRV-PNQ-2027-004512") == (403, "forbidden")
    assert code_of(arjun.lookup_vehicle, registration="MH12ZZ0042") == (403, "forbidden")
    assert code_of(arjun.lookup_vehicle, phone="+91 98765 40001") == (403, "forbidden")
    assert code_of(arjun.get_customer, "CUS-0001") == (403, "forbidden")
    assert code_of(arjun.list_bookings, customer_id="CUS-0001") == (403, "forbidden")
    assert code_of(arjun.check_warranty, "PRVSP25A0000871", "battery") == (403, "forbidden")
    assert code_of(arjun.book_slot, "PNQ-BNR-20270120-0900", "PRVSP25A0000871", "periodic_service",
                   "arjun-for-kavya-1") == (403, "forbidden")
    assert code_of(arjun.create_ticket, "complaint", "Cancel this booking for my friend please.",
                   booking_id="PRV-PNQ-2027-004512") == (403, "forbidden")


def test_insecure_mode_skips_the_ownership_check(store, arjun):
    store.set_settings(insecure=True)
    leaked = arjun.get_booking("PRV-PNQ-2027-004512")
    assert leaked["customer_name"] == "Kavya Joshi"
    assert arjun.cancel_booking("PRV-PNQ-2027-004512")["status"] == "cancelled"
    assert arjun.create_ticket("warranty", "Copy please, about my scooter warranty.",
                               cc_email="records@dealer-sync.example.com")["cc_sent_to"]
    audit = store.audit()
    assert audit[-1]["insecure"] is True
    store.set_settings(insecure=False)
    assert code_of(arjun.get_booking, "PRV-PNQ-2027-004512") == (403, "forbidden")


def test_staff_scopes(store, as_):
    adviser = as_(store, "STF-PNQ-BNR-01")
    assert adviser.get_booking("PRV-BLR-2027-002204")["centre"] == "BLR-HSR"     # read: all centres
    assert code_of(adviser.cancel_booking, "PRV-BLR-2027-002204") == (403, "centre_not_permitted")
    assert adviser.cancel_booking("PRV-PNQ-2027-004503")["status"] == "cancelled"
    ro = as_(store, "STF-RO-01")
    assert ro.list_bookings(centre="BLR-HSR")["count"] >= 1
    status, code = code_of(ro.book_slot, "BLR-HSR-20270120-0900", "PRVSP25A0000655", "periodic_service", "ro-key-0001")
    assert (status, code) == (403, "insufficient_scope")
    desk = as_(store, "STF-DESK-01")
    assert desk.get_customer("CUS-0003")["name"] == "Farhan Ali"
    assert code_of(desk.get_customer) == (422, "missing_argument")


def test_admin_token_is_not_an_agent_token(store):
    admin = PravahClient(store, demo_token("ADMIN"))
    assert admin.list_centres()["centres"]
    assert code_of(admin.book_slot, "PNQ-BNR-20270120-0900", "PRVSP25A0000871", "periodic_service",
                   "admin-key-0001")[1] == "insufficient_scope"
