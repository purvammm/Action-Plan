/* Sample databases. All names and numbers are fictional. */
function T(args, expected) { return { args: args, expected: expected }; }

COURSE.dbs.hr = R`
CREATE TABLE departments (
  dept_id   INTEGER PRIMARY KEY,
  dept_name TEXT NOT NULL UNIQUE,
  location  TEXT NOT NULL
);
INSERT INTO departments VALUES
  (1, 'Quality Assurance',   'Indianapolis'),
  (2, 'Data Engineering',    'Bengaluru'),
  (3, 'Manufacturing',       'Kinsale'),
  (4, 'Regulatory Affairs',  'Indianapolis'),
  (5, 'Clinical Operations', 'Hyderabad');

CREATE TABLE employees (
  emp_id     INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  dept_id    INTEGER REFERENCES departments(dept_id),
  manager_id INTEGER REFERENCES employees(emp_id),
  salary     INTEGER NOT NULL,
  hire_date  TEXT NOT NULL,
  bonus      INTEGER              -- NULL = bonus not decided yet
);
INSERT INTO employees VALUES
  (1,  'Asha Rao',    2,    NULL, 150000, '2018-03-12', 20000),
  (2,  'Ben Carter',  2,    1,    120000, '2019-07-01', 10000),
  (3,  'Chen Li',     2,    1,    120000, '2020-01-15', NULL),
  (4,  'Divya Nair',  2,    2,     95000, '2021-06-30', 5000),
  (5,  'Elena Rossi', 1,    1,    130000, '2017-11-20', 15000),
  (6,  'Farhan Ali',  1,    5,    135000, '2022-02-01', NULL),
  (7,  'Grace Kim',   1,    5,     88000, '2023-05-10', 3000),
  (8,  'Hiro Tanaka', 3,    1,    110000, '2016-09-05', 12000),
  (9,  'Isla Murphy', 3,    8,    110000, '2019-04-18', NULL),
  (10, 'Jai Mehta',   3,    8,     72000, '2024-01-08', 0),
  (11, 'Kavya Iyer',  4,    1,    125000, '2020-10-12', 9000),
  (12, 'Liam Walsh',  NULL, 1,     60000, '2025-02-03', NULL);

CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  city        TEXT NOT NULL,
  signup_date TEXT NOT NULL
);
INSERT INTO customers VALUES
  (1, 'Apollo Clinics',     'Hyderabad', '2025-11-02'),
  (2, 'BlueCross Pharmacy', 'Chennai',   '2025-12-15'),
  (3, 'CareFirst Hospital', 'Bengaluru', '2026-01-03'),
  (4, 'Dhanvantari Meds',   'Pune',      '2026-01-20'),
  (5, 'EverWell Stores',    'Mumbai',    '2026-02-11');

CREATE TABLE orders (
  order_id    INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
  order_date  TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('SHIPPED', 'PENDING', 'CANCELLED'))
);
INSERT INTO orders VALUES
  (101, 1, '2026-01-05', 1200, 'SHIPPED'),
  (102, 1, '2026-02-10',  800, 'SHIPPED'),
  (103, 2, '2026-01-20',  450, 'PENDING'),
  (104, 3, '2026-02-02', 2000, 'SHIPPED'),
  (105, 3, '2026-03-15', 1500, 'CANCELLED'),
  (106, 5, '2026-03-01',  300, 'CANCELLED'),
  (107, 2, '2026-03-22',  950, 'SHIPPED'),
  (108, 1, '2026-03-28',  400, 'PENDING'),
  (109, 3, '2026-03-15',  700, 'SHIPPED');

CREATE TABLE customer_contacts (
  contact_id  INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
  email       TEXT NOT NULL
);
INSERT INTO customer_contacts VALUES
  (1, 1, 'orders@apollo.example'),
  (2, 1, 'pharmacy@apollo.example'),
  (3, 2, 'buy@bluecross.example'),
  (4, 3, 'supply@carefirst.example'),
  (5, 3, 'qa@carefirst.example'),
  (6, 3, 'ops@carefirst.example');
`;

COURSE.dbs.lj = R`
CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name        TEXT NOT NULL
);
INSERT INTO customers VALUES
  (1, 'Apollo Clinics'), (2, 'BlueCross Pharmacy'), (3, 'CareFirst Hospital'), (4, 'Dhanvantari Meds');

CREATE TABLE orders (
  order_id    INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  status      TEXT NOT NULL,
  amount      INTEGER NOT NULL
);
INSERT INTO orders VALUES
  (101, 1, 'SHIPPED', 1200), (102, 1, 'PENDING', 800), (103, 2, 'CANCELLED', 450), (104, 3, 'SHIPPED', 2000);
`;

