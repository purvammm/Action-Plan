/* Mini-project: fictional "Helix Pharma" shipment processing. All data is invented. */
COURSE.project = {
  title: 'Mini-project: pharmaceutical shipment processing pipeline',
  issues: { 5: 'REJECT · BAD_QUANTITY (negative)', 7: 'REJECT · DUPLICATE_IN_FILE', 8: 'REJECT · MISSING_PRODUCT', 9: 'REJECT · BAD_QUANTITY (text)', 10: 'REJECT · BAD_DATE (Feb 30)', 11: 'REJECT · BAD_QUANTITY (zero)', 12: 'REJECT · MISSING_LOCATION', 15: 'REJECT · CONFLICTING_DUPLICATE', 16: 'REJECT · BAD_QUANTITY (decimal)', 18: 'REJECT · BAD_DATE (wrong format)', 20: 'REJECT · MISSING_ID', 23: 'REJECT · UNKNOWN_PRODUCT' },
  notes: { 4: 'valid after trimming → Chennai', 13: 'valid after normalising → Amoxicillin 500mg Capsules, Bengaluru' },
  intro: `<p>You will build, run, rerun and deliberately break a small but realistic data pipeline for <b>Helix Pharma</b>, a fictional company. A partner sends a daily CSV of shipments. Your Python program validates every row, rejects bad rows with a reason, loads valid rows into SQLite in one transaction, can be rerun without creating duplicates, and feeds SQL reports. Then you map the same design onto AWS.</p>
${CALL('', '<b>Everything is local.</b> Python 3.8+ standard library only. No AWS account, no credentials, no paid services, no real client data. If Python is not installed, the <b>Run in browser</b> button below runs the exact same files in Pyodide.')}`,
  body: `
<div class="card"><h2>1 · The dataset</h2>
<p><code>shipments.csv</code> has 22 data rows. It deliberately contains duplicates, invalid quantities, invalid dates, missing values, untrimmed text and an unknown product. The right-hand column shows what the finished validator decides (taken from a real run).</p>
${WIDGET('csvview')}</div>

<div class="card"><h2>2 · Validation rules (decide before coding)</h2>
${TABLE(['Field', 'Rule', 'Reason code'], [['shipment_id', 'required; format SHP- plus 4 digits', 'MISSING_ID / BAD_ID'], ['product_name', 'required; trimmed, case-insensitive match with the product master', 'MISSING_PRODUCT / UNKNOWN_PRODUCT'], ['quantity', 'whole number greater than 0', 'BAD_QUANTITY'], ['shipment_date', 'real calendar date in YYYY-MM-DD', 'BAD_DATE'], ['location', 'required; trimmed and title-cased', 'MISSING_LOCATION'], ['duplicates', 'same id + same cleaned data → reject the repeat; same id + different data → reject the later row as a conflict', 'DUPLICATE_IN_FILE / CONFLICTING_DUPLICATE']])}
<p class="small">Policy choice to state in an interview: the <b>first</b> occurrence wins and conflicting repeats are rejected for a human to review, rather than silently overwritten. In regulated data you never hide a discrepancy.</p></div>

<div class="card"><h2>3 · Steps 1–6 in Python: read, validate, clean, dedupe, log, transform</h2>
<ol>
<li><b>Read the CSV:</b> <code>csv.DictReader</code> with <code>newline=""</code> and <code>encoding="utf-8"</code>; check the header has every required column before reading rows; keep the physical line number (header = line 1).</li>
<li><b>Validate:</b> <code>clean_row()</code> raises a custom <code>ValidationError("CODE: message")</code> on the first broken rule.</li>
<li><b>Handle missing/invalid values:</b> strip and collapse spaces; empty after stripping means missing; quantities must match <code>^-?[0-9]+$</code> before <code>int()</code> (this rejects "12.5" and "abc" cleanly); <code>datetime.strptime</code> rejects 2026-02-30 and 03/02/2026.</li>
<li><b>Duplicates:</b> a dict <code>seen</code> of shipment_id → cleaned record. Comparing <i>cleaned</i> records means " chennai " and "Chennai" count as the same data.</li>
<li><b>Log rejected records:</b> every reject is logged with its line number and reason, written to <code>rejected_records.csv</code>, and stored in the <code>rejected_records</code> table.</li>
<li><b>Transform:</b> canonical product name from the master list, ISO date text, title-cased location, int quantity.</li>
</ol>
<details><summary>Show the full pipeline.py (runnable, tested)</summary><div class="dbody">${WIDGET('file', 'pipeline.py')}</div></details>
<details><summary>Show starter.py (your version: fill in the TODOs)</summary><div class="dbody">${WIDGET('file', 'starter.py')}</div></details></div>

<div class="card"><h2>4 · Database schema</h2>
${SQL`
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
  );`}
<p class="small">Why each constraint matters: the primary key on <code>shipment_id</code> makes reruns safe; <code>CHECK (quantity &gt; 0)</code> is a second line of defence behind Python validation; the foreign key forces every shipment to reference a real product (SQLite enforces it only after <code>PRAGMA foreign_keys = ON</code>, which the code sets); <code>load_runs</code> is the audit trail of every run, including failed ones.</p></div>

<div class="card"><h2>5 · Steps 7–11: connect, insert with parameters, rerun safely, handle failures</h2>
<ol start="7">
<li><b>Connect</b>: <code>sqlite3.connect(db_path)</code>, then <code>PRAGMA foreign_keys = ON</code> and <code>executescript(SCHEMA)</code>.</li>
<li><b>Parameterized inserts</b>: <code>INSERT INTO shipments (…) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (shipment_id) DO NOTHING</code>. Values are passed as a tuple; never formatted into the SQL string.</li>
<li><b>Rerun without duplicates</b>: <code>cursor.rowcount</code> is 1 for a new row and 0 when the id already exists, so the second run reports <code>Inserted: 0 | Already loaded, skipped: 10</code>.</li>
<li><b>Reports</b>: see section 7.</li>
<li><b>Exceptions and transaction failures</b>: the run is recorded first in its own commit (status RUNNING). All inserts happen inside one <code>with conn:</code> block, which commits on success and rolls back on any exception. On failure the run is marked FAILED in a separate transaction, so the audit trail survives the rollback.</li>
</ol>
${PY`
  run_id = start_run(conn, args.csv_file)          # committed on its own
  try:
      inserted, already = load(conn, run_id, valid, rejected, len(rows), args.simulate_failure)
  except (sqlite3.Error, RuntimeError) as err:
      with conn:
          conn.execute("UPDATE load_runs SET rows_read = ?, status = 'FAILED' WHERE run_id = ?",
                       (len(rows), run_id))
      ...
      return 1`}</div>

<div class="card"><h2>6 · Exact commands and expected results</h2>
${SH`
  # in the folder that contains shipments.csv, pipeline.py, reports.py, reports.sql
  python3 pipeline.py shipments.csv --db helix.db          # first run   (Windows: py pipeline.py ...)
  python3 pipeline.py shipments.csv --db helix.db          # second run: proves idempotency
  python3 pipeline.py shipments.csv --db demo_fail.db --simulate-failure   # proves rollback
  python3 reports.py helix.db                              # SQL reports
  python3 starter.py shipments.csv --db mine.db            # your own version`}
