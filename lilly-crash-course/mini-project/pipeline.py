"""Helix Pharma shipment loader -- a fictional practice project.

Reads a shipments CSV, validates and cleans every row, logs rejected rows
with a reason, and loads the valid rows into SQLite inside one transaction.
Running it again with the same file does not create duplicate rows.

Usage:
    python pipeline.py shipments.csv --db helix.db
    python pipeline.py shipments.csv --db helix.db --simulate-failure

Works with Python 3.8+ and only uses the standard library.
"""
import argparse
import csv
import logging
import re
import sqlite3
import sys
from datetime import datetime, timezone

log = logging.getLogger("pipeline")

REQUIRED_COLUMNS = ["shipment_id", "product_name", "quantity", "shipment_date", "location"]
ID_PATTERN = re.compile(r"^SHP-[0-9]{4}$")
QTY_PATTERN = re.compile(r"^-?[0-9]+$")

# Product master data. In a real system this would come from a reference table.
PRODUCT_MASTER = [
    "Amoxicillin 500mg Capsules",
    "Atorvastatin 20mg Tablets",
    "Insulin Glargine Pen",
    "Metformin 500mg Tablets",
    "Omeprazole 20mg Capsules",
    "Paracetamol 650mg Tablets",
]

SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
    product_id   INTEGER PRIMARY KEY,
    product_name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS load_runs (
    run_id         INTEGER PRIMARY KEY AUTOINCREMENT,
    source_file    TEXT NOT NULL,
    started_at     TEXT NOT NULL,
    rows_read      INTEGER,
    inserted       INTEGER,
    already_loaded INTEGER,
    rejected       INTEGER,
    status         TEXT NOT NULL CHECK (status IN ('RUNNING', 'SUCCESS', 'FAILED'))
);
CREATE TABLE IF NOT EXISTS shipments (
    shipment_id   TEXT PRIMARY KEY,
    product_id    INTEGER NOT NULL REFERENCES products(product_id),
    quantity      INTEGER NOT NULL CHECK (quantity > 0),
    shipment_date TEXT NOT NULL,              -- ISO 8601 text: 'YYYY-MM-DD'
    location      TEXT NOT NULL,
    load_run_id   INTEGER NOT NULL REFERENCES load_runs(run_id)
);
CREATE TABLE IF NOT EXISTS rejected_records (
    run_id      INTEGER NOT NULL REFERENCES load_runs(run_id),
    line_number INTEGER NOT NULL,
    shipment_id TEXT,
    reason      TEXT NOT NULL,
    raw_row     TEXT NOT NULL
);
"""


class ValidationError(Exception):
    """Raised when one CSV row breaks a business rule."""


def read_rows(path):
    """Yield (line_number, row_dict) for every data row in the CSV file."""
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        missing = [c for c in REQUIRED_COLUMNS if c not in (reader.fieldnames or [])]
        if missing:
            raise ValueError("CSV is missing required columns: " + ", ".join(missing))
        for line_number, row in enumerate(reader, start=2):  # line 1 is the header
            yield line_number, row


def clean_row(row, product_lookup):
    """Return a cleaned dict, or raise ValidationError with a readable reason."""
    shipment_id = (row.get("shipment_id") or "").strip()
    if not shipment_id:
        raise ValidationError("MISSING_ID: shipment_id is empty")
    if not ID_PATTERN.match(shipment_id):
        raise ValidationError("BAD_ID: expected format SHP-0000, got %r" % shipment_id)

    raw_product = " ".join((row.get("product_name") or "").split())  # trim + collapse spaces
    if not raw_product:
        raise ValidationError("MISSING_PRODUCT: product_name is empty")
    product = product_lookup.get(raw_product.lower())
    if product is None:
        raise ValidationError("UNKNOWN_PRODUCT: %r is not in the product master" % raw_product)

    raw_qty = (row.get("quantity") or "").strip()
    if not QTY_PATTERN.match(raw_qty):
        raise ValidationError("BAD_QUANTITY: must be a whole number, got %r" % raw_qty)
    quantity = int(raw_qty)
    if quantity <= 0:
        raise ValidationError("BAD_QUANTITY: must be greater than 0, got %d" % quantity)

    raw_date = (row.get("shipment_date") or "").strip()
    try:
        shipment_date = datetime.strptime(raw_date, "%Y-%m-%d").date().isoformat()
    except ValueError:
        raise ValidationError("BAD_DATE: expected a real date as YYYY-MM-DD, got %r" % raw_date)

    location = " ".join((row.get("location") or "").split()).title()
    if not location:
        raise ValidationError("MISSING_LOCATION: location is empty")

    return {
        "shipment_id": shipment_id,
        "product_name": product,
        "quantity": quantity,
        "shipment_date": shipment_date,
        "location": location,
    }


def validate_rows(rows, product_lookup):
    """Split rows into (valid, rejected). Duplicates inside the file are detected here."""
    valid, rejected = [], []
    seen = {}  # shipment_id -> cleaned record (first occurrence wins)
    for line_number, row in rows:
        try:
            record = clean_row(row, product_lookup)
        except ValidationError as err:
            rejected.append((line_number, row, str(err)))
            continue
        first = seen.get(record["shipment_id"])
        if first is None:
            seen[record["shipment_id"]] = record
            valid.append(record)
        elif first == record:
            rejected.append((line_number, row, "DUPLICATE_IN_FILE: identical to an earlier row"))
        else:
            rejected.append((line_number, row, "CONFLICTING_DUPLICATE: same shipment_id, different data"))
    return valid, rejected


def connect(db_path):
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    with conn:
        conn.executemany(
            "INSERT OR IGNORE INTO products (product_name) VALUES (?)",
            [(name,) for name in PRODUCT_MASTER],
        )
    return conn


def product_ids(conn):
    return {name: pid for pid, name in conn.execute("SELECT product_id, product_name FROM products")}


def start_run(conn, source_file):
    """Record the run first, in its own commit, so even a failed run leaves a trace."""
    started = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with conn:
        cur = conn.execute(
            "INSERT INTO load_runs (source_file, started_at, status) VALUES (?, ?, 'RUNNING')",
            (source_file, started),
        )
    return cur.lastrowid


def load(conn, run_id, valid, rejected, rows_read, simulate_failure=False):
    """Insert everything for one run inside a single transaction."""
    ids = product_ids(conn)
    inserted = 0
    with conn:  # commits if the block succeeds, rolls back if it raises
        for position, rec in enumerate(valid, start=1):
            if simulate_failure and position == 4:
                raise RuntimeError("Simulated failure while inserting row %d" % position)
            cur = conn.execute(
                "INSERT INTO shipments (shipment_id, product_id, quantity, shipment_date, location, load_run_id) "
                "VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (shipment_id) DO NOTHING",
                (rec["shipment_id"], ids[rec["product_name"]], rec["quantity"],
                 rec["shipment_date"], rec["location"], run_id),
            )
            inserted += cur.rowcount  # 1 if inserted, 0 if the id was already loaded
        conn.executemany(
            "INSERT INTO rejected_records (run_id, line_number, shipment_id, reason, raw_row) VALUES (?, ?, ?, ?, ?)",
            [(run_id, line, (row.get("shipment_id") or "").strip() or None, reason,
              ",".join((row.get(c) or "") for c in REQUIRED_COLUMNS))
             for line, row, reason in rejected],
        )
        already = len(valid) - inserted
        conn.execute(
            "UPDATE load_runs SET rows_read = ?, inserted = ?, already_loaded = ?, rejected = ?, status = 'SUCCESS' "
            "WHERE run_id = ?",
            (rows_read, inserted, already, len(rejected), run_id),
        )
    return inserted, already


def write_rejects_csv(path, rejected):
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["line_number", "reason"] + REQUIRED_COLUMNS)
        for line, row, reason in rejected:
            writer.writerow([line, reason] + [row.get(c) or "" for c in REQUIRED_COLUMNS])


def main(argv=None):
    parser = argparse.ArgumentParser(description="Load Helix Pharma shipments into SQLite")
    parser.add_argument("csv_file")
    parser.add_argument("--db", default="helix.db")
    parser.add_argument("--rejects", default="rejected_records.csv")
    parser.add_argument("--simulate-failure", action="store_true",
                        help="raise an error after 3 inserts to demonstrate rollback")
    args = parser.parse_args(argv)

    rows = list(read_rows(args.csv_file))
    log.info("Read %d data rows from %s", len(rows), args.csv_file)

    lookup = {name.lower(): name for name in PRODUCT_MASTER}
    valid, rejected = validate_rows(rows, lookup)
    for line, row, reason in rejected:
        log.warning("REJECTED line %d (%s): %s", line, (row.get("shipment_id") or "").strip() or "no id", reason)
    write_rejects_csv(args.rejects, rejected)
    log.info("Valid rows: %d | Rejected rows: %d (details in %s)", len(valid), len(rejected), args.rejects)

    conn = connect(args.db)
    run_id = start_run(conn, args.csv_file)
    try:
        inserted, already = load(conn, run_id, valid, rejected, len(rows), args.simulate_failure)
    except (sqlite3.Error, RuntimeError) as err:
        with conn:
            conn.execute("UPDATE load_runs SET rows_read = ?, status = 'FAILED' WHERE run_id = ?",
                         (len(rows), run_id))
        count = conn.execute("SELECT COUNT(*) FROM shipments WHERE load_run_id = ?", (run_id,)).fetchone()[0]
        log.error("Run %d FAILED and was rolled back: %s", run_id, err)
        log.error("Rows kept from run %d: %d", run_id, count)
        conn.close()
        return 1

    log.info("Inserted: %d | Already loaded, skipped: %d", inserted, already)
    total = conn.execute("SELECT COUNT(*) FROM shipments").fetchone()[0]
    log.info("Run %d finished with status SUCCESS. Total shipments in database: %d", run_id, total)
    conn.close()
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)-7s %(message)s", stream=sys.stdout)
    sys.exit(main())
