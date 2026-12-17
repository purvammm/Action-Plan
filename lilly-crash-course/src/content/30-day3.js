/* Day 3 — Intensive SQL and Python database access */
COURSE.stages = {
  groupby: { db: 'hr', steps: [
    { label: '1 FROM', note: 'Start with every row of the table.', sql: R`
      SELECT emp_id, name, dept_id, salary, hire_date FROM employees ORDER BY dept_id, emp_id;` },
    { label: '2 WHERE', note: 'Row filter BEFORE grouping: Jai (2024) and Liam (2025) disappear.', sql: R`
      SELECT emp_id, name, dept_id, salary, hire_date FROM employees
      WHERE hire_date < '2024-01-01' ORDER BY dept_id, emp_id;`, part: 'dept_id' },
    { label: '3 GROUP BY', note: 'Rows with the same dept_id collapse into one group each. group_concat shows who is inside.', sql: R`
      SELECT dept_id, COUNT(*) AS rows_in_group, group_concat(name, ', ') AS members
      FROM employees WHERE hire_date < '2024-01-01'
      GROUP BY dept_id ORDER BY dept_id;`, part: 'dept_id' },
    { label: '4 HAVING', note: 'Group filter AFTER aggregation: department 4 has only 1 person and is removed.', sql: R`
      SELECT dept_id, COUNT(*) AS rows_in_group
      FROM employees WHERE hire_date < '2024-01-01'
      GROUP BY dept_id HAVING COUNT(*) >= 2 ORDER BY dept_id;` },
    { label: '5 SELECT + ORDER BY', note: 'Compute the final columns, then sort. Aliases like payroll are usable in ORDER BY.', sql: R`
      SELECT dept_id, COUNT(*) AS headcount, SUM(salary) AS payroll, ROUND(AVG(salary)) AS avg_salary, MAX(salary) AS top_salary
      FROM employees WHERE hire_date < '2024-01-01'
      GROUP BY dept_id HAVING COUNT(*) >= 2 ORDER BY payroll DESC;` }
  ] },
  exec: { db: 'hr', steps: [
    { label: '1 FROM + JOIN', note: 'The engine first builds the joined rows. Liam has no department, so the inner join drops him.', sql: R`
      SELECT e.name, d.dept_name, e.salary, e.hire_date
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      ORDER BY d.dept_name, e.name;`, part: 'dept_name' },
    { label: '2 WHERE', note: 'Keep only rows hired before 2023. Grace (2023) and Jai (2024) go.', sql: R`
      SELECT e.name, d.dept_name, e.salary, e.hire_date
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      WHERE e.hire_date < '2023-01-01'
      ORDER BY d.dept_name, e.name;`, part: 'dept_name' },
    { label: '3 GROUP BY', note: 'One row per department. Only grouped columns and aggregates can be selected from here on.', sql: R`
      SELECT d.dept_name, COUNT(*) AS staff, group_concat(e.name, ', ') AS members, AVG(e.salary) AS avg_salary
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      WHERE e.hire_date < '2023-01-01'
      GROUP BY d.dept_name;`, part: 'dept_name' },
    { label: '4 HAVING', note: 'Filter groups by an aggregate. All four departments average above 100000, so all stay.', sql: R`
      SELECT d.dept_name, AVG(e.salary) AS avg_salary
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      WHERE e.hire_date < '2023-01-01'
      GROUP BY d.dept_name
      HAVING AVG(e.salary) > 100000;` },
    { label: '5 SELECT', note: 'Now the output expressions and aliases are computed (ROUND, the alias avg_salary).', sql: R`
      SELECT d.dept_name, COUNT(*) AS staff, ROUND(AVG(e.salary)) AS avg_salary
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      WHERE e.hire_date < '2023-01-01'
      GROUP BY d.dept_name
      HAVING AVG(e.salary) > 100000;` },
    { label: '6 ORDER BY', note: 'Sorting happens after SELECT, which is why ORDER BY can use the alias avg_salary.', sql: R`
      SELECT d.dept_name, COUNT(*) AS staff, ROUND(AVG(e.salary)) AS avg_salary
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      WHERE e.hire_date < '2023-01-01'
      GROUP BY d.dept_name
      HAVING AVG(e.salary) > 100000
      ORDER BY avg_salary DESC;` },
    { label: '7 LIMIT', note: 'Finally keep the first 2 rows of the sorted result.', sql: R`
      SELECT d.dept_name, COUNT(*) AS staff, ROUND(AVG(e.salary)) AS avg_salary
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      WHERE e.hire_date < '2023-01-01'
      GROUP BY d.dept_name
      HAVING AVG(e.salary) > 100000
      ORDER BY avg_salary DESC
      LIMIT 2;` }
  ] },
  windows: { db: 'hr', steps: [
    { label: '1 Partitions', note: 'PARTITION BY splits rows into independent groups, but unlike GROUP BY every row stays.', sql: R`
      SELECT d.dept_name, e.name, e.salary
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      ORDER BY d.dept_name, e.salary DESC, e.name;`, part: 'dept_name' },
    { label: '2 ROW_NUMBER', note: 'Numbers rows 1, 2, 3 inside each partition. Ties get different numbers, so add a tie-breaker (name) to make it deterministic.', sql: R`
      SELECT d.dept_name, e.name, e.salary,
             ROW_NUMBER() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC, e.name) AS row_num
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      ORDER BY d.dept_name, row_num;`, part: 'dept_name' },
    { label: '3 RANK', note: 'Ties share a rank and the next rank is skipped: 1, 2, 2, 4 in Data Engineering.', sql: R`
      SELECT d.dept_name, e.name, e.salary,
             RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS rnk
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      ORDER BY d.dept_name, rnk, e.name;`, part: 'dept_name' },
    { label: '4 DENSE_RANK', note: 'Ties share a rank and nothing is skipped: 1, 2, 2, 3. This is what “second highest distinct salary” needs.', sql: R`
      SELECT d.dept_name, e.name, e.salary,
             ROW_NUMBER() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC, e.name) AS row_num,
             RANK()       OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS rnk,
             DENSE_RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS dense_rnk
      FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      ORDER BY d.dept_name, row_num;`, part: 'dept_name' },
    { label: '5 Filter top 2', note: 'You cannot use a window function in WHERE (WHERE runs before windows are computed). Compute it in a CTE, then filter.', sql: R`
      WITH ranked AS (
        SELECT d.dept_name, e.name, e.salary,
               DENSE_RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS dense_rnk
        FROM employees e JOIN departments d ON d.dept_id = e.dept_id
      )
      SELECT dept_name, name, salary, dense_rnk
      FROM ranked
      WHERE dense_rnk <= 2
      ORDER BY dept_name, dense_rnk, name;`, part: 'dept_name' }
  ] }
};

