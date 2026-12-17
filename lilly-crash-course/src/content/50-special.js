/* The two special debugging exercises requested by Purvam */
COURSE.traceSpecs['ex1-buggy'] = { code: R`
  def best_sum_buggy(arr, k):
      best = 0
      for i in range(len(arr)):
          arr[i] += k
          total = 0
          for j in range(len(arr) - 1):
              total += max(arr[j], arr[j + 1])
          best = max(best, total)
      return best

  print(best_sum_buggy([5, 5, 5, 5], 10))`,
  notes: { 4: 'The boost is applied to the ONE shared list. Nothing ever subtracts it again. Watch the objects panel: the list keeps accumulating +10s.', 8: 'Compare <code>total</code> for each trial: 25, 35, 45, 45. Trials 2 and 3 measured arrays with two and three boosted elements.' },
  endNote: 'The function returned 45, and the caller’s list is now [15, 15, 15, 15]: the function also damaged its input.' };
COURSE.traceSpecs['ex1-correct'] = { code: R`
  def best_sum(arr, k):
      best = float("-inf")
      for i in range(len(arr)):
          trial = arr.copy()
          trial[i] += k
          total = 0
          for j in range(len(trial) - 1):
              total += max(trial[j], trial[j + 1])
          best = max(best, total)
      return best

  print(best_sum([5, 5, 5, 5], 10))`,
  notes: { 4: 'A fresh copy for every trial. Its object tag changes each time i changes, and <code>arr</code> keeps its original tag and values.', 9: 'Totals per trial: 25, 35, 35, 25. Best = 35.' },
  endNote: 'Returned 35, and the input list is unchanged.' };
COURSE.traceSpecs['ex1-fast'] = { code: R`
  def best_sum_fast(arr, k):
      n = len(arr)
      if n < 2:
          return 0
      base = sum(max(arr[j], arr[j + 1]) for j in range(n - 1))
      best = float("-inf")
      for i in range(n):
          old = new = 0
          if i > 0:
              old += max(arr[i - 1], arr[i])
              new += max(arr[i - 1], arr[i] + k)
          if i < n - 1:
              old += max(arr[i], arr[i + 1])
              new += max(arr[i] + k, arr[i + 1])
          best = max(best, base - old + new)
      return best

  print(best_sum_fast([5, 5, 5, 5], 10))`,
  notes: { 5: 'Compute the untouched sum once: 5 + 5 + 5 = 15.', 15: 'Only the two pairs that contain index i can change. Replace their old contribution with the new one.' } };

