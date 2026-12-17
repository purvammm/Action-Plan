"""Run every report in reports.sql against the database and print aligned tables.

Usage:
    python reports.py helix.db
"""
import sqlite3
import sys
from pathlib import Path


def load_reports(sql_path):
    """Split reports.sql on '-- REPORT:' markers into (title, sql) pairs."""
    text = Path(sql_path).read_text(encoding="utf-8")
    reports = []
    for chunk in text.split("-- REPORT:")[1:]:
        title, _, sql = chunk.partition("\n")
        reports.append((title.strip(), sql.strip()))
    return reports


def print_table(columns, rows):
    cells = [[("NULL" if v is None else str(v)) for v in row] for row in rows]
    widths = [max([len(c)] + [len(r[i]) for r in cells]) for i, c in enumerate(columns)]
    print("  ".join(c.ljust(w) for c, w in zip(columns, widths)))
    print("  ".join("-" * w for w in widths))
    for r in cells:
        print("  ".join(v.ljust(w) for v, w in zip(r, widths)))
    if not rows:
        print("(no rows)")


def main(db_path, sql_path=Path(__file__).with_name("reports.sql")):
    conn = sqlite3.connect(db_path)
    try:
        for title, sql in load_reports(sql_path):
            cur = conn.execute(sql)
            print("\n== " + title + " ==")
            print_table([d[0] for d in cur.description], cur.fetchall())
    finally:
        conn.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python reports.py helix.db")
    main(sys.argv[1])
