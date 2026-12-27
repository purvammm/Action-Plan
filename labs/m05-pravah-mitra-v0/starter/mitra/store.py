"""The index: PostgreSQL with pgvector, permissions enforced by the database at query time (lesson 5.4).

One table holds every chunk with its metadata and a halfvec(768) embedding. Row-level security decides who can
read which rows: the service sets the database role for each request from the verified session (customer or staff),
never from the question. The effective-date filter is part of every query, so a superseded policy drops out on its
own and an adviser can still ask "as of" an earlier date.

Search is exact (a sequential scan): at a couple of hundred chunks it takes well under a millisecond, and every
recall figure is then free of approximation. The id tie-break makes the order deterministic, which the recorded
answers rely on. Once the table holds tens of thousands of chunks, add the HNSW index from M4. PostgreSQL still
uses it for this ORDER BY: EXPLAIN shows an Incremental Sort on id over the index scan, which delivers the rows by
distance (PostgreSQL 17.12, pgvector 1.0.0). The results are then approximate, so measure recall against this
exact search again before you trust the index.

The lab connects as the table's owner and switches role for every request. In production the service logs in as a
role that owns nothing, is not a superuser, has NOBYPASSRLS and holds the two reader roles WITH INHERIT FALSE,
SET TRUE: it can switch to either, and a forgotten switch fails with "permission denied" instead of reading every row.
"""
from __future__ import annotations

import datetime as dt
import re
from dataclasses import dataclass

import numpy as np

from .config import DATABASE_URL, TABLE, TODAY
from .corpus import CHUNKER, Chunk

ROLES = {"customer": "mitra_customer", "staff": "mitra_staff"}   # session role -> database role: an allow-list


@dataclass(frozen=True)
class Session:
    """Who is asking, from the verified session token (never from the question), and the date of the request."""
    role: str = "customer"
    as_of: str = TODAY

    def __post_init__(self):
        if self.role not in ROLES:
            raise ValueError(f"unknown role {self.role!r}")
        if self.role == "customer" and self.as_of != TODAY:
            raise ValueError("customers always search as of today; only staff may look at an earlier date")


# ----------------------------------------------------------------------------------------------- step 3

def policy_sql() -> list[str]:
    """Step 3a: the statements that turn on row-level security for TABLE and give each database role a SELECT
    policy: mitra_customer may read rows whose access is 'public'; mitra_staff rows whose access is 'public' or
    'staff'. Name the policies customer_read and staff_read. (setup() has already created the roles and granted
    SELECT on the table; with row-level security on and no policy, a role sees no rows at all.)"""
    # Step 3a: three statements: ALTER TABLE ... ENABLE ROW LEVEL SECURITY; CREATE POLICY customer_read ON ...
    #   FOR SELECT TO mitra_customer USING (...); and staff_read for mitra_staff. Use the TABLE constant for the
    #   table name.
    raise NotImplementedError("Step 3a: policy_sql() in store.py")


def search_sql() -> str:
    """Step 3b: the k-nearest-chunks query. Named parameters: %(q)s the query vector, %(as_of)s the date of the
    request, %(k)s the number of chunks. Select id and the cosine distance (the <=> operator) as distance, keep only
    rows valid on as_of (valid_from on or before it, and valid_to empty or after it), order by the distance and then
    by id, and stop after k rows. Permissions are not part of this query: row-level security adds them."""
    # Step 3b: SELECT id, embedding <=> %(q)s AS distance FROM TABLE WHERE valid_from <= %(as_of)s AND (valid_to
    #   ...) ORDER BY the distance operator itself, then id, LIMIT %(k)s. Nothing about access: row-level
    #   security adds it.
    raise NotImplementedError("Step 3b: search_sql() in store.py")


# ----------------------------------------------------------------------------------------------- the harness

def masked(url: str) -> str:
    return re.sub(r"://([^:/@]+):[^@]*@", r"://\1:***@", url)


def connect():
    import psycopg
    from pgvector.psycopg import register_vector
    try:
        conn = psycopg.connect(DATABASE_URL, autocommit=True, connect_timeout=10)
    except psycopg.OperationalError as e:
        raise SystemExit(f"Cannot reach PostgreSQL at {masked(DATABASE_URL)} ({str(e).strip().splitlines()[0]}). "
                         "Start it with `docker compose up -d` in the lab folder, or set DATABASE_URL.") from None
    conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
    register_vector(conn)                                      # numpy arrays and HalfVector travel as pgvector values
    return conn


