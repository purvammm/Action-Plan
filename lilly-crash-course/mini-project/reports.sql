-- REPORT: Total quantity shipped per product
SELECT p.product_name,
       COUNT(*)        AS shipments,
       SUM(s.quantity) AS total_quantity
FROM shipments s
JOIN products p ON p.product_id = s.product_id
GROUP BY p.product_name
ORDER BY total_quantity DESC, p.product_name;

-- REPORT: Monthly quantity per location
SELECT strftime('%Y-%m', s.shipment_date) AS month,
       s.location,
       SUM(s.quantity) AS total_quantity
FROM shipments s
GROUP BY month, s.location
ORDER BY month, s.location;

-- REPORT: Products with no shipments at all
SELECT p.product_name
FROM products p
LEFT JOIN shipments s ON s.product_id = p.product_id
WHERE s.shipment_id IS NULL
ORDER BY p.product_name;

-- REPORT: Top product per location (ties kept)
WITH per_location AS (
    SELECT s.location, p.product_name, SUM(s.quantity) AS qty
    FROM shipments s
    JOIN products p ON p.product_id = s.product_id
    GROUP BY s.location, p.product_name
),
ranked AS (
    SELECT location, product_name, qty,
           DENSE_RANK() OVER (PARTITION BY location ORDER BY qty DESC) AS rnk
    FROM per_location
)
SELECT location, product_name, qty
FROM ranked
WHERE rnk = 1
ORDER BY location, product_name;

-- REPORT: Rejection reasons in the latest run
SELECT substr(reason, 1, instr(reason, ':') - 1) AS reason_code,
       COUNT(*) AS rows_rejected
FROM rejected_records
WHERE run_id = (SELECT MAX(run_id) FROM load_runs WHERE status = 'SUCCESS')
GROUP BY reason_code
ORDER BY rows_rejected DESC, reason_code;

-- REPORT: Load run history
SELECT run_id, rows_read, inserted, already_loaded, rejected, status
FROM load_runs
ORDER BY run_id;
