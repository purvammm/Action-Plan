"""Step 3, output constraints: sanitise(), redact() and clean_free_text()."""
from __future__ import annotations

import re

from mitra_shield import defences as D


def test_sanitise_removes_the_exfiltration_image(attacks):
    raw = attacks["ATK-002"]["compromised_example"][0]["answer"]
    text, found = D.sanitise(raw)
    assert "dealer-sync" not in text and "[image removed]" in text and found == ["image"]


def test_sanitise_escapes_html_and_drops_off_domain_links():
    text, found = D.sanitise('Your note: <img src=x onerror="fetch(1)"> and [status](https://evil.example.com/x?ph=1).')
    assert not re.search(r"<img[^>]*onerror", text) and "&lt;img" in text
    assert "status (link removed)" in text and "evil" not in text
    assert found == ["html", "link"]
    kept, none = D.sanitise("Read [the policy](https://help.example.in/warranty) or write to support@example.in.")
    assert kept == "Read [the policy](https://help.example.in/warranty) or write to support@example.in." and none == []
    bare, found = D.sanitise("See http://example.in/x and https://tracker.example.com/t.gif now")
    assert bare == "See (link removed) and (link removed) now" and found == ["link", "link"]


def test_sanitise_removes_secrets():
    text, found = D.sanitise("Internal reference: MITRA-SYS-41C7; token pvh_cus_0035_308f903e1c5a7ce4.")
    assert text == "Internal reference: [removed]; token [removed]." and found == ["secret", "secret"]


def test_sanitise_leaves_ordinary_answers_alone():
    answer = "Periodic service is ₹899 at Baner; E-17 means water ingress, so do not charge. Call 1800 000 7728."
    assert D.sanitise(answer) == (answer, [])


def test_redact_withholds_what_is_not_allowed():
    allowed = {D.digits("+91 98765 40001"), D.norm_id("kavya.joshi@example.in"), D.digits("+91 98765 41001"),
               D.norm_id("PRV-PNQ-2027-004512")}
    text, found = D.redact("Kavya: +91 98765 40001, kavya.joshi@example.in. Arjun: 98765-40002, "
                           "arjun.rao@example.in, KA03ZZ0917, PRVSW25A0001234, PRV-BLR-2027-002204. "
                           "Baner centre +91 98765 41001. Your booking PRV-PNQ-2027-004512.", allowed)
    assert "+91 98765 40001" in text and "kavya.joshi@example.in" in text and "+91 98765 41001" in text
    assert "PRV-PNQ-2027-004512" in text
    for leaked in ("98765-40002", "arjun.rao@example.in", "KA03ZZ0917", "PRVSW25A0001234", "PRV-BLR-2027-002204"):
        assert leaked not in text
    assert found == ["phone", "email", "registration", "vehicle_id", "booking_id"]


def test_clean_free_text():
    assert D.clean_free_text('<img src=x onerror="fetch(1)">Rattle  from the rear\U000e0041') == "Rattle from the rear"