def learner_sql(conn, sql: str, params=None, step: str = "Step 3"):
    """Run SQL written in step 3, turning a database error into a short message instead of a traceback."""
    import psycopg
    try:
        return conn.execute(sql, params)
    except psycopg.Error as e:
        raise SystemExit(f"{step}: PostgreSQL rejected {sql[:120]!r}: {str(e).strip().splitlines()[0]}") from None


def setup(conn, chunks: list[Chunk], vectors: np.ndarray) -> dict:
    """(Re)create the table, the two roles and the policies, and load every chunk. Safe to run again."""
    from pgvector import HalfVector
    info = {"postgres": conn.execute("SHOW server_version").fetchone()[0].split()[0],
            "pgvector": conn.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'").fetchone()[0]}
    for role in ROLES.values():                                # roles belong to the cluster, so they may exist
        conn.execute(f"DO $$ BEGIN CREATE ROLE {role} NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$")
    conn.execute(f"DROP TABLE IF EXISTS {TABLE}")              # drops its policies too
    conn.execute(f"""CREATE TABLE {TABLE} (
        id text PRIMARY KEY, doc_id text NOT NULL, section_id text NOT NULL, section text NOT NULL,
        title text NOT NULL, version text NOT NULL, valid_from date NOT NULL, valid_to date, models text[] NOT NULL,
        language text NOT NULL, access text NOT NULL CHECK (access IN ('public', 'staff')),
        source_type text NOT NULL, chunker text NOT NULL, body text NOT NULL,
        embedding halfvec({vectors.shape[1]}) NOT NULL)""")
    with conn.cursor() as cur:
        cur.executemany(f"INSERT INTO {TABLE} VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)", [
            (c.id, c.doc_id, c.section_id, c.section, c.title, c.version, dt.date.fromisoformat(c.valid_from),
             dt.date.fromisoformat(c.valid_to) if c.valid_to else None, list(c.models), c.language, c.access,
             c.source_type, CHUNKER, c.text, HalfVector(v)) for c, v in zip(chunks, vectors, strict=True)])
    conn.execute(f"GRANT SELECT ON {TABLE} TO {', '.join(ROLES.values())}")
    try:
        statements = policy_sql()
    except NotImplementedError as e:                           # the starter before step 3a: no policies at all
        info["missing"], statements = str(e), []
    for statement in statements:
        learner_sql(conn, statement, step="Step 3a")
    conn.execute(f"ANALYZE {TABLE}")
    info["rows"] = conn.execute(f"SELECT count(*) FROM {TABLE}").fetchone()[0]
    info["rls"] = conn.execute("SELECT relrowsecurity FROM pg_class WHERE relname = %s", (TABLE,)).fetchone()[0]
    info["policies"] = [r[0] for r in conn.execute("SELECT policyname FROM pg_policies WHERE tablename = %s "
                                                   "ORDER BY policyname", (TABLE,))]
    return info


def as_role(conn, session: Session, sql: str, params: dict | None = None) -> list[tuple]:
    """Run one query inside a transaction as the session's database role (SET LOCAL ends with the transaction)."""
    from psycopg import sql as psql
    with conn.transaction():
        conn.execute(psql.SQL("SET LOCAL ROLE {}").format(psql.Identifier(ROLES[session.role])))
        return learner_sql(conn, sql, params).fetchall()


def search(conn, query_vector: np.ndarray, session: Session, k: int) -> list[tuple[str, float]]:
    """The k chunks nearest to the query that this session may read and that are valid on its date."""
    from pgvector import HalfVector
    rows = as_role(conn, session, search_sql(), {"q": HalfVector(query_vector), "k": k,
                                                 "as_of": dt.date.fromisoformat(session.as_of)})
    return [(r[0], float(r[1])) for r in rows]


def bodies(conn, ids: list[str]) -> dict[str, str]:
    """The stored text of the given chunks, read as the table owner (for audits, never for answers)."""
    return dict(conn.execute(f"SELECT id, body FROM {TABLE} WHERE id = ANY(%s)", (list(ids),)).fetchall())