<p>The output below is the real output captured from these commands while building this course (Python 3.11, SQLite 3.40). Your timestamps inside the database will differ; the printed output will not.</p>
${WIDGET('file', 'expected_output.txt')}
<h3>Run it in your browser (real execution)</h3>
<p class="small">Loads Python (Pyodide, about 10 MB the first time, needs internet once), writes the four files into an in-memory file system and runs exactly the commands above.</p>
<div class="toolbar"><button class="btn" data-act="project-run">Run pipeline, rerun, failure demo and reports</button></div><div data-out="project-run"></div></div>

<div class="card"><h2>7 · SQL reports (live on the database produced by the pipeline)</h2>
<p>These queries run on a copy of <code>helix.db</code> exactly as it was after two successful runs during the build. Edit them freely.</p>
${SQLRUN('helix', R`
  -- Total quantity shipped per product
  SELECT p.product_name, COUNT(*) AS shipments, SUM(s.quantity) AS total_quantity
  FROM shipments s
  JOIN products p ON p.product_id = s.product_id
  GROUP BY p.product_name
  ORDER BY total_quantity DESC, p.product_name;`, { title: 'Report 1' })}
${SQLRUN('helix', R`
  -- Monthly quantity per location
  SELECT strftime('%Y-%m', shipment_date) AS month, location, SUM(quantity) AS total_quantity
  FROM shipments
  GROUP BY month, location
  ORDER BY month, location;`, { title: 'Report 2' })}
