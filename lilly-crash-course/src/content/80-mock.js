/* Mock interviews. Set B is the fresh timed retest. All questions are practice questions written for this course. */
function MQ(id, subj, tag, q, options, answer, explain, extra) { return Object.assign({ type: 'mcq', id: id, subj: subj, tag: tag, q: q, options: options, answer: answer, explain: explain }, extra || {}); }

const MOCK_INTRO = `<p>A realistic 60-minute project interview. Answer everything as you would live: talk out loud for the spoken questions, then type the key points. Run code if you want, but tests and answers stay hidden until you submit.</p>
<p><b>Scoring:</b> multiple-choice answers and SQL queries are graded automatically (SQL by running your query and comparing results). Python answers are graded by running hidden tests when the Python runtime is available; otherwise you score them with a rubric. Spoken answers are self-scored with a rubric: tick only what you actually said.</p>`;

COURSE.mock.A = { title: 'Mock interview, set A', minutes: 60, intro: MOCK_INTRO, sections: [
  { id: 'py', title: 'Python', minutes: 20, desc: 'Rapid-fire, output prediction, debugging, live coding, follow-up.', items: [
    MQ('ma01', 'py', 'py-slicing', '<p>Rapid-fire: what does this print?</p>', ['<code>1</code>', '<code>3</code>', '<code>[3, 2, 1]</code>', 'IndexError'], 1, 'Reverse, then take the first element.', { code: 'print([1, 2, 3][::-1][0])', run: true }),
    MQ('ma02', 'py', 'py-defaults', '<p>What does this print?</p>', ['<code>[1] [2]</code>', '<code>[1, 2] [1, 2]</code>', '<code>[1] [1, 2]</code>', '<code>None None</code>'], 1, 'Both calls return the same default list; by the time print runs it holds both items.', { code: 'def add(x, acc=[]):\n    acc.append(x)\n    return acc\n\nprint(add(1), add(2))', run: true }),
    MQ('ma03', 'py', 'py-mutability', '<p>Which statement is true?</p>', ['<code>is</code> compares values, <code>==</code> compares identity', '<code>==</code> compares values, <code>is</code> compares identity', 'They are interchangeable for strings', '<code>is</code> is faster, so prefer it for numbers'], 1, 'Use is only for None and sentinels.'),
    { type: 'py', id: 'ma04', subj: 'py', tag: 'py-types', q: `<p><b>Debugging.</b> <code>average_qty(rows)</code> must return the average <code>"qty"</code> of rows that have one, as a float rounded to 2 decimals, and 0.0 when no row has a qty. Fix it.</p>`,
      starter: 'def average_qty(rows):\n    total = 0\n    for r in rows:\n        total += r["qty"]\n    return total // len(rows)\n', fn: 'average_qty',
      tests: [T([[{ qty: 3 }, { qty: 4 }]], 3.5), T([[]], 0.0), T([[{ qty: 1 }, { sku: 'x' }]], 1.0), T([[{ qty: 1 }, { qty: 1 }, { qty: 2 }]], 1.33)],
      solution: R`
        def average_qty(rows):
            values = [r["qty"] for r in rows if "qty" in r]
            if not values:
                return 0.0
            return round(sum(values) / len(values), 2)`,
      rubric: ['Used / instead of //', 'Handled the empty case without ZeroDivisionError', 'Skipped rows without qty (KeyError avoided)', 'Divided by the number of rows WITH qty', 'Rounded to 2 decimals'],
      followup: 'Why does dividing by len(rows) give the wrong answer for the third test?' },
    { type: 'py', id: 'ma05', subj: 'py', tag: 'py-collections', q: `<p><b>Live coding.</b> Write <code>ids_by_status(orders)</code>. <code>orders</code> is a list of <code>[order_id, status]</code>. Return a dict status → sorted list of order_ids. Statuses appear in the order first seen.</p>`,
      starter: 'def ids_by_status(orders):\n    pass\n', fn: 'ids_by_status',
      tests: [T([[[103, 'PENDING'], [101, 'SHIPPED'], [102, 'SHIPPED']]], { PENDING: [103], SHIPPED: [101, 102] }), T([[]], {}), T([[[9, 'X'], [2, 'X']]], { X: [2, 9] })],
      solution: R`
        from collections import defaultdict

        def ids_by_status(orders):
            groups = defaultdict(list)
            for order_id, status in orders:
                groups[status].append(order_id)
            return {s: sorted(ids) for s, ids in groups.items()}`,
      rubric: ['Grouped with a dict / defaultdict / setdefault', 'Unpacked the pair cleanly', 'Sorted each list', 'Returned a plain dict in first-seen order', 'Stated complexity: O(n log n) worst case due to sorting'],
      followup: 'What changes if orders is a 5 GB file?' },
    { type: 'verbal', id: 'ma06', subj: 'py', tag: 'py-mutability', q: '<p><b>Follow-up (spoken).</b> “Explain shallow versus deep copy, with an example where a shallow copy causes a bug.”</p>',
      rubric: ['Shallow copy: new outer container, inner objects shared', 'Deep copy: inner objects copied recursively', 'Concrete bug example (list of lists or list of dicts mutated through the copy)', 'Named the tools: slicing/list()/copy.copy vs copy.deepcopy', 'Mentioned when deep copy is unnecessary (immutable items)'],
      model: '<p>“A shallow copy, like <code>b = a[:]</code> or <code>copy.copy(a)</code>, creates a new outer list but its slots point to the same inner objects. A deep copy, <code>copy.deepcopy(a)</code>, copies the inner objects too. Bug example: I copy a list of row dicts with <code>rows[:]</code> to ‘clean’ them, update <code>row["qty"]</code> in the copy, and the original rows change as well, because the dicts are shared. If the items are immutable, like ints or strings, a shallow copy is enough.”</p>' }
  ] },
  { id: 'sql', title: 'SQL', minutes: 20, desc: 'Query writing from a blank editor, a debugging task and a concept question. Uses the course database (employees, departments, customers, orders, customer_contacts).', items: [
    MQ('ma07', 'sql', 'sql-joins', '<p>customers LEFT JOIN orders, then <code>WHERE o.status = \'CANCELLED\'</code>. Which customers appear?</p>', ['All five', 'Only customers with at least one cancelled order', 'Only customers with no orders', 'None'], 1, 'WHERE runs after the join and removes rows that are not cancelled, including NULL-padded rows.'),
    { type: 'sql', id: 'ma08', subj: 'sql', tag: 'sql-aggregates', db: 'hr', ordered: true, q: '<p><b>Write a query:</b> total SHIPPED amount per customer <b>city</b> (columns <b>city, shipped_total</b>), only cities with shipped orders, highest first.</p>',
      solution: R`
        SELECT c.city, SUM(o.amount) AS shipped_total
        FROM customers c
        JOIN orders o ON o.customer_id = c.customer_id
        WHERE o.status = 'SHIPPED'
        GROUP BY c.city
        ORDER BY shipped_total DESC;`, followup: 'How would you include cities with zero shipped revenue?' },
    { type: 'sql', id: 'ma09', subj: 'sql', tag: 'sql-windows', db: 'hr', ordered: true, q: '<p><b>Write a query:</b> the highest-paid employee(s) in each department, ties included. Columns <b>dept_id, name, salary</b>, ordered by dept_id, name. Ignore employees without a department.</p>',
      solution: R`
        WITH r AS (
          SELECT dept_id, name, salary,
                 RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rk
          FROM employees
          WHERE dept_id IS NOT NULL
        )
        SELECT dept_id, name, salary FROM r WHERE rk = 1 ORDER BY dept_id, name;`, followup: 'Why does ROW_NUMBER give a different answer for department 3?' },
    { type: 'sql', id: 'ma10', subj: 'sql', tag: 'sql-aggregates', db: 'hr', ordered: true, q: `<p><b>Debugging.</b> This query should list customers (customer_id, orders) with more than one order, but it fails. Write the corrected query.</p>` + SQL`
        SELECT customer_id, COUNT(*) AS orders
        FROM orders
        WHERE orders > 1
        ORDER BY customer_id;`,
      starter: 'SELECT customer_id, COUNT(*) AS orders\nFROM orders\nWHERE orders > 1\nORDER BY customer_id;\n',
      solution: R`
        SELECT customer_id, COUNT(*) AS orders
        FROM orders
        GROUP BY customer_id
        HAVING COUNT(*) > 1
        ORDER BY customer_id;`, followup: 'Why can’t WHERE use the alias orders?' },
    { type: 'verbal', id: 'ma11', subj: 'sql', tag: 'sql-windows', q: '<p><b>Concept (spoken).</b> “What is a window function and how is it different from GROUP BY?”</p>',
      rubric: ['Computes a value per row using related rows', 'Does not collapse rows, unlike GROUP BY', 'PARTITION BY and ORDER BY inside OVER', 'Gave an example (ranking, running total, LAG)', 'Mentioned filtering in an outer query/CTE'],
      model: '<p>“A window function calculates something for each row using a set of related rows, the window, defined with <code>OVER (PARTITION BY … ORDER BY …)</code>. GROUP BY collapses each group to one row; a window function keeps every row and adds the value next to it. For example <code>DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)</code> ranks people within each department, and <code>SUM(amount) OVER (ORDER BY date)</code> gives a running total. Because windows are computed after WHERE, I filter on them in an outer query or CTE.”</p>' }
  ] },
  { id: 'aws', title: 'AWS', minutes: 10, desc: 'Two rapid-fire questions and one scenario.', items: [
    MQ('ma12', 'aws', 'aws-lambda', '<p>S3 invokes your Lambda and the function throws an error. By default, what happens?</p>', ['Nothing; the event is lost', 'Lambda retries the event two more times, then discards it unless a DLQ/destination is configured', 'S3 retries forever', 'The file is deleted'], 1, 'Asynchronous invocations retry twice by default (about 1 and 2 minutes apart).'),
    MQ('ma13', 'aws', 'aws-iam', '<p>Which is the recommended way for an EC2-hosted script to call S3?</p>', ['Access keys in a config file', 'An IAM role attached to the instance (instance profile)', 'The root user', 'A public bucket'], 1, 'Roles deliver temporary credentials automatically.'),
    { type: 'verbal', id: 'ma14', subj: 'aws', tag: 'aws-pipeline', q: '<p><b>Scenario (spoken).</b> “A CSV lands in S3 every night and must be loaded into a database. Describe the flow and how you handle failures and duplicates.”</p>',
      rubric: ['S3 event triggers a Lambda (or a justified alternative)', 'Validation with rejected rows stored separately', 'One transaction per file', 'Idempotency (primary key / ON CONFLICT / processed-files table)', 'Retries + dead-letter queue + CloudWatch alarm', 'Least-privilege role and secrets outside code'],
      model: '<p>“The file lands in a private <code>incoming/</code> prefix. An ObjectCreated event invokes a Python Lambda with a least-privilege role. It validates rows, loads the valid ones into RDS in one transaction with <code>ON CONFLICT DO NOTHING</code> on the shipment ID, and writes rejects to <code>rejected/</code>. System errors are raised so Lambda retries; after the retries the event goes to a dead-letter queue and an alarm fires. Because S3 events are at-least-once and retries happen, the idempotent insert prevents duplicates. Credentials come from Secrets Manager, and every run logs a summary to CloudWatch.”</p>' }
  ] },
  { id: 'proj', title: 'Project discussion', minutes: 10, desc: 'Your background, your practice project and difficult counter-questions. Never claim experience you do not have.', items: [
    { type: 'verbal', id: 'ma15', subj: 'career', tag: 'career', q: '<p>“Walk me through a project you built that uses Python and SQL.” (2 minutes)</p>',
      rubric: ['Said clearly it is a practice project built for preparation (honest framing)', 'Problem and data described (shipment CSV with bad rows)', 'Validation rules and reject log', 'SQLite load with parameterized queries, one transaction, rerun-safe', 'Reports with SQL (joins/window function)', 'How it would run on AWS', 'One thing you would improve next'],
      model: '<p>See the two-minute walkthrough on the <a href="#/project">mini-project page</a>. The key is honest framing (“as preparation I built…”), then problem → design → one interesting detail (idempotent reruns, the rollback test) → results → next steps.</p>' },
    { type: 'verbal', id: 'ma16', subj: 'career', tag: 'career', q: '<p>“You interviewed in Java. How would you contribute in Python?”</p>',
      rubric: ['Acknowledged the gap honestly', 'Named transferable skills (OOP, collections, exceptions, JDBC → DB-API, testing, debugging)', 'Gave evidence of recent Python work (problems solved with tests, mini-project)', 'Named the Java→Python traps you now watch for', 'Concrete plan for the first weeks', 'Did not invent production experience'],
      model: '<p>See the prepared answer on the <a href="#/final">Final prep page</a>.</p>' },
    { type: 'verbal', id: 'ma17', subj: 'career', tag: 'career', q: '<p>Counter-question: “Have you used AWS in production?”</p>',
      rubric: ['Answered honestly (no, if that is the case)', 'Stated what you do know and how you learned it', 'Gave one concrete design or concept you can explain (e.g., idempotent S3 → Lambda load)', 'Showed how you would ramp up on the project', 'Stayed calm and brief'],
      model: '<p>“Not in production. I have studied the core services the team mentioned, S3, IAM, Lambda, RDS and CloudWatch, at a fundamentals level, and I can explain how I would design a file-processing pipeline with them, including permissions, retries and duplicate handling. I built and tested the processing logic locally. On the project I would start by reading the existing infrastructure code and runbooks, and pair with someone on the first deployment.”</p>' }
  ] }
] };

