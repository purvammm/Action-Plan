/* The dynamodb reference cheat sheet (A11: "DynamoDB design rules and capacity maths"): design rules,
   read and write unit arithmetic, prices, limits, expression syntax, errors and the CLI commands of
   lessons 7.5 to 7.7. Registered as an extra reference sheet; Module 7 points at db-select. Task m07b. */
COURSE.addCheatsheet({
  id: 'dynamodb',
  module: 'm07',
  title: 'DynamoDB design rules and capacity maths',
  blocks: [
    { type: 'table', caption: 'Design rules', head: ['Rule', 'Why', 'In kl-orders'], rows: [
      ['List every access pattern (rate at peak, consistency, result size) before choosing keys', 'DynamoDB answers efficiently only what its keys were built for: no joins, no optimiser', 'Six patterns, each one GetItem or Query'],
      ['Partition key with many values and even traffic', 'One partition serves at most 3,000 read and 1,000 write units a second, in either capacity mode', '`STORE#<storeId>` (about 20,000 values); never `STATUS#…` or today\'s date'],
      ['Keep what one screen reads in one item collection', 'One Query instead of several requests; fewer rounded 4 KB blocks', 'Profile, orders and stock under `STORE#ST-PUN-0042`'],
      ['Composite sort key, most general part first: `TYPE#date#id`', 'The prefix separates item types, the date makes ranges contiguous, the ID keeps keys unique', '`ORDER#2026-12-23#ORD-2026-000187`'],
      ['Sortable strings: ISO 8601 dates, zero-padded numbers, one separator; `~` closes a range', 'String keys compare UTF-8 bytes from the left', '`BETWEEN ORDER#2026-12-01 AND ORDER#2026-12-23~`'],
      ['One item per child, never a growing list in the parent', '400 KB item limit, and every write is charged for the whole item', 'One item per order'],
      ['Generic, overloaded GSI keys', 'One index serves several patterns: fewer indexes (quota 20) and fewer index writes', 'GSI1: orders by ID and distributors by product'],
      ['Sparse GSI for "only the items that …"', 'An item without the index keys is not in the index', 'GSI2 holds only stock below its reorder level'],
      ['Adjacency list for many-to-many', 'Edge items plus an inverted GSI make both directions Queries', '`DIST#DS-HYD-0007` / `PRODUCT#PR-ATTA-5KG`, inverted in GSI1'],
      ['Project only what the pattern reads', 'Projected attributes are stored again, and each change to them is an index write', 'GSI2 `INCLUDE` productName, qty, reorderLevel'],
      ['Prefer GSIs; use an LSI only for strong reads on another sort key with small collections', 'An LSI exists only from CreateTable and caps every item collection at 10 GB', 'No LSI on kl-orders'],
      ['Conditions protect invariants; versions protect read-change-write', 'There are no locks; each single-item write is atomic', '`attribute_not_exists(PK)`, `qty >= :n`, `version = :seen`'],
      ['No Scans on a request path', 'A Scan reads, and charges, the whole table', 'Reports use exports or streams'],
      ['Separate tables, or RDS, when patterns are unknown or analytical, or entities need different backups, encryption, table class, streams or owners', 'Those settings apply per table, all or nothing', 'Reporting stays off kl-orders']
    ] },
    { type: 'table', caption: 'Read units: 4 KB blocks (on-demand read request units use the same sizes)', head: ['Read', 'How the size is counted', 'Eventually consistent', 'Strongly consistent', 'Transactional'], rows: [
      ['`GetItem`', 'The item, rounded up to 4 KB', '0.5 per 4 KB', '1 per 4 KB', '2 per 4 KB (`TransactGetItems`)'],
      ['`BatchGetItem` (100 items, 16 MB)', 'Each item rounded up to 4 KB, then added', '0.5 per 4 KB', '1 per 4 KB', 'n/a'],
      ['`Query`', 'All items read added up, then rounded up to 4 KB once per page', '0.5 per 4 KB', '1 per 4 KB (tables and LSIs only)', 'n/a'],
      ['`Scan`', 'Every item evaluated, as for Query', '0.5 per 4 KB', '1 per 4 KB', 'n/a'],
      ['Missing item, empty page', 'Still charged', '0.5', '1', 'n/a'],
      ['LSI query fetching unprojected attributes', 'Index entries as a Query, plus each table item rounded up to 4 KB', '0.5 per 4 KB', '1 per 4 KB', 'n/a'],
      ['Filters, projections, `Select=COUNT`', 'No effect: charged on what is read', 'unchanged', 'unchanged', 'n/a']
    ] },
    { type: 'table', caption: 'Write units: 1 KB blocks (on-demand write request units use the same sizes)', head: ['Write', 'How the size is counted', 'Standard', 'Transactional'], rows: [
      ['`PutItem`', 'The larger of the old and new item, rounded up to 1 KB', '1 per 1 KB', '2 per 1 KB (`TransactWriteItems`)'],
      ['`UpdateItem`', 'The larger of the whole item before and after, even if one attribute changed', '1 per 1 KB', '2 per 1 KB'],
      ['`DeleteItem`', 'The deleted item', '1 per 1 KB', '2 per 1 KB'],
      ['`BatchWriteItem` (25 puts or deletes, 16 MB, no updates)', 'Each item rounded up to 1 KB, then added', '1 per 1 KB', 'n/a'],
      ['Write refused by its condition', 'Charged anyway, for the item size', '1 per 1 KB', 'Cancelled transactions are charged too'],
      ['Each GSI (and LSI) affected', 'New entry 1, removed entry 1, projected attribute changed 1, index key changed 2, untouched 0; per 1 KB of index entry', 'Added to the table write', 'n/a']
    ] },
    { type: 'table', caption: 'Worked capacity examples', head: ['Request', 'Size', 'Units'], rows: [
      ['Strongly consistent GetItem', '3.5 KB, counted as 4 KB', '1 RCU (eventually 0.5, transactional 2)'],
      ['Strongly consistent GetItem', '9 KB, counted as 12 KB', '3 RCU (eventually 1.5)'],
      ['Eventually consistent Query of 10 items', '40.8 KB in total, counted as 44 KB', '5.5 RCU'],
      ['Strongly consistent BatchGetItem of two items', '1.5 KB + 6.5 KB, counted as 4 KB + 8 KB', '3 RCU'],
      ['PutItem', '500 bytes, counted as 1 KB', '1 WCU'],
      ['PutItem', '1.6 KB, counted as 2 KB', '2 WCU (transactional 4)'],
      ['BatchWriteItem of two items', '500 bytes + 3.5 KB, counted as 1 KB + 4 KB', '5 WCU'],
      ['New kl-orders order with GSI1 (`ALL`)', 'About 480 bytes in the table and in GSI1', '2 WCU (1 table + 1 GSI1)'],
      ['Order status change', 'Table item and its GSI1 entry rewritten', '2 WCU (1 with a `KEYS_ONLY` GSI1)'],
      ['Item size of `qty` = 34 and `reorderLevel` = 12', 'Names plus values: 3 + 2 and 12 + 2 bytes', '19 bytes, mostly names']
    ] },
    { type: 'table', caption: 'Prices in ap-south-1 (DynamoDB Standard table class)', head: ['Item', 'Price', 'Example'], rows: [
      ['On-demand read request units', '{{price:ddb.ondemand.rru.million}}', '1 million strongly consistent reads up to 4 KB: {{cost:ddb.ondemand.rru.million * 1}}; eventually consistent: {{cost:ddb.ondemand.rru.million * 0.5}}'],
      ['On-demand write request units', '{{price:ddb.ondemand.wru.million}}', '1 million 1 KB order writes with GSI1: {{cost:ddb.ondemand.wru.million * 2}}'],
      ['Provisioned read capacity unit', '{{price:ddb.rcu.hour}}', '100 RCU for a 730-hour month: {{cost:ddb.rcu.hour * 100 * 730}}'],
      ['Provisioned write capacity unit', '{{price:ddb.wcu.hour}}', '100 WCU for a 730-hour month: {{cost:ddb.wcu.hour * 100 * 730}}'],
      ['Storage', '{{price:ddb.storage.gbmonth}}', 'Items plus 100 bytes each; index entries plus 100 bytes each'],
      ['Point-in-time recovery', '{{price:ddb.pitr.gbmonth}}', 'Needed for export to S3 ({{lesson:m07-l9}})']
    ] },
    { type: 'table', caption: 'Limits and quotas', head: ['Limit', 'Value', 'Note'], rows: [
      ['Item size', '400 KB', 'Attribute names count (UTF-8 bytes); with LSIs, the item plus its LSI entries'],
      ['Partition key value / sort key value', '1–2,048 bytes / 1–1,024 bytes', 'Key attributes: string, number or binary'],
      ['Throughput of one partition', '3,000 read units and 1,000 write units a second', 'On-demand and provisioned; adaptive capacity cannot lift one key above it'],
      ['Burst capacity', 'Up to 300 seconds of unused capacity', 'Provisioned mode'],
      ['Query or Scan call', '1 MB read', 'Before filters; continue with `LastEvaluatedKey` → `ExclusiveStartKey`'],
      ['BatchGetItem / BatchWriteItem', '100 items, 16 MB / 25 puts or deletes, 16 MB', 'Retry `UnprocessedKeys` / `UnprocessedItems`'],
      ['Transactions', '100 unique items, 4 MB', 'No two actions on the same item; one account and Region'],
      ['GSIs / LSIs per table', '20 (default, adjustable) / 5 (fixed)', 'LSIs only in CreateTable'],
      ['Projected attributes (`INCLUDE`)', '100 names across all indexes of a table', '`KEYS_ONLY` and `ALL` do not count'],
      ['Item collection in a table with an LSI', '10 GB per partition key value', '`ItemCollectionSizeLimitExceededException`'],
      ['Multi-attribute GSI keys', 'Up to 4 partition key and 4 sort key attributes', 'Since 19 November 2025; GSIs only'],
      ['Expressions', '4 KB per expression, 300 operators, 100 values in `IN`', 'Placeholders up to 255 bytes; all substitutions 2 MB'],
      ['Numbers / nesting', '38 digits of precision / 32 levels', 'Numbers travel as strings'],
      ['Table and index names', '3–255 characters: `A–Z a–z 0–9 _ - .`', '2,500 tables per Region (initial quota)'],
      ['Table throughput quota', '40,000 read and 40,000 write units a second per table', 'Default, adjustable']
    ] },
    { type: 'table', caption: 'Expression syntax', head: ['Expression', 'Used by', 'Syntax and rules'], rows: [
      ['Key condition', 'Query', '`PK = :pk` is required, plus at most one sort key condition: `=` `<` `<=` `>` `>=`, `SK BETWEEN :a AND :b` (inclusive) or `begins_with(SK, :p)`; no `OR`, no other attributes'],
      ['Filter', 'Query, Scan', 'Runs after the read: comparators and `<>`, `AND`, `OR`, `NOT`, `IN (…)`, `BETWEEN`; functions `attribute_exists`, `attribute_not_exists`, `attribute_type`, `begins_with`, `contains`, `size`. In a Query no key attributes'],
      ['Condition', 'PutItem, UpdateItem, DeleteItem, transactions', 'Same syntax as a filter, checked atomically against the current item; may compare two attributes (`qty < reorderLevel`); no arithmetic'],
      ['Update', 'UpdateItem', '`SET a = :v, n = n - :d, l = list_append(l, :x), b = if_not_exists(b, :v)`; `REMOVE a, b`; `ADD n :d` (numbers and sets); `DELETE s :subset` (sets); key attributes cannot be updated'],
      ['Projection', 'GetItem, Query, Scan', '`orderId, #s, lines[0].qty`: trims the response, not the read units'],
      ['Placeholders', 'All expressions', '`#s` in `ExpressionAttributeNames` for reserved words (status, date, name, size, total, unit, level, type, value and hundreds more); `:v` in `ExpressionAttributeValues` as typed JSON, `{":n":{"N":"4"}}`']
    ] },
    { type: 'table', caption: 'Errors you will meet', head: ['Error', 'Meaning', 'What to do'], rows: [
      ['`ConditionalCheckFailedException`', 'The condition was false; nothing changed; write units charged', 'Decide again: duplicate, out of stock or a conflict. `ReturnValuesOnConditionCheckFailure=ALL_OLD` returns the current item'],
      ['`ValidationException` … reserved keyword', 'A reserved word in an expression', 'Use a `#name` placeholder'],
      ['`ValidationException` … Item size has exceeded the maximum allowed size', 'Item over 400 KB', 'Move the large part to S3 and store its key'],
      ['`ValidationException` … Cannot update attribute … part of the key', 'Key attributes are fixed', 'Delete and put a new item (in a transaction if needed)'],
      ['`ValidationException` … Consistent reads are not supported on global secondary indexes', '`ConsistentRead` on a GSI', 'Read the table by key, or accept eventual reads'],
      ['`ValidationException` … Filter Expression can only contain non-primary key attributes', 'A key attribute in a Query filter', 'Move it into the key condition'],
      ['`ValidationException` … Type mismatch for Index Key', 'An index key attribute has the wrong type', 'Write the type declared for the index'],
      ['`ProvisionedThroughputExceededException` or `ThrottlingException`', 'Throttled; the reason says why, for example `TableWriteKeyRangeThroughputExceeded` (one partition), `…ProvisionedThroughputExceeded`, `…MaxOnDemandThroughputExceeded` or `…AccountLimitExceeded`', 'Hot key: change or shard the key, find it with Contributor Insights. Capacity: {{lesson:m07-l8}}'],
      ['`ItemCollectionSizeLimitExceededException`', 'A partition key value of a table with an LSI reached 10 GB', 'Delete or archive items; use GSIs in new designs'],
      ['`TransactionCanceledException`', 'A condition or conflict cancelled a transaction', 'Read `CancellationReasons` ({{lesson:m07-l8}})']
    ] },
    { type: 'callout', kind: 'tip', title: 'GetItem, Query, GSI, LSI or Scan?', md: `1. You know the **whole primary key**: \`GetItem\` (\`BatchGetItem\` for up to 100 keys).
2. You know the **partition key** and a range or prefix of the sort key: \`Query\` on the table, \`ScanIndexForward=false\` for newest first.
3. You know **another attribute**: \`Query\` on a GSI keyed on it; make it sparse if only some items qualify.
4. You need **strongly consistent** reads on another sort key of the same partition and the collections stay small: an LSI, defined when the table is created.
5. You need **everything**, rarely (migration, admin job): a rate-limited, possibly parallel \`Scan\`, or an export to S3 that consumes no read capacity.` },
    { type: 'code', lang: 'bash', caption: 'Commands from lessons 7.5 to 7.7', illustrative: 'Reference commands for your own account; lessons 7.5 to 7.7 run each of them against AWS Emulator with real output', code: `KEY='{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}'

# Create an on-demand table with tags, and wait for it
aws dynamodb create-table --table-name kl-orders --billing-mode PAY_PER_REQUEST \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31
aws dynamodb wait table-exists --table-name kl-orders

# Create only if new; sell only if in stock (returning the current item when refused)
aws dynamodb put-item --table-name kl-orders --item file://order.json --condition-expression 'attribute_not_exists(PK)'
aws dynamodb update-item --table-name kl-orders --key "$KEY" \\
  --update-expression 'SET qty = qty - :n' --condition-expression 'qty >= :n' \\
  --expression-attribute-values '{":n":{"N":"4"}}' --return-values UPDATED_NEW \\
  --return-values-on-condition-check-failure ALL_OLD --cli-error-format json

# Read, strongly consistent, and see what it cost
aws dynamodb get-item --table-name kl-orders --key "$KEY" --consistent-read --return-consumed-capacity TOTAL

# A date range of one store, newest first; one page at a time
aws dynamodb query --table-name kl-orders --no-scan-index-forward --return-consumed-capacity TOTAL \\
  --key-condition-expression 'PK = :pk AND SK BETWEEN :from AND :to' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":from":{"S":"ORDER#2026-12-01"},":to":{"S":"ORDER#2026-12-23~"}}'
NEXT=$(aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --limit 25 --no-paginate --query LastEvaluatedKey)
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --limit 25 --no-paginate --exclusive-start-key "$NEXT"

# Add GSI1 to a live table, then query it (eventually consistent only)
aws dynamodb update-table --table-name kl-orders \\
  --attribute-definitions AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
  --global-secondary-index-updates '[{"Create":{"IndexName":"GSI1","KeySchema":[{"AttributeName":"GSI1PK","KeyType":"HASH"},{"AttributeName":"GSI1SK","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}}]'
aws dynamodb describe-table --table-name kl-orders --query 'Table.GlobalSecondaryIndexes[].[IndexName,IndexStatus]'
aws dynamodb query --table-name kl-orders --index-name GSI1 \\
  --key-condition-expression 'GSI1PK = :id' --expression-attribute-values '{":id":{"S":"ORDER#ORD-2026-000187"}}'

# Sparse index: mark and clear a low-stock item with conditions that compare two attributes
aws dynamodb update-item --table-name kl-orders --key "$KEY" --update-expression 'SET GSI2PK = :low, GSI2SK = SK' \\
  --condition-expression 'qty < reorderLevel AND attribute_not_exists(GSI2PK)' \\
  --expression-attribute-values '{":low":{"S":"LOWSTOCK#ST-PUN-0042"}}'
aws dynamodb update-item --table-name kl-orders --key "$KEY" --update-expression 'REMOVE GSI2PK, GSI2SK' \\
  --condition-expression 'qty >= reorderLevel AND attribute_exists(GSI2PK)'

# What every part of a write cost, table and indexes
aws dynamodb batch-write-item --request-items file://items.json --return-consumed-capacity INDEXES

# Delete a demo table when you are done
aws dynamodb delete-table --table-name kl-orders-lsi-demo` }
  ]
});
