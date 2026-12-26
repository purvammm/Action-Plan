/* Lesson 7.6: Query, Scan and secondary indexes (key condition versus filter expressions and what each
   costs, pagination, GSIs with projections, eventual consistency and write cost, LSIs with creation-time
   only and the 10 GB item collection limit). Task m07b. */
COURSE.addLessons('m07', [{
  id: 'm07-l6',
  num: '7.6',
  title: 'Query, Scan and secondary indexes',
  minutes: 60,
  label: 'Core',
  prereqs: ['m07-l5'],
  exam: ['3.3', '4.3'],
  simple: `A Query reads one item collection: you give the exact partition key and, if you like, a range of sort keys, and you pay for the items it reads. A Scan reads the whole table, and a filter only hides the items you have already paid for. To look items up by something other than the table's key, you add a secondary index: a global one with a completely different key, or a local one that sorts the same partition differently.`,
  analogy: {
    text: `A godown keeps each trader's sacks on one shelf, sorted by label. A Query is walking to one trader's shelf and taking the sacks between two labels. A Scan is walking every aisle and lifting every sack. A filter is checking each sack after you have carried it to the door, so you paid the porter either way. A global secondary index is a second godown arranged by a different label, restocked by a helper a moment after every delivery; a local secondary index is a second ordering of the same shelf that must be planned when the shelf is built.`,
    limit: `A second godown in real life is only a list of where things are; a DynamoDB index holds its own copy of every attribute you project into it, and you pay for that copy's storage and for every write that keeps it current.`
  },
  how: [
    `### Three ways to read
\`GetItem\` needs the full primary key and returns one item. \`Query\` needs the partition key as an equality and, optionally, one condition on the sort key. \`Scan\` needs nothing and reads everything. All three price the data they **read**, not what they return:`,
    { type: 'table', caption: 'Read operations and how they are charged', head: ['Operation', 'You must give', 'What DynamoDB reads', 'Read units (eventually consistent)', 'KiranaLoop use'], rows: [
      ['`GetItem` (`BatchGetItem` for up to 100 keys)', 'Partition key and sort key', 'One item', 'Each item rounded up to 4 KB, then 0.5 per 4 KB', 'Store profile; one stock item'],
      ['{{term:Query}}', 'Partition key equality; optional sort key condition', 'The matching part of one item collection, in sort-key order', 'Sizes of all items read added up, rounded up to 4 KB once, then 0.5 per 4 KB', "A store's orders for a date range"],
      ['{{term:Scan}}', 'Nothing', 'Every item in the table or index', 'Every item evaluated, the same rule as Query', 'Exports, migrations, small admin tables']
    ] },
    `### Key conditions decide what is read; filters decide what is returned
A **key condition expression** must test the partition key with \`=\` and may test the sort key with \`=\`, \`<\`, \`<=\`, \`>\`, \`>=\`, \`BETWEEN\` or \`begins_with\`. Results come back in sort-key order; \`ScanIndexForward=false\` (CLI \`--no-scan-index-forward\`) reverses it, so "newest orders first" costs nothing extra when the date is in the sort key. In KiranaLoop's keys, \`ORDER#2026-12-23~\` closes a range: \`~\` sorts after every character used in the keys, so it comes after the last order of 23 December.

A **{{term:filter expression}}** runs after the items are read and before they are returned. It can use \`<>\`, \`OR\`, \`IN\`, \`contains\`, \`size\` and the \`attribute_exists\` functions, but in a Query it cannot touch key attributes: those belong in the key condition. Because the filter runs after the read, **a Query consumes the same read units with or without a filter**. The response shows the gap: \`ScannedCount\` items were read, \`Count\` were returned. A filter that drops a few cancelled orders from a month's list is fine; one that drops 99% of what it reads is a missing key or index. A projection expression trims attributes from the response, and \`Select=COUNT\` returns only a count, but neither reduces read units either.

Attribute names that are reserved words, such as \`status\`, \`date\`, \`name\`, \`size\`, \`total\` and \`unit\`, need a placeholder such as \`#s\`, supplied in \`ExpressionAttributeNames\`.

### Pages, Limit and LastEvaluatedKey
One Query or Scan call reads at most **1 MB** of data, measured before any filter. If more remains, the response carries \`LastEvaluatedKey\`; send it back as \`ExclusiveStartKey\` to continue. \`Limit\` caps the number of items **read** per call, also before the filter, so a page can return zero items and still carry a \`LastEvaluatedKey\`. Only a response without \`LastEvaluatedKey\` means you are done. There is no \`OFFSET\`: an API returns the key as an opaque cursor, and each page is rounded up to 4 KB on its own, so many tiny pages cost more than a few full ones.

The AWS CLI follows pages for you. It adds up \`Items\`, \`Count\` and \`ScannedCount\` across pages but shows \`ConsumedCapacity\` from one page only, so measure cost per page with \`--no-paginate\` or with an SDK paginator.`,
    { type: 'diagram', id: 'm07-l6-d1', title: 'Where a Query spends read units', desc: 'A Query request carries a key condition, an optional filter, an optional projection and an optional Limit. The key condition selects a range of one item collection, for example store ST-PUN-0042 between ORDER#2026-12-01 and ORDER#2026-12-23~. DynamoDB reads matching items until it has read 1 MB or Limit items, and read units are charged at this step for everything read. The filter expression then drops items, which makes Count smaller than ScannedCount but does not lower the charge. The projection expression drops attributes, also without lowering the charge. The response returns the items, Count, ScannedCount and, if the read stopped early, LastEvaluatedKey for the next page.', w: 3, h: 2,
      nodes: [
        { id: 'req', label: 'Query request', sub: 'key condition, filter, projection, Limit', icon: 'api', at: [0, 0] },
        { id: 'key', label: 'Key condition', sub: 'picks the item range to read', icon: 'table', at: [1, 0] },
        { id: 'read', label: 'Read up to 1 MB', sub: 'or Limit items; read units charged here', icon: 'disk', at: [2, 0], tone: 'accent' },
        { id: 'filter', label: 'Filter expression', sub: 'drops items: Count < ScannedCount', icon: 'box', at: [2, 1] },
        { id: 'proj', label: 'Projection expression', sub: 'drops attributes, not cost', icon: 'file', at: [1, 1] },
        { id: 'resp', label: 'Response', sub: 'Items, counts, LastEvaluatedKey', icon: 'laptop', at: [0, 1] }
      ],
      edges: [
        { from: 'req', to: 'key' }, { from: 'key', to: 'read', label: 'range' }, { from: 'read', to: 'filter' },
        { from: 'filter', to: 'proj' }, { from: 'proj', to: 'resp' }
      ] },
    `### Global secondary indexes
A **{{term:global secondary index}}** (GSI) is a second, automatically maintained copy of chosen attributes, organised by a different key: any top-level string, number or binary attributes, partition key plus optional sort key. Its key values need not be unique, and you read it with Query or Scan, never GetItem. A table can have 20 GSIs by default (a quota you can raise), and you can add or delete one at any time; DynamoDB backfills a new index from the existing items while the table stays in use. KiranaLoop's GSI1, keyed on \`GSI1PK = ORDER#ORD-2026-000187\`, finds an order by its ID without knowing the store.

- **Always eventually consistent.** Writes reach the index asynchronously, normally within a fraction of a second; \`ConsistentRead=true\` on a GSI is rejected.
- **Sparse by default.** An item without the index key attributes is not in the index at all ({{lesson:m07-l7}} builds on this).
- **Projection** is fixed when you create the index: \`KEYS_ONLY\` (table and index keys), \`INCLUDE\` (plus named attributes, at most 100 named across all of a table's indexes) or \`ALL\`. A GSI query cannot fetch anything else from the table.
- **Write cost.** Every table write that affects the index is also an index write: 1 write unit for a new entry, 1 for a removed entry, 1 when only projected attributes change, 2 when an index key changes (a delete plus a put), and nothing when the index is untouched. Index entries over 1 KB cost more. Storage is the table keys, index keys and projected attributes plus 100 bytes per entry. In provisioned mode an index that runs out of write capacity throttles writes to the table.

### Local secondary indexes
A **{{term:local secondary index}}** (LSI) keeps the table's partition key and adds a different sort key, such as a store's orders by \`totalInr\`. It exists only if you define it in \`CreateTable\`: it can never be added to or removed from an existing table, and a table has at most five. It shares the table's capacity, supports strongly consistent reads, and can fetch attributes it does not project, at the price of reading each whole item from the table. The catch is size: in a table with any LSI, each **item collection** (all items and index entries with one partition key value) is limited to **10 GB**, writes beyond it fail with \`ItemCollectionSizeLimitExceededException\`, and adaptive capacity can no longer split a collection across partitions.`,
    { type: 'table', caption: 'GSI or LSI?', head: ['Feature', 'Global secondary index', 'Local secondary index'], rows: [
      ['Key', 'Any attributes: new partition key, optional sort key', 'Same partition key, one different sort key'],
      ['When you can create it', 'Any time; backfilled from existing items', 'Only in CreateTable; never added or removed later'],
      ['Consistency', 'Eventually consistent only', 'Eventually or strongly consistent'],
      ['Capacity', 'Its own partitions (and its own provisioned capacity)', "The table's capacity"],
      ['Size limit', 'None per key value', '10 GB per partition key value, for the whole table'],
      ['Non-projected attributes', 'Not available: query the table separately', 'Fetched automatically, at extra read cost'],
      ['Quota per table', '20 by default (adjustable)', '5 (fixed)'],
      ['Choose it when', 'Almost always', 'You need strongly consistent reads on an alternate sort key and every collection stays far below 10 GB']
    ] }
  ],
  examples: [
    {
      title: 'What a Query, a filter and a Scan really read',
      intro: `Real output from AWS Emulator. A short Python script writes 80 December orders for two stores as \`batch-write-item\` files (at most 25 requests each); then the same question is asked several ways. Predict before you run: does adding the filter change the read units, and how many items does the Scan read to find one order?`,
      tabs: [
        { label: 'make_orders.py', lang: 'python', file: 'make_orders.py', code: `"""Writes batch-write-item request files: 40 December orders for each of two stores."""
import json

STORES = ["ST-PUN-0042", "ST-HYD-0015"]
requests, number = [], 108
for i in range(40):
    day = 1 + i * 23 // 40                      # spread over 1 to 23 December
    for store in STORES:
        number += 1
        order_id = f"ORD-2026-{number:06d}"
        requests.append({"PutRequest": {"Item": {
            "PK": {"S": f"STORE#{store}"},
            "SK": {"S": f"ORDER#2026-12-{day:02d}#{order_id}"},
            "GSI1PK": {"S": f"ORDER#{order_id}"}, "GSI1SK": {"S": "ORDER"},
            "orderId": {"S": order_id},
            "status": {"S": "PLACED" if day >= 22 else "DELIVERED"},
            "totalInr": {"N": str(1200 + (i * 373) % 6000)},
            "lines": {"L": [{"M": {"productId": {"S": "PR-ATTA-5KG"}, "qty": {"N": str(2 + i % 9)}}},
                            {"M": {"productId": {"S": "PR-TOOR-1KG"}, "qty": {"N": str(1 + i % 5)}}}]},
        }}})
for n in range(0, len(requests), 25):           # BatchWriteItem takes at most 25 put or delete requests
    with open(f"orders-{n // 25}.json", "w") as f:
        json.dump({"kl-orders": requests[n:n + 25]}, f)
print(f"{len(requests)} orders in {(len(requests) + 24) // 25} batch files")` },
        { label: 'AWS CLI', lang: 'bash', code: `python3 make_orders.py
aws dynamodb create-table --table-name kl-orders \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE --billing-mode PAY_PER_REQUEST \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name kl-orders
# Real code must also resend anything returned in UnprocessedItems
for f in orders-*.json; do
  aws dynamodb batch-write-item --request-items "file://$f" --return-consumed-capacity TOTAL \\
    --query 'ConsumedCapacity[0].CapacityUnits' --output text
done

# 1. Key condition only: one store, 1 to 23 December
aws dynamodb query --table-name kl-orders \\
  --key-condition-expression 'PK = :pk AND SK BETWEEN :from AND :to' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":from":{"S":"ORDER#2026-12-01"},":to":{"S":"ORDER#2026-12-23~"}}' \\
  --return-consumed-capacity TOTAL --query '{Count: Count, ScannedCount: ScannedCount, ReadUnits: ConsumedCapacity.CapacityUnits}'

# 2. The same Query plus a filter: fewer items returned, the same read units
aws dynamodb query --table-name kl-orders \\
  --key-condition-expression 'PK = :pk AND SK BETWEEN :from AND :to' --filter-expression '#s = :placed' \\
  --expression-attribute-names '{"#s":"status"}' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":from":{"S":"ORDER#2026-12-01"},":to":{"S":"ORDER#2026-12-23~"},":placed":{"S":"PLACED"}}' \\
  --return-consumed-capacity TOTAL --query '{Count: Count, ScannedCount: ScannedCount, ReadUnits: ConsumedCapacity.CapacityUnits}'

# 3. One order by ID without an index: the Scan reads and charges every item in the table
aws dynamodb scan --table-name kl-orders --filter-expression 'orderId = :id' \\
  --expression-attribute-values '{":id":{"S":"ORD-2026-000187"}}' \\
  --return-consumed-capacity TOTAL --query '{Count: Count, ScannedCount: ScannedCount, ReadUnits: ConsumedCapacity.CapacityUnits}'

# 4. Key attributes are not allowed in a Query filter
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' --filter-expression 'begins_with(SK, :o)' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":o":{"S":"ORDER#"}}'

# 5. Pages by hand: Limit stops after 15 items read and says where to continue
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --limit 15 --no-paginate \\
  --query '{Count: Count, LastEvaluatedKey: LastEvaluatedKey.SK.S}'
NEXT=$(aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --limit 15 --no-paginate --query LastEvaluatedKey)
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --limit 15 --no-paginate --exclusive-start-key "$NEXT" \\
  --query '{Count: Count, FirstKey: Items[0].SK.S, LastEvaluatedKey: LastEvaluatedKey.SK.S}'

# 6. Pages followed by the CLI: Count is summed across pages, ConsumedCapacity is not
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --page-size 10 \\
  --return-consumed-capacity TOTAL --query '{Count: Count, ReadUnitsShown: ConsumedCapacity.CapacityUnits}'`, run: { id: 'm07-l6-query-scan', env: 'emulator', transcript: true } },
        { label: 'OrderPages.java', lang: 'java', code: `import java.util.Map;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.QueryRequest;
import software.amazon.awssdk.services.dynamodb.model.QueryResponse;
import software.amazon.awssdk.services.dynamodb.model.ReturnConsumedCapacity;

/** Pages through one store's December orders with a filter and adds up what every page cost. */
public class OrderPages {
  public static void main(String[] args) {
    try (DynamoDbClient ddb = DynamoDbClient.create()) {
      QueryRequest request = QueryRequest.builder()
          .tableName("kl-orders")
          .keyConditionExpression("PK = :pk AND begins_with(SK, :month)")
          .filterExpression("#s = :placed")
          .expressionAttributeNames(Map.of("#s", "status"))
          .expressionAttributeValues(Map.of(
              ":pk", AttributeValue.fromS("STORE#ST-PUN-0042"),
              ":month", AttributeValue.fromS("ORDER#2026-12"),
              ":placed", AttributeValue.fromS("PLACED")))
          .limit(10)                                              // items read per page, before the filter
          .returnConsumedCapacity(ReturnConsumedCapacity.TOTAL)
          .build();
      int pages = 0, read = 0, returned = 0;
      double units = 0;
      for (QueryResponse page : ddb.queryPaginator(request)) {    // sends LastEvaluatedKey back for you
        pages++;
        read += page.scannedCount();
        returned += page.count();
        units += page.consumedCapacity().capacityUnits();
        String next = page.hasLastEvaluatedKey() ? page.lastEvaluatedKey().get("SK").s() : "none, last page";
        System.out.printf("page %d: read %2d, returned %d, %.1f read units, next after %s%n",
            pages, page.scannedCount(), page.count(), page.consumedCapacity().capacityUnits(), next);
      }
      System.out.printf("total: %d pages, %d items read, %d returned, %.1f read units%n", pages, read, returned, units);
    }
  }
}`, run: { id: 'm07-l6-java-pages', env: 'java', emulator: true, timeout: 240 } }
      ],
      after: `What to notice:

- The batch writes cost 25, 25, 25 and 5 write units: one per item under 1 KB, the same as 80 single \`PutItem\` calls but in four requests.
- Queries 1 and 2 read the same 40 orders (\`ScannedCount\`) and cost the **same read units**; the filter only cut what came back to the three PLACED orders. The units are for the 40 items added together and rounded up once, not 0.5 per item.
- The Scan read **all 80 items** of both stores to return one. On this tiny table that is a few units; at KiranaLoop's projected 24 million items it would be hundreds of thousands per lookup, which is why "order by ID" needs GSI1 (next example).
- \`begins_with(SK, …)\` in a Query filter was rejected: conditions on keys go in the key condition, where they reduce what is read.
- With \`--limit 15\` the first call stopped with a \`LastEvaluatedKey\`; passing it back as \`--exclusive-start-key\` continued with the 16th order.
- With \`--page-size 10\` the CLI made several calls and reported all 40 items, but \`ReadUnitsShown\` is only one page's cost. The Java paginator adds up every page itself. Its first three pages **returned nothing** yet still carried a \`LastEvaluatedKey\`, because \`Limit\` counts items read before the filter. The fifth call found nothing and was still charged half a unit, so five small pages cost 2.5 units where one full Query cost 1.5.`
    },
    {
      title: 'Secondary indexes: GSI1 on the live table, and an LSI that must exist from the start',
      intro: `Real output from AWS Emulator, continuing with the same table. GSI1 is added to a table that already holds 80 orders, so DynamoDB backfills it. Then each kind of write shows its index cost with \`--return-consumed-capacity INDEXES\`. The last part creates a separate demo table with a local secondary index, because an LSI can only be defined at creation.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# Add GSI1 to the live table; items that have GSI1PK and GSI1SK are copied into it
aws dynamodb update-table --table-name kl-orders \\
  --attribute-definitions AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
  --global-secondary-index-updates '[{"Create":{"IndexName":"GSI1","KeySchema":[{"AttributeName":"GSI1PK","KeyType":"HASH"},{"AttributeName":"GSI1SK","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}}]' \\
  --query 'TableDescription.GlobalSecondaryIndexes[0].[IndexName,IndexStatus]' --output text
until [ "$(aws dynamodb describe-table --table-name kl-orders --query 'Table.GlobalSecondaryIndexes[0].IndexStatus' --output text)" = ACTIVE ]; do sleep 2; done
aws dynamodb describe-table --table-name kl-orders --query 'Table.GlobalSecondaryIndexes[0].[IndexName,IndexStatus,Projection.ProjectionType]' --output text

# Order by ID: one index entry read, no store ID needed
aws dynamodb query --table-name kl-orders --index-name GSI1 \\
  --key-condition-expression 'GSI1PK = :id' --expression-attribute-values '{":id":{"S":"ORDER#ORD-2026-000187"}}' \\
  --return-consumed-capacity INDEXES \\
  --query '{Store: Items[0].PK.S, SK: Items[0].SK.S, IndexUnits: ConsumedCapacity.GlobalSecondaryIndexes.GSI1.CapacityUnits}'
# A GSI is never strongly consistent
aws dynamodb query --table-name kl-orders --index-name GSI1 --consistent-read \\
  --key-condition-expression 'GSI1PK = :id' --expression-attribute-values '{":id":{"S":"ORDER#ORD-2026-000187"}}'

# The index part of each write, printed as [table units, GSI1 units]
# a) a new order: one new index entry
aws dynamodb put-item --table-name kl-orders --return-consumed-capacity INDEXES \\
  --query 'ConsumedCapacity.[Table.CapacityUnits, GlobalSecondaryIndexes.GSI1.CapacityUnits]' --output text \\
  --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-24#ORD-2026-000231"},"GSI1PK":{"S":"ORDER#ORD-2026-000231"},"GSI1SK":{"S":"ORDER"},"orderId":{"S":"ORD-2026-000231"},"status":{"S":"PLACED"}}'
# b) a projected attribute changes (ALL projects status)
aws dynamodb update-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-24#ORD-2026-000231"}}' \\
  --update-expression 'SET #s = :p' --expression-attribute-names '{"#s":"status"}' --expression-attribute-values '{":p":{"S":"PACKED"}}' \\
  --return-consumed-capacity INDEXES --query 'ConsumedCapacity.[Table.CapacityUnits, GlobalSecondaryIndexes.GSI1.CapacityUnits]' --output text
# c) an index key changes: delete plus put in the index (for the arithmetic only)
aws dynamodb update-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-24#ORD-2026-000231"}}' \\
  --update-expression 'SET GSI1PK = :id' --expression-attribute-values '{":id":{"S":"ORDER#ORD-2026-000232"}}' \\
  --return-consumed-capacity INDEXES --query 'ConsumedCapacity.[Table.CapacityUnits, GlobalSecondaryIndexes.GSI1.CapacityUnits]' --output text
# d) an item without GSI1 keys: the index is untouched
aws dynamodb put-item --table-name kl-orders --return-consumed-capacity INDEXES \\
  --query 'ConsumedCapacity.[Table.CapacityUnits, GlobalSecondaryIndexes.GSI1.CapacityUnits]' --output text \\
  --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"},"storeName":{"S":"Sharma Kirana Stores"}}'

# An LSI is defined in create-table: same partition key, another sort key
aws dynamodb create-table --table-name kl-orders-lsi-demo \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S AttributeName=totalInr,AttributeType=N \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE --billing-mode PAY_PER_REQUEST \\
  --local-secondary-indexes '[{"IndexName":"ByValue","KeySchema":[{"AttributeName":"PK","KeyType":"HASH"},{"AttributeName":"totalInr","KeyType":"RANGE"}],"Projection":{"ProjectionType":"KEYS_ONLY"}}]' \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'TableDescription.LocalSecondaryIndexes[0].IndexName' --output text
aws dynamodb wait table-exists --table-name kl-orders-lsi-demo
# Every write reports the size estimate of its item collection, the number to watch against 10 GB
aws dynamodb put-item --table-name kl-orders-lsi-demo --return-item-collection-metrics SIZE \\
  --query 'ItemCollectionMetrics.SizeEstimateRangeGB' --output text \\
  --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-23#ORD-2026-000187"},"totalInr":{"N":"4860"},"status":{"S":"PLACED"}}'
# Largest orders first, strongly consistent; status is not projected, so the table item is fetched too
aws dynamodb query --table-name kl-orders-lsi-demo --index-name ByValue --consistent-read \\
  --key-condition-expression 'PK = :pk AND totalInr > :min' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":min":{"N":"1000"}}' \\
  --no-scan-index-forward --projection-expression 'SK, #s' --expression-attribute-names '{"#s":"status"}' \\
  --return-consumed-capacity INDEXES \\
  --query '{Items: Items[].[SK.S, status.S], TableUnits: ConsumedCapacity.Table.CapacityUnits, IndexUnits: ConsumedCapacity.LocalSecondaryIndexes.ByValue.CapacityUnits}'
aws dynamodb delete-table --table-name kl-orders-lsi-demo --query TableDescription.TableStatus --output text`, run: { id: 'm07-l6-indexes', env: 'emulator', transcript: true, timeout: 300 } }
      ],
      after: `What to notice:

- The new index went from \`CREATING\` to \`ACTIVE\` while the table stayed usable. The emulator backfills 80 items in seconds; on a large AWS table the backfill can take hours, \`describe-table\` shows \`Backfilling: true\` meanwhile, and the CloudWatch metric \`OnlineIndexPercentageProgress\` tracks it. Queries on the index work only once it is \`ACTIVE\`.
- Order by ID read **one index entry** on GSI1 and found the store without knowing it. \`--consistent-read\` on the index was refused: plan GSI reads as possibly a moment behind the table. (The emulator updates its indexes at once; AWS updates them asynchronously.)
- The writes cost, as \`[table, GSI1]\`: **1 and 1** for a new order, **1 and 1** when a projected attribute changed, **1 and 2** when the index key changed, and **1 and nothing** for the store profile, which has no GSI1 keys. That is GSI write amplification, exactly as documented.
- \`SizeEstimateRangeGB\` of \`0.0 1.0\` is DynamoDB's estimate of this store's item collection. In a table with an LSI, log it on writes and alarm well before 10 GB.
- The LSI query was **strongly consistent** and came back biggest order first. Asking for the unprojected \`status\` made DynamoDB read the whole item from the table as well, so the read units are split between the index and the table.`
    }
  ],
  tryIt: [
    { type: 'command', prompt: `Write the AWS CLI command that lists ST-PUN-0042's orders from 1 to 15 December 2026, **newest first**, and reports the read units it consumed. The sort keys look like \`ORDER#2026-12-14#ORD-2026-000163\`.`, accept: [
      're:^aws dynamodb query(?=.*--table-name kl-orders)(?=.*--key-condition-expression)(?=.*between)(?=.*order#2026-12-01)(?=.*order#2026-12-1[56])(?=.*--no-scan-index-forward)(?=.*--return-consumed-capacity (total|indexes)).*$'
    ], model: `aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk AND SK BETWEEN :from AND :to' --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":from":{"S":"ORDER#2026-12-01"},":to":{"S":"ORDER#2026-12-15~"}}' --no-scan-index-forward --return-consumed-capacity TOTAL`, explain: `The partition key is fixed with \`=\` and the date range goes on the sort key with \`BETWEEN\`, so DynamoDB reads only the first half of December. \`ORDER#2026-12-15~\` is an inclusive upper bound that still includes every order of the 15th, because \`~\` sorts after \`#\` and the ID (\`ORDER#2026-12-16\` works too, because it sorts before every key of the 16th). \`--no-scan-index-forward\` returns newest first at no extra cost, and \`--return-consumed-capacity TOTAL\` adds the read units to the response.` },
    { type: 'open', prompt: `Two requests arrive for KiranaLoop. (a) The payments team must find a payment from the UPI transaction reference that the bank sends back, without knowing the store or the order. (b) The store app wants "my biggest orders this month", and the owner insists the list must include an order placed a second ago. For each, choose a GSI or an LSI (or neither), give the index key, and say what you would check before creating it.`, checklist: [
      'Chose a GSI for (a), keyed on the UPI reference, and noted it is eventually consistent',
      'Recognised that (b) needs strongly consistent reads on an alternate sort key, which only an LSI or the table itself can give',
      'Checked that an LSI must be defined when the table is created, so it is not an option for the existing kl-orders',
      'Checked the 10 GB item collection limit before choosing an LSI',
      'Considered a cheaper alternative for (b), such as reading the month with a Query and sorting in the app'
    ], model: `**(a) GSI.** Add GSI3 with \`GSI3PK = UPIREF#<reference>\` (only payment items carry it, so the index is sparse) and project what the reconciliation needs. A Query on it finds the payment in one read. It is eventually consistent, which is fine because the bank's callback arrives well after the payment was written; if it ever arrives first, retry after a short delay.

**(b) Probably neither.** Strongly consistent reads on an alternate sort key need an LSI, and an LSI on \`totalInr\` would have had to be defined when \`kl-orders\` was created; it cannot be added now, and it would cap every store's item collection at 10 GB for good. A store places a few dozen orders a month, so a strongly consistent Query of \`begins_with(SK, ORDER#2026-12)\` reads them in a few read units and the app sorts by \`totalInr\`. Only if this were a high-volume pattern on a new table would an LSI be worth its limits.` },
    { type: 'widget', widget: 'ddb-modeller', preset: 'kl-orders', prompt: `Open the kl-orders preset and note the cost of "Order by ID". Then delete GSI1 (and the order's GSI1 key templates) and run the patterns again. What does the modeller do with the pattern now, and what does one lookup cost at the projected volume?`, model: `With GSI1 the pattern is a Query on the index that reads one entry: 0.5 read units. Without it no key can answer the question, so the modeller falls back to a Scan with a filter on orderId: it reads every item to return one. At the projected volume of about 24 million items (about 6.3 GB) that is roughly 6,500 pages and about 830,000 read units for every lookup, while the index costs one extra write unit per order write and the storage of its copy.` }
  ],
  mistakes: [
    { mistake: `Using \`Scan\` with a filter as a lookup ("find the order with this ID"), because it works on a development table with 50 items.`, fix: `A Scan's cost grows with the table, not the answer. Give every request-path pattern a key: a composite sort key on the table or a GSI. Keep Scans for exports, migrations and admin jobs, rate-limited, or export the table to S3 for analysis.` },
    { mistake: `Expecting a filter or projection expression to make a Query cheaper.`, fix: `Both run after the read, so the read units are the same. Move the condition into the key condition (for example a date in the sort key) or into a sparse index, and watch \`ScannedCount\` against \`Count\` in your logs.` },
    { mistake: `Reading only the first page, or treating \`Limit\` as "return N matching items" when a filter is present.`, fix: `Loop until the response has no \`LastEvaluatedKey\` (SDK paginators do this), and remember that \`Limit\` counts items read before the filter. Pages can be empty and still have a next key.` },
    { mistake: `Writing an item and immediately querying a GSI for it, or setting \`ConsistentRead\` on a GSI query.`, fix: `GSIs are eventually consistent only. Read your own write from the table by primary key (strongly consistent if needed) or use the values the write returned, and let screens that use an index tolerate a short delay.` },
    { mistake: `Projecting \`ALL\` into every index and adding an LSI "in case we need it", or giving a provisioned GSI less write capacity than its table.`, fix: `Project what the pattern needs, because every projected attribute is stored again and every change to it is an index write. Prefer GSIs; an LSI limits every item collection to 10 GB for the life of the table. In provisioned mode an index short of write capacity throttles writes to the table.` }
  ],
  production: [
    `### Put numbers on the choice
Without GSI1, an order-by-ID lookup at KiranaLoop's projected 24 million items (about 6.3 GB) would be a Scan of about 830,000 read units: {{cost:ddb.ondemand.rru.million * 0.83}} for every single lookup. With GSI1 it is half a read unit, {{cost:ddb.ondemand.rru.million * 0.5}} per million lookups. The index is not free: each new order and each status change also writes the index entry, so 9 million orders a year with three status changes each add about 36 million index writes, {{cost:ddb.ondemand.wru.million * 36}} a year, plus storage of the copy at {{price:ddb.storage.gbmonth}}. With \`KEYS_ONLY\` status changes would not touch GSI1, but every lookup would need a second request to the table; at these volumes \`ALL\` is the simpler choice.

### Operating indexes and pages
- Add a GSI to a busy table off-peak. The table stays available and DynamoDB does not charge for the reads it makes to build the index, but a skewed index key can throttle writes to the table while the backfill runs: watch \`OnlineIndexPercentageProgress\` and the table's throttling metrics, and be ready to delete the half-built index. Items whose index key has the wrong type or an empty string are left out of the index.
- Return \`LastEvaluatedKey\` from an API as an opaque, base64-encoded cursor, and sign or encrypt it if the key values are sensitive (they contain store IDs).
- Log \`ScannedCount\`, \`Count\` and consumed capacity in tests, and alarm on read units per index, so an accidental Scan shows up before the bill does.
- For reports across all stores, do not Scan the production table: export it to S3, which consumes no read capacity (it needs point-in-time recovery, {{lesson:m07-l9}}), or stream changes to an analytics store.`
  ],
  deeper: [
    `### Multi-attribute keys for GSIs (since 19 November 2025)
A GSI key can now be built from up to four partition key attributes and four sort key attributes, each keeping its own type, instead of a concatenated string such as \`ORDER#2026-12-23#ORD-2026-000187\`. A query must give every partition key attribute with \`=\` and can then use the sort key attributes from left to right, with any range condition on the last one used. Because the index reads existing attributes, it can be added without backfilling synthetic keys first. It applies only to GSIs: the table's own key is still one partition key and one sort key, so the composite strings in \`kl-orders\` remain the way to model the table itself.

### What an LSI fetch costs
When an LSI query asks for attributes the index does not project, the charge is the index entries (added up and rounded to 4 KB) **plus** each fetched table item rounded up to 4 KB on its own. Four 300-byte items fetched this way cost 4 KB for the index part plus 16 KB for the table part. Project anything an LSI query reads often.

### Parallel Scan
A Scan reads one partition at a time. For a migration you can split it into segments (\`Segment\` and \`TotalSegments\`) handled by parallel workers; segments are assigned by partition key hash, so they can be uneven. Use \`Limit\` and a rate limiter so the job stays below what production traffic needs.

### Counting
\`Select=COUNT\` returns how many items matched but reads, and charges, every item it counts. A store's "orders this month" counter that the dashboard shows constantly is cheaper as a number kept on the store profile and updated with \`ADD\` on each order, or computed from DynamoDB Streams ({{lesson:m07-l8}}).`
  ],
  interview: {
    answer: `A local secondary index keeps the table's partition key and adds a different sort key. It must be created with the table, supports strongly consistent reads, shares the table's capacity, and limits each partition key value to 10 GB across the table and its LSIs. A global secondary index can use any attributes as its keys, can be added or removed at any time, has its own partitions and capacity, and is always eventually consistent; every table write that touches it costs extra write units. I default to GSIs, project only what the queries need, and keep LSIs for the rare case of strongly consistent reads on an alternate sort key with small item collections.`,
    followups: [
      { q: 'Why is a Query with a filter still slow and expensive?', a: 'The filter runs after DynamoDB has read up to 1 MB per page, so you pay for everything read and may page through many nearly empty results. The fix is in the key design: put the condition into the sort key, or into a sparse GSI that only holds the matching items.' },
      { q: 'How do you paginate DynamoDB results in a REST API?', a: 'Return the LastEvaluatedKey as an opaque cursor and accept it back as ExclusiveStartKey; there is no offset. The page size comes from Limit, the order from the sort key, and the client stops when no cursor is returned. I encode, and if needed sign, the cursor so clients cannot tamper with key values.' }
    ]
  },
  recall: {
    line: 'Query = PK equality + one sort key condition, items added up then rounded to 4 KB · Scan = every item · filters and projections never cut read units · 1 MB per page before filters; LastEvaluatedKey → ExclusiveStartKey · GSI: any key, any time, eventually consistent, extra writes · LSI: same PK, at creation only, strong reads, 10 GB per PK.',
    cards: [
      { front: 'Does a filter expression reduce the read units of a Query?', back: 'No. It runs after the items are read and before they are returned, so the Query costs the same; only Count drops below ScannedCount.' },
      { front: 'How much does one Query or Scan call read, and how do you get the rest?', back: 'Up to 1 MB (or Limit items), measured before any filter. Send LastEvaluatedKey back as ExclusiveStartKey until a response has none; pages can be empty and still have a next key.' },
      { front: 'GSI versus LSI in one line each?', back: 'GSI: any key attributes, add or delete any time, own capacity, eventually consistent only. LSI: same partition key, defined only at table creation, strongly consistent reads allowed, 10 GB per partition key value.' },
      { front: 'What does a GSI cost on a table write?', back: '1 write unit for a new or removed index entry or a projected attribute change, 2 when an index key changes (delete plus put), 0 when the index is untouched; more for entries over 1 KB.' }
    ]
  },
  quick: [
    { id: 'm07-l6-q1', type: 'single', stem: 'A Query reads 40 orders with a combined size of 16 KB, and its filter expression keeps 3 of them. How many read units does the eventually consistent Query consume?', options: [
      { text: '2', correct: true, why: 'Query adds the sizes of everything it reads (16 KB), rounds up to 4 KB blocks (4 blocks) and charges 0.5 per block. The filter does not change it.' },
      { text: '0.5, because only 3 small orders are returned', correct: false, why: 'Capacity is charged on what is read, not on what the filter returns.' },
      { text: '20, half a unit per item read', correct: false, why: 'That is the per-item rule of GetItem and BatchGetItem; Query adds the sizes first and rounds once.' },
      { text: '4', correct: false, why: 'Four read units would be the strongly consistent price for 16 KB.' }
    ] },
    { id: 'm07-l6-q2', type: 'multi', stem: 'Which two statements about local secondary indexes are true? (Choose two.)', options: [
      { text: 'They can only be defined when the table is created', correct: true, why: 'CreateTable is the only place to define an LSI; it can never be added or removed later.' },
      { text: 'They support strongly consistent reads', correct: true, why: 'Unlike GSIs, LSIs share the table\'s partitions and can serve strongly consistent Queries.' },
      { text: 'They have their own provisioned throughput, separate from the table', correct: false, why: 'LSIs use the table\'s capacity; GSIs have their own.' },
      { text: 'They can use a different partition key from the table', correct: false, why: 'That is a GSI. An LSI keeps the table\'s partition key and changes only the sort key.' }
    ] },
    { id: 'm07-l6-q3', type: 'short', stem: 'A Query response contains `LastEvaluatedKey`. Which request parameter do you set to that value to get the next page?', accept: ['ExclusiveStartKey', 'exclusive start key', '--exclusive-start-key', 're:^(--)?exclusive[-_ ]?start[-_ ]?key$'], explain: 'Send the previous LastEvaluatedKey as ExclusiveStartKey (CLI `--exclusive-start-key`) and repeat until a response has no LastEvaluatedKey.' }
  ],
  refs: [
    { title: 'Querying tables in DynamoDB: key condition and filter expressions (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Query.KeyConditionExpressions.html' },
    { title: 'Using Global Secondary Indexes in DynamoDB (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html' },
    { title: 'Local secondary indexes (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/LSI.html' }
  ]
}]);