COURSE.special = {
  ex1: { title: 'Special exercise 1: array mutation between trials (45 vs 35)', html: `
<div class="card"><h2>The problem</h2>
<p>Given an array, add <b>k = 10</b> to <b>exactly one</b> element so that the sum of the maximum of every adjacent pair is as large as possible. Return that maximum sum.</p>
${TABLE(['Input', 'Pairs', 'Correct answer'], [['<code>[5, 5, 5, 5]</code>, k = 10', '(a0,a1), (a1,a2), (a2,a3)', '<b>35</b>: boost index 1 → [5, 15, 5, 5] → 15 + 15 + 5']])}
<p>In your interview the implementation returned <b>45</b>. This page shows exactly why, lets you step through it, and then builds the correct brute-force and optimised solutions in Python and Java.</p></div>

<div class="card"><h2>1 · Predict, then step through each trial</h2>
<p>Write your predictions first. Then switch between the three modes and step trial by trial. Red cells are mutations left over from earlier trials.</p>
${WIDGET('array-ex')}</div>

<div class="card"><h2>2 · Why the incorrect implementation fails</h2>
${JP(R`
  static int bestSumBuggy(int[] arr, int k) {
      int best = 0;
      for (int i = 0; i < arr.length; i++) {
          arr[i] += k;                 // never undone
          int total = 0;
          for (int j = 0; j < arr.length - 1; j++)
              total += Math.max(arr[j], arr[j + 1]);
          best = Math.max(best, total);
      }
      return best;
  }`, R`
  def best_sum_buggy(arr, k):
      best = 0
      for i in range(len(arr)):
          arr[i] += k                  # never undone
          total = 0
          for j in range(len(arr) - 1):
              total += max(arr[j], arr[j + 1])
          best = max(best, total)
      return best`)}
<p>Each trial is supposed to answer the question “what if I boost <b>only</b> index i?”. But the code boosts index i in the <b>same</b> array that earlier trials already changed. So trial 2 measures an array with indexes 0, 1 and 2 boosted, which is not a valid option in this problem (exactly one element may change).</p>
${TABLE(['Trial i', 'Array actually measured', 'Pair maxima', 'Sum', 'Valid option?'], [['0', '[15, 5, 5, 5]', '15 + 5 + 5', '25', 'yes'], ['1', '[15, 15, 5, 5]', '15 + 15 + 5', '35', '<b>no</b>: two elements boosted'], ['2', '[15, 15, 15, 5]', '15 + 15 + 15', '45', '<b>no</b>: three boosted'], ['3', '[15, 15, 15, 15]', '15 + 15 + 15', '45', '<b>no</b>: four boosted']])}
<p>The maximum over those sums is 45. Notice trial 1 happened to give 35, which is why the bug is easy to miss on small examples: the wrong arrays can produce plausible numbers. A second side effect: the caller’s array is now <code>[15, 15, 15, 15]</code>, because Java arrays and Python lists are passed by reference.</p></div>

<div class="card"><h2>3 · Visualising how the mutation carries over</h2>
<p>Step through the real execution of the buggy Python version. Watch the single list object in the objects panel accumulate boosts.</p>
${TRACE('ex1-buggy')}</div>

<div class="card"><h2>4 · The correct brute-force approach</h2>
<p><b>Rule:</b> every trial must start from the original state. Two ways: copy the array for each trial, or apply the change and <b>undo</b> it before the next trial.</p>
${JP(R`
  static int bestSum(int[] arr, int k) {
      int best = Integer.MIN_VALUE;
      for (int i = 0; i < arr.length; i++) {
          int[] trial = Arrays.copyOf(arr, arr.length);
          trial[i] += k;
          int total = 0;
          for (int j = 0; j < trial.length - 1; j++)
              total += Math.max(trial[j], trial[j + 1]);
          best = Math.max(best, total);
      }
      return best;
  }`, R`
  def best_sum(arr, k):
      best = float("-inf")
      for i in range(len(arr)):
          trial = arr.copy()           # fresh copy per trial
          trial[i] += k
          total = 0
          for j in range(len(trial) - 1):
              total += max(trial[j], trial[j + 1])
          best = max(best, total)
      return best`)}
<p>Undo variant (no extra array): <code>arr[i] += k</code> … compute … <code>arr[i] -= k</code>. It is O(1) extra space but leaves the input temporarily modified, which is unsafe if another thread reads it or an exception happens mid-trial; copying is the safer default in an interview.</p>
${TRACE('ex1-correct')}</div>

<div class="card"><h2>5 · The optimised approach and why only adjacent pairs change</h2>
<p>Boosting index i can only affect pairs that <b>contain</b> index i: the pair (i−1, i) and the pair (i, i+1). Every other pair has exactly the same two numbers as before, so its maximum cannot change. So:</p>
<ol><li>Compute the base sum once: <code>base = Σ max(a[j], a[j+1])</code>.</li><li>For each i, subtract the old maxima of its (at most two) pairs and add their new maxima with <code>a[i] + k</code>.</li><li>Track the best candidate.</li></ol>
${TABLE(['i', 'touched pairs', 'old', 'new', 'candidate = 15 − old + new'], [['0', '(0,1)', '5', '15', '25'], ['1', '(0,1), (1,2)', '10', '30', '35'], ['2', '(1,2), (2,3)', '10', '30', '35'], ['3', '(2,3)', '5', '15', '25']])}
${JP(R`
  static int bestSumFast(int[] arr, int k) {
      int n = arr.length;
      if (n < 2) return 0;
      int base = 0;
      for (int j = 0; j < n - 1; j++) base += Math.max(arr[j], arr[j + 1]);
      int best = Integer.MIN_VALUE;
      for (int i = 0; i < n; i++) {
          int oldPart = 0, newPart = 0;
          if (i > 0) {
              oldPart += Math.max(arr[i - 1], arr[i]);
              newPart += Math.max(arr[i - 1], arr[i] + k);
          }
          if (i < n - 1) {
              oldPart += Math.max(arr[i], arr[i + 1]);
              newPart += Math.max(arr[i] + k, arr[i + 1]);
          }
          best = Math.max(best, base - oldPart + newPart);
      }
      return best;
  }`, R`
  def best_sum_fast(arr, k):
      n = len(arr)
      if n < 2:
          return 0
      base = sum(max(arr[j], arr[j + 1]) for j in range(n - 1))
      best = float("-inf")
      for i in range(n):
          old = new = 0
          if i > 0:
              old += max(arr[i - 1], arr[i])
              new += max(arr[i - 1], arr[i] + k)
          if i < n - 1:
              old += max(arr[i], arr[i + 1])
              new += max(arr[i] + k, arr[i + 1])
          best = max(best, base - old + new)
      return best`)}
${TRACE('ex1-fast')}</div>

<div class="card"><h2>6 · Time and space complexity</h2>
${TABLE(['Version', 'Time', 'Extra space', 'Correct?'], [['Buggy', 'O(n²)', 'O(1)', 'No (and it mutates the input)'], ['Brute force with copy', 'O(n²): n trials × O(n) sum (+ O(n) copy)', 'O(n) for the copy', 'Yes'], ['Brute force with undo', 'O(n²)', 'O(1)', 'Yes (input restored)'], ['Optimised delta', 'O(n): one pass for base + one pass over i', 'O(1)', 'Yes']])}
<p>Edge cases: a single element has no pairs, so the answer is 0; negative numbers work because only maxima change; k = 0 returns the base sum. Both Python and Java versions in this course were checked against each other on 3,000 random arrays.</p></div>

<div class="card"><h2>7 · Practise it and explain it</h2>
<p>Solve it yourself with tests: <a class="btn sm" href="#/prob/py-13">Python problem 13: Best single boost</a></p>
<p><b>How to explain it in an interview (30 seconds):</b> “I try each index as the one to boost. Each trial must start from the original array, so I either copy it or undo the change. That is O(n²). To optimise, I notice that boosting index i only changes the two pairs that include i, so I compute the base sum once and, for each i, adjust only those two pairs: O(n) time, O(1) space.”</p>
<p><b>The general lesson:</b> whenever you “try each option”, ask: <i>does one trial leave any trace that the next trial can see?</i> Copy, undo, or compute the change without mutating.</p>
${UL(['Follow-up: “What if you may boost two different elements?” → try pairs (i, j) with care when they are adjacent (they share a pair); O(n²) with deltas, or dynamic programming for larger variants.', 'Follow-up: “What if k can be negative?” → the same delta logic works; it returns the least-bad option.', 'Follow-up: “Why did your first version also change the caller’s array?” → arrays/lists are passed by reference; the function mutated the caller’s object.'])}</div>` },

  ex2: { title: 'Special exercise 2: LEFT JOIN filter in ON vs WHERE', html: `
<div class="card"><h2>The question</h2>
<p>Show <b>every customer</b> and their <b>SHIPPED</b> orders, including customers who have no shipped order. Two queries look almost identical. One is right.</p>
<p>Predict the row count of each query, lock your answer, then step through the intermediate tables. Every table below is computed live by the SQLite engine inside this page.</p>
${WIDGET('leftjoin')}</div>

<div class="card"><h2>Why it happens</h2>
<ol>
<li><b>ON is part of the join.</b> For a LEFT JOIN, the ON condition decides which right rows <i>match</i>. A left row with no matching right row is still kept and padded with NULLs.</li>
<li><b>WHERE runs after the join.</b> It sees the padded rows. <code>o.status = 'SHIPPED'</code> on a padded row is <code>NULL = 'SHIPPED'</code>, which is UNKNOWN, and WHERE keeps only TRUE rows.</li>
<li>So any WHERE condition on a right-table column that NULL cannot satisfy silently removes exactly the rows the LEFT JOIN was supposed to preserve. The query becomes an INNER JOIN.</li>
</ol>
${TABLE(['Where the filter goes', 'Effect', 'Rows'], [["<code>LEFT JOIN … ON … AND o.status = 'SHIPPED'</code>", 'filters which orders match; all customers kept', '4'], ["<code>LEFT JOIN … ON … WHERE o.status = 'SHIPPED'</code>", 'removes padded rows → behaves like INNER JOIN', '2'], ["<code>… WHERE o.status = 'SHIPPED' OR o.order_id IS NULL</code>", 'keeps customers with no orders at all, but drops BlueCross whose only order is CANCELLED', '3 (still wrong)']])}
<p>Filters on the <b>left</b> table (for example <code>WHERE c.city = 'Pune'</code>) are fine in WHERE: they decide which customers you want.</p></div>

<div class="card"><h2>Counting version (a very common interview form)</h2>
${SQLRUN('lj', R`
  -- Number of SHIPPED orders per customer, including zero
  SELECT c.name, COUNT(o.order_id) AS shipped_orders
  FROM customers c
  LEFT JOIN orders o
    ON o.customer_id = c.customer_id
   AND o.status = 'SHIPPED'
  GROUP BY c.customer_id, c.name
  ORDER BY c.customer_id;`, { title: 'Correct: filter in ON, count the right-table key' })}
${SQLRUN('lj', R`
  -- Same idea with the filter in WHERE: zero-count customers vanish
  SELECT c.name, COUNT(o.order_id) AS shipped_orders
  FROM customers c
  LEFT JOIN orders o ON o.customer_id = c.customer_id
  WHERE o.status = 'SHIPPED'
  GROUP BY c.customer_id, c.name
  ORDER BY c.customer_id;`, { title: 'Wrong: BlueCross and Dhanvantari are missing' })}
<p>Another correct pattern: filter the right table first, then join: <code>LEFT JOIN (SELECT * FROM orders WHERE status = 'SHIPPED') o ON …</code> or a CTE. This makes intent obvious to readers.</p></div>

<div class="card"><h2>How to explain it in an interview</h2>
<p>“In a LEFT JOIN, conditions on the right table belong in the ON clause. WHERE is applied after the join, and for customers without a match the right-side columns are NULL, so a condition like <code>status = 'SHIPPED'</code> evaluates to UNKNOWN and those rows are removed. That turns the outer join into an inner join. The only right-table condition that belongs in WHERE is an <code>IS NULL</code> check when I deliberately want the unmatched rows, as in an anti-join.”</p>
${UL(['Follow-up: “Does it matter for INNER JOIN?” → No. For inner joins, a condition in ON or WHERE gives the same result; put join conditions in ON and filters in WHERE for readability.', 'Follow-up: “And for RIGHT or FULL joins?” → The same logic applies to whichever side is preserved: filters on the non-preserved side go in ON.', 'Follow-up: “How would you spot this bug in a report?” → Compare the row count with the count of the left table, or check for customers you know have no orders.'])}
<p>Practise: <a class="btn sm" href="#/prob/sql-06">SQL problem 6: customers with no orders</a> <a class="btn sm" href="#/lesson/sql-joins">Lesson: joins and missing matches</a></p></div>` }
};