COURSE.mock.B = { title: 'Mock interview, set B (fresh timed retest)', minutes: 60, intro: MOCK_INTRO, sections: [
  { id: 'py', title: 'Python', minutes: 20, desc: 'Different questions on the same skills as set A.', items: [
    MQ('mb01', 'py', 'py-strings', '<p>What does this print?</p>', ['<code>SHP</code>', '<code>1001</code>', "<code>['SHP', '1001']</code>", '<code>SHP-</code>'], 1, 'partition splits at the first separator into (head, sep, tail); [2] is the tail.', { code: 'print("SHP-1001".partition("-")[2])', run: true }),
    MQ('mb02', 'py', 'py-mutability', '<p>What does this print?</p>', ["<code>{'qty': 1}</code>", "<code>{'qty': 5}</code>", 'KeyError', '<code>None</code>'], 1, 'The function mutates the dict object the caller passed in.', { code: 'def bump(d):\n    d["qty"] = 5\n\nrow = {"qty": 1}\nbump(row)\nprint(row)', run: true }),
    MQ('mb03', 'py', 'py-exceptions', '<p>Which is the best way to convert a CSV cell that may contain text to an int?</p>', ['<code>int(cell)</code> and let the program crash', '<code>try: int(cell) except ValueError: …</code> around just the conversion', '<code>try: … except: pass</code> around the whole loop', '<code>eval(cell)</code>'], 1, 'Catch the specific exception around the risky line. Bare except hides bugs; eval is a security risk.'),
    { type: 'py', id: 'mb04', subj: 'py', tag: 'py-mutability', q: `<p><b>Debugging.</b> <code>normalise(rows)</code> must return a <b>new</b> list where each row’s <code>"site"</code> is stripped and title-cased, leaving the input unchanged. <code>check(rows)</code> (do not edit) returns the input and the output after the call. Fix <code>normalise</code>.</p>`,
      starter: 'def normalise(rows):\n    out = rows\n    for r in out:\n        r["site"] = r["site"].strip().title()\n    return out\n\ndef check(rows):\n    result = normalise(rows)\n    return [rows, result]\n', fn: 'check',
      tests: [T([[{ site: ' pune ' }, { site: 'DELHI' }]], [[{ site: ' pune ' }, { site: 'DELHI' }], [{ site: 'Pune' }, { site: 'Delhi' }]]), T([[]], [[], []])],
      solution: R`
        def normalise(rows):
            return [{**r, "site": r["site"].strip().title()} for r in rows]

        def check(rows):
            result = normalise(rows)
            return [rows, result]`,
      rubric: ['Recognised out = rows as an alias', 'Copied each dict (not just the list)', 'Returned a new list', 'Input left unchanged'],
      followup: 'Would rows[:] alone have fixed it? Why not?' },
    { type: 'py', id: 'mb05', subj: 'py', tag: 'py-patterns', q: `<p><b>Live coding.</b> Write <code>first_repeated_id(ids)</code> returning the first id that appears for the second time while scanning left to right, or <code>None</code>.</p>`,
      starter: 'def first_repeated_id(ids):\n    pass\n', fn: 'first_repeated_id',
      tests: [T([['A', 'B', 'C', 'B', 'A']], 'B'), T([['A', 'B']], null), T([[]], null), T([['X', 'X']], 'X')],
      solution: R`
        def first_repeated_id(ids):
            seen = set()
            for i in ids:
                if i in seen:
                    return i
                seen.add(i)
            return None`,
      rubric: ['Used a set for O(1) membership', 'Checked before adding', 'Returned None when no repeat', 'Stated O(n) time, O(n) space'],
      followup: 'How would you return all repeated ids, each once?' },
    { type: 'verbal', id: 'mb06', subj: 'py', tag: 'py-oop', q: '<p><b>Follow-up (spoken).</b> “How are classes in Python different from Java classes?”</p>',
      rubric: ['Explicit self', '__init__ initialises (no overloading; use defaults)', 'No enforced private (underscore convention)', 'Class vs instance attributes', 'Duck typing / no interfaces required', 'Dunder methods (__repr__, __eq__, __hash__)'],
      model: '<p>“The concepts are the same: classes, inheritance, overriding, polymorphism. Differences: methods take <code>self</code> explicitly; <code>__init__</code> initialises the object and there is no constructor overloading, so I use default arguments or classmethods; there are no access modifiers, an underscore is a convention; class attributes are shared by all instances; and polymorphism often relies on duck typing instead of interfaces. toString/equals/hashCode become <code>__repr__</code>, <code>__eq__</code> and <code>__hash__</code>, and dataclasses remove boilerplate.”</p>' }
  ] },
  { id: 'sql', title: 'SQL', minutes: 20, desc: 'Fresh queries on the same course database.', items: [
    MQ('mb07', 'sql', 'sql-null', '<p><code>SELECT AVG(bonus)</code> where 8 bonuses sum to 74000 and 4 are NULL returns…</p>', ['6166.67', '9250', 'NULL', '74000'], 1, 'AVG ignores NULLs: 74000 / 8.'),
    { type: 'sql', id: 'mb08', subj: 'sql', tag: 'sql-joins', db: 'hr', ordered: true, q: '<p><b>Write a query:</b> every department’s name and the name of its <b>most recently hired</b> employee (<b>dept_name, newest_hire</b>). Departments with nobody show NULL. Order by dept_name.</p>',
      solution: R`
        WITH r AS (
          SELECT dept_id, name,
                 ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY hire_date DESC, emp_id DESC) AS rn
          FROM employees
        )
        SELECT d.dept_name, r.name AS newest_hire
        FROM departments d
        LEFT JOIN r ON r.dept_id = d.dept_id AND r.rn = 1
        ORDER BY d.dept_name;`, followup: 'Why must rn = 1 be in the ON clause?' },
    { type: 'sql', id: 'mb09', subj: 'sql', tag: 'sql-subqueries', db: 'hr', ordered: true, q: '<p><b>Write a query:</b> employees whose salary is above their department’s average. Columns <b>name, dept_id, salary</b>, ordered by dept_id, salary descending.</p>',
      solution: R`
        SELECT e.name, e.dept_id, e.salary
        FROM employees e
        WHERE e.salary > (SELECT AVG(x.salary) FROM employees x WHERE x.dept_id = e.dept_id)
        ORDER BY e.dept_id, e.salary DESC;`, followup: 'Rewrite it with a window function.' },
    { type: 'sql', id: 'mb10', subj: 'sql', tag: 'sql-joins', db: 'hr', ordered: true, q: `<p><b>Debugging.</b> This should show every customer with their number of SHIPPED orders (0 if none), but customers without shipped orders are missing. Write the corrected query (columns <b>name, shipped_orders</b>, ordered by name).</p>` + SQL`
        SELECT c.name, COUNT(o.order_id) AS shipped_orders
        FROM customers c
        LEFT JOIN orders o ON o.customer_id = c.customer_id
        WHERE o.status = 'SHIPPED'
        GROUP BY c.name
        ORDER BY c.name;`,
      starter: "SELECT c.name, COUNT(o.order_id) AS shipped_orders\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nWHERE o.status = 'SHIPPED'\nGROUP BY c.name\nORDER BY c.name;\n",
      solution: R`
        SELECT c.name, COUNT(o.order_id) AS shipped_orders
        FROM customers c
        LEFT JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'SHIPPED'
        GROUP BY c.name
        ORDER BY c.name;`, followup: 'Explain why the original query lost rows.' },
    { type: 'verbal', id: 'mb11', subj: 'sql', tag: 'sql-transactions', q: '<p><b>Concept (spoken).</b> “Explain ACID and how you would use a transaction when loading a file.”</p>',
      rubric: ['Atomicity explained', 'Consistency (constraints) explained', 'Isolation explained', 'Durability explained', 'File load in one transaction; rollback on error', 'Linked to rerun safety / idempotency'],
      model: '<p>“Atomicity: all statements succeed or none do. Consistency: constraints hold before and after. Isolation: concurrent transactions do not see each other’s partial work. Durability: committed data survives a crash. When loading a file I insert all valid rows inside one transaction; if anything fails I roll back, so the table never has half a file. Combined with a primary key and ON CONFLICT DO NOTHING, rerunning the file is safe.”</p>' }
  ] },
  { id: 'aws', title: 'AWS', minutes: 10, desc: 'Fresh AWS questions.', items: [
    MQ('mb12', 'aws', 'aws-shared', '<p>On Amazon RDS, who patches the database engine?</p>', ['The customer, always', 'AWS, during a maintenance window the customer can choose', 'Nobody', 'The application'], 1, 'RDS is managed: AWS patches the engine and OS; you own schema, users, queries and configuration.'),
    MQ('mb13', 'aws', 'aws-scaling', '<p>Which design survives the loss of one Availability Zone?</p>', ['One large EC2 instance', 'Two instances in different AZs behind a load balancer, with RDS Multi-AZ', 'Daily snapshots', 'A bigger RDS instance'], 1, 'Remove single points of failure across AZs; snapshots are for recovery, not availability.'),
    { type: 'verbal', id: 'mb14', subj: 'aws', tag: 'aws-iam', q: '<p><b>Scenario (spoken).</b> “Your Lambda gets AccessDenied reading a file from S3. How do you troubleshoot?”</p>',
      rubric: ['Read identity, action and resource from the error', 'Checked the execution role’s policy for that action/resource', 'Checked bucket policy for explicit Deny', 'Checked KMS permissions if encrypted', 'Minimal scoped fix, not admin access', 'Verified and replayed failed events'],
      model: '<p>“I read the error: which role, which action, which resource. I check the execution role’s policy for <code>s3:GetObject</code> on that bucket and prefix, then the bucket policy for an explicit Deny, and KMS permissions if the objects are encrypted with a customer key. I add only the missing, scoped permission, test with a sample event, and replay anything in the dead-letter queue. CloudTrail shows the denied call if I need more detail.”</p>' }
  ] },
  { id: 'proj', title: 'Project discussion', minutes: 10, desc: 'Background and tough questions.', items: [
    { type: 'verbal', id: 'mb15', subj: 'career', tag: 'career', q: '<p>“Tell me about yourself.” (60 seconds)</p>',
      rubric: ['Current role stated accurately (TCS technical trainer)', 'Relevant technical strengths (Java, OOP, SQL, teaching)', 'What you did to prepare for Python/SQL/AWS', 'Why this project interests you', 'Within about 60 seconds', 'No invented experience'],
      model: '<p>Use your edited version from the <a href="#/final">Final prep page</a>.</p>' },
    { type: 'verbal', id: 'mb16', subj: 'career', tag: 'career', q: '<p>Counter-question: “Teaching is not delivery work. Why should we take you onto a client project?”</p>',
      rubric: ['Did not get defensive', 'Explained what teaching built: deep fundamentals, debugging other people’s code, clear explanations, documentation', 'Gave concrete preparation evidence', 'Acknowledged what you still need to learn and how', 'Connected to project needs (quality, communication with a US client)'],
      model: '<p>“Fair question. Training made me strong on fundamentals and on debugging other people’s code quickly, because that is what trainees bring me every day, and it made me good at explaining technical decisions clearly, which matters with a client team in another time zone. I know delivery adds things I have less practice with, such as production support and release processes. To close the gap I have been writing and testing code daily, including a small validated data-loading pipeline, and I would ask to pair with a senior developer on the first tasks.”</p>' },
    { type: 'verbal', id: 'mb17', subj: 'career', tag: 'career', q: '<p>Counter-question: “What would you do if you were stuck on a task for a whole day?”</p>',
      rubric: ['Time-boxed own investigation', 'Wrote down what was tried and the exact error', 'Asked for help with a specific question', 'Kept the team informed (stand-up / ticket)', 'Learned from it (note, documentation)'],
      model: '<p>“I would time-box it: after an hour or two of focused debugging with notes on what I tried, I would ask a teammate a specific question with the error and steps to reproduce. I would also mention it at stand-up or on the ticket so the blocker is visible, and afterwards write down the fix so the next person does not lose a day.”</p>' }
  ] }
] };