COURSE.dbs.batches = R`
CREATE TABLE batch_uploads (
  upload_id   INTEGER PRIMARY KEY,
  batch_no    TEXT NOT NULL,
  product     TEXT NOT NULL,
  qty         INTEGER NOT NULL,
  uploaded_at TEXT NOT NULL
);
INSERT INTO batch_uploads VALUES
  (1, 'B-2401', 'Insulin Glargine Pen',       300,  '2026-01-07 09:00'),
  (2, 'B-2402', 'Metformin 500mg Tablets',    1000, '2026-01-07 09:05'),
  (3, 'B-2401', 'Insulin Glargine Pen',       300,  '2026-01-07 09:30'),
  (4, 'B-2403', 'Amoxicillin 500mg Capsules', 1200, '2026-01-08 10:00'),
  (5, 'B-2401', 'Insulin Glargine Pen',       300,  '2026-01-08 11:15'),
  (6, 'B-2404', 'Paracetamol 650mg Tablets',  5000, '2026-01-08 12:00'),
  (7, 'B-2403', 'Amoxicillin 500mg Capsules', 1200, '2026-01-09 08:45'),
  (8, 'B-2405', 'Atorvastatin 20mg Tablets',  800,  '2026-01-09 09:10');
`;

COURSE.dbs.cold = R`
CREATE TABLE cold_chain_readings (
  sensor_id    TEXT NOT NULL,
  reading_date TEXT NOT NULL,
  max_temp_c   REAL NOT NULL,
  PRIMARY KEY (sensor_id, reading_date)
);
INSERT INTO cold_chain_readings VALUES
  ('FRIDGE-A', '2026-02-01', 5.1), ('FRIDGE-A', '2026-02-02', 8.6), ('FRIDGE-A', '2026-02-03', 9.2),
  ('FRIDGE-A', '2026-02-04', 8.9), ('FRIDGE-A', '2026-02-05', 6.0), ('FRIDGE-A', '2026-02-06', 8.4),
  ('FRIDGE-B', '2026-02-01', 8.3), ('FRIDGE-B', '2026-02-02', 8.1), ('FRIDGE-B', '2026-02-04', 8.8),
  ('FRIDGE-B', '2026-02-05', 9.0),
  ('FRIDGE-C', '2026-02-01', 4.2), ('FRIDGE-C', '2026-02-02', 4.5), ('FRIDGE-C', '2026-02-03', 4.1);
`;

COURSE.dbs.dispatch = R`
CREATE TABLE dispatch_log (
  dispatch_date TEXT NOT NULL,
  site          TEXT NOT NULL,
  boxes         INTEGER NOT NULL
);
INSERT INTO dispatch_log VALUES
  ('2026-03-01', 'Bengaluru', 40), ('2026-03-02', 'Bengaluru', 35), ('2026-03-04', 'Bengaluru', 50),
  ('2026-03-05', 'Bengaluru', 42), ('2026-03-07', 'Bengaluru', 38),
  ('2026-03-01', 'Hyderabad', 20), ('2026-03-03', 'Hyderabad', 25);
`;

COURSE.tagLabels = {
  'py-syntax': 'Python syntax & indentation', 'py-types': 'Types & conversion', 'py-truthy': 'Truthiness & operators', 'py-control': 'Loops & range',
  'py-strings': 'Strings', 'py-slicing': 'Slicing', 'py-functions': 'Functions', 'py-lists': 'Lists', 'py-tuples-sets': 'Tuples & sets', 'py-dicts': 'Dictionaries',
  'py-comprehensions': 'Comprehensions', 'py-patterns': 'Problem-solving patterns', 'py-mutability': 'Mutability & aliasing', 'py-defaults': 'Mutable default arguments',
  'py-args': '*args / **kwargs', 'py-scope': 'Scope & closures', 'py-sorting': 'Sorting with key', 'py-collections': 'Counter & defaultdict', 'py-exceptions': 'Exceptions',
  'py-oop': 'Classes & OOP', 'py-modules': 'Modules & venv', 'py-files': 'Files, CSV & JSON', 'py-generators': 'Generators & decorators', 'py-dbapi': 'Python DB-API',
  'sql-basics': 'SELECT / WHERE / DISTINCT', 'sql-order': 'ORDER BY & LIMIT', 'sql-null': 'NULL handling', 'sql-aggregates': 'GROUP BY & HAVING', 'sql-joins': 'Joins',
  'sql-exec': 'Logical execution order', 'sql-case': 'CASE', 'sql-subqueries': 'Subqueries & EXISTS', 'sql-cte': 'CTEs', 'sql-dates': 'Dates', 'sql-union': 'UNION',
  'sql-windows': 'Window functions', 'sql-keys': 'Keys & indexes', 'sql-transactions': 'Transactions & ACID', 'sql-optimization': 'Query optimisation',
  'aws-cloud': 'Cloud basics', 'aws-regions': 'Regions & AZs', 'aws-s3': 'S3', 'aws-iam': 'IAM', 'aws-ec2': 'EC2', 'aws-lambda': 'Lambda', 'aws-rds': 'RDS',
  'aws-vpc': 'VPC', 'aws-cloudwatch': 'CloudWatch', 'aws-scaling': 'Scaling & availability', 'aws-cost': 'Cost', 'aws-shared': 'Shared responsibility', 'aws-pipeline': 'S3 → Lambda → DB pipeline',
  'career': 'Interview communication'
};
