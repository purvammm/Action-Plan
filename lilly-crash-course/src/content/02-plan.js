/* Five-day plan. Block minutes are for the default hours and rescale with the hours you enter. */
const MIX = { py: 0.45, sql: 0.40, aws: 0.15 };
function B(id, min, type, subj, title, items, extra) { return Object.assign({ id: id, min: min, type: type, subj: subj, title: title, items: items || [] }, extra || {}); }

COURSE.plan = {
  intro: 'Friday 18 to Tuesday 22 December 2026, 26 hours by default (4 + 7 + 7 + 4 + 4). Each day has timed blocks, a measurable exit test, a two-hour essentials route and a recovery plan. Python and SQL appear every day, with a short AWS scenario daily and a full AWS day on Monday.',
  method: UL([
    '<b>Diagnostic first.</b> The 15-minute diagnostic decides which lessons are marked “start here” and can shift flexible blocks toward Python or SQL (for example 50 / 35 / 15 if Python is clearly weaker).',
    '<b>Active practice ≥ 60% every day.</b> Blocks marked Practise, Test or Retest are hands-on: writing code that is run against tests, writing SQL that is checked by executing it, timed quizzes, scenarios, flashcards. Reading blocks are kept short because you already know the concepts from Java; spend reading time on the traps.',
    '<b>Next-day retests.</b> Every mistake is due the next day. Each day starts with a retest block.',
    '<b>Allocation.</b> The target is Python 45 / SQL 40 / AWS 15. The default plan lands at about Python 43 / SQL 37 / AWS 18 plus 3% interview communication: Sunday is SQL-heavy as requested, and the brief asks for a daily AWS scenario plus a full AWS day. The live numbers above are computed from the blocks, not hard-coded.',
    '<b>Research input.</b> Public Lilly data-engineering job descriptions list Python, SQL and AWS (S3, Lambda, IAM, Glue, Redshift, Athena) together, and candidate reports for TCS data roles mention live SQL, joins and window functions plus detailed project walk-throughs. That is why joins, window functions, the mini-project and the project walkthrough get extra weight. See the Research page for sources and confidence.',
    '<b>Stretch (P2) stays outside the schedule.</b> Generators/decorators and recursive CTEs are on the Stretch page.'
  ]),
  days: {
    1: { title: 'Java to Python transition', short: 'Java → Python',
      objectives: ['Write correct Python for loops, strings, functions and the four core collections without looking up syntax.', 'Predict output for division, truthiness, slicing and and/or.', 'Write SELECT / WHERE / GROUP BY / HAVING queries with correct NULL handling from a blank editor.', 'Explain Regions and Availability Zones in 30 seconds.'],
      exitText: 'Day 1 exit test ≥ 8/10, Python problem 1 and SQL problem 1 passing their checks, and the diagnostic retest taken.',
      blocks: [
        B('d1-diag', 15, 'test', 'mixed', 'Diagnostic (15 min)', ['quiz:diag'], { split: { py: 0.4, sql: 0.4, aws: 0.2 }, desc: 'Do this first. It reorders what you study and may rebalance the flexible blocks.' }),
        B('d1-py-learn', 40, 'theory', 'py', 'Learn: Python core through Java', ['py-start', 'py-types', 'py-control', 'py-strings', 'py-functions'], { flex: true, desc: 'Skim steps 1–5 (you know the concepts). Slow down on step 5 (Java comparison) and step 9 (mistakes).' }),
        B('d1-py-ex1', 25, 'practice', 'py', 'Practise: lesson exercises + predict set', ['quiz:predict-py1'], { flex: true, desc: 'Solve the step-11 exercise in each lesson above with the test runner, then the predict-the-output set.' }),
        B('d1-py-learn2', 25, 'theory', 'py', 'Learn: lists, tuples, sets, dicts, comprehensions, patterns', ['py-lists', 'py-tuples-sets', 'py-dicts', 'py-comprehensions', 'py-patterns'], { flex: true }),
        B('d1-py-ex2', 30, 'practice', 'py', 'Independent coding: first problems', ['py-01', 'py-02', 'py-05', 'py-04'], { flex: true, desc: 'Start each problem’s timer. Use hints one at a time. Record the outcome honestly.' }),
        B('d1-sql-learn', 15, 'theory', 'sql', 'Learn: SQL refresh', ['sql-select', 'sql-null', 'sql-group'], { flex: true, desc: 'Fast refresh; focus on NULL logic and WHERE vs HAVING.' }),
        B('d1-sql-ex', 30, 'practice', 'sql', 'Practise: SQL from a blank editor', ['sql-01', 'sql-03'], { flex: true, desc: 'Also solve the step-11 query in each SQL lesson.' }),
        B('d1-aws', 15, 'theory', 'aws', 'Cloud, Regions and AZs + daily AWS scenario', ['aws-intro'], { desc: 'Do the lesson’s written exercise as today’s AWS scenario.' }),
        B('d1-flash', 10, 'practice', 'mixed', 'Flashcards', ['flash'], { split: MIX }),
        B('d1-exit', 25, 'test', 'mixed', 'Exit test + diagnostic retest', ['quiz:exit1', 'quiz:diag2'], { split: { py: 0.5, sql: 0.4, aws: 0.1 } }),
        B('d1-review', 10, 'retest', 'mixed', 'Review today’s mistakes', ['review'], { split: MIX, desc: 'Open the revision queue and read why each answer was wrong. They are due again tomorrow.' })
      ],
      topics: { P0: ['py-start', 'py-types', 'py-control', 'py-strings', 'py-functions', 'py-lists', 'py-tuples-sets', 'py-dicts', 'py-comprehensions', 'py-patterns', 'sql-select', 'sql-null', 'sql-group', 'aws-intro'], P1: [], P2: [] },
      essentials: ['Diagnostic (15 min).', 'py-types and py-strings lessons: Java comparison + mistakes + exercise (30 min).', 'py-dicts and py-patterns lessons, exercises only (25 min).', 'Python problems 1 and 5 (20 min).', 'sql-null lesson + SQL problem 1 (20 min).', 'Day 1 exit test (10 min).'],
      recovery: ['Behind by under an hour: skip the second predict set item reading and the flashcards; keep the exit test.', 'Behind by more: move py-functions and py-comprehensions exercises to the start of Saturday’s first block; do not skip the diagnostic retest, take it Saturday morning instead.', 'Never drop SQL entirely for the day; do at least sql-null and SQL problem 1.']
    },
    2: { title: 'Intermediate and practical Python', short: 'Practical Python',
      objectives: ['Predict and explain aliasing, shallow/deep copy, mutable defaults and late binding.', 'Fix the 45-vs-35 array-mutation bug and explain the O(n) optimisation in Java and Python.', 'Use Counter, defaultdict, sorting keys, exceptions, classes and the csv/json modules in working code.', 'Write LEFT JOIN queries that keep unmatched rows and avoid fan-out.', 'Explain S3 and IAM roles vs users.'],
      exitText: 'Day 2 exit test ≥ 8/10 and both tasks (debugging problem 16, SQL problem 6) passing.',
      blocks: [
        B('d2-retest', 20, 'retest', 'mixed', 'Retest yesterday’s mistakes', ['review'], { split: MIX }),
        B('d2-mut-learn', 30, 'theory', 'py', 'Learn: mutability, aliasing, copies, mutable defaults', ['py-mutability', 'py-defaults'], { flex: true, desc: 'Use the step-through tracers. This is the root cause of the 45-vs-35 bug.' }),
        B('d2-special1', 30, 'practice', 'py', 'Special exercise 1: the 45 vs 35 bug', ['ex1', 'py-13'], { flex: true }),
        B('d2-py-learn', 30, 'theory', 'py', 'Learn: arguments, scope, sorting, collections', ['py-args', 'py-scope', 'py-sorting', 'py-collections'], { flex: true }),
        B('d2-py-practice1', 45, 'practice', 'py', 'Practise: frequency counting, grouping, data transformation', ['py-06', 'py-03', 'py-09', 'quiz:predict-py2'], { flex: true }),
        B('d2-py-learn2', 35, 'theory', 'py', 'Learn: exceptions, classes, modules, files, CSV, JSON', ['py-exceptions', 'py-oop', 'py-modules', 'py-files'], { flex: true }),
        B('d2-py-practice2', 55, 'practice', 'py', 'Practise: two pointers, strings, debugging, validation', ['py-two-pointers', 'py-10', 'py-07', 'py-16', 'py-14'], { flex: true }),
        B('d2-sql-learn', 20, 'theory', 'sql', 'Learn: joins, missing matches, duplicate rows', ['sql-joins'], { flex: true }),
        B('d2-sql-practice', 60, 'practice', 'sql', 'Special exercise 2 + join problems', ['ex2', 'sql-06', 'sql-05', 'sql-08'], { flex: true }),
        B('d2-aws', 25, 'theory', 'aws', 'Learn: S3 and IAM', ['aws-s3', 'aws-iam']),
        B('d2-aws-scn', 15, 'practice', 'aws', 'Daily AWS scenarios', ['aws-03', 'aws-05']),
        B('d2-exit', 30, 'test', 'mixed', 'Day 2 exit test', ['quiz:exit2'], { split: { py: 0.6, sql: 0.2, aws: 0.2 } }),
        B('d2-flash', 25, 'practice', 'mixed', 'Flashcards + review today’s mistakes', ['flash', 'review'], { split: MIX })
      ],
      topics: { P0: ['py-mutability', 'py-defaults', 'py-sorting', 'py-collections', 'py-exceptions', 'py-oop', 'py-files', 'py-two-pointers', 'sql-joins', 'aws-s3', 'aws-iam'], P1: ['py-args', 'py-scope', 'py-modules'], P2: ['py-generators'] },
      essentials: ['Retest yesterday’s due mistakes (10 min).', 'py-mutability + py-defaults with tracers (25 min).', 'Special exercise 1 and Python problem 13 (25 min).', 'Special exercise 2 + SQL problem 6 (25 min).', 'Python problem 16 (debugging) (15 min).', 'aws-iam lesson interview question (10 min), then exit test if time remains.'],
      recovery: ['Behind after lunch: skip py-args/py-scope reading and do only their predict questions; P1 topics can move to Tuesday’s targeted revision.', 'Behind in the evening: keep Special exercises 1 and 2, py-16 and the exit test; move py-07 and py-10 to Monday’s Python block.', 'If files/CSV feels shaky, do the mini-project on Monday slowly; it practises the same skills.']
    },
    3: { title: 'Intensive SQL', short: 'SQL intensive',
      objectives: ['Write multi-step queries in logical order: FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY.', 'Solve top-N per group, nth highest, latest per customer, running totals, month-over-month, duplicates, gaps-and-islands and missing records without help.', 'Choose correctly between subqueries, EXISTS, CTEs and window functions, and explain why.', 'Use Python sqlite3 with parameterized queries, commit and rollback, mapped from JDBC.'],
      exitText: 'Day 3 exit test ≥ 8/10, and SQL problems 2 and 7 correct from a blank editor.',
      blocks: [
        B('d3-retest', 20, 'retest', 'mixed', 'Retest yesterday’s mistakes', ['review'], { split: MIX }),
        B('d3-exec', 20, 'theory', 'sql', 'Logical execution order (stage viewer)', ['sql-exec-order'], { flex: true }),
        B('d3-joins', 25, 'theory', 'sql', 'More joins and CASE', ['sql-joins-more', 'sql-case'], { flex: true }),
        B('d3-joins-practice', 40, 'practice', 'sql', 'Practise: pivots and fan-out', ['sql-14', 'sql-13'], { flex: true }),
        B('d3-sub', 30, 'theory', 'sql', 'Subqueries, EXISTS, CTEs, UNION', ['sql-subqueries', 'sql-cte', 'sql-union'], { flex: true }),
        B('d3-sub-practice', 35, 'practice', 'sql', 'Practise: NOT EXISTS, safe deletes, predict', ['sql-15', 'sql-04', 'quiz:predict-sql'], { flex: true }),
        B('d3-win', 35, 'theory', 'sql', 'Window functions, LEAD/LAG, dates', ['sql-windows', 'sql-lead-lag', 'sql-dates'], { flex: true }),
        B('d3-win-practice', 50, 'practice', 'sql', 'Practise: the classic window patterns', ['sql-02', 'sql-07', 'sql-09', 'sql-10', 'sql-11', 'sql-12'], { flex: true, desc: 'Timed challenges: try each without hints first.' }),
        B('d3-db', 20, 'theory', 'sql', 'Keys, indexes, transactions, optimisation', ['sql-keys', 'sql-transactions', 'sql-optimize'], { flex: true }),
        B('d3-dbapi', 35, 'practice', 'py', 'Python DB-API compared with JDBC', ['py-dbapi'], { flex: true, desc: 'Run the example, then the exercise with tests.' }),
        B('d3-py-daily', 45, 'practice', 'py', 'Daily Python practice', ['py-11', 'py-12', 'py-15'], { flex: true }),
        B('d3-aws', 15, 'practice', 'aws', 'Daily AWS scenario', ['aws-02']),
        B('d3-exit', 30, 'test', 'sql', 'Day 3 exit test', ['quiz:exit3'], { split: { sql: 0.8, py: 0.2 } }),
        B('d3-review', 20, 'retest', 'mixed', 'Flashcards + review today’s mistakes', ['flash', 'review'], { split: MIX })
      ],
      topics: { P0: ['sql-exec-order', 'sql-joins-more', 'sql-case', 'sql-subqueries', 'sql-cte', 'sql-windows', 'sql-lead-lag', 'py-dbapi'], P1: ['sql-dates', 'sql-union', 'sql-keys', 'sql-transactions', 'sql-optimize'], P2: [] },
      essentials: ['sql-exec-order stage viewer (15 min).', 'sql-windows lesson + SQL problems 2 and 7 (40 min).', 'sql-subqueries: NOT IN vs NOT EXISTS + SQL problem 15 (20 min).', 'SQL problem 4 (safe duplicate delete) (15 min).', 'py-dbapi example and exercise (20 min).', 'Exit test (10 min).'],
      recovery: ['Behind before lunch: skip sql-union and sql-dates reading; their exit-test questions are short.', 'Behind in the afternoon: do SQL problems 2, 7, 9 and 10; move 11 and 12 (P1) to Tuesday.', 'Keep py-dbapi: it connects Python and SQL for Monday’s project.']
    },
    4: { title: 'AWS fundamentals and integration', short: 'AWS + integration',
      objectives: ['Explain cloud models, shared responsibility, EC2, Lambda, RDS, VPC basics, CloudWatch, scaling and cost at beginner interview depth.', 'Answer the five standard comparisons (EC2/Lambda, S3/RDS, users/roles, vertical/horizontal, Region/AZ).', 'Walk through the S3 → Python → database → SQL pipeline including permissions, logs, failures and safe retries.', 'Run the mini-project locally and explain it in two minutes.'],
      exitText: 'Day 4 exit test ≥ 8/10, AWS scenario 2 ≥ 70% on its rubric, Python problem 14 passing, and the mini-project run end to end.',
      blocks: [
        B('d4-retest', 15, 'retest', 'mixed', 'Retest yesterday’s mistakes', ['review'], { split: MIX }),
        B('d4-cloud', 25, 'theory', 'aws', 'Cloud models, shared responsibility, EC2', ['aws-cloud-models', 'aws-shared', 'aws-ec2']),
        B('d4-serverless', 25, 'theory', 'aws', 'Lambda, RDS, VPC, CloudWatch', ['aws-lambda', 'aws-rds', 'aws-vpc', 'aws-cloudwatch']),
        B('d4-scaling', 15, 'theory', 'aws', 'Scaling, availability, cost; comparisons', ['aws-scaling', 'aws-compare']),
        B('d4-pipeline', 15, 'theory', 'aws', 'The S3 → Lambda → RDS scenario (interactive)', ['aws-pipeline']),
        B('d4-project', 60, 'practice', 'mixed', 'Mini-project: build, run, rerun, break, report', ['project'], { split: { py: 0.75, sql: 0.25 }, desc: 'Start from starter.py; compare with pipeline.py and expected_output.txt.' }),
        B('d4-aws-scn', 35, 'practice', 'aws', 'AWS scenarios', ['aws-01', 'aws-04', 'aws-06', 'aws-08']),
        B('d4-py', 15, 'practice', 'py', 'Daily Python practice', ['py-08'], { flex: true }),
        B('d4-sql', 15, 'practice', 'sql', 'SQL speed drill (blank editor, no hints)', ['sql-10', 'sql-13'], { flex: true }),
        B('d4-exit', 20, 'test', 'aws', 'Day 4 exit test', ['quiz:exit4'], { split: { aws: 0.7, py: 0.3 } })
      ],
      topics: { P0: ['aws-cloud-models', 'aws-shared', 'aws-ec2', 'aws-lambda', 'aws-rds', 'aws-cloudwatch', 'aws-scaling', 'aws-compare', 'aws-pipeline'], P1: ['aws-vpc'], P2: [] },
      essentials: ['aws-compare lesson: say all five comparisons aloud (15 min).', 'aws-lambda + aws-pipeline with the interactive scenarios (30 min).', 'Mini-project: run pipeline.py twice and the failure demo; read the code (30 min).', 'AWS scenario 2 (10 min).', 'Python problem 14 (15 min).', 'Exit test (10 min).'],
      recovery: ['Behind: skip aws-vpc reading (P1) and AWS scenario 8.', 'If the mini-project takes longer, run pipeline.py and reports.py as given, read them, and write the walkthrough; finish starter.py on Tuesday morning instead of the targeted-revision block.', 'Keep the exit test; it feeds Tuesday’s revision queue.']
    },
    5: { title: 'Interview simulation and final revision', short: 'Mock + final',
      objectives: ['Complete a 60-minute mock interview under time pressure with answers hidden until submission.', 'Revise exactly the weak tags the mock exposed.', 'Improve on a fresh timed retest (set B).', 'Deliver a 60-second introduction and honest answers to the hardest counter-questions.'],
      exitText: 'Mock set B overall ≥ 70% with no area below 50%, and the final rapid-fire ≥ 12/15.',
      blocks: [
        B('d5-retest', 15, 'retest', 'mixed', 'Retest yesterday’s mistakes', ['review'], { split: MIX }),
        B('d5-mock', 60, 'test', 'mixed', 'Mock interview, set A (60 min)', ['mockA'], { split: { py: 0.33, sql: 0.33, aws: 0.17, career: 0.17 } }),
        B('d5-targeted', 55, 'practice', 'mixed', 'Targeted revision from the mock results', ['review', 'py-15'], { split: MIX, desc: 'Open the “Targeted revision” list at the bottom of your mock results and work through it in order.' }),
        B('d5-aws', 15, 'practice', 'aws', 'Last AWS scenarios', ['aws-07', 'aws-09', 'aws-10']),
        B('d5-mockb', 60, 'test', 'mixed', 'Fresh timed retest: mock set B', ['mockB'], { split: { py: 0.33, sql: 0.33, aws: 0.17, career: 0.17 } }),
        B('d5-final', 25, 'practice', 'career', 'Final sheet, self-introduction aloud ×3, tough questions', ['final']),
        B('d5-exit', 10, 'test', 'mixed', 'Final rapid-fire', ['quiz:exit5'], { split: { py: 0.45, sql: 0.3, aws: 0.2, career: 0.05 } })
      ],
      topics: { P0: [], P1: [], P2: [] },
      essentials: ['Mock interview set A (60 min).', 'Targeted revision: first five items of the list (30 min).', 'Final sheet + self-introduction aloud twice (20 min).', 'Final rapid-fire (10 min).'],
      recovery: ['If short on time, take mock set B on the morning of the interview day only if you can do it without stress; otherwise do the final rapid-fire and the self-introduction.', 'Do not start new topics today. Revise P0 only.', 'Sleep matters more than one more problem.']
    }
  }
};