COURSE.lessons.push(
{
  id: 'sql-exec-order', day: 3, subj: 'sql', p: 'P0', min: 20, tags: ['sql-exec'], title: 'Logical query execution order',
  intro: `Writing SQL in a blank editor becomes much easier when you write it in the order the database thinks: FROM first.`,
  what: `<p>SQL is written <code>SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT</code>, but it is logically evaluated as <b>FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT (and window functions) → DISTINCT → ORDER BY → LIMIT</b>.</p>`,
  why: `<p>This order explains most SQL errors: why a SELECT alias cannot be used in WHERE, why aggregates need HAVING, why window functions cannot be filtered in WHERE, and why a WHERE on the right table breaks a LEFT JOIN.</p>`,
  where: `<p>Every report query. When a query returns wrong numbers, debugging it stage by stage in this order is the fastest method.</p>`,
  inside: `<p>The optimiser may physically execute steps in a different order (push filters down, use indexes), but it guarantees the same result as this logical order. Each stage receives the output of the previous one, so a name created in SELECT does not exist yet in WHERE. Some databases (SQLite, MySQL) relax rules, for example allowing aliases in GROUP BY or HAVING; PostgreSQL, Oracle and SQL Server are stricter, so the portable habit is to repeat the expression or use a CTE.</p>`,
  java: `<p>Think of a stream pipeline: <code>source → filter → groupingBy → filter groups → map → distinct → sorted → limit</code>. Each step only sees what the previous step produced.</p>`,
  ex: { sql: R`
    SELECT d.dept_name, COUNT(*) AS staff, ROUND(AVG(e.salary)) AS avg_salary
    FROM employees e
    JOIN departments d ON d.dept_id = e.dept_id
    WHERE e.hire_date < '2023-01-01'
    GROUP BY d.dept_name
    HAVING AVG(e.salary) > 100000
    ORDER BY avg_salary DESC
    LIMIT 2;`, db: 'hr', note: 'Use the stage viewer below to see the intermediate table after each step.' },
  steps: `<p>The method for a blank editor: (1) write <code>FROM</code> and the joins and run <code>SELECT *</code>; (2) add <code>WHERE</code> and check the rows; (3) add <code>GROUP BY</code> and the aggregates; (4) add <code>HAVING</code>; (5) shape the SELECT list; (6) sort and limit. Run after each step.</p>`,
  visual: WIDGET('stages', 'exec'),
  mistakes: ['Using a SELECT alias in WHERE (<code>WHERE avg_salary &gt; …</code>).', 'Filtering on an aggregate in WHERE.', 'Putting a window function in WHERE.', 'Expecting LIMIT to apply before ORDER BY.', 'Writing the whole query at once and debugging nothing.'],
  iq: { q: `<p>“Why can’t I write <code>SELECT salary * 12 AS annual FROM employees WHERE annual &gt; 1000000</code>?”</p>`, a: `<p>Because WHERE is evaluated before SELECT, so the alias <code>annual</code> does not exist yet. Repeat the expression (<code>WHERE salary * 12 &gt; 1000000</code>) or compute it in a subquery or CTE and filter outside. ORDER BY can use the alias because it runs after SELECT.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>Show each <b>city</b> with the number of customers who have <b>at least one SHIPPED order</b> (column <b>customers</b>) and the shipped amount (<b>shipped_total</b>). Only cities with shipped_total above 900. Highest first. Build it stage by stage.</p>`, ordered: true,
    sol: R`
      SELECT c.city,
             COUNT(DISTINCT c.customer_id) AS customers,
             SUM(o.amount) AS shipped_total
      FROM customers c
      JOIN orders o ON o.customer_id = c.customer_id
      WHERE o.status = 'SHIPPED'
      GROUP BY c.city
      HAVING SUM(o.amount) > 900
      ORDER BY shipped_total DESC;`,
    why: `<p>FROM/JOIN builds customer-order rows; WHERE keeps shipped ones; GROUP BY city; HAVING applies the threshold; ORDER BY uses the alias. <code>COUNT(DISTINCT customer_id)</code> matters because a customer with two shipped orders produces two rows.</p>` },
  fu: { q: `<p>“Does the database really execute in this order?”</p>`, a: `<p>Not necessarily physically. The optimiser can reorder operations, push filters into scans, or use indexes. The logical order defines what result you are guaranteed to get, and that is what you reason with.</p>` },
  sum: ['FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT.', 'SELECT aliases are not visible in WHERE.', 'Aggregates are filtered in HAVING.', 'Window functions are filtered in an outer query.', 'Build and run the query stage by stage.']
},
{
  id: 'sql-joins-more', day: 3, subj: 'sql', p: 'P0', min: 25, tags: ['sql-joins'], title: 'RIGHT, FULL OUTER, SELF and CROSS JOIN',
  what: `<p><code>RIGHT JOIN</code> keeps all rows of the right table (mirror of LEFT). <code>FULL OUTER JOIN</code> keeps all rows from both sides, padding with NULLs on whichever side has no match. A <code>SELF JOIN</code> joins a table to itself using two aliases, for example employee to manager. <code>CROSS JOIN</code> pairs every row with every row (Cartesian product).</p>`,
  why: `<p>“Employees earning more than their manager” (self join) is one of the most asked SQL questions. FULL OUTER JOIN is the tool for reconciling two systems. CROSS JOIN creates calendars and combinations.</p>`,
  where: `<p>Comparing the shipments in the warehouse system with the ERP system (full outer join), reporting lines (self join), every site × every product grid (cross join).</p>`,
  inside: `<p>SQLite added RIGHT and FULL OUTER JOIN in version 3.39.0 (June 2022); the engine embedded in this page is 3.54, so both work here. MySQL still has no FULL OUTER JOIN; emulate it with a LEFT JOIN UNION a RIGHT JOIN (or anti-join). Most teams rewrite RIGHT JOIN as a LEFT JOIN with the tables swapped because it reads more naturally. A self join is an ordinary join; the aliases make it two logical copies.</p>`,
  java: `<p>A self join is like looking up <code>employeesById.get(e.managerId)</code> for each employee. A full outer join is like merging the key sets of two maps and looking each key up in both.</p>`,
  ex: { sql: R`
    -- Self join: each employee with their manager
    SELECT e.name AS employee, e.salary, m.name AS manager, m.salary AS manager_salary
    FROM employees e
    LEFT JOIN employees m ON m.emp_id = e.manager_id
    ORDER BY e.emp_id;`, db: 'hr', note: 'LEFT JOIN keeps Asha, who has no manager. Change it to JOIN and she disappears.' },
  steps: OL(['Alias <code>e</code> = the employee row, alias <code>m</code> = a second copy of the same table playing the manager.', 'Match <code>m.emp_id = e.manager_id</code>.', 'Asha’s manager_id is NULL, so no match: LEFT JOIN pads manager columns with NULL.', 'Adding <code>WHERE e.salary &gt; m.salary</code> would answer “earns more than manager” (only Farhan: 135000 vs Elena’s 130000).']),
  visual: SQLRUN('hr', R`
    -- FULL OUTER JOIN: departments with no staff AND staff with no department
    SELECT d.dept_name, e.name
    FROM departments d
    FULL OUTER JOIN employees e ON e.dept_id = d.dept_id
    WHERE d.dept_id IS NULL OR e.emp_id IS NULL;`, { title: 'FULL OUTER JOIN reconciliation (unmatched on either side)' }) + SQLRUN('hr', R`
    -- CROSS JOIN: every city x every status (a reporting grid)
    SELECT c.city, s.status
    FROM (SELECT DISTINCT city FROM customers) c
    CROSS JOIN (SELECT 'SHIPPED' AS status UNION ALL SELECT 'PENDING' UNION ALL SELECT 'CANCELLED') s
    ORDER BY c.city, s.status;`, { title: 'CROSS JOIN: 5 cities × 3 statuses = 15 rows' }),
  mistakes: ['Forgetting aliases in a self join (ambiguous column names).', 'Using INNER JOIN in a self join and losing the top manager.', 'Writing FULL OUTER JOIN on MySQL.', 'An accidental CROSS JOIN from a missing ON clause (<code>FROM a, b</code> with no condition).', 'Mixing LEFT and RIGHT joins in one query, which makes it hard to read.'],
  iq: { q: `<p>“Find employees who earn more than their manager.”</p>`, a: `<p><code>SELECT e.name FROM employees e JOIN employees m ON m.emp_id = e.manager_id WHERE e.salary &gt; m.salary;</code> An inner join is right here because an employee without a manager cannot earn more than one. I would mention the tie case: equal salary is not “more”. On our data only Farhan qualifies; Isla equals Hiro.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>List pairs of employees who work in the <b>same department</b> and earn the <b>same salary</b>. Columns: <b>emp_a</b>, <b>emp_b</b>, <b>dept_id</b>, <b>salary</b>. Each pair once (emp_a’s id smaller than emp_b’s). Order by dept_id.</p>`, ordered: true,
    sol: R`
      SELECT a.name AS emp_a, b.name AS emp_b, a.dept_id, a.salary
      FROM employees a
      JOIN employees b
        ON b.dept_id = a.dept_id
       AND b.salary = a.salary
       AND a.emp_id < b.emp_id
      ORDER BY a.dept_id;`,
    why: `<p>Two aliases of the same table. <code>a.emp_id &lt; b.emp_id</code> removes self-pairs (Ben with Ben) and mirrored duplicates (Ben–Chen and Chen–Ben). Result: Ben Carter and Chen Li in department 2, Hiro Tanaka and Isla Murphy in department 3. Liam has no department, and <code>NULL = NULL</code> is not TRUE, so he could never pair with anyone.</p>` },
  fu: { q: `<p>“How would you emulate FULL OUTER JOIN in MySQL?”</p>`, a: `<p><code>SELECT … FROM a LEFT JOIN b ON … UNION ALL SELECT … FROM a RIGHT JOIN b ON … WHERE a.key IS NULL</code>. The second half adds only the right-side rows that had no match, so nothing is duplicated. Using UNION (not ALL) without the filter also works but costs a sort and removes legitimate duplicate rows.</p>` },
  sum: ['RIGHT = mirror of LEFT; usually rewrite as LEFT.', 'FULL OUTER = all rows from both sides; good for reconciliation.', 'Self join = same table, two aliases.', 'CROSS JOIN = every combination.', 'SQLite ≥ 3.39 supports RIGHT/FULL; MySQL lacks FULL.']
},
{
  id: 'sql-case', day: 3, subj: 'sql', p: 'P0', min: 20, tags: ['sql-case'], title: 'CASE expressions and conditional aggregation',
  what: `<p><code>CASE WHEN condition THEN value … ELSE value END</code> returns a value per row, like an if/else expression. Inside an aggregate it gives <b>conditional aggregation</b>: <code>SUM(CASE WHEN status = 'SHIPPED' THEN amount ELSE 0 END)</code>, which pivots rows into columns.</p>`,
  why: `<p>Bucketing values, cleaning labels and building one-row summaries with several counts are daily reporting tasks and common interview questions.</p>`,
  where: `<p>Classifying shipments as small/medium/large, counting shipped vs cancelled per customer in one query, mapping codes to readable labels.</p>`,
  inside: `<p>Searched CASE checks conditions top to bottom and returns the first match; if none match and there is no ELSE, the result is NULL. Because aggregates skip NULLs, <code>COUNT(CASE WHEN … THEN 1 END)</code> counts only matching rows. The filter <code>SUM(x) FILTER (WHERE cond)</code> exists in PostgreSQL and SQLite but not in MySQL, Oracle or SQL Server, so CASE is the portable form.</p>`,
  java: `<p>CASE is the SQL version of a Java <code>switch</code> expression or chained ternary. Conditional aggregation is like one loop that increments several counters depending on each row’s status.</p>`,
  ex: { sql: R`
    SELECT c.name,
           COUNT(o.order_id) AS orders,
           SUM(CASE WHEN o.status = 'SHIPPED'   THEN o.amount ELSE 0 END) AS shipped,
           SUM(CASE WHEN o.status = 'PENDING'   THEN o.amount ELSE 0 END) AS pending,
           COUNT(CASE WHEN o.status = 'CANCELLED' THEN 1 END)             AS cancelled_orders,
           CASE WHEN COUNT(o.order_id) = 0 THEN 'never ordered'
                WHEN SUM(o.amount) >= 2000 THEN 'key account'
                ELSE 'regular' END                                       AS segment
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.customer_id
    GROUP BY c.customer_id, c.name
    ORDER BY c.customer_id;`, db: 'hr', note: 'One query, one row per customer, several conditional totals.' },
  steps: OL(['LEFT JOIN gives customer-order rows (Dhanvantari padded with NULLs).', 'For each row, each CASE produces amount or 0 depending on status.', 'SUM adds those per customer; COUNT(CASE … THEN 1 END) counts only cancelled rows.', 'The segment CASE runs on aggregated values, after grouping.']),
  mistakes: ['Forgetting <code>END</code>.', 'Leaving out ELSE in SUM(CASE …) and getting NULL for customers with no matching rows; use <code>ELSE 0</code>.', 'Ordering CASE branches wrongly: put the most specific condition first.', 'Mixing types in branches (text in one, number in another).'],
  iq: { q: `<p>“Count shipped and cancelled orders per customer in a single query.”</p>`, a: `<p>Group by customer and use conditional aggregation: <code>SUM(CASE WHEN status='SHIPPED' THEN 1 ELSE 0 END) AS shipped, SUM(CASE WHEN status='CANCELLED' THEN 1 ELSE 0 END) AS cancelled</code>. It scans the table once instead of running separate queries or self joins.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>Classify every employee’s salary into <b>band</b>: <code>'A'</code> for 130000 and above, <code>'B'</code> for 100000–129999, <code>'C'</code> otherwise. Return <b>band</b> and <b>staff</b> (count), ordered by band.</p>`, ordered: true,
    sol: R`
      SELECT CASE WHEN salary >= 130000 THEN 'A'
                  WHEN salary >= 100000 THEN 'B'
                  ELSE 'C' END AS band,
             COUNT(*) AS staff
      FROM employees
      GROUP BY band
      ORDER BY band;`,
    why: `<p>Branch order makes the second condition implicitly “below 130000”. Grouping by the alias works in SQLite, MySQL and PostgreSQL; in Oracle and SQL Server repeat the CASE in GROUP BY or wrap it in a subquery.</p>` },
  fu: { q: `<p>“What is the difference between simple CASE and searched CASE?”</p>`, a: `<p>Simple CASE compares one expression with values: <code>CASE status WHEN 'SHIPPED' THEN 1 WHEN 'PENDING' THEN 2 END</code>. Searched CASE evaluates full conditions: <code>CASE WHEN amount &gt; 1000 THEN … END</code>. Simple CASE cannot test NULL with <code>WHEN NULL</code> because that uses equality.</p>` },
  sum: ['CASE WHEN … THEN … ELSE … END; first match wins.', 'No ELSE → NULL.', 'Conditional aggregation pivots rows into columns.', 'COUNT(CASE … THEN 1 END) counts matches.', 'CASE is the portable alternative to FILTER.']
},
{
  id: 'sql-subqueries', day: 3, subj: 'sql', p: 'P0', min: 30, tags: ['sql-subqueries'], title: 'Subqueries, correlated subqueries, EXISTS and NOT EXISTS',
  what: `<p>A <b>subquery</b> is a query inside another query: as a value (scalar subquery), as a list (<code>IN (SELECT …)</code>), or as a table (<code>FROM (SELECT …) t</code>). A <b>correlated</b> subquery refers to a column of the outer query, so it is logically re-evaluated per outer row. <code>EXISTS</code> is true if the subquery returns at least one row.</p>`,
  why: `<p>“Above department average”, “second highest salary”, “customers with no orders” and “products never shipped” all use subqueries. EXISTS/NOT EXISTS avoids the NOT IN + NULL trap.</p>`,
  where: `<p>Validation queries (“shipments whose product is not in the master table”), comparisons with group averages, existence checks before inserting.</p>`,
  inside: `<p>Logically, a correlated subquery runs once per outer row; optimisers often rewrite it as a join or semi-join, so it is not automatically slow. EXISTS stops at the first matching row and ignores what is selected, which is why <code>SELECT 1</code> is conventional. A scalar subquery must return at most one row; more rows is an error in most databases (SQLite silently uses the first row, another reason to be careful).</p>`,
  java: `<p>A correlated subquery is like a nested loop: for each employee, compute the average of their department. EXISTS is <code>orders.stream().anyMatch(o -&gt; o.customerId == c.id)</code>.</p>`,
  ex: { sql: R`
    -- Correlated: employees paid above their own department's average
    SELECT e.name, e.dept_id, e.salary,
           (SELECT ROUND(AVG(x.salary)) FROM employees x WHERE x.dept_id = e.dept_id) AS dept_avg
    FROM employees e
    WHERE e.salary > (SELECT AVG(x.salary) FROM employees x WHERE x.dept_id = e.dept_id)
    ORDER BY e.dept_id, e.salary DESC;`, db: 'hr', note: 'The inner query uses <code>e.dept_id</code> from the outer row: that is the correlation.' },
  steps: OL(['Outer row Asha (dept 2): inner computes AVG of dept 2 = 121250; 150000 &gt; 121250 → keep.', 'Ben (dept 2): 120000 &gt; 121250? No.', 'Elena (dept 1): dept 1 average = (130000+135000+88000)/3 ≈ 117667 → keep. Farhan too.', 'Hiro and Isla (dept 3): average 97333 → both kept; Jai is not.', 'Liam (dept NULL): <code>x.dept_id = NULL</code> is UNKNOWN, so the inner AVG is NULL and the comparison is UNKNOWN → dropped.']),
  visual: SQLRUN('hr', R`
    -- EXISTS / NOT EXISTS
    SELECT c.name,
           EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'SHIPPED')   AS has_shipped,
           EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'CANCELLED') AS has_cancelled
    FROM customers c
    ORDER BY c.customer_id;`, { title: 'EXISTS returns 1 or 0 per customer' }) + SQLRUN('hr', R`
    -- The NOT IN trap: managers list contains NULL (Asha has no manager)
    SELECT 'NOT IN' AS method, COUNT(*) AS non_managers FROM employees
    WHERE emp_id NOT IN (SELECT manager_id FROM employees)
    UNION ALL
    SELECT 'NOT EXISTS', COUNT(*) FROM employees e
    WHERE NOT EXISTS (SELECT 1 FROM employees x WHERE x.manager_id = e.emp_id);`, { title: 'NOT IN vs NOT EXISTS when the subquery has a NULL' }),
  mistakes: ['<code>NOT IN</code> on a column that can be NULL.', 'A scalar subquery that can return several rows.', 'Writing a correlated subquery when a join or window function is clearer.', 'Forgetting to correlate (missing <code>WHERE x.dept_id = e.dept_id</code>), which compares with the company average instead.'],
  iq: { q: `<p>“When do you use EXISTS instead of IN?”</p>`, a: `<p>Both work for “has a match”. EXISTS is safer for the negative form because <code>NOT IN</code> returns nothing if the subquery contains a NULL, while <code>NOT EXISTS</code> behaves as expected. EXISTS also expresses intent clearly for correlated checks, and it stops at the first match. Modern optimisers often produce the same plan for IN and EXISTS, so correctness is the main reason to choose.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>List the <b>names</b> of customers who have a <b>SHIPPED</b> order but have <b>never</b> had a <b>CANCELLED</b> order. Order by name.</p>`, ordered: true,
    sol: R`
      SELECT c.name
      FROM customers c
      WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'SHIPPED')
        AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'CANCELLED')
      ORDER BY c.name;`,
    why: `<p>Two independent existence checks. CareFirst has both shipped and cancelled orders, so it is excluded. Apollo and BlueCross remain. Writing this with joins would need care to avoid duplicates.</p>` },
  fu: { q: `<p>“Rewrite ‘employees above their department average’ without a correlated subquery.”</p>`, a: `<p>Use a window function: <code>WITH t AS (SELECT e.*, AVG(salary) OVER (PARTITION BY dept_id) AS dept_avg FROM employees e) SELECT * FROM t WHERE salary &gt; dept_avg</code>. Or join to a grouped subquery of averages per department.</p>` },
  sum: ['Scalar, list (IN) and table subqueries.', 'Correlated = references the outer row.', 'EXISTS stops at the first match; use SELECT 1.', 'NOT IN + NULL → no rows; prefer NOT EXISTS.', 'Window functions often replace correlated subqueries.']
},
{
  id: 'sql-cte', day: 3, subj: 'sql', p: 'P0', min: 20, tags: ['sql-cte'], title: 'Common Table Expressions (WITH)',
  what: `<p>A CTE names a subquery at the top of a statement: <code>WITH shipped AS (SELECT …) SELECT … FROM shipped</code>. You can define several CTEs separated by commas, and later ones can use earlier ones. A <b>recursive</b> CTE references itself to generate sequences or walk hierarchies.</p>`,
  why: `<p>CTEs let you write complex queries as readable steps, which is exactly how you should think aloud in an interview. They are the standard way to filter on window functions.</p>`,
  where: `<p>Multi-step reports, deduplication with ROW_NUMBER, generating a calendar of dates to find missing days, management hierarchies.</p>`,
  inside: `<p>A CTE exists only for the one statement. Databases may inline it like a subquery or materialise it once (PostgreSQL 12+ inlines by default unless <code>MATERIALIZED</code> is given). A recursive CTE has an anchor query and a recursive query joined by UNION ALL; the engine repeats the recursive part using the previous iteration’s rows until it produces none. Always include a stopping condition.</p>`,
  java: `<p>A CTE is like assigning an intermediate stream result to a well-named local variable before the next step, instead of one giant chained expression.</p>`,
  ex: { sql: R`
    WITH shipped AS (
      SELECT customer_id, SUM(amount) AS shipped_total
      FROM orders
      WHERE status = 'SHIPPED'
      GROUP BY customer_id
    ),
    contacts AS (
      SELECT customer_id, COUNT(*) AS contact_count
      FROM customer_contacts
      GROUP BY customer_id
    )
    SELECT c.name,
           COALESCE(s.shipped_total, 0) AS shipped_total,
           COALESCE(k.contact_count, 0) AS contacts
    FROM customers c
    LEFT JOIN shipped  s ON s.customer_id = c.customer_id
    LEFT JOIN contacts k ON k.customer_id = c.customer_id
    ORDER BY c.customer_id;`, db: 'hr', note: 'Pre-aggregating each child table in its own CTE avoids the fan-out double counting you saw on Day 2.' },
  steps: OL(['CTE <code>shipped</code>: one row per customer with shipped totals.', 'CTE <code>contacts</code>: one row per customer with contact counts.', 'Main query: customers LEFT JOIN both; each join is one-to-one now, so no multiplication.', 'COALESCE turns missing totals into 0.']),
  visual: SQLRUN('hr', R`
    -- Recursive CTE (stretch): generate the dates of the first week of March 2026
    WITH RECURSIVE days(d) AS (
      SELECT '2026-03-01'
      UNION ALL
      SELECT date(d, '+1 day') FROM days WHERE d < '2026-03-07'
    )
    SELECT d FROM days;`, { title: 'Recursive CTE: a calendar generator (P2)' }),
  mistakes: ['Forgetting the comma between CTEs, or putting <code>WITH</code> twice.', 'Expecting a CTE to persist after the statement (it does not; that is a view or temp table).', 'Recursive CTE without a stop condition (infinite loop).', 'Using a CTE where a simple WHERE would do.'],
  iq: { q: `<p>“CTE or subquery: which do you prefer and why?”</p>`, a: `<p>They are usually equivalent in result and often in performance. I prefer CTEs for multi-step logic because each step has a name, can be tested on its own, and can be referenced more than once. For a one-line filter, an inline subquery is fine.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>Using CTEs, return each <b>dept_name</b> with its <b>payroll</b> (sum of salaries) and <b>share_pct</b> = payroll as a percentage of total payroll of all employees with a department, rounded to 1 decimal. Order by payroll descending.</p>`, ordered: true,
    sol: R`
      WITH dept_pay AS (
        SELECT d.dept_name, SUM(e.salary) AS payroll
        FROM employees e
        JOIN departments d ON d.dept_id = e.dept_id
        GROUP BY d.dept_name
      ),
      total AS (
        SELECT SUM(payroll) AS all_pay FROM dept_pay
      )
      SELECT p.dept_name, p.payroll, ROUND(100.0 * p.payroll / t.all_pay, 1) AS share_pct
      FROM dept_pay p CROSS JOIN total t
      ORDER BY p.payroll DESC;`,
    why: `<p><code>100.0 *</code> forces decimal division; integer division would truncate to 0 in SQLite and SQL Server. The one-row <code>total</code> CTE is cross joined to every department row. A window function <code>SUM(payroll) OVER ()</code> would also work.</p>` },
  fu: { q: `<p>“How would you find all employees under Asha, at any depth?”</p>`, a: `<p>A recursive CTE: anchor <code>SELECT emp_id FROM employees WHERE emp_id = 1</code>, recursive part <code>SELECT e.emp_id FROM employees e JOIN tree t ON e.manager_id = t.emp_id</code>, combined with UNION ALL, then select from the CTE excluding Asha. Add a depth column to limit levels.</p>` },
  sum: ['WITH name AS (…) — readable named steps.', 'Several CTEs separated by commas.', 'Pre-aggregate in CTEs to avoid fan-out.', 'Recursive CTE = anchor UNION ALL recursive step + stop condition.', 'CTEs live for one statement only.']
},
{
  id: 'sql-dates', day: 3, subj: 'sql', p: 'P1', min: 15, tags: ['sql-dates'], title: 'Date handling across databases',
  what: `<p>SQLite has no DATE type; dates are stored as ISO-8601 text (<code>'2026-03-15'</code>), Julian day numbers or Unix time, and handled with <code>date()</code>, <code>strftime()</code> and <code>julianday()</code>. Other databases have real DATE/TIMESTAMP types with their own functions.</p>`,
  why: `<p>Month-over-month reports, “last 30 days” filters and consecutive-day problems all need date arithmetic, and the syntax is the most dialect-specific part of SQL.</p>`,
  where: `<p>Monthly shipment volumes, ageing of pending orders, finding gaps in daily logs.</p>`,
  inside: `<p>ISO text compares and sorts correctly as strings because the most significant part comes first. <code>strftime('%Y-%m', d)</code> extracts the month; <code>date(d, '+1 day')</code> adds a day; <code>julianday(b) - julianday(a)</code> gives the difference in days as a real number. Comparing an ISO date column with a timestamp string can surprise you: <code>'2026-03-15 10:00' &gt; '2026-03-15'</code> is TRUE, so use half-open ranges.</p>`,
  java: `<p>Like <code>java.time.LocalDate</code>: <code>plusDays(1)</code>, <code>ChronoUnit.DAYS.between(a, b)</code>, <code>YearMonth.from(d)</code>. In Python: <code>datetime.date</code>, <code>timedelta</code>, <code>strptime</code>/<code>strftime</code>.</p>`,
  ex: { sql: R`
    SELECT order_id, order_date,
           strftime('%Y-%m', order_date)                 AS month,
           date(order_date, '+30 days')                  AS due_date,
           CAST(julianday('2026-04-01') - julianday(order_date) AS INTEGER) AS age_days,
           strftime('%w', order_date)                    AS weekday_0_sun
    FROM orders
    WHERE order_date >= '2026-03-01' AND order_date < '2026-04-01'
    ORDER BY order_date, order_id;`, db: 'hr' },
  steps: TABLE(['Task', 'SQLite', 'PostgreSQL', 'MySQL', 'Oracle', 'SQL Server'], [['Month bucket', "strftime('%Y-%m', d)", "date_trunc('month', d)", "DATE_FORMAT(d, '%Y-%m')", "TRUNC(d, 'MM')", 'DATETRUNC(month, d) (2022+) or FORMAT(d, \'yyyy-MM\')'], ['Add 1 day', "date(d, '+1 day')", "d + INTERVAL '1 day'", 'DATE_ADD(d, INTERVAL 1 DAY)', 'd + 1', 'DATEADD(day, 1, d)'], ['Days between', 'julianday(b) - julianday(a)', 'b - a', 'DATEDIFF(b, a)', 'b - a', 'DATEDIFF(day, a, b)'], ['Today', "date('now')", 'CURRENT_DATE', 'CURDATE()', 'SYSDATE / TRUNC(SYSDATE)', 'CAST(GETDATE() AS date)']]),
  mistakes: ['Storing dates as <code>DD/MM/YYYY</code> text, which does not sort.', 'Wrapping the column in a function in WHERE, preventing index use.', 'Using BETWEEN with timestamps and missing the last day’s times.', 'Forgetting time zones when data comes from different regions.'],
  iq: { q: `<p>“How do you get orders from the last 7 days?”</p>`, a: `<p>A half-open range on the raw column: SQLite <code>WHERE order_date &gt;= date('now', '-7 days')</code>; PostgreSQL <code>WHERE order_date &gt;= CURRENT_DATE - INTERVAL '7 days'</code>. I would confirm whether “last 7 days” includes today and which time zone applies.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>For each <b>month</b> (YYYY-MM) of 2026, show the number of orders (<b>orders</b>) and the total amount of <b>non-cancelled</b> orders (<b>amount</b>). Order by month.</p>`, ordered: true,
    sol: R`
      SELECT strftime('%Y-%m', order_date) AS month,
             COUNT(*) AS orders,
             SUM(CASE WHEN status <> 'CANCELLED' THEN amount ELSE 0 END) AS amount
      FROM orders
      WHERE order_date >= '2026-01-01' AND order_date < '2027-01-01'
      GROUP BY month
      ORDER BY month;`,
    why: `<p>The count includes every order; the amount excludes cancelled ones with conditional aggregation. Grouping by the alias works in SQLite; repeat the expression in stricter databases.</p>` },
  fu: { q: `<p>“Why might a month with no orders be missing from your report, and how do you fix it?”</p>`, a: `<p>GROUP BY only produces groups that have rows. Generate the months first (a calendar table or recursive CTE) and LEFT JOIN the orders to it, using COALESCE for zeros. SQL problem 12 practises this with days.</p>` },
  sum: ['SQLite: ISO text + date/strftime/julianday.', 'ISO dates sort correctly as text.', 'Half-open ranges: ≥ start and &lt; next start.', 'Date syntax is the most dialect-specific part of SQL.', 'Missing periods need a calendar + LEFT JOIN.']
},
{
  id: 'sql-union', day: 3, subj: 'sql', p: 'P1', min: 10, tags: ['sql-union'], title: 'UNION and UNION ALL',
  what: `<p><code>UNION</code> stacks the results of two queries and removes duplicate rows. <code>UNION ALL</code> stacks them and keeps everything. Both need the same number of columns with compatible types; column names come from the first query.</p>`,
  why: `<p>“What is the difference between UNION and UNION ALL?” is a classic quick question, and stacking data from two sources is common in reconciliation.</p>`,
  where: `<p>Combining shipments from two regional systems, building a list of all contact emails from several tables, emulating FULL OUTER JOIN in MySQL.</p>`,
  inside: `<p>UNION must compare rows to remove duplicates, usually by sorting or hashing the whole combined result, so it is slower. UNION ALL just appends. ORDER BY applies to the whole combined result and goes at the end. Related operators: <code>INTERSECT</code> (rows in both) and <code>EXCEPT</code> (rows in the first but not the second; Oracle calls it <code>MINUS</code>).</p>`,
  java: `<p>UNION ALL is <code>list1.addAll(list2)</code>; UNION is adding both into a <code>LinkedHashSet</code>.</p>`,
  ex: { sql: R`
    SELECT city FROM customers WHERE customer_id <= 3
    UNION ALL
    SELECT location FROM departments
    ORDER BY 1;`, db: 'hr', note: 'Change UNION ALL to UNION and compare the row counts (Indianapolis appears twice in departments).' },
  steps: OL(['First query: Hyderabad, Chennai, Bengaluru.', 'Second query: Indianapolis, Bengaluru, Kinsale, Indianapolis, Hyderabad.', 'UNION ALL: all 8 rows. UNION: 5 distinct cities.', 'ORDER BY 1 sorts the combined result by the first column.']),
  mistakes: ['Using UNION “just in case”, paying for a sort and dropping legitimate duplicate rows.', 'Different column counts or incompatible types.', 'Putting ORDER BY inside the first query.', 'Assuming column names from the second query.'],
  iq: { q: `<p>“UNION vs UNION ALL?”</p>`, a: `<p>UNION removes duplicate rows across the combined result, which needs a sort or hash step; UNION ALL keeps all rows and is faster. I use UNION ALL by default when the sources cannot overlap or duplicates are meaningful, and UNION only when I explicitly need distinct rows.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>Return one list of <b>people</b> (column <b>person</b>) with a <b>kind</b> column: employee names with kind <code>'employee'</code> and customer names with kind <code>'customer'</code>. Order by kind, then person.</p>`, ordered: true,
    sol: R`
      SELECT name AS person, 'employee' AS kind FROM employees
      UNION ALL
      SELECT name, 'customer' FROM customers
      ORDER BY kind, person;`,
    why: `<p>Column names come from the first query. UNION ALL is correct because an employee and a customer are different records even if names matched.</p>` },
  fu: { q: `<p>“How do you find IDs present in system A but not system B?”</p>`, a: `<p><code>SELECT id FROM a EXCEPT SELECT id FROM b</code> (MINUS in Oracle), or a NOT EXISTS anti-join, which is more portable and lets you return other columns.</p>` },
  sum: ['UNION = distinct; UNION ALL = keep all.', 'Same column count and compatible types.', 'ORDER BY once, at the end.', 'INTERSECT / EXCEPT (MINUS).', 'Default to UNION ALL unless you need distinct.']
},
{
  id: 'sql-windows', day: 3, subj: 'sql', p: 'P0', min: 35, tags: ['sql-windows'], title: 'Window functions: ROW_NUMBER, RANK, DENSE_RANK, PARTITION BY',
  what: `<p>A window function computes a value for each row using a set of related rows (the window), <b>without collapsing rows</b> like GROUP BY. Syntax: <code>FUNCTION() OVER (PARTITION BY … ORDER BY …)</code>. Ranking functions: <code>ROW_NUMBER</code> (1,2,3,4 always unique), <code>RANK</code> (ties share, gaps after: 1,2,2,4), <code>DENSE_RANK</code> (ties share, no gaps: 1,2,2,3).</p>`,
  why: `<p>Top N per group, nth highest salary, latest record per customer and deduplication are all window-function questions. Interview reports for TCS data roles mention window-function tasks.</p>`,
  where: `<p>Keeping the latest version of each shipment, ranking products per site, removing duplicate uploads, comparing each month with the previous one.</p>`,
  inside: `<p>Windows are computed after WHERE, GROUP BY and HAVING, and before ORDER BY of the outer query. <code>PARTITION BY</code> restarts the calculation for each group; without it the whole result is one partition. <code>ORDER BY</code> inside OVER defines ranking order (and, for aggregates, a running frame). You cannot use a window function in WHERE; compute it in a CTE or subquery and filter outside. SQLite has supported window functions since 3.25.0 (2018); MySQL since 8.0.</p>`,
  java: `<p>Imagine grouping a list by department, sorting each group by salary, and writing the position back onto each element while keeping every element. That is <code>ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC)</code>.</p>`,
  ex: { sql: R`
    SELECT d.dept_name, e.name, e.salary,
           ROW_NUMBER() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC, e.name) AS row_num,
           RANK()       OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC)         AS rnk,
           DENSE_RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC)         AS dense_rnk
    FROM employees e
    JOIN departments d ON d.dept_id = e.dept_id
    ORDER BY d.dept_name, row_num;`, db: 'hr', note: 'Look at Data Engineering (Ben and Chen tie at 120000) and Manufacturing (Hiro and Isla tie at 110000).' },
  steps: `<p>Use the stage viewer below: partitions → ROW_NUMBER → RANK → DENSE_RANK → filtering top 2 in a CTE.</p>`,
  visual: WIDGET('stages', 'windows') + TABLE(['Salaries (desc)', 'ROW_NUMBER', 'RANK', 'DENSE_RANK'], [['150000', '1', '1', '1'], ['120000', '2', '2', '2'], ['120000', '3', '2', '2'], ['95000', '4', '4', '3']]),
  mistakes: ['Filtering a window function in WHERE.', 'Using ROW_NUMBER when ties must be kept (top earners with equal pay).', 'Using RANK for “nth highest distinct” (gaps skip numbers); use DENSE_RANK.', 'ROW_NUMBER without a tie-breaker, giving different results on each run.', 'Forgetting PARTITION BY and ranking across the whole company.'],
  iq: { q: `<p>“Explain ROW_NUMBER, RANK and DENSE_RANK with salaries 150, 120, 120, 95.”</p>`, a: `<p>ROW_NUMBER: 1, 2, 3, 4, always unique, ties broken arbitrarily unless ordered further. RANK: 1, 2, 2, 4, ties share a rank and the next one is skipped. DENSE_RANK: 1, 2, 2, 3, ties share and nothing is skipped. For “second highest distinct salary” I use DENSE_RANK = 2; for “exactly one row per group” I use ROW_NUMBER with a tie-breaker.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>Return the <b>single most recent order</b> for each customer who has orders: <b>customer_id</b>, <b>order_id</b>, <b>order_date</b>, <b>amount</b>. If two orders share the latest date, take the higher order_id. Order by customer_id.</p>`, ordered: true,
    sol: R`
      WITH ranked AS (
        SELECT o.*,
               ROW_NUMBER() OVER (PARTITION BY customer_id
                                  ORDER BY order_date DESC, order_id DESC) AS rn
        FROM orders o
      )
      SELECT customer_id, order_id, order_date, amount
      FROM ranked
      WHERE rn = 1
      ORDER BY customer_id;`,
    why: `<p>CareFirst has two orders on 2026-03-15 (105 and 109); the tie-breaker <code>order_id DESC</code> picks 109 deterministically. ROW_NUMBER guarantees one row per customer.</p>` },
  fu: { q: `<p>“How would you do ‘latest per customer’ without window functions?”</p>`, a: `<p>Join to a grouped subquery: <code>JOIN (SELECT customer_id, MAX(order_date) AS d FROM orders GROUP BY customer_id) m ON …</code>. But ties on the max date return two rows, so you need a second step on order_id. Window functions handle it in one pass.</p>` },
  sum: ['FUNC() OVER (PARTITION BY … ORDER BY …) keeps all rows.', 'ROW_NUMBER unique; RANK gaps; DENSE_RANK no gaps.', 'Filter in an outer query or CTE.', 'Add a tie-breaker to ROW_NUMBER.', 'Windows run after GROUP BY/HAVING.']
},
{
  id: 'sql-lead-lag', day: 3, subj: 'sql', p: 'P0', min: 25, tags: ['sql-windows'], title: 'LEAD, LAG and running totals',
  what: `<p><code>LAG(col, n, default)</code> reads a value from n rows earlier in the window; <code>LEAD</code> reads from later rows. Aggregates become running calculations with <code>OVER (ORDER BY …)</code>: <code>SUM(amount) OVER (ORDER BY order_date)</code> is a running total. A <b>frame</b> like <code>ROWS BETWEEN 2 PRECEDING AND CURRENT ROW</code> gives moving windows.</p>`,
  why: `<p>Month-over-month change, running totals and consecutive-record checks are standard reporting questions.</p>`,
  where: `<p>Comparing this month’s shipments with last month’s, cumulative quantity shipped to date, time since the previous reading of a sensor.</p>`,
  inside: `<p>With <code>ORDER BY</code> inside OVER, the default frame is <code>RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code>. RANGE treats rows with the same ORDER BY value as peers and includes them together, so two orders on the same date get the same running total. Use <code>ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code> or a unique tie-breaker if you want strictly row-by-row totals. LAG on the first row returns NULL unless you give a default.</p>`,
  java: `<p>LAG is like keeping a <code>previous</code> variable while iterating a sorted list. A running total is the accumulator in <code>for (x : list) { total += x; out.add(total); }</code>.</p>`,
  ex: { sql: R`
    WITH monthly AS (
      SELECT strftime('%Y-%m', order_date) AS month, SUM(amount) AS shipped
      FROM orders
      WHERE status = 'SHIPPED'
      GROUP BY month
    )
    SELECT month, shipped,
           LAG(shipped) OVER (ORDER BY month)                    AS prev_month,
           shipped - LAG(shipped) OVER (ORDER BY month)          AS change,
           ROUND(100.0 * (shipped - LAG(shipped) OVER (ORDER BY month))
                 / LAG(shipped) OVER (ORDER BY month), 1)        AS change_pct,
           SUM(shipped) OVER (ORDER BY month)                    AS running_total
    FROM monthly
    ORDER BY month;`, db: 'hr', note: 'January has no previous month, so LAG returns NULL and so do the change columns.' },
  steps: OL(['CTE: shipped revenue per month: Jan 1200, Feb 2800, Mar 1650.', 'LAG(shipped) looks one row back in month order: NULL, 1200, 2800.', 'change = 2800 − 1200 = 1600 for Feb; 1650 − 2800 = −1150 for Mar.', 'Running total: 1200, 4000, 5650.']),
  visual: SQLRUN('hr', R`
    -- RANGE (default) vs ROWS: orders 105 and 109 share a date
    SELECT order_id, order_date, amount,
           SUM(amount) OVER (ORDER BY order_date)                                         AS range_total,
           SUM(amount) OVER (ORDER BY order_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS rows_total
    FROM orders
    ORDER BY order_date, order_id;`, { title: 'Running totals: the frame matters when dates tie' }),
  mistakes: ['Forgetting ORDER BY inside OVER for LAG/LEAD.', 'Dividing by a LAG value that is NULL or 0.', 'Not knowing that the default frame groups ties.', 'Integer division when computing percentages.', 'Comparing with the previous row when months are missing (LAG uses the previous row, not the previous calendar month).'],
  iq: { q: `<p>“Calculate month-over-month growth.”</p>`, a: `<p>Aggregate to one row per month in a CTE, then <code>LAG(total) OVER (ORDER BY month)</code> gives the previous month; growth = (total − prev) / prev × 100 with decimal arithmetic and a guard for NULL or zero. I would point out that if a month is missing, LAG compares with an older month, so a calendar join may be needed.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>For each order of <b>customer 1</b> (by date), show <b>order_id</b>, <b>order_date</b>, <b>amount</b>, and <b>days_since_prev</b>: whole days since that customer’s previous order (NULL for the first). Order by order_date.</p>`, ordered: true,
    sol: R`
      SELECT order_id, order_date, amount,
             CAST(julianday(order_date) - julianday(LAG(order_date) OVER (ORDER BY order_date)) AS INTEGER) AS days_since_prev
      FROM orders
      WHERE customer_id = 1
      ORDER BY order_date;`,
    why: `<p>The WHERE limits the rows to customer 1 before the window is computed. For all customers you would add <code>PARTITION BY customer_id</code>. CAST of NULL stays NULL for the first order.</p>` },
  fu: { q: `<p>“How would you compute a 3-month moving average?”</p>`, a: `<p><code>AVG(total) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)</code>. The first two months average fewer values; filter them out or report them with a flag if a full window is required.</p>` },
  sum: ['LAG/LEAD read earlier/later rows.', 'SUM() OVER (ORDER BY …) = running total.', 'Default frame RANGE groups ties; ROWS does not.', 'First row of LAG is NULL unless defaulted.', 'Use decimal arithmetic for percentages.']
},
{
  id: 'sql-keys', day: 3, subj: 'sql', p: 'P1', min: 20, tags: ['sql-keys'], title: 'Keys, constraints and indexes',
  what: `<p>A <b>primary key</b> uniquely identifies each row (unique and not null). A <b>foreign key</b> references a primary key in another table. Other constraints: <code>UNIQUE</code>, <code>NOT NULL</code>, <code>CHECK</code>, <code>DEFAULT</code>. An <b>index</b> is a separate sorted structure (usually a B-tree) that speeds up lookups and sorting at the cost of extra storage and slower writes.</p>`,
  why: `<p>Constraints are the database’s defence against bad data, and in the mini-project the primary key is what makes reruns safe. “Why is this query slow?” usually leads to indexes.</p>`,
  where: `<p><code>shipment_id</code> as primary key to prevent duplicate loads, <code>CHECK (quantity &gt; 0)</code>, a foreign key to the product master, an index on <code>(customer_id, order_date)</code> for “latest order per customer”.</p>`,
  inside: `<p>Most databases create an index automatically for PRIMARY KEY and UNIQUE constraints. A composite index on <code>(a, b)</code> helps filters on <code>a</code>, or on <code>a</code> and <code>b</code>, but not on <code>b</code> alone (left-prefix rule). SQLite enforces foreign keys only after <code>PRAGMA foreign_keys = ON</code> in each connection, a common surprise. <code>EXPLAIN QUERY PLAN</code> (SQLite) / <code>EXPLAIN</code> (others) shows whether an index is used.</p>`,
  java: `<p>A primary key is like the key of a <code>HashMap</code>; an index is like keeping a <code>TreeMap</code> from a column value to row IDs so you do not scan every row. JPA annotations such as <code>@Id</code>, <code>@Column(nullable=false)</code> and <code>@Table(indexes=…)</code> map to these constraints.</p>`,
  ex: { sql: R`
    CREATE TABLE shipments (
      shipment_id TEXT PRIMARY KEY,
      product_id  INTEGER NOT NULL REFERENCES products(product_id),
      quantity    INTEGER NOT NULL CHECK (quantity > 0),
      ship_date   TEXT NOT NULL
    );
    CREATE INDEX idx_orders_customer_date ON orders (customer_id, order_date);
    EXPLAIN QUERY PLAN
    SELECT order_id FROM orders WHERE customer_id = 3 ORDER BY order_date DESC;`, db: 'hr', note: 'The plan should say <code>SEARCH orders USING COVERING INDEX idx_orders_customer_date</code>: “covering” because the index alone holds everything the query needs (order_id is the rowid). Delete the CREATE INDEX line and run again: it becomes a SCAN plus a temporary B-tree for the sort.' },
  steps: OL(['PRIMARY KEY on shipment_id rejects a second row with the same ID.', 'NOT NULL and CHECK reject missing or non-positive quantities at the database level.', 'The composite index sorts by customer, then date, so “orders of customer 3 by date” reads a small sorted slice.', 'EXPLAIN QUERY PLAN confirms the index is used.']),
  visual: SQLRUN('hr', R`
    CREATE TABLE demo (id INTEGER PRIMARY KEY, qty INTEGER CHECK (qty > 0));
    INSERT INTO demo VALUES (1, 5);
    INSERT INTO demo VALUES (2, -3);   -- violates CHECK: run and read the error
    SELECT * FROM demo;`, { title: 'Constraints reject bad data (expect an error)', expectError: true }),
  mistakes: ['Relying only on application validation and having no constraints.', 'Indexing every column (slows inserts, wastes space).', 'Expecting an index on <code>(a, b)</code> to help <code>WHERE b = ?</code>.', 'Forgetting <code>PRAGMA foreign_keys = ON</code> in SQLite.', 'Using a natural key that can change (like an email) as the primary key.'],
  iq: { q: `<p>“What is an index and what does it cost?”</p>`, a: `<p>An index is an extra data structure, typically a B-tree, that keeps column values sorted with pointers to rows, so lookups, range filters, joins and ORDER BY can avoid scanning the whole table. Costs: extra storage, and every INSERT, UPDATE or DELETE must also update the index. So I index columns used in frequent filters and joins, check the plan with EXPLAIN, and avoid indexing everything.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>Show which tables and indexes exist in the course database: query <code>sqlite_master</code> for <b>type</b> and <b>name</b> of every table and index, ordered by type, then name.</p>`, ordered: true,
    sol: R`
      SELECT type, name
      FROM sqlite_master
      WHERE type IN ('table', 'index')
      ORDER BY type, name;`,
    why: `<p>The automatic indexes named <code>sqlite_autoindex_…</code> come from UNIQUE constraints (departments.dept_name). INTEGER PRIMARY KEY columns are the table’s rowid, so they need no separate index. Other databases expose this through <code>information_schema</code> or catalog views.</p>` },
  fu: { q: `<p>“Clustered versus non-clustered index?”</p>`, a: `<p>A clustered index determines the physical order of the table’s rows (one per table, e.g. the primary key in SQL Server and MySQL InnoDB). A non-clustered index is a separate structure pointing to rows. SQLite tables are stored in rowid order, which behaves like a clustered index on the rowid.</p>` },
  sum: ['PK = unique + not null; FK = reference.', 'UNIQUE, NOT NULL, CHECK guard data quality.', 'Indexes speed reads, slow writes.', 'Composite index left-prefix rule.', 'SQLite: PRAGMA foreign_keys = ON.']
},
{
  id: 'sql-transactions', day: 3, subj: 'sql', p: 'P1', min: 20, tags: ['sql-transactions'], title: 'Transactions and ACID',
  what: `<p>A transaction groups statements so they succeed or fail together: <code>BEGIN; … COMMIT;</code> or <code>ROLLBACK;</code>. <b>ACID</b>: <b>A</b>tomicity (all or nothing), <b>C</b>onsistency (constraints hold before and after), <b>I</b>solation (concurrent transactions do not see each other’s partial work), <b>D</b>urability (committed data survives crashes).</p>`,
  why: `<p>Loading a file must never leave half the rows behind. Interviewers ask about ACID and how your code handles failures mid-load.</p>`,
  where: `<p>The mini-project inserts all valid rows of a file in one transaction; a failure rolls everything back and the run is marked FAILED.</p>`,
  inside: `<p>Databases use a write-ahead log or rollback journal so they can undo uncommitted changes and redo committed ones after a crash. Isolation levels (READ UNCOMMITTED, READ COMMITTED, REPEATABLE READ, SERIALIZABLE) trade consistency for concurrency; anomalies include dirty reads, non-repeatable reads and phantoms. SQLite serialises writers with database locks. <code>SAVEPOINT</code> allows partial rollback inside a transaction.</p>`,
  java: JP(R`
    conn.setAutoCommit(false);
    try {
        insertRows(conn, rows);
        conn.commit();
    } catch (SQLException e) {
        conn.rollback();
        throw e;
    }`, R`
    try:
        with conn:                 # commit on success
            insert_rows(conn, rows)
    except sqlite3.Error:
        # rollback already happened
        raise`),
  ex: { sql: R`
    CREATE TABLE stock (product TEXT PRIMARY KEY, qty INTEGER NOT NULL CHECK (qty >= 0));
    INSERT INTO stock VALUES ('pen', 10), ('vial', 2);
    BEGIN;
    UPDATE stock SET qty = qty + 5 WHERE product = 'pen';
    UPDATE stock SET qty = qty - 5 WHERE product = 'vial';   -- violates CHECK (2 - 5 < 0)
    COMMIT;`, db: 'hr', expectError: true, note: 'Run it: the second UPDATE fails. In an application you would then ROLLBACK, undoing the pen change too. Try the next box to see it.' },
  steps: OL(['BEGIN starts the transaction.', 'The pen update succeeds inside the transaction (not yet visible to others).', 'The vial update violates the CHECK constraint and errors.', 'The application catches the error and issues ROLLBACK: pen goes back to 10.', 'Without a transaction, pen would stay at 15: a half-applied transfer.']),
  visual: SQLRUN('hr', R`
    CREATE TABLE stock (product TEXT PRIMARY KEY, qty INTEGER NOT NULL CHECK (qty >= 0));
    INSERT INTO stock VALUES ('pen', 10), ('vial', 2);
    BEGIN;
    UPDATE stock SET qty = qty + 5 WHERE product = 'pen';
    SELECT 'inside transaction' AS moment, product, qty FROM stock;
    ROLLBACK;
    SELECT 'after rollback' AS moment, product, qty FROM stock;`, { title: 'ROLLBACK undoes everything since BEGIN (two result sets)' }),
  mistakes: ['Committing after every row in a batch load (slow, and partial loads on failure).', 'Catching the exception and forgetting to roll back.', 'Long transactions that hold locks while waiting for user input or network calls.', 'Assuming every database defaults to the same isolation level.'],
  iq: { q: `<p>“Explain ACID with an example from your project.”</p>`, a: `<p>In my practice shipment loader: Atomicity, all valid rows of a file are inserted in one transaction, so a crash at row 4 leaves zero rows, not three. Consistency, the CHECK and primary-key constraints still hold after the transaction. Isolation, a report running at the same time does not see half-loaded data. Durability, once commit returns, the rows survive a power loss.</p>` },
  task: { kind: 'sql', db: 'hr', q: `<p>Write a transaction that moves <b>employee 12 (Liam)</b> into <b>department 5</b> and raises his salary by <b>10%</b>, then commit, then return his <b>name, dept_id, salary</b>.</p>`, ordered: true,
    sol: R`
      BEGIN;
      UPDATE employees SET dept_id = 5 WHERE emp_id = 12;
      UPDATE employees SET salary = CAST(salary * 1.10 AS INTEGER) WHERE emp_id = 12;
      COMMIT;
      SELECT name, dept_id, salary FROM employees WHERE emp_id = 12;`,
    why: `<p>Both updates belong to one business change, so they are committed together. The cast keeps salary an integer (66000). The checker compares the final SELECT, which is the last result set.</p>` },
  fu: { q: `<p>“What is a dirty read?”</p>`, a: `<p>Reading data written by another transaction that has not committed yet. If that transaction rolls back, you used data that never officially existed. READ COMMITTED and higher isolation levels prevent it; READ UNCOMMITTED allows it.</p>` },
  sum: ['BEGIN … COMMIT / ROLLBACK.', 'ACID: atomic, consistent, isolated, durable.', 'One transaction per batch, not per row.', 'Always roll back on error.', 'Isolation levels trade safety for concurrency.']
},
{
  id: 'sql-optimize', day: 3, subj: 'sql', p: 'P1', min: 15, tags: ['sql-optimization'], title: 'Basic query optimisation',
  what: `<p>Optimisation at interview depth means: read the execution plan, filter early, select only needed columns, make filters index-friendly (“sargable”), avoid row-by-row work in the application, and know when DISTINCT, ORDER BY and UNION add expensive sorting.</p>`,
  why: `<p>“The report is slow, what do you check?” is common for any data role. A structured answer matters more than tuning tricks.</p>`,
  where: `<p>Monthly reports on growing shipment tables, dashboards hitting the database, Python loops issuing one query per row (the N+1 problem).</p>`,
  inside: `<p>The optimiser estimates costs from statistics and chooses join order, join method and index use. A function on an indexed column (<code>WHERE UPPER(name) = 'X'</code>), a leading wildcard (<code>LIKE '%pen'</code>) or an implicit type conversion usually prevents index use. <code>SELECT *</code> reads unneeded columns and prevents covering indexes. Sorting large results is expensive; LIMIT with an index that matches ORDER BY avoids a full sort.</p>`,
  java: `<p>The N+1 problem in JPA/Hibernate (one query for the list, then one per row for its children) is the same issue as calling the database inside a Python loop. Fix it with a join or a batched <code>IN</code> query.</p>`,
  ex: { sql: R`
    EXPLAIN QUERY PLAN
    SELECT e.name, d.dept_name
    FROM employees e
    JOIN departments d ON d.dept_id = e.dept_id
    WHERE e.salary > 100000;`, db: 'hr', note: 'SQLite shows a SCAN of one table and a SEARCH of the other using its primary key. On a big table you would consider an index on <code>employees(salary)</code>.' },
  steps: OL(['Reproduce and measure: how slow, how many rows, which query.', 'Read the plan: full scans of large tables? missing join indexes? big sorts?', 'Check the filter: is it sargable? are types matching?', 'Reduce work: select fewer columns, aggregate in SQL instead of Python, avoid N+1.', 'Add or adjust an index, re-measure, and check write impact.']),
  mistakes: ['Guessing instead of reading the plan.', 'Adding indexes without measuring.', 'Applying functions to indexed columns in WHERE.', 'Fetching a million rows to Python to count them.', 'Using DISTINCT to hide a join bug.'],
  iq: { q: `<p>“A query that used to take 2 seconds now takes 2 minutes. How do you investigate?”</p>`, a: `<p>Check what changed: data volume, a new filter, a dropped index, outdated statistics. Get the execution plan and compare with the old one if available. Look for full scans on big tables, a different join order, or a large sort. Fix the cause: add or restore an index, rewrite a non-sargable predicate, update statistics, or pre-aggregate. Then measure again.</p>` },
  task: { kind: 'text', q: `<p>This report runs once per customer from Python: <code>for c in customers: cur.execute("SELECT SUM(amount) FROM orders WHERE customer_id = ?", (c,))</code>. Explain the problem and give the better query.</p>`,
    model: `<p><b>Model answer:</b> It is the N+1 pattern: one round trip per customer, so 10,000 customers means 10,000 queries. Replace it with one set-based query: <code>SELECT customer_id, SUM(amount) FROM orders GROUP BY customer_id</code>, or a LEFT JOIN from customers if customers with no orders must appear with 0. An index on <code>orders(customer_id)</code> helps either way.</p>` },
  fu: { q: `<p>“What does sargable mean?”</p>`, a: `<p>“Search ARGument ABLE”: a predicate written so the database can use an index to find rows, typically <code>column op constant</code>, for example <code>order_date &gt;= '2026-03-01'</code> rather than <code>strftime('%m', order_date) = '03'</code>.</p>` },
  sum: ['Measure, then read the plan.', 'Sargable filters on raw columns.', 'Select only needed columns.', 'Set-based SQL beats per-row queries (N+1).', 'Index for frequent filters and joins; check write cost.']
},
{
  id: 'py-dbapi', day: 3, subj: 'py', p: 'P0', min: 30, tags: ['py-dbapi'], title: 'Python database access (DB-API) compared with JDBC',
  what: `<p>Python database drivers follow the DB-API 2.0 standard (PEP 249): <code>connect()</code> gives a <b>connection</b>, <code>conn.cursor()</code> gives a <b>cursor</b>, <code>cursor.execute(sql, params)</code> runs a statement, <code>fetchone/fetchall/fetchmany</code> read results, <code>conn.commit()</code> and <code>conn.rollback()</code> control transactions. <code>sqlite3</code> is in the standard library; PostgreSQL uses <code>psycopg</code>, Oracle <code>oracledb</code>, MySQL <code>mysql-connector</code>/<code>PyMySQL</code>, SQL Server <code>pyodbc</code>.</p>`,
  why: `<p>The project combines Python and SQL. You already know JDBC, so this lesson maps every JDBC habit to its Python equivalent, especially parameterized queries.</p>`,
  where: `<p>The mini-project loader, Lambda functions writing to RDS, scripts that run report queries and export CSV.</p>`,
  inside: `<p><b>Parameterized queries</b> send the SQL text and the values separately, so values can never change the SQL structure; this prevents SQL injection, like JDBC <code>PreparedStatement</code>. The placeholder style depends on the driver: <code>?</code> for sqlite3, <code>%s</code> for psycopg and PyMySQL, <code>:name</code> for oracledb. sqlite3 by default opens a transaction implicitly before INSERT/UPDATE/DELETE; nothing is saved until <code>commit()</code>. The Python docs state that using the connection as a context manager (<code>with conn:</code>) commits on success and rolls back on an exception, but <b>does not close</b> the connection; close it yourself.</p>`,
  java: JP(R`
    try (Connection conn = DriverManager.getConnection(url);
         PreparedStatement ps = conn.prepareStatement(
             "SELECT id, qty FROM shipments WHERE qty > ?")) {
        ps.setInt(1, 100);
        try (ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                System.out.println(rs.getString("id") + " " + rs.getInt("qty"));
            }
        }
    }`, R`
    import sqlite3
    conn = sqlite3.connect("helix.db")
    try:
        cur = conn.execute(
            "SELECT id, qty FROM shipments WHERE qty > ?", (100,))
        for shipment_id, qty in cur:          # rows are tuples
            print(shipment_id, qty)
    finally:
        conn.close()`) + TABLE(['JDBC', 'Python DB-API (sqlite3)'], [['DriverManager.getConnection', 'sqlite3.connect(path)'], ['PreparedStatement + setInt(1, v)', 'execute(sql, (v,)) — params as a tuple'], ['executeBatch', 'executemany(sql, list_of_tuples)'], ['ResultSet.next() / getInt', 'iterate cursor, or fetchone / fetchall; rows are tuples'], ['setAutoCommit(false) + commit()', 'implicit transaction + conn.commit(), or with conn:'], ['SQLException', 'sqlite3.Error, sqlite3.IntegrityError, OperationalError'], ['rs.wasNull()', 'NULL arrives as None']]),
  ex: { code: R`
    import sqlite3

    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE shipments (id TEXT PRIMARY KEY, qty INTEGER NOT NULL CHECK (qty > 0))")

    rows = [("SHP-1", 1200), ("SHP-2", 300)]
    with conn:
        conn.executemany("INSERT INTO shipments VALUES (?, ?)", rows)

    user_input = "SHP-1' OR '1'='1"
    cur = conn.execute("SELECT id, qty FROM shipments WHERE id = ?", (user_input,))
    print("injection attempt:", cur.fetchall())

    cur = conn.execute("SELECT id, qty FROM shipments WHERE qty > ? ORDER BY id", (100,))
    print(cur.fetchall())

    try:
        with conn:
            conn.execute("INSERT INTO shipments VALUES (?, ?)", ("SHP-3", 50))
            conn.execute("INSERT INTO shipments VALUES (?, ?)", ("SHP-1", 10))
    except sqlite3.IntegrityError as e:
        print("rolled back:", e)
    print(conn.execute("SELECT COUNT(*) FROM shipments").fetchone()[0])
    conn.close()`, out: R`
    injection attempt: []
    [('SHP-1', 1200), ('SHP-2', 300)]
    rolled back: UNIQUE constraint failed: shipments.id
    2`, trace: false, note: 'The malicious input is treated as a plain value, so no row matches. SHP-3 was inserted inside the failed block and was rolled back with it.' },
  steps: OL(['<code>connect(":memory:")</code> creates a temporary database.', '<code>with conn:</code> + <code>executemany</code> inserts both rows and commits.', 'The injection string is bound as a value: it is compared literally with <code>id</code>, so nothing matches.', 'In the second <code>with</code> block, SHP-3 inserts, then SHP-1 violates the primary key.', 'The context manager rolls back the whole block: SHP-3 is gone too. Count stays 2.']),
  visual: CALL('bad', `<p><b>Never build SQL with string formatting:</b></p>` + PY`
    # DANGEROUS: user input becomes part of the SQL text
    cur.execute(f"SELECT * FROM shipments WHERE id = '{user_input}'")
    # input  SHP-1' OR '1'='1  turns the WHERE into a condition that is always true` + `<p>Placeholders cannot be used for table or column names. If those must vary, choose from an allow-list in code.</p>`),
  mistakes: ['f-strings or <code>%</code> formatting to put values into SQL.', 'Passing a single parameter as <code>(100)</code> instead of <code>(100,)</code>.', 'Forgetting <code>commit()</code>, so inserts vanish when the script ends.', 'Assuming <code>with conn:</code> closes the connection.', 'Using <code>?</code> placeholders with psycopg (it expects <code>%s</code>).'],
  iq: { q: `<p>“How do you prevent SQL injection in Python?”</p>`, a: `<p>Always use parameterized queries: pass values separately, <code>cur.execute("… WHERE id = ?", (shipment_id,))</code> for sqlite3 or <code>%s</code> for psycopg. The driver sends values as data, never as SQL. For dynamic identifiers like a sort column, validate against an allow-list. Least-privilege database users limit the damage if something slips through.</p>` },
  task: { q: `<p>Write <code>load_and_report(rows)</code>. <code>rows</code> is a list of <code>[product, qty]</code>. Create an in-memory SQLite table, insert rows with <code>executemany</code> and placeholders, then return the result of <code>SELECT product, SUM(qty) … GROUP BY product ORDER BY product</code> as a list of lists.</p>`, fn: 'load_and_report', starter: 'import sqlite3\n\ndef load_and_report(rows):\n    conn = sqlite3.connect(":memory:")\n    try:\n        pass  # create table, insert, query\n    finally:\n        conn.close()\n',
    tests: [T([[['pen', 5], ['vial', 2], ['pen', 7]]], [['pen', 12], ['vial', 2]]), T([[]], []), T([[["O'Brien pen", 1]]], [["O'Brien pen", 1]])],
    sol: R`
      import sqlite3

      def load_and_report(rows):
          conn = sqlite3.connect(":memory:")
          try:
              conn.execute("CREATE TABLE items (product TEXT NOT NULL, qty INTEGER NOT NULL)")
              with conn:
                  conn.executemany("INSERT INTO items (product, qty) VALUES (?, ?)", rows)
              cur = conn.execute("SELECT product, SUM(qty) FROM items GROUP BY product ORDER BY product")
              return [list(r) for r in cur.fetchall()]
          finally:
              conn.close()`,
    why: `<p>The third test contains an apostrophe. String formatting would break the SQL; placeholders handle it. <code>finally</code> closes the connection even if something fails; <code>with conn:</code> handles commit or rollback.</p>` },
  fu: { q: `<p>“What changes if this runs on AWS RDS PostgreSQL from a Lambda?”</p>`, a: `<p>Use <code>psycopg</code> with <code>%s</code> placeholders; get the host from configuration and the password from Secrets Manager (or IAM database authentication), not from code; open the connection outside the handler so warm invocations reuse it; keep the transaction per file; and set timeouts. The SQL and the transaction logic stay the same.</p>` },
  sum: ['connect → cursor/execute → fetch → commit/rollback → close.', 'Placeholders: ? (sqlite3), %s (psycopg), :name (oracledb).', 'Params are a tuple: (value,).', '<code>with conn:</code> commits/rolls back but does not close.', 'Never format values into SQL strings.']
}
);
