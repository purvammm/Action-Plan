/* Lesson 7.5: DynamoDB keys, partitions and consistency (tables, items and the 400 KB limit, partition and
   sort keys, partitions and hot keys, adaptive capacity, eventually versus strongly consistent reads,
   conditional writes and optimistic locking). Task m07b. */
COURSE.addLessons('m07', [{
  id: 'm07-l5',
  num: '7.5',
  title: 'DynamoDB keys, partitions and consistency',
  minutes: 60,
  label: 'Core',
  prereqs: ['m07-l1', 'm06-l1'],
  exam: ['3.3', '4.3'],
  simple: `DynamoDB stores items, which are like rows without a fixed list of columns, and finds each item by its key. The partition key decides which storage partition holds an item, and the sort key keeps related items in order inside it, so one request can read a store's whole order history. Reads are eventually consistent unless you ask for a strongly consistent read, and a conditional write lets you say "only if nothing has changed", which stops two writers from overwriting each other.`,
  analogy: {
    text: `Think of a wholesale market with hundreds of numbered godowns. The clerk at the gate takes a trader's name, works out from it which godown holds that trader's goods, and inside that godown the sacks are stacked in order of their labels. Every godown has one loading bay that can move only so many sacks a minute: if half the city wants the same trader's sugar on Diwali morning, that bay has a queue while the others stand idle. And a careful clerk hands over 30 sacks only after checking that the register still shows at least 30.`,
    limit: `In a real market you can wander in and look around; in DynamoDB you can only ask for goods by the trader's name (or pay to search every godown), and DynamoDB itself adds godowns and moves stock between them without telling you.`
  },
  how: [
    `### Tables, items and attributes
An {{term:Amazon DynamoDB}} table holds **items**; each item is a set of **attributes**, each a name with a typed value: string (\`S\`), number (\`N\`, up to 38 digits, sent as a string), binary (\`B\`), Boolean, null, map, list, or a set of strings, numbers or binaries. Only the primary key is declared when you create the table. Every other attribute is per item, so a store profile and a stock item can sit in the same table with different attributes. In Oracle the \`CREATE TABLE\` statement fixes the columns of every row; here the closest thing to a schema is your application code.

An item can be at most **400 KB**, and the attribute **names count**: the size is the UTF-8 bytes of every name plus every value. \`qty\` holding 34 is 5 bytes (3 for the name, 2 for the number); \`reorderLevel\` holding 12 is 14 bytes, most of it name. Size also sets the price of every request: a read unit covers up to 4 KB, a write unit up to 1 KB. Large things, such as an invoice PDF, belong in S3 with their key stored in the item (Module 6).

### The primary key: partition key and sort key
The primary key is either a **{{term:partition key}}** alone or a partition key plus a **{{term:sort key}}**. Key attributes must be strings, numbers or binaries, a partition key value can be up to 2,048 bytes and a sort key value up to 1,024 bytes, and no two items can share the same full key. A key cannot be changed in place: "moving" an item means deleting it and putting a new one.

DynamoDB feeds the partition key value into an internal hash function, and the result picks the partition that stores the item. Items with the same partition key value form an **{{term:item collection}}**, kept in sort-key order: strings by their UTF-8 bytes, numbers by value. That order is what makes range reads cheap.

KiranaLoop's table \`kl-orders\` uses the generic key names \`PK\` and \`SK\`, because several item types share it ({{lesson:m07-l7}} explains why). For store ST-PUN-0042 the profile is \`PK=STORE#ST-PUN-0042, SK=PROFILE\`, each stock item is \`SK=STOCK#PR-ATTA-5KG\`, and each order is \`SK=ORDER#2026-12-23#ORD-2026-000187\`. One partition key value, three kinds of item, all in one collection.`,
    { type: 'diagram', id: 'm07-l5-d1', title: 'How kl-orders finds an item', desc: 'The order service sends a request with the partition key STORE#ST-PUN-0042. DynamoDB\'s request router hashes the partition key value and sends the request to the one partition that holds that value, here partition 2. Partitions 1 and 3 hold other stores, for example STORE#ST-HYD-0015 and STORE#ST-BLR-0009. Inside partition 2 the item collection for STORE#ST-PUN-0042 is kept in sort-key order: the ORDER# items, then PROFILE, then the STOCK# items. Each partition is replicated across several Availability Zones and serves at most 3,000 read units and 1,000 write units per second, whatever the table\'s total capacity.', w: 4, h: 3,
      groups: [
        { label: 'DynamoDB in ap-south-1', from: [1, 0], to: [3, 2], kind: 'region' },
        { label: 'STORE#ST-PUN-0042, in SK order', from: [3, 0], to: [3, 2], kind: 'plain' }
      ],
      nodes: [
        { id: 'app', label: 'Order service', sub: 'GetItem or Query with PK', icon: 'server', at: [0, 1] },
        { id: 'router', label: 'Request router', sub: 'hash(PK) picks a partition', icon: 'router', at: [1, 1] },
        { id: 'p1', label: 'Partition 1', sub: 'STORE#ST-HYD-0015 and others', icon: 'disk', at: [2, 0], tone: 'muted' },
        { id: 'p2', label: 'Partition 2', sub: 'max 3,000 RCU and 1,000 WCU a second', icon: 'disk', at: [2, 1], tone: 'accent' },
        { id: 'p3', label: 'Partition 3', sub: 'STORE#ST-BLR-0009 and others', icon: 'disk', at: [2, 2], tone: 'muted' },
        { id: 'orders', label: 'ORDER# items', sub: 'sort key: ORDER#, date, order ID', icon: 'file', at: [3, 0] },
        { id: 'profile', label: 'PROFILE', sub: 'store name, city, plan', icon: 'file', at: [3, 1] },
        { id: 'stock', label: 'STOCK# items', sub: 'sort key: STOCK#, product ID', icon: 'file', at: [3, 2] }
      ],
      edges: [
        { from: 'app', to: 'router', label: 'PK=STORE#ST-PUN-0042' },
        { from: 'router', to: 'p2', label: 'hash' },
        { from: 'router', to: 'p1', style: 'dotted' },
        { from: 'router', to: 'p3', style: 'dotted' },
        { from: 'p2', to: 'profile', style: 'dashed', label: 'holds' }
      ] },
    `### Partitions, hot keys and adaptive capacity
A partition is storage on SSDs, replicated across several Availability Zones, that DynamoDB creates, splits and moves on its own as data grows or throughput rises. You never see partitions, but you feel their limit: **one partition serves at most 3,000 read units and 1,000 write units per second**, in on-demand and provisioned mode alike. A table with a large total capacity still throttles a request that lands on an overloaded partition.

A **{{term:hot partition}}** comes from a partition key that concentrates traffic. Key orders on \`STATUS#<status>\` and every new order in a festival sale lands on \`STATUS#PLACED\`; key them on the date and today's partition takes every write. The {{term:throttling}} error names the cause: a \`ProvisionedThroughputExceededException\` or \`ThrottlingException\` whose reason is \`TableWriteKeyRangeThroughputExceeded\`.

DynamoDB softens uneven traffic with **{{term:adaptive capacity}}**, which is on for every table, free and instant. It gives a busy partition more of the table's capacity, moves frequently accessed items onto partitions of their own, and can split an item collection by sort key ranges, unless the traffic follows a steadily increasing or decreasing sort key, or the table has a local secondary index. It cannot lift one key above 3,000 read units and 1,000 write units a second. Provisioned tables also keep up to 300 seconds of unused capacity as burst capacity. The design rule follows: pick a partition key with many values and traffic spread across them. \`STORE#<storeId>\` gives about 20,000 values, and even the busiest store stays far below the limits.

### Two kinds of read
A write that returns HTTP 200 is durable, and every read returns only committed data. What differs is how fresh it is:`,
    { type: 'table', caption: 'Read consistency options in DynamoDB', head: ['Read', 'How you ask', 'What you get', 'Cost per 4 KB', 'Available on'], rows: [
      ['Eventually consistent (default)', 'Nothing to set', 'May miss a write that finished a moment ago; a repeat shortly after returns it', '0.5 read unit', 'Tables, local and global secondary indexes, streams'],
      ['{{term:strongly consistent read}}', '`ConsistentRead=true` (CLI `--consistent-read`)', 'Reflects every write that succeeded before the read', '1 read unit', 'Tables and local secondary indexes only; never global secondary indexes or streams'],
      ['Transactional read', '`TransactGetItems` ({{lesson:m07-l8}})', 'A consistent snapshot of up to 100 items', '2 read units', 'Tables']
    ] },
    `### Conditional writes and optimistic locking
\`PutItem\`, \`UpdateItem\` and \`DeleteItem\` accept a **condition expression** that DynamoDB checks against the current item with that key, in the same atomic step as the write. If it is false, nothing changes, the call fails with \`ConditionalCheckFailedException\` (HTTP 400), and the request **still consumes write units** for the item's size. Three conditions do most of the work in KiranaLoop:

- \`attribute_not_exists(PK)\`: create order ORD-2026-000187 only if that key is new, so a retried request cannot overwrite it.
- \`qty >= :n\` with \`SET qty = qty - :n\`: sell four bags of atta only if four are in stock. This **{{term:conditional write}}** is what the Module 7 lab uses to prove that 20 concurrent writers cannot oversell.
- \`version = :seen\` with \`SET ..., version = :next\`: **{{term:optimistic locking}}**. The application reads the item (version 7), computes new values, and writes them only if the version is still 7. If another writer got there first, the condition fails, and the application re-reads and retries, a limited number of times.

In Oracle you would \`SELECT ... FOR UPDATE\` and hold a row lock until \`COMMIT\`. DynamoDB has no locks to hold between requests: a single \`UpdateItem\` is already atomic, so a change that does not depend on what you read (\`SET qty = qty + :delivered\`) needs no version at all. Locking matters only when your code reads, decides and writes back. Add \`ReturnValuesOnConditionCheckFailure=ALL_OLD\` and the failure carries the current item, so the retry needs no extra read. For several items at once, use a transaction ({{lesson:m07-l8}}).`,
    { type: 'diagram', kind: 'sequence', id: 'm07-l5-d2', title: 'Optimistic locking on one stock item', desc: 'The store app and the distributor app both read stock item STOCK#PR-RICE-10KG of store ST-PUN-0042 and see quantity 40 at version 1. The store app writes quantity 37 with the condition version equals 1, and DynamoDB accepts it and sets version 2. The distributor app then writes quantity 60 with the same condition, version equals 1; DynamoDB rejects it with ConditionalCheckFailedException and returns the current item, quantity 37 at version 2. The distributor app recomputes 37 plus 20 and writes quantity 57 with the condition version equals 2, which succeeds and sets version 3. Neither change is lost.',
      actors: ['Store app', 'kl-orders', 'Distributor app'],
      steps: [
        { from: 0, to: 1, label: 'GetItem: qty 40, version 1' },
        { from: 2, to: 1, label: 'GetItem: qty 40, version 1' },
        { from: 0, to: 1, label: 'SET qty 37, version 2 IF version = 1' },
        { from: 1, to: 0, label: 'OK', style: 'dashed' },
        { from: 2, to: 1, label: 'SET qty 60, version 2 IF version = 1' },
        { from: 1, to: 2, label: 'ConditionalCheckFailed + current item (37, v2)', style: 'dashed' },
        { note: 'recompute from the returned item: 37 + 20', at: 2 },
        { from: 2, to: 1, label: 'SET qty 57, version 3 IF version = 2' },
        { from: 1, to: 2, label: 'OK', style: 'dashed' }
      ] }
  ],
  examples: [
    {
      title: 'Keys, consistency and conditional writes on kl-orders',
      intro: `Real output from AWS Emulator. The commands create \`kl-orders\` in on-demand mode, put three items in one item collection, read a stock item both ways, and then let DynamoDB refuse five requests it should refuse. Before you run it, predict the read units of the two \`get-item\` calls.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# A table declares only its key schema; every other attribute belongs to the item
aws dynamodb create-table --table-name kl-orders \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --billing-mode PAY_PER_REQUEST \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'TableDescription.[TableName,TableStatus,BillingModeSummary.BillingMode]' --output text
aws dynamodb wait table-exists --table-name kl-orders

# Two item types under one partition key value
aws dynamodb put-item --table-name kl-orders --return-consumed-capacity TOTAL --query ConsumedCapacity.CapacityUnits \\
  --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"},"storeName":{"S":"Sharma Kirana Stores"},"city":{"S":"Pune"}}'
aws dynamodb put-item --table-name kl-orders --return-consumed-capacity TOTAL --query ConsumedCapacity.CapacityUnits \\
  --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"},"productName":{"S":"Whole wheat atta, 5 kg"},"qty":{"N":"34"},"reorderLevel":{"N":"12"}}'

# The same read, eventually and strongly consistent
aws dynamodb get-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}' \\
  --return-consumed-capacity TOTAL --query '[Item.qty.N, ConsumedCapacity.CapacityUnits]' --output text
aws dynamodb get-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}' \\
  --consistent-read --return-consumed-capacity TOTAL --query '[Item.qty.N, ConsumedCapacity.CapacityUnits]' --output text

# Create the order only if its key is new: the retried request is refused
ORDER='{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-23#ORD-2026-000187"},"orderId":{"S":"ORD-2026-000187"},"status":{"S":"PLACED"},"totalInr":{"N":"4860"}}'
aws dynamodb put-item --table-name kl-orders --item "$ORDER" --condition-expression 'attribute_not_exists(PK)' \\
  --return-consumed-capacity TOTAL --query ConsumedCapacity.CapacityUnits
aws dynamodb put-item --table-name kl-orders --item "$ORDER" --condition-expression 'attribute_not_exists(PK)'

# Sell 30 bags only if 30 are in stock; the check and the write are one atomic step
aws dynamodb update-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}' \\
  --update-expression 'SET qty = qty - :n' --condition-expression 'qty >= :n' \\
  --expression-attribute-values '{":n":{"N":"30"}}' --return-values UPDATED_NEW --query Attributes.qty.N --output text
aws dynamodb update-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}' \\
  --update-expression 'SET qty = qty - :n' --condition-expression 'qty >= :n' \\
  --expression-attribute-values '{":n":{"N":"30"}}' --return-values-on-condition-check-failure ALL_OLD \\
  --cli-error-format json 2>&1 | jq -c '{Code, qtyNow: .Item.qty.N}'

# Rules DynamoDB enforces: reserved words, fixed keys, the 400 KB limit
aws dynamodb update-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"}}' \\
  --update-expression 'SET status = :s' --expression-attribute-values '{":s":{"S":"ACTIVE"}}'
aws dynamodb update-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"}}' \\
  --update-expression 'SET #s = :s' --expression-attribute-names '{"#s":"status"}' \\
  --expression-attribute-values '{":s":{"S":"ACTIVE"}}' --return-values UPDATED_NEW --query Attributes.status.S --output text
aws dynamodb update-item --table-name kl-orders --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"}}' \\
  --update-expression 'SET SK = :s' --expression-attribute-values '{":s":{"S":"PROFILE#2"}}'
python3 -c 'import json; print(json.dumps({"PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "INVOICE#2026-12"}, "pdf": {"S": "x" * 409600}}))' > big-item.json
aws dynamodb put-item --table-name kl-orders --item file://big-item.json

# One Query reads the whole item collection, in sort-key order
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --return-consumed-capacity TOTAL \\
  --query '{SortKeys: Items[].SK.S, ReadUnits: ConsumedCapacity.CapacityUnits}'`, run: { id: 'm07-l5-keys', env: 'emulator', transcript: true } },
        { label: 'PowerShell', lang: 'powershell', illustrative: 'PowerShell variant of the strongly consistent read in the bash tab, which was run: lines continue with a backtick and the JSON stays in single quotes; if your PowerShell passes the inner double quotes on incorrectly, escape them as \\" or put the key in a file and use --key file://key.json', code: `aws dynamodb get-item --table-name kl-orders \`
  --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"}}' \`
  --consistent-read --return-consumed-capacity TOTAL --query 'ConsumedCapacity.CapacityUnits'` }
      ],
      after: `What to notice:

- Each \`put-item\` of a small item cost **1.0** write unit. The eventually consistent read cost **0.5** read units and the strongly consistent one **1.0**, for the same 34 bags.
- The second \`put-item\` of ORD-2026-000187 failed with **ConditionalCheckFailedException**: a retried "place order" request cannot overwrite or duplicate the order. On AWS that refused write still consumes write units.
- The first sale left 4 bags. The second asked for 30 and was refused; with \`ALL_OLD\` the error carries the current item, \`--cli-error-format json\` prints the error as JSON, and \`jq\` picks out the quantity, so a caller can tell the store owner "only 4 left" without another read.
- \`status\` is a reserved word, so the expression needs the placeholder \`#s\`. DynamoDB rejects any change to a key attribute (\`SK\`), and an item over 400 KB is refused outright.
- The Query returned the collection in sort-key order: \`ORDER#…\` before \`PROFILE\` before \`STOCK#…\`, because strings compare byte by byte. It cost one rounded 4 KB block (0.5 units) for three items, not 0.5 per item.
- AWS Emulator applies the same capacity rules as the documentation, but it never throttles: hot partitions cannot be shown here, which is why the try-it below uses the modeller.`
    },
    {
      title: 'Optimistic locking in Java: a lost update, then a versioned write',
      intro: `The store owner's app records a sale while the distributor's app records a delivery of the same rice. This program runs both against AWS Emulator three ways with the AWS SDK for Java 2.x: a plain read-change-write that loses an update, a versioned write that detects the conflict and retries from the item returned with the failure, and an update expression that needs no read at all. Predict the final quantity of part 1 before you read the output.`,
      tabs: [
        { label: 'StockVersionDemo.java', lang: 'java', code: `import java.util.Map;
import java.util.Optional;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeDefinition;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.BillingMode;
import software.amazon.awssdk.services.dynamodb.model.ConditionalCheckFailedException;
import software.amazon.awssdk.services.dynamodb.model.KeySchemaElement;
import software.amazon.awssdk.services.dynamodb.model.KeyType;
import software.amazon.awssdk.services.dynamodb.model.ResourceNotFoundException;
import software.amazon.awssdk.services.dynamodb.model.ReturnConsumedCapacity;
import software.amazon.awssdk.services.dynamodb.model.ReturnValue;
import software.amazon.awssdk.services.dynamodb.model.ReturnValuesOnConditionCheckFailure;
import software.amazon.awssdk.services.dynamodb.model.ScalarAttributeType;

/** Two apps change the same stock item: the store app records a sale, the distributor app a delivery. */
public class StockVersionDemo {
  static final String TABLE = "kl-orders";
  static final Map<String, AttributeValue> KEY = Map.of(
      "PK", AttributeValue.fromS("STORE#ST-PUN-0042"),
      "SK", AttributeValue.fromS("STOCK#PR-RICE-10KG"));

  record Stock(int qty, int version) {
    static Stock of(Map<String, AttributeValue> item) {
      return new Stock(Integer.parseInt(item.get("qty").n()), Integer.parseInt(item.get("version").n()));
    }
  }

  public static void main(String[] args) {
    try (DynamoDbClient ddb = DynamoDbClient.create()) {   // Region, credentials and endpoint come from the environment
      ensureTable(ddb);

      System.out.println("1) Read, change, write back, with no condition");
      reset(ddb);
      Stock seenBySale = read(ddb);
      Stock seenByDelivery = read(ddb);
      blindWrite(ddb, seenBySale.qty() - 3);              // store app: 3 bags sold
      blindWrite(ddb, seenByDelivery.qty() + 20);         // distributor app: 20 bags delivered
      System.out.printf("   final qty %d, but 40 - 3 + 20 = 57: the sale was lost%n", read(ddb).qty());

      System.out.println("2) Optimistic locking: write only if the version is still the one we read");
      reset(ddb);
      seenBySale = read(ddb);
      seenByDelivery = read(ddb);
      System.out.printf("   both apps read qty %d at version %d%n", seenBySale.qty(), seenBySale.version());
      versionedWrite(ddb, "store app", seenBySale, -3);
      Optional<Stock> conflict = versionedWrite(ddb, "distributor app", seenByDelivery, +20);
      for (int attempt = 2; conflict.isPresent() && attempt <= 3; attempt++) {
        conflict = versionedWrite(ddb, "distributor app, attempt " + attempt, conflict.get(), +20);
      }
      Stock end = read(ddb);
      System.out.printf("   final qty %d at version %d: both changes kept%n", end.qty(), end.version());

      System.out.println("3) No read needed: DynamoDB does the arithmetic and checks the rule");
      sell(ddb, 50);
      sell(ddb, 10);
    }
  }

  static Stock read(DynamoDbClient ddb) {   // strongly consistent: never decide from a stale copy
    return Stock.of(ddb.getItem(b -> b.tableName(TABLE).key(KEY).consistentRead(true)).item());
  }

  static void blindWrite(DynamoDbClient ddb, int qty) {
    ddb.updateItem(b -> b.tableName(TABLE).key(KEY).updateExpression("SET qty = :q")
        .expressionAttributeValues(Map.of(":q", num(qty))));
  }

  /** Empty when the write succeeded; the current item when another writer changed it first. */
  static Optional<Stock> versionedWrite(DynamoDbClient ddb, String who, Stock seen, int delta) {
    int qty = seen.qty() + delta;
    try {
      var r = ddb.updateItem(b -> b.tableName(TABLE).key(KEY)
          .updateExpression("SET qty = :q, version = :next")
          .conditionExpression("version = :seen")
          .expressionAttributeValues(Map.of(":q", num(qty), ":next", num(seen.version() + 1), ":seen", num(seen.version())))
          .returnValuesOnConditionCheckFailure(ReturnValuesOnConditionCheckFailure.ALL_OLD)
          .returnConsumedCapacity(ReturnConsumedCapacity.TOTAL));
      System.out.printf("   %s: qty %d -> %d, version %d -> %d (%.1f write unit)%n",
          who, seen.qty(), qty, seen.version(), seen.version() + 1, r.consumedCapacity().capacityUnits());
      return Optional.empty();
    } catch (ConditionalCheckFailedException e) {
      Stock now = Stock.of(e.item());                     // returned with the failure: no extra GetItem
      System.out.printf("   %s: ConditionalCheckFailedException, expected version %d, item is at version %d with qty %d%n",
          who, seen.version(), now.version(), now.qty());
      return Optional.of(now);
    }
  }

  static void sell(DynamoDbClient ddb, int bags) {
    try {
      var r = ddb.updateItem(b -> b.tableName(TABLE).key(KEY)
          .updateExpression("SET qty = qty - :n, version = version + :one")
          .conditionExpression("qty >= :n")
          .expressionAttributeValues(Map.of(":n", num(bags), ":one", num(1)))
          .returnValues(ReturnValue.UPDATED_NEW));
      System.out.printf("   sold %d: qty now %s%n", bags, r.attributes().get("qty").n());
    } catch (ConditionalCheckFailedException e) {
      System.out.printf("   sell %d refused: ConditionalCheckFailedException (not enough stock)%n", bags);
    }
  }

  static void reset(DynamoDbClient ddb) {
    ddb.putItem(b -> b.tableName(TABLE).item(Map.of(
        "PK", KEY.get("PK"), "SK", KEY.get("SK"), "productName", AttributeValue.fromS("Sona masoori rice, 10 kg"),
        "qty", num(40), "reorderLevel", num(8), "version", num(1))));
  }

  static void ensureTable(DynamoDbClient ddb) {   // the CLI tab creates kl-orders; this makes the program standalone
    try {
      ddb.describeTable(b -> b.tableName(TABLE));
    } catch (ResourceNotFoundException e) {
      ddb.createTable(b -> b.tableName(TABLE).billingMode(BillingMode.PAY_PER_REQUEST)
          .attributeDefinitions(AttributeDefinition.builder().attributeName("PK").attributeType(ScalarAttributeType.S).build(),
              AttributeDefinition.builder().attributeName("SK").attributeType(ScalarAttributeType.S).build())
          .keySchema(KeySchemaElement.builder().attributeName("PK").keyType(KeyType.HASH).build(),
              KeySchemaElement.builder().attributeName("SK").keyType(KeyType.RANGE).build()));
      ddb.waiter().waitUntilTableExists(b -> b.tableName(TABLE));
    }
  }

  static AttributeValue num(int n) { return AttributeValue.fromN(Integer.toString(n)); }
}`, run: { id: 'm07-l5-java-lock', env: 'java', emulator: true, timeout: 240 } }
      ],
      after: `What to notice:

- **Part 1** lost the sale: both apps read 40, and the second blind write replaced 37 with 60. Nothing failed, which is what makes lost updates dangerous.
- **Part 2** caught the conflict. The distributor app's write expected version 1, found version 2, and got \`ConditionalCheckFailedException\` with the current item attached. It recomputed from 37 and succeeded at version 3, so the final 57 keeps both changes. Each attempt, including the refused one, is a full write request.
- **Part 3** needed no version: \`SET qty = qty - :n\` with \`qty >= :n\` is one atomic step, so 50 bags sold and the next 10 were refused with 7 left. Use it whenever the new value can be computed by DynamoDB; keep versions for changes your code must decide, such as editing a whole stock record from a form.
- The Java client found the emulator through the \`AWS_ENDPOINT_URL\` environment variable. With the variable unset, the same program talks to DynamoDB in your account.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A large wholesale order item is 9 KB. What does one **strongly consistent** \`GetItem\` of it cost, and what does an eventually consistent one cost?`, options: [
      { text: '3 read units strongly consistent, 1.5 eventually consistent', correct: true, why: '9 KB rounds up to 12 KB, which is three 4 KB blocks: 3 units at one per block, or half that for an eventually consistent read.' },
      { text: '2.25 and 1.125 read units', correct: false, why: 'DynamoDB never charges part of a 4 KB block: the size is rounded up first.' },
      { text: '1 read unit either way', correct: false, why: 'One read unit covers only 4 KB of a strongly consistent read.' },
      { text: '9 read units, one per KB', correct: false, why: 'That is the write rule (1 KB per write unit). Reads are counted in 4 KB blocks.' }
    ] },
    { type: 'fill', prompt: `DynamoDB counts both attribute ___ and values towards the ___ KB item limit. A write of a 1.5 KB item costs ___ write units, and one partition serves at most ___ write units per second.`, answers: [['names', 'name', 'attribute names'], ['400', '400 KB'], ['2', 'two'], ['1000', '1,000', '1 000']], explain: `Item size is the UTF-8 bytes of every attribute name plus every value, up to 400 KB. Writes are rounded up to whole 1 KB units, so 1.5 KB costs 2. Each partition is capped at 1,000 write units and 3,000 read units per second, in both capacity modes.` },
    { type: 'widget', widget: 'ddb-modeller', preset: 'hot-partition', prompt: `Open the preset: orders are stored under \`PK = STATUS#<status>\`. Look at the partition load at the festival sale peak. Which key values are hot, by how much, and what happens to the "orders for a store by date" and "order by ID" patterns?`, model: `STATUS#PLACED needs about 2,400 write units a second at the peak and STATUS#PACKED about 1,200, both above the 1,000 that one partition can serve, so those writes are throttled however much capacity the table has. Both other patterns turn into Scans, because neither request knows the status. Keying orders on STORE#<storeId> spreads the writes over about 20,000 values, and a list of orders by status becomes a per-store index ({{lesson:m07-l6}} and {{lesson:m07-l7}}).` }
  ],
  mistakes: [
    { mistake: `Choosing a partition key with few values, or one value that takes most of the traffic: order status, today's date, the city, or a single \`COUNTER\` item that hands out order numbers.`, fix: `Use a key with many values and spread traffic, such as \`STORE#<storeId>\`. When one logical key must take more than 1,000 writes a second, shard it (\`#0\` to \`#9\` suffixes) or hand out ID blocks. Check real traffic with CloudWatch Contributor Insights.` },
    { mistake: `Reading an item, changing it in Java and writing it back with no condition, so two apps adjusting the same stock silently lose one change.`, fix: `Let DynamoDB do the arithmetic (\`SET qty = qty - :n\` with \`qty >= :n\`), or add a version attribute and write with \`version = :seen\`. The Enhanced Client's \`@DynamoDbVersionAttribute\` adds that condition for you.` },
    { mistake: `Treating \`ConditionalCheckFailedException\` like a network error and retrying the same request in a loop.`, fix: `It is an answer, not a fault: "already exists", "not enough stock" or "someone else changed it". Re-read (or use the item returned with \`ALL_OLD\`), decide again, and cap the retries. The SDK retries throttling and server errors, not failed conditions, and each refused write is still billed.` },
    { mistake: `Storing invoice PDFs, images or ever-growing lists inside items, or long attribute names copied from Java fields.`, fix: `Keep items small: large objects in S3 with a pointer, one item per order instead of a growing list. Short, readable names matter most when they push an item across a 1 KB or 4 KB boundary.` },
    { mistake: `Writing an item and reading it back at once with a default (eventually consistent) read, or asking a global secondary index for a strongly consistent read.`, fix: `Use \`ConsistentRead=true\` on the table for read-your-own-write paths, or use the values your write returned (\`ReturnValues=ALL_NEW\`). Global secondary indexes are always eventually consistent.` }
  ],
  production: [
    `### The key decides how far you can scale
On-demand capacity removes capacity planning, not partition limits: a key that concentrates writes throttles in both modes. Alarm on \`ThrottledRequests\` and the key-range metrics (\`WriteKeyRangeThroughputThrottleEvents\`), and switch on CloudWatch Contributor Insights in its throttled-keys mode, which shows the exact keys that were refused.

### Consistency is a cost decision
A strongly consistent read costs twice an eventually consistent one. KiranaLoop's projected 9 million orders a year, each checking about five stock items before payment, make 45 million small reads: {{cost:ddb.ondemand.rru.million * 45}} a year strongly consistent against {{cost:ddb.ondemand.rru.million * 22.5}} eventually consistent, at {{price:ddb.ondemand.rru.million}} on demand. Small today, but the factor of two applies to every read the platform makes. Pay for strong reads where a stale answer is wrong (stock before payment, a balance), and use eventual reads for catalogue pages and order history.

### Item size and storage
Storage costs {{price:ddb.storage.gbmonth}} beyond the free allowance, and each item carries 100 bytes of overhead. Fifteen million stock items of about 190 bytes are under 5 GB, so size mostly matters through request units: a 4.1 KB item costs twice as much to read as a 4.0 KB one.

### Security
IAM can confine a caller to its own partition key with the \`dynamodb:LeadingKeys\` condition key and the \`ForAllValues\` qualifier ({{lesson:m02-l1}}), for example a store-facing role that may only touch \`STORE#\` items of its own store. Such a policy must not allow \`Scan\`, because a Scan has no partition key to check. Reach DynamoDB from private subnets through the free gateway endpoint ({{lesson:m03-l5}}).`
  ],
  deeper: [
    `### Why strongly consistent reads cost more (simplified)
The 2022 USENIX ATC paper on DynamoDB, written by its engineers, describes each partition as a replication group: replicas in different Availability Zones that elect a leader with Multi-Paxos. Writes go to the leader, which acknowledges once a quorum of replicas has written the change to its log. Only the leader serves strongly consistent reads; any replica can serve an eventually consistent read, and a replica that is a few milliseconds behind returns the older value. That is a simplification of a published design, not a contract: rely on the documented guarantees in the table above, not on the internals.

### Sort order is byte order
String sort keys compare UTF-8 bytes from the left, so \`ORD-2026-000187\` needs its zero padding (otherwise \`ORD-2026-99\` sorts after \`ORD-2026-187\`) and dates must be ISO 8601 (\`2026-12-23\`), never \`23/12/2026\`. Uppercase letters sort before lowercase, and \`#\` sorts before letters and digits.

### Splits and the limits of adaptive capacity
DynamoDB splits a partition when it fills or stays hot. A split by sort key ranges helps when traffic hits different sort keys of one collection, but not when every write targets the newest sort key (such as a timestamp), because the hot spot moves along with each new item. In a table with a local secondary index no item collection can be split at all.

### Sequential order numbers
\`ORD-2026-000187\` looks like an Oracle sequence. DynamoDB has none: a single counter item updated with \`ADD\` would be one key capped at 1,000 writes a second. Allocate blocks of numbers to each server, or use time-ordered random IDs internally and a human-friendly number only for display.`
  ],
  interview: {
    answer: `The partition key is hashed to pick a partition, and items that share it form an item collection sorted by the sort key, so one Query reads a range, such as a store's December orders. Each partition serves at most 3,000 read and 1,000 write units a second in either capacity mode, so I choose a partition key with many values and even traffic, like the store ID, never a status or a date. Reads are eventually consistent by default at half price; I ask for strongly consistent reads on the table only where stale data would be wrong. For concurrent updates I use conditional writes: a version check for optimistic locking, or qty >= :n so stock can never go negative.`,
    followups: [
      { q: 'What happens when one key gets more traffic than a partition can serve?', a: 'Requests to that key are throttled with a KeyRangeThroughputExceeded reason, even if the table has spare capacity. Adaptive capacity can isolate the hot item on its own partition, but one key still tops out at 3,000 read and 1,000 write units a second. The fixes are design changes: shard the key, cache hot reads, or remodel so the traffic spreads.' },
      { q: 'Optimistic or pessimistic locking in DynamoDB?', a: 'Optimistic when conflicts are rare and a retry is cheap: a version attribute and a condition expression, with a capped retry. There is no SELECT FOR UPDATE; for changes across several items I use TransactWriteItems, and for long critical sections a lock item with a lease and an expiry. Often no lock is needed at all, because a single update expression is atomic.' }
    ]
  },
  recall: {
    line: 'Item ≤ 400 KB, names included · PK hashed to a partition; same PK = item collection in SK order · partition ≤ 3,000 RCU and 1,000 WCU a second, any mode · eventual 0.5, strong 1, transactional 2 units per 4 KB · strong reads only on tables and LSIs · failed conditions still cost write units.',
    cards: [
      { front: 'What counts towards the 400 KB DynamoDB item limit?', back: 'The UTF-8 bytes of every attribute name plus every attribute value. Large objects belong in S3 with a pointer in the item.' },
      { front: 'What is the throughput limit of one DynamoDB partition, and does on-demand mode remove it?', back: '3,000 read units and 1,000 write units per second. No: it applies in on-demand and provisioned mode, and one key can never exceed it.' },
      { front: 'Where can you use strongly consistent reads, and what do they cost?', back: 'On tables and local secondary indexes only, never on global secondary indexes or streams. One read unit per 4 KB, twice the eventually consistent price.' },
      { front: 'What does a write that fails its condition expression return and cost?', back: 'ConditionalCheckFailedException (HTTP 400), no change to the item, and write units for the item size. With ReturnValuesOnConditionCheckFailure=ALL_OLD it also returns the current item.' }
    ]
  },
  quick: [
    { id: 'm07-l5-q1', type: 'single', stem: 'During a festival sale KiranaLoop expects bursts of up to 1,000 new orders a second. Which partition key for order items spreads those writes best?', options: [
      { text: '`STORE#<storeId>`', correct: true, why: 'About 20,000 store IDs share the writes, and even the busiest store stays far below one partition\'s 1,000 write units a second.' },
      { text: '`STATUS#<status>`', correct: false, why: 'Every new order starts as PLACED, so one key takes the whole burst, the full limit of one partition before a single status change is written.' },
      { text: '`DATE#<orderDate>`', correct: false, why: 'All of today\'s orders write one key, so the whole burst lands on one partition.' },
      { text: '`CITY#<city>`', correct: false, why: 'Only three values: the busiest city would put hundreds of writes a second on one key, close to one partition\'s limit, with no room to grow.' }
    ] },
    { id: 'm07-l5-q2', type: 'multi', stem: 'Which two statements about strongly consistent reads are true? (Choose two.)', options: [
      { text: 'They cost one read unit per 4 KB, twice an eventually consistent read', correct: true, why: 'Eventually consistent reads cost half a unit per 4 KB.' },
      { text: 'They are available on tables and local secondary indexes, but not on global secondary indexes', correct: true, why: 'Global secondary indexes and streams are always eventually consistent.' },
      { text: 'They are the default for GetItem and Query', correct: false, why: 'Eventually consistent reads are the default; you set ConsistentRead to true.' },
      { text: 'They lock the item until the reader writes it back', correct: false, why: 'DynamoDB has no read locks. To protect a read-change-write, use a condition expression.' }
    ] },
    { id: 'm07-l5-q3', type: 'short', stem: 'How many write units does a successful `PutItem` of a 2.5 KB item consume on a table with no secondary indexes?', accept: ['3', 'three', '3 wcu', '3 units', '3 write units', 're:^3(\\.0)?\\s*(wcu|wru|write (capacity |request )?units?|units?)?$'], explain: 'Writes are counted in 1 KB units, rounded up: 2.5 KB becomes 3 KB, so 3 write units (6 in a transaction).' }
  ],
  refs: [
    { title: 'Partitions and data distribution in DynamoDB (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html' },
    { title: 'DynamoDB burst and adaptive capacity (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/burst-adaptive-capacity.html' },
    { title: 'DynamoDB read consistency (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html' }
  ]
}]);