${SQLRUN('helix', R`
  -- Products with no shipments at all (anti-join)
  SELECT p.product_name
  FROM products p
  LEFT JOIN shipments s ON s.product_id = p.product_id
  WHERE s.shipment_id IS NULL;`, { title: 'Report 3' })}
${SQLRUN('helix', R`
  -- Top product per location, ties kept (CTE + DENSE_RANK)
  WITH per_location AS (
    SELECT s.location, p.product_name, SUM(s.quantity) AS qty
    FROM shipments s JOIN products p ON p.product_id = s.product_id
    GROUP BY s.location, p.product_name
  )
  SELECT location, product_name, qty
  FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY location ORDER BY qty DESC) AS rnk FROM per_location)
  WHERE rnk = 1
  ORDER BY location, product_name;`, { title: 'Report 4' })}
${SQLRUN('helix', R`
  -- Rejection reasons and load history
  SELECT substr(reason, 1, instr(reason, ':') - 1) AS reason_code, COUNT(*) AS rows_rejected
  FROM rejected_records
  WHERE run_id = (SELECT MAX(run_id) FROM load_runs WHERE status = 'SUCCESS')
  GROUP BY reason_code
  ORDER BY rows_rejected DESC, reason_code;`, { title: 'Report 5' })}
<p class="small">Extension tasks: (a) average quantity per shipment by product; (b) the largest single shipment per location; (c) monthly quantity with month-over-month change using LAG.</p></div>

<div class="card"><h2>8 · Error-handling demonstrations (do these yourself)</h2>
${TABLE(['Experiment', 'What to do', 'What you should see'], [
  ['Rerun', 'Run the same command twice.', 'Second run: Inserted 0, Already loaded 10. No duplicate rows.'],
  ['Transaction failure', 'Run with --simulate-failure on a new database.', 'Run FAILED and rolled back; “Rows kept from run 1: 0”; load_runs shows status FAILED.'],
  ['Missing column', 'Rename the quantity header in a copy of the CSV.', 'ValueError: CSV is missing required columns: quantity (fails fast, before touching the database).'],
  ['Database constraint', 'Comment out the quantity &gt; 0 check in clean_row and run on a new database.', 'IntegrityError from the CHECK constraint → the whole load rolls back. Defence in depth.'],
  ['New valid row', 'Append SHP-1020,Insulin Glargine Pen,120,2026-03-08,Pune and rerun on helix.db.', 'Inserted 1, Already loaded 10.']])}</div>

<div class="card"><h2>9 · Step 12: the same workflow on AWS</h2>
<p>The validation and loading functions stay the same. What changes is where the file comes from, what triggers the code, where it writes, and how credentials, logs and failures are handled.</p>
${TABLE(['Local version', 'AWS version'], [['shipments.csv in a folder', 'Object in s3://helix-landing/incoming/…'], ['You run python pipeline.py', 'S3 ObjectCreated event invokes a Python Lambda'], ['SQLite file helix.db', 'Amazon RDS PostgreSQL in a private subnet (psycopg, %s placeholders)'], ['rejected_records.csv', 'Object in s3://helix-landing/rejected/… (different prefix: no trigger loop)'], ['print / logging to the terminal', 'CloudWatch Logs; alarms on errors and on the dead-letter queue'], ['You rerun after a failure', 'Lambda retries automatically (2 retries for async), then dead-letter queue + replay'], ['No credentials needed', 'IAM execution role (least privilege) + Secrets Manager for the DB password'], ['PRIMARY KEY + ON CONFLICT', 'Same, plus optionally a processed_files table keyed on bucket/key/ETag']])}
${WIDGET('awsflow', 'pipeline')}</div>

