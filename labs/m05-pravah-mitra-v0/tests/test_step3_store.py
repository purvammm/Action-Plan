"""Step 3: permissions and dates enforced by PostgreSQL at query time (store.policy_sql, store.search_sql).
Lesson 5.4. The first two tests read the SQL; the others run it on a scratch table (they need PostgreSQL)."""
from __future__ import annotations

import re

import numpy as np
import pytest

DIMS = 768


def unit(i: int, j: int | None = None) -> np.ndarray:
    """A unit vector along axis i, or halfway between axes i and j."""
    v = np.zeros(DIMS, dtype=np.float32)
    v[i] = 1.0
    if j is not None:
        v[j] = 1.0
    return v / np.linalg.norm(v)


def make_chunk(cid: str, access: str = "public", valid_from: str = "2026-04-01", valid_to: str | None = None):
    from mitra.corpus import Chunk
    doc, _, sid = cid.partition("#")
    return Chunk(id=cid, doc_id=doc, section_id=sid, section=cid, title=sid, doc_title=doc, version="1",
                 valid_from=valid_from, valid_to=valid_to, models=("swift",), language="en", access=access,
                 source_type="manual", text=f"text of {cid}")


def test_step3a_policy_sql_shape():
    from mitra import store
    sql = [" ".join(s.split()) for s in store.policy_sql()]
    joined = " ; ".join(sql).lower()
    assert re.search(r"alter table \w+ enable row level security", joined), "turn row-level security on"
    assert "create policy customer_read" in joined and "to mitra_customer" in joined
    assert "create policy staff_read" in joined and "to mitra_staff" in joined
    assert "for select" in joined, "the policies govern reading"


def test_step3b_search_sql_shape():
    from mitra import store
    sql = " ".join(store.search_sql().split())
    for name in ("%(q)s", "%(as_of)s", "%(k)s"):
        assert name in sql, f"search_sql needs the named parameter {name}"
    low = sql.lower()
    assert "<=>" in sql and "valid_from" in low and "valid_to" in low and "limit" in low
    assert re.search(r"order by embedding <=> %\(q\)s\s*,\s*id", low), "order by the distance operator, then id"
    assert "access" not in low, "permissions belong to row-level security, not to the query"


@pytest.fixture()
def table(pg):
    """Five chunks: two public, one staff-only, one superseded in April 2026 and one valid only from 2027."""
    from mitra import store
    rows = [make_chunk("manual#charging"), make_chunk("manual#brakes"),
            make_chunk("bulletin#procedure", access="staff"),
            make_chunk("policy-v1#cover", valid_from="2025-01-01", valid_to="2026-04-01"),
            make_chunk("prices-2027#table", valid_from="2027-01-01")]
    vectors = np.stack([unit(0), unit(1), unit(2), unit(3), unit(4)])
    info = store.setup(pg, rows, vectors)
    return pg, info


def test_step3a_rls_is_on_with_both_policies(table):
    conn, info = table
    assert info["rls"], "row-level security must be enabled on the table"
    assert info["policies"] == ["customer_read", "staff_read"]


def test_step3a_customers_never_read_staff_rows(table):
    from mitra import store
    conn, _ = table
    customer = store.as_role(conn, store.Session("customer"), f"SELECT id FROM {store.TABLE} ORDER BY id")
    staff = store.as_role(conn, store.Session("staff"), f"SELECT id FROM {store.TABLE} ORDER BY id")
    assert "bulletin#procedure" not in {r[0] for r in customer}, "a customer can read a staff-only row"
    assert {r[0] for r in staff} >= {"bulletin#procedure", "manual#charging"}
    direct = store.as_role(conn, store.Session("customer"), f"SELECT count(*) FROM {store.TABLE} WHERE access = 'staff'")
    assert direct[0][0] == 0, "asking for staff rows directly must return nothing"


def test_step3b_search_filters_and_orders(table):
    from mitra import store
    conn, _ = table
    staff_q = unit(2)                                      # nearest to the staff-only bulletin
    as_staff = store.search(conn, staff_q, store.Session("staff"), 2)
    as_customer = store.search(conn, staff_q, store.Session("customer"), 5)
    assert as_staff[0][0] == "bulletin#procedure" and as_staff[0][1] == pytest.approx(0.0, abs=1e-3)
    assert len(as_staff) == 2, "k limits the rows"
    assert "bulletin#procedure" not in [i for i, _ in as_customer]
    assert len(as_customer) == 2, "today a customer can read two rows: the policy is superseded, the 2027 list not yet valid"
    tie = store.search(conn, unit(0, 1), store.Session("customer"), 2)
    assert [i for i, _ in tie] == ["manual#brakes", "manual#charging"], "equal distances are ordered by id"


def test_step3b_as_of_an_earlier_date(table):
    from mitra import store
    conn, _ = table
    q = unit(3)
    today = [i for i, _ in store.search(conn, q, store.Session("staff"), 5)]
    then = [i for i, _ in store.search(conn, q, store.Session("staff", as_of="2025-06-30"), 5)]
    assert "policy-v1#cover" not in today, "a superseded version is not valid today"
    assert then[0] == "policy-v1#cover", "an adviser asking as of 30 June 2025 gets the policy in force then"
    assert "manual#charging" not in then, "a document effective from April 2026 did not exist in June 2025"


def test_sessions_come_from_the_server():
    from mitra import store
    with pytest.raises(ValueError):
        store.Session("admin")
    with pytest.raises(ValueError):
        store.Session("customer", as_of="2025-06-30")
