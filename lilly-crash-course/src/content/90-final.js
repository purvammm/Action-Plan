/* Day 5 final preparation. Nothing here claims professional experience Purvam has not described. */
COURSE.final = {
  sheet: `<div class="card"><h2>30-minute final revision sheet</h2><p class="small muted">Read it once slowly (15 minutes), then cover the right-hand column and test yourself (15 minutes).</p>
<h3>Python: the traps</h3>${TABLE(['Topic', 'Remember'], [
  ['Division', '<code>/</code> float · <code>//</code> floor (−7 // 2 = −4) · <code>%</code> sign of divisor'],
  ['Truthiness', 'Falsy: False, None, 0, "", [], {}, set(). "0" is truthy. <code>a or b</code> returns an operand.'],
  ['Identity', '<code>==</code> value (Java equals) · <code>is</code> identity (Java ==) · use <code>is None</code>'],
  ['Aliasing', '<code>b = a</code> never copies · <code>a[:]</code>/<code>list(a)</code> shallow · <code>copy.deepcopy</code> deep · <code>[[0]*n]*m</code> shares rows'],
  ['Defaults', 'Evaluated once at def time → <code>def f(x=None): if x is None: x = []</code>'],
  ['Scope', 'Assignment makes a name local (UnboundLocalError) · closures bind late (<code>lambda i=i: i</code>)'],
  ['Strings', 'Immutable · <code>s[a:b:c]</code> · <code>" ".join(s.split()[::-1])</code> · <code>",".join(list_of_str)</code>'],
  ['Dicts', '<code>get(k, default)</code> · <code>for k, v in d.items()</code> · ordered · <code>Counter</code>, <code>defaultdict</code> (reading inserts)'],
  ['Sorting', '<code>sorted(x, key=lambda r: (-r.qty, r.name))</code> · stable · <code>list.sort()</code> returns None'],
  ['Exceptions', 'try/except/else/finally · catch specific · no checked exceptions · <code>raise X from e</code>'],
  ['Classes', 'explicit self · <code>__init__</code> · <code>super().__init__()</code> · class vs instance attributes · <code>__repr__/__eq__/__hash__</code>'],
  ['Files', '<code>with open(p, newline="", encoding="utf-8")</code> · <code>csv.DictReader</code> (strings) · <code>json.load/loads</code>'],
  ['DB-API', '<code>execute(sql, (v,))</code> · ? sqlite3, %s psycopg · <code>with conn:</code> commits/rolls back, does not close'],
  ['Patterns', 'seen-set · dict counts · two passes · two pointers on sorted data · try options on a COPY (45 vs 35)']])}
<h3>SQL: the patterns</h3>${TABLE(['Need', 'Write'], [
  ['Logical order', 'FROM → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT'],
  ['NULL', 'IS NULL · COALESCE · COUNT(*) vs COUNT(col) · NOT IN + NULL = nothing → NOT EXISTS'],
  ['Missing matches', 'LEFT JOIN … WHERE right.pk IS NULL, or NOT EXISTS'],
  ['LEFT JOIN filter', 'Right-table conditions go in ON, not WHERE'],
  ['Fan-out', 'Pre-aggregate each child table in a CTE before joining'],
  ['Second / nth highest', 'MAX(x) WHERE x &lt; (SELECT MAX(x)) · or DENSE_RANK() = n'],
  ['Top N per group (ties)', 'DENSE_RANK() OVER (PARTITION BY g ORDER BY v DESC) ≤ N in a CTE'],
  ['One row per group', 'ROW_NUMBER() … ORDER BY date DESC, id DESC = 1'],
  ['Duplicates', 'GROUP BY cols HAVING COUNT(*) &gt; 1 · delete: keep MIN(id), preview + transaction'],
  ['Running total', 'SUM(x) OVER (ORDER BY d, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)'],
  ['Month over month', 'CTE per month + LAG(total) OVER (ORDER BY month); 100.0 * for decimals'],
  ['Consecutive days', 'date − ROW_NUMBER() is constant per run → GROUP BY it, HAVING COUNT ≥ k'],
  ['Missing dates', 'Calendar (recursive CTE / generate_series) + anti-join'],
  ['Pivot', 'SUM(CASE WHEN status = … THEN 1 ELSE 0 END)'],
  ['Dialects', 'LIMIT / FETCH FIRST n ROWS ONLY / TOP n · strftime / date_trunc / TRUNC · MySQL has no FULL OUTER JOIN']])}
<h3>AWS: one-liners</h3>${TABLE(['Term', 'Say'], [
  ['Cloud', 'On-demand, pay-as-you-go resources over the internet; IaaS (EC2) → PaaS (Lambda, RDS) → SaaS'],
  ['Region / AZ', 'Separate geographic area / isolated location inside it; deploy across ≥ 2 AZs'],
  ['Shared responsibility', 'AWS secures the cloud; we secure data, IAM, configuration, code (and the OS on EC2)'],
  ['IAM', 'Users long-term, roles temporary; policies Effect/Action/Resource; default deny, explicit deny wins; least privilege'],
  ['S3', 'Objects in buckets by key; private by default; strongly consistent; events at least once; versioning'],
  ['Lambda', 'Event-driven functions; ≤ 15 min; async → 2 retries then DLQ; be idempotent; reuse clients outside handler'],
  ['EC2', 'Virtual servers; AMI, type, EBS, security groups (stateful), instance role'],
  ['RDS', 'Managed relational DB; Multi-AZ = availability; read replica = read scaling; private subnet'],
  ['VPC', 'Private network; public/private subnets; S3 gateway endpoint; SG vs NACL'],
  ['CloudWatch / CloudTrail', 'Logs, metrics, alarms / who called which API'],
  ['Scaling / cost', 'Horizontal needs stateless apps; watch idle resources, NAT and data transfer, log retention; budgets'],
  ['Pipeline', 'S3 incoming/ → event → Lambda (validate) → RDS (one transaction, ON CONFLICT) → rejects to S3 → CloudWatch + DLQ']])}</div>`,

  introDraft: `Hello, I’m Purvam. I work at TCS as a technical trainer. My core background is Java: object-oriented design, collections, exception handling and JDBC, and I teach these concepts to [who you train, e.g. new joiners]. I have also taught SQL and PL/SQL concepts, so relational design, joins and aggregation are familiar ground.

I know this project uses Python, SQL and AWS, so I spent the last few days on focused hands-on preparation. I solved Python and SQL problems with automated tests, and I built a small practice pipeline that validates a shipment CSV, loads it into SQLite with parameterized queries in a single transaction, and produces SQL reports. I also studied how the same flow would run on S3, Lambda and RDS.

What I bring is strong fundamentals, careful debugging, because debugging other people’s code is a daily part of training, and clear communication. I’m keen to apply that on delivery work and grow quickly in Python and AWS.`,

  rest: `<div class="card"><h2>Explaining your Java background (30 seconds)</h2>
<p>“My strongest language is Java. I am comfortable with OOP and design, the collections framework and choosing the right structure, exception handling, and database access with JDBC: connections, prepared statements, transactions. Teaching these means I have explained them many times and debugged a lot of trainee code, so I recognise common mistakes quickly. Those fundamentals carry over directly: Python lists and dicts map to ArrayList and HashMap, the DB-API maps to JDBC, and the same design principles apply.”</p></div>

<div class="card"><h2>“You interviewed in Java. How would you contribute in Python?”</h2>
<p class="small muted">Honest, specific, no invented experience. Replace anything that is not true for you.</p>
<div class="callout"><p>“That’s a fair question. Most of my experience is in Java, and I won’t pretend otherwise. What transfers directly is the engineering: designing with objects, choosing data structures, handling errors properly, writing SQL and using database APIs with transactions, testing and debugging.</p>
<p>For Python specifically, I’ve been practising hands-on rather than just reading. I’ve worked through Python problems with automated tests, and I built a small pipeline that reads and validates a CSV, loads it into a database with parameterized queries in one transaction, and reruns safely. I also focused on the places where Java habits give wrong Python: mutable default arguments, aliasing and shallow copies, floor division and late-binding closures, so I watch for them in code reviews.</p>
<p>In the first weeks I would contribute where Python and SQL meet, data validation, transformations, queries and tests, follow the team’s conventions, ask for reviews early, and ramp up on the AWS side by reading the existing infrastructure and pairing on the first deployment.”</p></div></div>

<div class="card"><h2>When you cannot answer a question</h2>
${OL(['<b>Pause and clarify.</b> “Just to check, do you mean …?” Sometimes the question is easier than it sounded.', '<b>Be honest, briefly.</b> “I haven’t used that directly.” Do not bluff; interviewers can tell, and it costs trust for the rest of the interview.', '<b>Reason from what you know.</b> “In Java I would …, so in Python I’d expect …” or “From first principles, it would need to …”.', '<b>State assumptions and a partial answer.</b> Partial correct reasoning scores better than silence.', '<b>Say how you would find out.</b> “I’d check the official docs or test it quickly in a REPL.”', '<b>Move on calmly.</b> One unknown question rarely decides an interview; your reaction to it might.'])}
<p class="small"><b>Example:</b> “What is the GIL?” → “I know it’s CPython’s Global Interpreter Lock and that it limits threads running Python bytecode in parallel, so CPU-bound work uses multiprocessing instead of threads, while I/O-bound work like S3 calls can still use threads. I haven’t tuned around it in practice.”</p></div>

<div class="card"><h2>Difficult counter-questions</h2>
${TABLE(['Question', 'Honest direction for your answer'], [
  ['“Have you used Python in a project?”', 'Not in client delivery. Describe exactly what you practised and built, with evidence (tests passing, the pipeline). Offer to walk through code.'],
  ['“Have you used AWS?”', 'Not in production. Explain the services and one design you can reason through (S3 → Lambda → RDS with idempotency).'],
  ['“Why should we pick you over someone with Python experience?”', 'Fundamentals, debugging speed, communication, fast learning shown by this week’s output; willingness to start on well-defined tasks.'],
  ['“Write this without an IDE.”', 'Talk through the approach first, write simple code, test with an example by hand, state complexity.'],
  ['“Your query is wrong.”', 'Thank them, ask which case fails, dry-run that case on the sample data, fix calmly. That is the skill they test.'],
  ['“What is your biggest weakness for this role?”', 'Limited hands-on AWS. What you are doing about it: fundamentals done, practice project designed for AWS, plan to pair and learn the team’s infrastructure.'],
  ['“How do you handle a production issue you did not cause?”', 'Stabilise first (communicate, follow the runbook), find the root cause with logs, fix, document; no blame.'],
  ['“Tell me about a time you learned something quickly.”', 'Use this week, truthfully: goal, what you did each day, measurable results (exit-test scores, problems solved).']])}</div>

<div class="card"><h2>Day-of checklist</h2>
${UL(['Laptop charged, stable internet, quiet room, camera at eye level.', 'A blank editor ready (Python 3 and SQLite installed, or this page open with the SQL editor).', 'Your 60-second introduction read aloud once.', 'This sheet’s SQL table read once.', 'Water. Slow breathing for one minute before joining.', 'During coding: clarify → example → approach + complexity → code → test with the example → edge cases.'])}</div>`
};