<div class="card"><h2>10 · Your two-minute project walkthrough</h2>
<p class="small muted">Use this only after you have run the project yourself. It describes practice work honestly; adjust the wording to what you actually did.</p>
<div class="callout"><p>“To prepare for this project I built a small data-loading pipeline in Python, using made-up pharmaceutical shipment data. The input is a daily CSV with the kinds of problems real files have: duplicate shipment IDs, quantities like minus 50, zero or 12.5, impossible dates like 30 February, missing values and untrimmed text.</p>
<p>The Python part reads the file with the csv module and validates each row against explicit rules: ID format, product in a master list, quantity a positive whole number, a real ISO date and a location. Each failure gets a reason code. Duplicates are compared after cleaning, and a conflicting duplicate is rejected for review rather than overwritten. Out of 22 rows, 10 were valid and 12 were rejected, and every reject is logged with its line number.</p>
<p>Valid rows go into SQLite with parameterized queries inside a single transaction. The shipment ID is the primary key and inserts use ON CONFLICT DO NOTHING, so running the same file again inserts zero rows. I tested failure handling by forcing an error after three inserts: the transaction rolled back to zero rows and the run was recorded as FAILED in an audit table.</p>
<p>On top of that I wrote SQL reports: totals per product, monthly volume per location, products with no shipments using an anti-join, and the top product per location using DENSE_RANK.</p>
<p>On AWS, I would trigger the same code from an S3 upload with a Lambda function, load into RDS, store rejects back in S3, use an IAM role and Secrets Manager instead of credentials in code, and rely on CloudWatch alarms and a dead-letter queue for failures. Next I would add unit tests with pytest and a processed-files table.”</p></div>
<p class="small">Likely follow-ups: “Why reject conflicting duplicates instead of taking the latest?” · “What happens if the file is 5 GB?” · “How would you unit test clean_row?” · “Why both Python validation and database constraints?”</p></div>

<div class="card"><h2>11 · Self-check before you mark this complete</h2>
${UL(['I ran pipeline.py twice and can explain why the second run inserts 0 rows.', 'I ran the failure demo and can explain the rollback and why load_runs still shows FAILED.', 'I completed starter.py and my output matches expected_output.txt (10 valid, 12 rejected, 0 on rerun).', 'I can write report 4 (DENSE_RANK per location) from a blank editor.', 'I can say the two-minute walkthrough without reading it.', 'I can draw the AWS version and name the IAM permissions it needs.'])}</div>`
};

COURSE.stretchExtra = `<div class="card"><h3>Optional depth (outside the core schedule)</h3>${UL([
  '<b>Python:</b> generators and decorators (lesson above), <code>dataclasses</code>, type hints with mypy, <code>pytest</code> fixtures, pandas basics for CSV analysis.',
  '<b>SQL:</b> recursive CTEs for hierarchies (see the sql-cte lesson visual), EXPLAIN plans in PostgreSQL, isolation levels in practice, PIVOT syntax in SQL Server/Oracle.',
  '<b>AWS:</b> AWS Glue and Athena for larger data, Step Functions for multi-step workflows, RDS Proxy for Lambda connection pooling, infrastructure as code (CloudFormation/Terraform/CDK).',
  '<b>Pharma context:</b> data integrity and audit-trail expectations (for example 21 CFR Part 11 for electronic records). The client’s quality and validation teams define the actual controls; at interview level it is enough to show you value audit trails, traceability and never silently changing data.'
])}</div>`;
