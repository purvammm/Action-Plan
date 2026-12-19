"""H. 10,000 synthetic contact records: import, search and review performance (demo data, isolated)."""
import time

from reachdesk import services
from reachdesk.util import clock
from reachdesk.util.text import jdumps


def test_ten_thousand_contacts(env, capsys):
    t0 = time.perf_counter()
    now = clock.now_iso()
    with env.db.tx() as c:
        for e in range(2000):
            c.execute("INSERT INTO employers(id, name, official_domain, origin, created_at, updated_at) VALUES(?,?,?,?,?,?)",
                      (f"emp_load{e}", f"Load Employer {e}", f"load{e}.example", "loadtest", now, now))
            for j in range(2):
                c.execute("INSERT INTO jobs(id, employer_id, title, first_seen_at, last_seen_at, status, track, eligibility, "
                          "locations, countries, primary_country, posted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                          (f"job_load{e}_{j}", f"emp_load{e}", f"Junior Role {j}", now, now, "open",
                           ["software", "qa", "support", "data", "training"][(e + j) % 5], "eligible", "[]", "[]", "IN", now))
        for i in range(10000):
            e = i % 2000
            c.execute("INSERT INTO contacts(id, employer_id, kind, name, label, title, function, route_state, origin, created_at, "
                      "updated_at, email, email_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      (f"ct_load{i}", f"emp_load{e}", "person", f"Person {i}", f"Person {i}", "Recruiter", "recruiting",
                       "needs_review", "loadtest", now, now, f"person{i}@load{e}.example", f"person{i}@load{e}.example"))
            c.execute("INSERT INTO contact_jobs(contact_id, job_id, relation) VALUES(?,?,?)",
                      (f"ct_load{i}", f"job_load{e}_{i % 2}", "recruiter_function"))
    t_import = time.perf_counter() - t0
    t1 = time.perf_counter()
    rows = env.db.all("SELECT c.id FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE (c.name LIKE ? OR e.name LIKE ?) "
                      "ORDER BY c.updated_at DESC LIMIT 200", ("%Person 99%", "%Person 99%"))
    t_search = time.perf_counter() - t1
    t2 = time.perf_counter()
    q = services.review_queue(env.db)
    cov_rows = env.db.all("SELECT j.primary_country, j.track, COUNT(*) FROM jobs j WHERE status='open' GROUP BY 1,2")
    t_review = time.perf_counter() - t2
    total = env.db.scalar("SELECT COUNT(*) FROM contacts")
    print(f"\nLOAD: {total} contacts, 4,000 jobs, 2,000 employers | insert {t_import:.2f}s | search {t_search*1000:.0f} ms "
          f"({len(rows)} rows) | review queue + coverage {t_review*1000:.0f} ms")
    assert total == 10000 and len(rows) > 0
    assert t_search < 2.0 and t_review < 3.0
