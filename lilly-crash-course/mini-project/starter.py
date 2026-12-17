"""Starter for the Helix Pharma shipment loader. Fill in every TODO.

Goal: python starter.py shipments.csv --db helix.db
should produce the same results as pipeline.py (10 valid rows, 12 rejected,
and 0 new rows on the second run).
Compare your output with expected_output.txt when you finish.
"""
import argparse
import csv
import re
import sqlite3
from datetime import datetime

REQUIRED_COLUMNS = ["shipment_id", "product_name", "quantity", "shipment_date", "location"]
ID_PATTERN = re.compile(r"^SHP-[0-9]{4}$")
QTY_PATTERN = re.compile(r"^-?[0-9]+$")
PRODUCT_MASTER = [
    "Amoxicillin 500mg Capsules",
    "Atorvastatin 20mg Tablets",
    "Insulin Glargine Pen",
    "Metformin 500mg Tablets",
    "Omeprazole 20mg Capsules",
    "Paracetamol 650mg Tablets",
]


class ValidationError(Exception):
    pass


def read_rows(path):
    """Yield (line_number, row_dict). Line 1 is the header, so data starts at 2."""
    # TODO 1: open the file with newline="" and encoding="utf-8"
    # TODO 2: use csv.DictReader and check that every REQUIRED_COLUMNS name exists
    # TODO 3: yield line numbers starting at 2 together with each row
    raise NotImplementedError


def clean_row(row, product_lookup):
    """Return a cleaned dict or raise ValidationError("CODE: message")."""
    # TODO 4: shipment_id -> strip, must match ID_PATTERN          (MISSING_ID / BAD_ID)
    # TODO 5: product_name -> collapse spaces, look up lower-case  (MISSING_PRODUCT / UNKNOWN_PRODUCT)
    # TODO 6: quantity -> must match QTY_PATTERN and be > 0        (BAD_QUANTITY)
    # TODO 7: shipment_date -> datetime.strptime(value, "%Y-%m-%d") (BAD_DATE)
    # TODO 8: location -> collapse spaces and .title()             (MISSING_LOCATION)
    raise NotImplementedError


def validate_rows(rows, product_lookup):
    """Return (valid, rejected). rejected items are (line_number, row, reason)."""
    valid, rejected, seen = [], [], {}
    # TODO 9: call clean_row inside try/except ValidationError
    # TODO 10: detect duplicates with the `seen` dict:
    #          same id + same cleaned data -> DUPLICATE_IN_FILE
    #          same id + different data    -> CONFLICTING_DUPLICATE
    return valid, rejected


SCHEMA = """
CREATE TABLE IF NOT EXISTS products (
    product_id INTEGER PRIMARY KEY,
    product_name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS shipments (
    shipment_id TEXT PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(product_id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    shipment_date TEXT NOT NULL,
    location TEXT NOT NULL
);
"""


def load(conn, valid):
    """Insert valid rows in ONE transaction. Return how many were new."""
    inserted = 0
    # TODO 11: map product_name -> product_id with a SELECT
    # TODO 12: inside `with conn:` run a parameterized INSERT ... ON CONFLICT (shipment_id) DO NOTHING
    #          and add cursor.rowcount to `inserted`
    return inserted


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv_file")
    parser.add_argument("--db", default="helix.db")
    args = parser.parse_args()

    rows = list(read_rows(args.csv_file))
    lookup = {name.lower(): name for name in PRODUCT_MASTER}
    valid, rejected = validate_rows(rows, lookup)
    for line, row, reason in rejected:
        print("REJECTED line", line, reason)

    conn = sqlite3.connect(args.db)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    with conn:
        conn.executemany("INSERT OR IGNORE INTO products (product_name) VALUES (?)",
                         [(n,) for n in PRODUCT_MASTER])
    inserted = load(conn, valid)
    print("Valid:", len(valid), "Rejected:", len(rejected), "Inserted:", inserted)
    conn.close()


if __name__ == "__main__":
    main()
