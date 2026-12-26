/* Lesson 7.7: access-pattern-first and single-table design (listing access patterns before tables,
   composite sort keys, overloaded GSIs, adjacency lists, sparse indexes, and when single-table design is
   the wrong choice), using the KiranaLoop kl-orders design from contract section 15. Task m07b. */
COURSE.addLessons('m07', [{
  id: 'm07-l7',
  num: '7.7',
  title: 'Access-pattern-first and single-table design',
  minutes: 60,
  label: 'Core',
  prereqs: ['m07-l6'],
  exam: ['3.3', '4.3'],
  simple: `In a relational database you model the data first and write the queries later; in DynamoDB you first write down every question the application will ask, and how often, and then choose keys so that each question is one GetItem or one Query. Storing several kinds of item in one table lets one Query fetch related items together, because they share a partition key. Single-table design is a tool for known, high-volume questions, not a rule: for reporting or requirements that still change every week, a relational database or separate tables is often the better choice.`,
  analogy: {
    text: `A kirana owner keeps a khata, a ledger with one page per regular customer. Each page starts with the customer's details, then lists purchases by date, then the dues. "What did Mrs Kulkarni buy this month?" takes one page, not three registers cross-checked by hand. A tab sticking out of the edge marks every page with dues above ₹2,000, so the Sunday collection round needs no search. The page layout was chosen for the questions the owner is asked every day.`,
    limit: `A paper khata can be rewritten when the questions change; in DynamoDB a new question either fits the keys you already have, needs a new index, or means rewriting every affected item, so changing your mind costs far more than in a ledger or in SQL.`
  },
  how: [
    `### Questions first
For Oracle you would normalise: a table per entity, foreign keys between them, and indexes added later for whatever queries appear. The optimiser joins at run time, so a new question usually needs only new SQL. DynamoDB has no joins and no optimiser. It answers efficiently only the questions its keys were built for, so the design starts from the questions, as the Developer Guide puts it: do not design the schema until you know what it must answer.`,
    { type: 'code', lang: 'sql', caption: 'The same data as you would model it in Oracle', illustrative: 'Oracle Database is not part of the build sandbox; the relational model is shown only for comparison', code: `CREATE TABLE stores (store_id VARCHAR2(12) PRIMARY KEY, store_name VARCHAR2(100), city VARCHAR2(40));
CREATE TABLE orders (order_id VARCHAR2(16) PRIMARY KEY, store_id VARCHAR2(12) NOT NULL REFERENCES stores,
                     order_date DATE NOT NULL, status VARCHAR2(20), total_inr NUMBER(10,2));
CREATE INDEX orders_store_date ON orders (store_id, order_date);
CREATE TABLE stock (store_id VARCHAR2(12) REFERENCES stores, product_id VARCHAR2(20),
                    qty NUMBER, reorder_level NUMBER, PRIMARY KEY (store_id, product_id));

-- Any question, decided later: a store page with its December orders, newest first
SELECT s.store_name, o.order_id, o.order_date, o.total_inr
FROM   stores s JOIN orders o ON o.store_id = s.store_id
WHERE  s.store_id = 'ST-PUN-0042' AND o.order_date BETWEEN DATE '2026-12-01' AND DATE '2026-12-23'
ORDER  BY o.order_date DESC;
SELECT product_id, qty FROM stock WHERE store_id = 'ST-PUN-0042' AND qty < reorder_level;` },
    `In DynamoDB each part of that model reappears in the keys. The join becomes an **item collection**: the store's profile, orders and stock share \`PK = STORE#ST-PUN-0042\`, so one Query can read them together. The \`orders_store_date\` index becomes the order sort key \`ORDER#<date>#<orderId>\`. The \`qty < reorder_level\` query, which no key condition can express because it compares two attributes, becomes an index that only low-stock items belong to. The process:`,
    { type: 'steps', items: [
      '**Entities and relationships.** Store 1–N orders, store 1–N stock items, distributor N–M products. Note sizes: about 20,000 stores, millions of orders a year, about 600 products per store.',
      '**Access patterns with numbers.** Every read and write the application makes, with its rate at the festival peak, how fresh it must be, and how many items it returns.',
      '**Table keys for the busiest patterns.** Choose the partition key so related items share it and traffic spreads, and the sort key so the ranges you need are contiguous.',
      '**GSIs for the rest.** Overload generic key attributes so one index serves several patterns; make an index sparse when the pattern needs only a few items.',
      '**Check every pattern** as one GetItem or Query, written out with its key condition and index; no Scans on a request path.',
      '**Estimate** item sizes, read and write units and the hottest key (the modeller below does the arithmetic).'
    ] },
    { type: 'table', caption: 'kl-orders access patterns (the Module 7 lab runs all six as requests with consumed capacity printed)', head: ['#', 'Access pattern', 'Request', 'Key condition', 'Index', 'Consistency'], rows: [
      ['1', 'Store profile', 'GetItem', '`PK = STORE#ST-PUN-0042`, `SK = PROFILE`', 'Table', 'Eventual'],
      ['2', 'Orders for a store by date range, newest first', 'Query, `ScanIndexForward=false`', '`PK = STORE#ST-PUN-0042 AND SK BETWEEN ORDER#2026-12-01 AND ORDER#2026-12-23~`', 'Table', 'Eventual'],
      ['3', 'Order by ID (the store is not known)', 'Query', '`GSI1PK = ORDER#ORD-2026-000187 AND GSI1SK = ORDER`', 'GSI1', 'Eventual (the only option)'],
      ['4', 'Stock list for a store', 'Query', '`PK = STORE#ST-PUN-0042 AND begins_with(SK, STOCK#)`', 'Table', 'Eventual'],
      ['5', 'One stock item, before reserving it', 'GetItem', '`PK = STORE#ST-PUN-0042`, `SK = STOCK#PR-ATTA-5KG`', 'Table', 'Strong'],
      ['6', 'Low-stock items for a store', 'Query', '`GSI2PK = LOWSTOCK#ST-PUN-0042 AND begins_with(GSI2SK, STOCK#)`', 'GSI2 (sparse)', 'Eventual']
    ] },
    { type: 'table', caption: 'kl-orders item shapes (one table, keys PK and SK)', head: ['Item', 'PK', 'SK', 'GSI1PK / GSI1SK', 'GSI2PK / GSI2SK', 'Other attributes'], rows: [
      ['Store profile', '`STORE#ST-PUN-0042`', '`PROFILE`', 'none', 'none', 'storeName, ownerName, area, city, plan'],
      ['Order', '`STORE#ST-PUN-0042`', '`ORDER#2026-12-23#ORD-2026-000187`', '`ORDER#ORD-2026-000187` / `ORDER`', 'none', 'orderId, status, totalInr, placedAt, lines'],
      ['Stock item', '`STORE#ST-PUN-0042`', '`STOCK#PR-ATTA-5KG`', 'none', 'only while `qty < reorderLevel`: `LOWSTOCK#ST-PUN-0042` / `STOCK#PR-ATTA-5KG`', 'productName, qty, reorderLevel, unit']
    ] },
    `GSI1 projects \`ALL\`, because pattern 3 shows the whole order. GSI2 projects \`INCLUDE\` with \`productName\`, \`qty\` and \`reorderLevel\`: exactly what a reorder list shows. The writes follow the same table: placing an order is a \`PutItem\` with \`attribute_not_exists(PK)\`; selling stock is an \`UpdateItem\` with \`qty >= :n\` ({{lesson:m07-l5}}).`,
    { type: 'diagram', id: 'm07-l7-d1', title: 'One item collection, two indexes', desc: 'On the left, the kl-orders table holds one item collection with partition key STORE#ST-PUN-0042: the PROFILE item, two orders (ORD-2026-000163 on 22 December and ORD-2026-000187 on 23 December) and three stock items. Each order also carries GSI1PK ORDER#<orderId> with GSI1SK ORDER, so it appears in GSI1, where an order can be found by its ID alone. Of the stock items, atta (34 bags, reorder level 12) is above its reorder level and carries no GSI2 keys, so it is absent from GSI2. Toor dal (3 packets, reorder level 15) and ghee (2 tins, reorder level 6) are below their reorder levels and carry GSI2PK LOWSTOCK#ST-PUN-0042, so they appear in the sparse GSI2. The store profile appears in neither index.', w: 4, h: 4,
      groups: [
        { label: 'kl-orders · PK = STORE#ST-PUN-0042', from: [0, 0], to: [1, 3], kind: 'plain' },
        { label: 'GSI1 · order by ID', from: [2, 0], to: [2, 1], kind: 'boundary' },
        { label: 'GSI2 · low stock only', from: [3, 2], to: [3, 3], kind: 'boundary' }
      ],
      nodes: [
        { id: 'prof', label: 'PROFILE', sub: 'store profile: in no index', icon: 'file', at: [0, 0], tone: 'muted' },
        { id: 'o187', label: 'Order 000187', sub: 'SK ORDER#2026-12-23#ORD-2026-000187', icon: 'file', at: [1, 0] },
        { id: 'o163', label: 'Order 000163', sub: 'SK ORDER#2026-12-22#ORD-2026-000163', icon: 'file', at: [1, 1] },
        { id: 'atta', label: 'Stock PR-ATTA-5KG', sub: 'qty 34, reorder at 12: not low', icon: 'box', at: [0, 2], tone: 'muted' },
        { id: 'ghee', label: 'Stock PR-GHEE-500ML', sub: 'qty 2, reorder at 6: low', icon: 'box', at: [1, 2], tone: 'accent' },
        { id: 'toor', label: 'Stock PR-TOOR-1KG', sub: 'qty 3, reorder at 15: low', icon: 'box', at: [1, 3], tone: 'accent' },
        { id: 'g187', label: 'ORDER#ORD-2026-000187', sub: 'GSI1SK ORDER', icon: 'table', at: [2, 0] },
        { id: 'g163', label: 'ORDER#ORD-2026-000163', sub: 'GSI1SK ORDER', icon: 'table', at: [2, 1] },
        { id: 'lg', label: 'LOWSTOCK#ST-PUN-0042', sub: 'GSI2SK STOCK#PR-GHEE-500ML', icon: 'table', at: [3, 2] },
        { id: 'lt', label: 'LOWSTOCK#ST-PUN-0042', sub: 'GSI2SK STOCK#PR-TOOR-1KG', icon: 'table', at: [3, 3] }
      ],
      edges: [
        { from: 'o187', to: 'g187', style: 'dashed' },
        { from: 'o163', to: 'g163', style: 'dashed' },
        { from: 'ghee', to: 'lg', style: 'dashed' },
        { from: 'toor', to: 'lt', style: 'dashed' }
      ] },
    { type: 'widget', widget: 'ddb-modeller', preset: 'kl-orders', caption: 'The kl-orders design in the modeller: every access pattern runs as a simulated GetItem or Query on sample KiranaLoop items, with read units, write units and the load on the busiest partition at the festival peak.' },
    `### Composite sort keys
A **composite sort key** joins several values, most general first: \`ORDER#2026-12-23#ORD-2026-000187\`. The prefix separates item types inside one collection, the date makes ranges contiguous, and the order ID keeps keys unique. So \`begins_with(SK, ORDER#2026-12)\` is December, \`BETWEEN\` gives any date range, \`begins_with(SK, STOCK#)\` is the stock list, and descending order gives the newest orders first. Hierarchies work the same way (\`CITY#Pune#AREA#Kothrud#STORE#ST-PUN-0042\`). Keep the parts sortable as strings: ISO dates, zero-padded numbers, a fixed separator. For GSIs there is now an alternative, multi-attribute keys ({{lesson:m07-l6}}); the table's own key still needs the composite string.

### Overloaded GSIs
\`GSI1PK\` and \`GSI1SK\` are deliberately generic names. On an order they hold \`ORDER#<orderId>\` and \`ORDER\`; another item type can put something else in the same attributes and get a second access pattern from the same index. **Overloading** keeps the number of indexes, and the write cost of maintaining them, low (20 GSIs per table by default). Items that need no GSI1 pattern leave the attributes out and cost the index nothing.

### Adjacency lists
A many-to-many relationship, such as which distributors supply which products, becomes **edge items**: \`PK = DIST#DS-HYD-0007, SK = PRODUCT#PR-ATTA-5KG\`, holding the edge's own data (price, lead time). A Query on the table lists a distributor's products. Put the same two values the other way round in GSI1 (\`GSI1PK = PRODUCT#PR-ATTA-5KG, GSI1SK = DIST#DS-HYD-0007\`) and a Query on GSI1 lists a product's distributors: an inverted index on an overloaded GSI. This is an {{term:adjacency list}}. Deep graph traversals (friends of friends of friends) are a job for a graph database such as Amazon Neptune.

### Sparse indexes
A GSI contains only items that have its key attributes, which makes a **{{term:sparse index}}** a filter that costs nothing to evaluate. KiranaLoop writes \`GSI2PK\` and \`GSI2SK\` on a stock item only while \`qty < reorderLevel\` and removes them when a delivery restocks it. The application does this with conditional updates that compare two attributes, \`qty < reorderLevel AND attribute_not_exists(GSI2PK)\` to mark and \`qty >= reorderLevel AND attribute_exists(GSI2PK)\` to clear, so a retried request changes nothing twice. GSI2 holds a few hundred items while the table holds millions, so the reorder list is a cheap Query, and stock updates for well-stocked items never touch GSI2.

### When single-table design is the wrong choice
{{term:Single-table design}} pays off when entities are read together, the access patterns are known and the volume is high. It is the wrong tool when:

- **The questions are not known yet**, or change weekly: an early product is often better on RDS or Aurora, where a new question is new SQL.
- **The questions are analytical**: totals by city, ad-hoc filters, joins across stores. DynamoDB has no \`GROUP BY\`; export to S3 or feed an analytics store.
- **Entities need different settings**: backups and point-in-time recovery are all or nothing per table, and so are encryption keys, the table class, stream consumers and global-table replication.
- **Different teams own the entities**, or a GraphQL API or object mapper expects one entity type per table.

KiranaLoop keeps stores, orders and stock in \`kl-orders\` because the order path reads them together at high volume. The reporting feature in the Phase 3 checkpoint is a different question, and it gets a different answer.`
  ],
  examples: [
    {
      title: 'kl-orders: build the design and run every access pattern',
      intro: `Real output from AWS Emulator. The table is created with GSI1 and the sparse GSI2, a dozen items are written in one batch, and each access pattern from the table above runs once with the read units it consumed. Pattern 2b is a bonus that only single-table design allows. This prepares the Module 7 lab, which loads 10,000 items with a Java batch writer and runs the same six patterns.`,
      tabs: [
        { label: 'items.json', lang: 'json', file: 'items.json', code: `{
  "kl-orders": [
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "PROFILE"}, "type": {"S": "STORE"},
      "storeName": {"S": "Sharma Kirana Stores"}, "ownerName": {"S": "Anil Sharma"}, "area": {"S": "Kothrud"}, "city": {"S": "Pune"}, "plan": {"S": "plus"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "ORDER#2026-12-21#ORD-2026-000151"}, "type": {"S": "ORDER"},
      "GSI1PK": {"S": "ORDER#ORD-2026-000151"}, "GSI1SK": {"S": "ORDER"}, "orderId": {"S": "ORD-2026-000151"}, "status": {"S": "DELIVERED"}, "totalInr": {"N": "3120"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "ORDER#2026-12-22#ORD-2026-000163"}, "type": {"S": "ORDER"},
      "GSI1PK": {"S": "ORDER#ORD-2026-000163"}, "GSI1SK": {"S": "ORDER"}, "orderId": {"S": "ORD-2026-000163"}, "status": {"S": "OUT_FOR_DELIVERY"}, "totalInr": {"N": "2275"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "ORDER#2026-12-23#ORD-2026-000187"}, "type": {"S": "ORDER"},
      "GSI1PK": {"S": "ORDER#ORD-2026-000187"}, "GSI1SK": {"S": "ORDER"}, "orderId": {"S": "ORD-2026-000187"}, "status": {"S": "PLACED"}, "totalInr": {"N": "4860"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "STOCK#PR-ATTA-5KG"}, "type": {"S": "STOCK"},
      "productName": {"S": "Whole wheat atta, 5 kg"}, "qty": {"N": "34"}, "reorderLevel": {"N": "12"}, "unit": {"S": "bag"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "STOCK#PR-GHEE-500ML"}, "type": {"S": "STOCK"},
      "productName": {"S": "Ghee, 500 ml"}, "qty": {"N": "2"}, "reorderLevel": {"N": "6"}, "unit": {"S": "tin"},
      "GSI2PK": {"S": "LOWSTOCK#ST-PUN-0042"}, "GSI2SK": {"S": "STOCK#PR-GHEE-500ML"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "STOCK#PR-RICE-10KG"}, "type": {"S": "STOCK"},
      "productName": {"S": "Sona masoori rice, 10 kg"}, "qty": {"N": "40"}, "reorderLevel": {"N": "8"}, "unit": {"S": "bag"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "STOCK#PR-TOOR-1KG"}, "type": {"S": "STOCK"},
      "productName": {"S": "Toor dal, 1 kg"}, "qty": {"N": "3"}, "reorderLevel": {"N": "15"}, "unit": {"S": "packet"},
      "GSI2PK": {"S": "LOWSTOCK#ST-PUN-0042"}, "GSI2SK": {"S": "STOCK#PR-TOOR-1KG"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "STORE#ST-HYD-0015"}, "SK": {"S": "STOCK#PR-ATTA-5KG"}, "type": {"S": "STOCK"},
      "productName": {"S": "Whole wheat atta, 5 kg"}, "qty": {"N": "5"}, "reorderLevel": {"N": "12"}, "unit": {"S": "bag"},
      "GSI2PK": {"S": "LOWSTOCK#ST-HYD-0015"}, "GSI2SK": {"S": "STOCK#PR-ATTA-5KG"} } } }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# The table and both indexes: GSI1 projects ALL, GSI2 only what a reorder list shows
aws dynamodb create-table --table-name kl-orders --billing-mode PAY_PER_REQUEST \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
    AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
    AttributeName=GSI2PK,AttributeType=S AttributeName=GSI2SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --global-secondary-indexes '[
    {"IndexName":"GSI1","KeySchema":[{"AttributeName":"GSI1PK","KeyType":"HASH"},{"AttributeName":"GSI1SK","KeyType":"RANGE"}],
     "Projection":{"ProjectionType":"ALL"}},
    {"IndexName":"GSI2","KeySchema":[{"AttributeName":"GSI2PK","KeyType":"HASH"},{"AttributeName":"GSI2SK","KeyType":"RANGE"}],
     "Projection":{"ProjectionType":"INCLUDE","NonKeyAttributes":["productName","qty","reorderLevel"]}}]' \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'TableDescription.GlobalSecondaryIndexes[].[IndexName,Projection.ProjectionType]' --output text
aws dynamodb wait table-exists --table-name kl-orders

# Nine items in one request; the write units show which index each one touched
aws dynamodb batch-write-item --request-items file://items.json --return-consumed-capacity INDEXES \\
  --query 'ConsumedCapacity[0].{Total: CapacityUnits, Table: Table.CapacityUnits, GSI1: GlobalSecondaryIndexes.GSI1.CapacityUnits, GSI2: GlobalSecondaryIndexes.GSI2.CapacityUnits}'

# 1. Store profile
aws dynamodb get-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"}}' \\
  --return-consumed-capacity TOTAL --query '[Item.storeName.S, ConsumedCapacity.CapacityUnits]' --output text

# 2. Orders for a store by date range, newest first
aws dynamodb query --table-name kl-orders --no-scan-index-forward \\
  --key-condition-expression 'PK = :pk AND SK BETWEEN :from AND :to' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":from":{"S":"ORDER#2026-12-01"},":to":{"S":"ORDER#2026-12-23~"}}' \\
  --return-consumed-capacity TOTAL --query '{Orders: Items[].[orderId.S, status.S, totalInr.N], ReadUnits: ConsumedCapacity.CapacityUnits}'

# 2b. The store page header and its latest two orders in ONE request: ORDER# sorts immediately before PROFILE
aws dynamodb query --table-name kl-orders --no-scan-index-forward --limit 3 --no-paginate \\
  --key-condition-expression 'PK = :pk AND SK <= :profile' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":profile":{"S":"PROFILE"}}' \\
  --return-consumed-capacity TOTAL --query '{Items: Items[].SK.S, ReadUnits: ConsumedCapacity.CapacityUnits}'

# 3. Order by ID, without knowing the store
aws dynamodb query --table-name kl-orders --index-name GSI1 \\
  --key-condition-expression 'GSI1PK = :id AND GSI1SK = :t' \\
  --expression-attribute-values '{":id":{"S":"ORDER#ORD-2026-000187"},":t":{"S":"ORDER"}}' \\
  --return-consumed-capacity TOTAL --query '{Store: Items[0].PK.S, Status: Items[0].status.S, ReadUnits: ConsumedCapacity.CapacityUnits}'

# 4. Stock list for a store
aws dynamodb query --table-name kl-orders \\
  --key-condition-expression 'PK = :pk AND begins_with(SK, :s)' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":s":{"S":"STOCK#"}}' \\
  --return-consumed-capacity TOTAL --query '{Stock: Items[].[SK.S, qty.N], ReadUnits: ConsumedCapacity.CapacityUnits}'

# 5. One stock item before reserving it: strongly consistent
aws dynamodb get-item --table-name kl-orders --consistent-read \\
  --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}' \\
  --return-consumed-capacity TOTAL --query '[Item.qty.N, ConsumedCapacity.CapacityUnits]' --output text

# 6. Low-stock items for a store: only items carrying GSI2 keys are in the index
aws dynamodb query --table-name kl-orders --index-name GSI2 \\
  --key-condition-expression 'GSI2PK = :p AND begins_with(GSI2SK, :s)' \\
  --expression-attribute-values '{":p":{"S":"LOWSTOCK#ST-PUN-0042"},":s":{"S":"STOCK#"}}' \\
  --return-consumed-capacity TOTAL --query '{LowStock: Items[].[productName.S, qty.N, reorderLevel.N], ReadUnits: ConsumedCapacity.CapacityUnits}'`, run: { id: 'm07-l7-patterns', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `What to notice:

- The batch cost one write unit per item for the table plus one per index entry: the three orders also wrote GSI1, and the three low-stock items also wrote GSI2. The profile and the well-stocked items touched no index.
- Every pattern was **one request** costing half a read unit, except pattern 5, which paid one unit for a strongly consistent read. No Scan anywhere.
- Pattern 2 came back newest first because the date is inside the sort key. Pattern 2b returned the profile and the two latest orders in one Query: \`ORDER#…\` sorts immediately before \`PROFILE\`, so reading backwards from \`PROFILE\` gives the header first, then orders. In a multi-table design that page needs two requests.
- Pattern 6 found only toor dal and ghee, the two items below their reorder level. Atta and rice are not in GSI2 at all, and ST-HYD-0015's low atta sits under its own \`LOWSTOCK#ST-HYD-0015\` key, so stores never see each other's lists.
- The \`type\` attribute on every item is not part of any key. It makes the table readable in the console, exports and stream consumers.`
    },
    {
      title: 'The sparse index at work, and an adjacency list on the overloaded GSI1',
      intro: `Real output from AWS Emulator, continuing in the same table. First a sale pushes atta below its reorder level and a delivery lifts it again, with GSI2 following each change. Then distributor-to-product edges are added as an adjacency list (an extension for teaching; the lab's table does not need it) and queried from both ends.`,
      tabs: [
        { label: 'edges.json', lang: 'json', file: 'edges.json', code: `{
  "kl-orders": [
    { "PutRequest": { "Item": { "PK": {"S": "DIST#DS-HYD-0007"}, "SK": {"S": "PRODUCT#PR-ATTA-5KG"}, "type": {"S": "SUPPLIES"},
      "GSI1PK": {"S": "PRODUCT#PR-ATTA-5KG"}, "GSI1SK": {"S": "DIST#DS-HYD-0007"}, "priceInr": {"N": "248"}, "leadDays": {"N": "1"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "DIST#DS-HYD-0007"}, "SK": {"S": "PRODUCT#PR-TOOR-1KG"}, "type": {"S": "SUPPLIES"},
      "GSI1PK": {"S": "PRODUCT#PR-TOOR-1KG"}, "GSI1SK": {"S": "DIST#DS-HYD-0007"}, "priceInr": {"N": "152"}, "leadDays": {"N": "1"} } } },
    { "PutRequest": { "Item": { "PK": {"S": "DIST#DS-PUN-0003"}, "SK": {"S": "PRODUCT#PR-ATTA-5KG"}, "type": {"S": "SUPPLIES"},
      "GSI1PK": {"S": "PRODUCT#PR-ATTA-5KG"}, "GSI1SK": {"S": "DIST#DS-PUN-0003"}, "priceInr": {"N": "252"}, "leadDays": {"N": "2"} } } }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `ATTA='{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}'
# A sale of 25 bags: atomic, and refused if fewer than 25 are left
aws dynamodb update-item --table-name kl-orders --key "$ATTA" \\
  --update-expression 'SET qty = qty - :n' --condition-expression 'qty >= :n' \\
  --expression-attribute-values '{":n":{"N":"25"}}' --return-values ALL_NEW \\
  --query 'Attributes.[qty.N, reorderLevel.N]' --output text
# The app sees 9 < 12 and marks the item low; the condition makes a repeat harmless
aws dynamodb update-item --table-name kl-orders --key "$ATTA" \\
  --update-expression 'SET GSI2PK = :low, GSI2SK = SK' \\
  --condition-expression 'qty < reorderLevel AND attribute_not_exists(GSI2PK)' \\
  --expression-attribute-values '{":low":{"S":"LOWSTOCK#ST-PUN-0042"}}' --return-consumed-capacity INDEXES \\
  --query 'ConsumedCapacity.[Table.CapacityUnits, GlobalSecondaryIndexes.GSI2.CapacityUnits]' --output text
aws dynamodb query --table-name kl-orders --index-name GSI2 --key-condition-expression 'GSI2PK = :p' \\
  --expression-attribute-values '{":p":{"S":"LOWSTOCK#ST-PUN-0042"}}' --query 'Items[].[GSI2SK.S, qty.N]' --output text

# A delivery of 30 bags, then the app clears the low-stock keys
aws dynamodb update-item --table-name kl-orders --key "$ATTA" \\
  --update-expression 'SET qty = qty + :n' --expression-attribute-values '{":n":{"N":"30"}}' \\
  --return-values UPDATED_NEW --query 'Attributes.qty.N' --output text
aws dynamodb update-item --table-name kl-orders --key "$ATTA" \\
  --update-expression 'REMOVE GSI2PK, GSI2SK' \\
  --condition-expression 'qty >= reorderLevel AND attribute_exists(GSI2PK)' --return-consumed-capacity INDEXES \\
  --query 'ConsumedCapacity.[Table.CapacityUnits, GlobalSecondaryIndexes.GSI2.CapacityUnits]' --output text
aws dynamodb query --table-name kl-orders --index-name GSI2 --key-condition-expression 'GSI2PK = :p' \\
  --expression-attribute-values '{":p":{"S":"LOWSTOCK#ST-PUN-0042"}}' --query 'Items[].[GSI2SK.S, qty.N]' --output text
# The whole index is small: here a Scan of GSI2 is cheap, a Scan of the table is not
aws dynamodb scan --table-name kl-orders --index-name GSI2 --select COUNT --query Count
aws dynamodb scan --table-name kl-orders --select COUNT --query Count

# Adjacency list: one edge item per distributor and product, with the price on the edge
aws dynamodb batch-write-item --request-items file://edges.json --return-consumed-capacity INDEXES \\
  --query 'ConsumedCapacity[0].{Table: Table.CapacityUnits, GSI1: GlobalSecondaryIndexes.GSI1.CapacityUnits}'
# Products of one distributor: a Query on the table
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :d AND begins_with(SK, :p)' \\
  --expression-attribute-values '{":d":{"S":"DIST#DS-HYD-0007"},":p":{"S":"PRODUCT#"}}' \\
  --query 'Items[].[SK.S, priceInr.N]' --output text
# Distributors of one product: the inverted view on GSI1, the index that also finds orders by ID
aws dynamodb query --table-name kl-orders --index-name GSI1 --key-condition-expression 'GSI1PK = :p AND begins_with(GSI1SK, :d)' \\
  --expression-attribute-values '{":p":{"S":"PRODUCT#PR-ATTA-5KG"},":d":{"S":"DIST#"}}' \\
  --query 'Items[].[GSI1SK.S, priceInr.N]' --output text`, run: { id: 'm07-l7-sparse-adjacency', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `What to notice:

- The sale left 9 bags with a reorder level of 12. Marking the item low cost **1 table and 1 GSI2** write unit (a new index entry), and GSI2 then listed atta, ghee and toor dal.
- After the delivery (39 bags) the \`REMOVE\` again cost **1 and 1** (the index entry was deleted), and the list was back to ghee and toor dal. Each update compared two attributes of the same item (\`qty\`, \`reorderLevel\`) inside its condition, so running either update twice changes nothing the second time.
- GSI2 holds 3 entries (the low items of both stores) against 9 items in the table; with millions of stock items that ratio is what keeps the reorder list cheap.
- Each edge cost one table write and one GSI1 write. The adjacency list then answered both directions with Queries: DS-HYD-0007 supplies atta and toor dal, and atta comes from DS-HYD-0007 at ₹248 or DS-PUN-0003 at ₹252. GSI1 now serves two unrelated patterns, orders by ID and distributors by product, because the key values say which is which.`
    }
  ],
  tryIt: [
    { type: 'widget', widget: 'ddb-modeller', preset: 'blank', prompt: `Without looking back at the lesson, rebuild kl-orders in a blank model: add the store, order and stock entities with their key templates, add the indexes you need, and enter at least five of the six access patterns. Run the model. Which pattern needed a Scan in your first attempt, and what did you change so that it became a Query?`, checklist: [
      'Store, order and stock items share the partition key template STORE#{storeId}',
      'The order sort key starts with ORDER# and contains the date before the order ID',
      'Order by ID runs on a GSI keyed on ORDER#{orderId}, not as a Scan',
      'Low stock uses a sparse index whose key exists only while qty is below reorderLevel',
      'No pattern is reported as a Scan, and the hottest partition stays below 1,000 write units a second at the peak',
      'Compared your model with the kl-orders preset and can explain each difference'
    ] },
    { type: 'open', prompt: `Payments arrive in KiranaLoop. Two new access patterns: (a) "all payment attempts for an order", called with only the order ID, and (b) "a store's failed payments in the last seven days", for the support team. Extend the kl-orders design: give the new item's keys, say which index each pattern uses (existing or new), write both key conditions, and say what you would project.`, checklist: [
      'Payment items have a key that is unique per attempt',
      'Pattern (a) is a single Query that uses only the order ID, for example on the overloaded GSI1',
      'Pattern (b) uses a sparse index key that only failed payments carry, with the time in its sort key',
      'Checked whether an existing index projection holds the attributes the support screen needs',
      'No pattern needs a Scan, and no key concentrates writes on one partition'
    ], model: `**Payment item:** \`PK = PAYMENT#PAY-77311\`, \`SK = PAYMENT\`, with \`GSI1PK = ORDER#ORD-2026-000187\` and \`GSI1SK = PAYMENT#2026-12-23T10:15:02#PAY-77311\`. Each payment gets its own partition, which spreads the writes, and both patterns go through indexes. Putting payments in the store's collection would also work, but a \`PAYMENT#\` sort key sorts between \`ORDER#\` and \`PROFILE\` and would break pattern 2b's single read.

**(a)** GSI1 already groups by \`ORDER#<orderId>\`. The order item has \`GSI1SK = ORDER\`, so the payments sit in the same GSI1 item collection: \`GSI1PK = ORDER#ORD-2026-000187 AND begins_with(GSI1SK, PAYMENT#)\` returns the attempts, and dropping the \`begins_with\` returns the order and its payments together in one Query. GSI1 projects \`ALL\`, so nothing else is needed.

**(b)** Only failed attempts get \`GSI3PK = FAILEDPAY#ST-PUN-0042\` and \`GSI3SK = PAYMENT#<time>#<paymentId>\`, so GSI3 is sparse. Key condition: \`GSI3PK = FAILEDPAY#ST-PUN-0042 AND GSI3SK BETWEEN PAYMENT#2026-12-17 AND PAYMENT#2026-12-23~\`. Reusing GSI2 is tempting, but its \`INCLUDE\` projection holds only stock attributes and a projection cannot be changed after creation, so a new index projecting \`INCLUDE\` amount, method and failure reason is cleaner. Writes spread across stores, so no key runs hot.` },
    { type: 'command', prompt: `Write the AWS CLI command for access pattern 6: the low-stock list for store ST-PUN-0042.`, accept: [
      're:^aws dynamodb query(?=.*--table-name kl-orders)(?=.*--index-name gsi2)(?=.*--key-condition-expression)(?=.*gsi2pk ?= ?:)(?=.*lowstock#st-pun-0042).*$'
    ], model: `aws dynamodb query --table-name kl-orders --index-name GSI2 --key-condition-expression 'GSI2PK = :p' --expression-attribute-values '{":p":{"S":"LOWSTOCK#ST-PUN-0042"}}'`, explain: `The low-stock list lives in GSI2, so the command names the index, fixes its partition key \`GSI2PK\` with \`=\`, and passes the value through a placeholder. Adding \`AND begins_with(GSI2SK, :s)\` with \`STOCK#\` is optional while only stock items use GSI2; it keeps the query correct if another item type ever overloads the index.` }
  ],
  mistakes: [
    { mistake: `Designing like Oracle: one DynamoDB table per entity, then "joining" in Java with a GetItem per order (the N+1 problem).`, fix: `Put the items that a screen reads together into one item collection, so one Query fetches them. Make a second table only when the entity really needs different settings or ownership.` },
    { mistake: `Choosing keys before writing down the access patterns, and discovering in production that one feature needs a Scan.`, fix: `Write the access-pattern table first, with rates and consistency, and check every pattern as a GetItem or Query in the modeller. When a new pattern arrives later, add a key prefix or a GSI (backfilled online), never a Scan on a request path.` },
    { mistake: `Putting a store's orders in a list inside the store item, which grows towards 400 KB and turns every new order into a rewrite of the whole item.`, fix: `One item per order in the store's item collection. Each write stays small, and a Query reads exactly the orders it needs.` },
    { mistake: `Giving a GSI a hot key, such as \`GSI1PK = STATUS#PLACED\` for "orders to pack", forgetting that index partitions have the same per-partition limits as the table.`, fix: `Apply the same key rules to indexes: per-store keys like \`LOWSTOCK#<storeId>\`, sparse attributes that exist only while an item needs to be found, or a shard suffix when one list must take high write rates.` },
    { mistake: `Forcing reporting onto the single table (sales per city, top products) with Scans and filters.`, fix: `Keep the table for the order path. Export to S3 or stream changes into a store built for analysis, or keep that feature in a relational database, and say so in the design.` }
  ],
  production: [
    `### The access-pattern table is a design document
Keep the table of patterns, keys and indexes in the repository next to the code (Project P2 publishes it in its README). Review every change to it like code: a new pattern is a new key prefix, a new GSI or a new table, decided on purpose. Put an entity \`type\` attribute on every item for consoles, exports and stream consumers; Lambda event filters can then pass a function only the item types it handles.

### Changes cost differently
Adding a GSI is an online operation with a backfill. Changing the table's own keys is a migration: a new table, a backfill, dual writes or DynamoDB Streams to keep both in step, then a switch-over. Design keys to last, and leave room with generic names such as \`GSI1PK\`.

### Cost
Fetching a store's profile and latest orders with one Query reads one rounded 4 KB block (half a read unit); two separate requests cost twice that, and the gap grows with every extra entity a screen needs. Index cost scales with what it holds: GSI1 copies every order, so each order write is roughly doubled, while the sparse GSI2 is written only when a stock item crosses its reorder level or changes while low. At {{price:ddb.ondemand.wru.million}}, one million extra index writes cost {{cost:ddb.ondemand.wru.million * 1}}.

### Operations and security
One table means one set of IAM permissions, alarms and backups; it also means point-in-time recovery, encryption key and table class are shared by every entity in it. Restrict store-facing roles to their own items with \`dynamodb:LeadingKeys\` ({{lesson:m07-l5}}), and keep data that needs different handling, such as payment card tokens, out of the shared table.`
  ],
  deeper: [
    `### Item collections inside an index
An index has item collections too. In the payments task above, GSI1 groups an order and its payments under \`ORDER#<orderId>\`, a pre-joined view that does not exist in the table, where they live in different places. Designing the index keys to form such collections is as important as designing the table's.

### Version history with sort key prefixes
For an audit trail of an item (for example every change to a store's credit limit), write each revision as \`SK = v1_CREDIT\`, \`v2_CREDIT\`, … and keep a copy of the latest in \`v0_CREDIT\`. The current value is one GetItem on \`v0_\`; the history is a Query on the partition. The Developer Guide describes this pattern under sort key best practices.

### Time series and the "one table" advice
AWS's guidance is to keep as few tables as possible, with an explicit exception for high-volume time series and for data sets with very different access patterns. Delivery GPS points written millions of times a day fit the documented pattern of one table per period: the current table takes the writes, older ones move to the Standard-IA table class or are deleted as a whole.

### Tools
NoSQL Workbench for DynamoDB is a desktop tool from AWS for drawing a model, filling it with sample data and trying queries before you create anything. The modeller in this lesson covers the same ground for kl-orders, offline and with the capacity arithmetic shown.`
  ],
  interview: {
    answer: `I start by listing the access patterns with their rates: store profile, a store's orders by date range, an order by ID, a store's stock, one stock item before payment, and low-stock items. Then I pick keys so each is one request. One table, kl-orders, with PK STORE#storeId keeps a store's profile, orders and stock in one item collection, and the order sort key ORDER#date#orderId makes a date range a Query that can return newest first. GSI1 keyed on ORDER#orderId finds an order without the store, and a sparse GSI2 holds only items below their reorder level. Stock changes are conditional writes, so we never oversell. Reporting goes to an export, not to Scans.`,
    followups: [
      { q: 'When would you not use single-table design?', a: 'When the access patterns are not known yet or keep changing, when the main need is ad-hoc or analytical querying, or when entities need different backups, encryption keys, table classes, streams or owners. Then I use several tables, or a relational database for the parts that need flexible SQL.' },
      { q: 'A new access pattern arrives after launch. What do you do?', a: 'First check whether the existing keys already answer it, for example with a new sort key prefix in the same collection. If not, add a GSI, sparse if the pattern needs only some items, and let DynamoDB backfill it online. Changing the table keys means a new table and a migration, so it is the last resort; a Scan on a request path is never the answer.' }
    ]
  },
  recall: {
    line: 'List access patterns (with rates and consistency) before keys · related items share a PK; the SK prefix separates types · composite SK = TYPE#date#id for ranges · overloaded GSIs reuse GSI1PK/GSI1SK · adjacency list = edge items + inverted GSI · sparse GSI = key only on items to be found · not for unknown, analytical or differently governed data.',
    cards: [
      { front: 'What is the first step of a DynamoDB table design?', back: 'List every access pattern with its rate, latency and consistency needs, then choose keys so each pattern is one GetItem or Query.' },
      { front: 'What makes kl-orders GSI2 sparse, and why does that help?', back: 'Only stock items below their reorder level carry GSI2PK and GSI2SK, so only they are in the index. The reorder list is a small, cheap Query, and updates to well-stocked items never write to GSI2.' },
      { front: 'How do you model a many-to-many relationship in one DynamoDB table?', back: 'An adjacency list: one edge item per pair (PK = DIST#id, SK = PRODUCT#id) and an inverted GSI (GSI1PK = PRODUCT#id, GSI1SK = DIST#id), so both directions are Queries.' },
      { front: 'When is single-table design the wrong choice?', back: 'Unknown or fast-changing access patterns, analytical or ad-hoc queries, entities that need different backups, encryption, table class, streams or ownership, and APIs or mappers built around one entity per table.' }
    ]
  },
  quick: [
    { id: 'm07-l7-q1', type: 'single', stem: 'Order items in kl-orders have `SK = ORDER#<yyyy-mm-dd>#<orderId>`. Which key condition returns all December 2026 orders of store ST-PUN-0042?', options: [
      { text: '`PK = STORE#ST-PUN-0042 AND begins_with(SK, ORDER#2026-12)`', correct: true, why: 'The partition key is fixed with =, and the date prefix inside the composite sort key selects one contiguous range.' },
      { text: '`PK = STORE#ST-PUN-0042 AND begins_with(SK, 2026-12)`', correct: false, why: 'Every order sort key starts with ORDER#, so this prefix matches nothing.' },
      { text: '`begins_with(PK, STORE#) AND SK > ORDER#2026-12`', correct: false, why: 'A key condition must fix the partition key with =; begins_with is allowed only on the sort key.' },
      { text: '`PK = STORE#ST-PUN-0042` with a filter on the order date', correct: false, why: 'It works, but reads the store\'s whole collection (profile, all orders, all stock) and pays for all of it.' }
    ] },
    { id: 'm07-l7-q2', type: 'multi', stem: 'Which two situations are good reasons to keep an entity in its own table instead of the shared single table? (Choose two.)', options: [
      { text: 'It needs a different backup and point-in-time recovery policy from the rest of the data', correct: true, why: 'Backups and point-in-time recovery apply to a whole table, all or nothing.' },
      { text: 'Each tenant\'s data must be encrypted with that tenant\'s own KMS key', correct: true, why: 'A table has one encryption key; per-tenant keys need separate tables or client-side encryption.' },
      { text: 'It is always read together with the store profile on the same screen', correct: false, why: 'That is exactly what an item collection in a single table is good at: one Query.' },
      { text: 'It has a known, high-volume access pattern', correct: false, why: 'Known, high-volume patterns are where single-table design pays off most.' }
    ] },
    { id: 'm07-l7-q3', type: 'order', stem: 'Put the steps of an access-pattern-first DynamoDB design in order.', items: [
      'List the entities and their relationships',
      'List every access pattern with its rate and consistency need',
      'Choose the table\'s partition and sort keys for the busiest patterns',
      'Add GSIs, overloaded or sparse, for the remaining patterns',
      'Write each pattern as one GetItem or Query and check its read units and hottest key'
    ], explain: 'Questions come before keys: entities, then access patterns with numbers, then table keys for the hottest patterns, then indexes for the rest, and finally a check that every pattern is a single request with acceptable cost and no hot partition.' }
  ],
  refs: [
    { title: 'NoSQL design for DynamoDB (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html' },
    { title: 'Single table and multiple table design foundations (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/data-modeling-foundations.html' },
    { title: 'Best practices for managing many-to-many relationships in DynamoDB tables (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-adjacency-graphs.html' }
  ]
}]);
