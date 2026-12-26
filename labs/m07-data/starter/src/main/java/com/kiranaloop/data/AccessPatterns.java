package com.kiranaloop.data;

import java.io.PrintStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.ConsumedCapacity;
import software.amazon.awssdk.services.dynamodb.model.GetItemRequest;
import software.amazon.awssdk.services.dynamodb.model.GetItemResponse;
import software.amazon.awssdk.services.dynamodb.model.QueryRequest;
import software.amazon.awssdk.services.dynamodb.model.QueryResponse;
import software.amazon.awssdk.services.dynamodb.model.ReturnConsumedCapacity;

/**
 * The six kl-orders access patterns of lesson 7.7, each one request on a key: four Queries and two GetItems, never a
 * Scan. Every request asks for ReturnConsumedCapacity INDEXES, so the output shows what the table and each index
 * charged. A Query follows LastEvaluatedKey until the last page and adds up the units of every page.
 */
public final class AccessPatterns {
  public static final String FROM = "2026-12-01";
  public static final String TO = "2026-12-23";

  /** One access pattern as a request that is ready to send: exactly one of get and query is set. */
  public record Pattern(int number, String name, String index, boolean strong, GetItemRequest get, QueryRequest query) {
    public String operation() {
      return get != null ? "GetItem" : "Query";
    }
  }

  /** What one pattern returned and what it cost. */
  public record Result(Pattern pattern, List<Map<String, AttributeValue>> items, int scanned, int pages,
      double units, Map<String, Double> unitsBy) {}

  private final DynamoDbClient ddb;
  private final String table;

  public AccessPatterns(DynamoDbClient ddb, String table) {
    this.ddb = ddb;
    this.table = table;
  }

  /** The six patterns for one store, one order and one product, in the order of lesson 7.7. */
  public List<Pattern> patterns(String storeId, String orderId, String productId) {
    return List.of(
        new Pattern(1, "Store profile", "table", false, storeProfile(storeId), null),
        new Pattern(2, "A store's orders by date, newest first", "table", false,
            null, ordersByDate(storeId, FROM, TO)),
        new Pattern(3, "Order by ID (the store is not known)", KlOrders.GSI1, false, null, orderById(orderId)),
        new Pattern(4, "Stock list for a store", "table", false, null, stockList(storeId)),
        new Pattern(5, "One stock item, before reserving it", "table", true, stockItem(storeId, productId), null),
        new Pattern(6, "Low-stock items for a store", KlOrders.GSI2, false, null, lowStock(storeId)));
  }

  /** 1. GetItem on the full primary key, eventually consistent. */
  GetItemRequest storeProfile(String storeId) {
    return GetItemRequest.builder().tableName(table)
        .key(KlOrders.key(KlOrders.storePk(storeId), "PROFILE"))
        .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES).build();
  }

  /** 2. The store's orders in a date range, newest first: the date sits inside the sort key. */
  QueryRequest ordersByDate(String storeId, String from, String to) {
    return QueryRequest.builder().tableName(table)
        .keyConditionExpression("PK = :pk AND SK BETWEEN :from AND :to")
        .expressionAttributeValues(Map.of(
            ":pk", KlOrders.s(KlOrders.storePk(storeId)),
            ":from", KlOrders.s("ORDER#" + from),
            ":to", KlOrders.s("ORDER#" + to + "~")))   // ~ sorts after every character of an order ID
        .scanIndexForward(false)
        .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES).build();
  }

  /** 3. One order by its ID alone, through GSI1 (index reads are always eventually consistent). */
  QueryRequest orderById(String orderId) {
    return QueryRequest.builder().tableName(table).indexName(KlOrders.GSI1)
        .keyConditionExpression("GSI1PK = :id AND GSI1SK = :t")
        .expressionAttributeValues(Map.of(":id", KlOrders.s("ORDER#" + orderId), ":t", KlOrders.s("ORDER")))
        .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES).build();
  }

  /** 4. Every stock item of the store: one item collection, one sort key prefix. */
  QueryRequest stockList(String storeId) {
    return QueryRequest.builder().tableName(table)
        .keyConditionExpression("PK = :pk AND begins_with(SK, :s)")
        .expressionAttributeValues(Map.of(":pk", KlOrders.s(KlOrders.storePk(storeId)), ":s", KlOrders.s("STOCK#")))
        .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES).build();
  }

  /** 5. One stock item before reserving it: strongly consistent, so it sees every write that has succeeded. */
  GetItemRequest stockItem(String storeId, String productId) {
    return GetItemRequest.builder().tableName(table)
        .key(KlOrders.key(KlOrders.storePk(storeId), KlOrders.stockSk(productId)))
        .consistentRead(true)
        .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES).build();
  }

  /** 6. The low-stock list from the sparse GSI2: only items below their reorder level carry its keys. */
  QueryRequest lowStock(String storeId) {
    return QueryRequest.builder().tableName(table).indexName(KlOrders.GSI2)
        .keyConditionExpression("GSI2PK = :p AND begins_with(GSI2SK, :s)")
        .expressionAttributeValues(Map.of(":p", KlOrders.s(KlOrders.lowStockPk(storeId)), ":s", KlOrders.s("STOCK#")))
        .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES).build();
  }

  public Result run(Pattern p) {
    Map<String, Double> by = new TreeMap<>();
    if (p.get() != null) {
      GetItemResponse r = ddb.getItem(p.get());
      double units = add(by, r.consumedCapacity());
      return new Result(p, r.hasItem() && !r.item().isEmpty() ? List.of(r.item()) : List.of(), r.hasItem() ? 1 : 0, 1, units, by);
    }
    List<Map<String, AttributeValue>> items = new ArrayList<>();
    int scanned = 0;
    int pages = 0;
    double units = 0;
    Map<String, AttributeValue> start = null;
    do {
      QueryRequest req = start == null ? p.query() : p.query().toBuilder().exclusiveStartKey(start).build();
      QueryResponse r = ddb.query(req);
      items.addAll(r.items());
      scanned += r.scannedCount();
      pages++;
      units += add(by, r.consumedCapacity());
      start = r.hasLastEvaluatedKey() && !r.lastEvaluatedKey().isEmpty() ? r.lastEvaluatedKey() : null;
    } while (start != null);
    return new Result(p, items, scanned, pages, units, by);
  }

  private static double add(Map<String, Double> by, ConsumedCapacity c) {
    if (c == null) {
      return 0;
    }
    if (c.table() != null && c.table().capacityUnits() != null && c.table().capacityUnits() > 0) {
      by.merge("table", c.table().capacityUnits(), Double::sum);
    }
    if (c.hasGlobalSecondaryIndexes()) {
      c.globalSecondaryIndexes().forEach((name, cap) -> by.merge(name, cap.capacityUnits(), Double::sum));
    }
    return c.capacityUnits() == null ? 0 : c.capacityUnits();
  }

  /** Runs all six and prints one line each, then what they returned. Returns the results for checks. */
  public List<Result> runAndPrint(String storeId, String orderId, String productId, PrintStream out) {
    List<Result> results = new ArrayList<>();
    out.printf("kl-orders: the six access patterns of lesson 7.7 for %s, with the read units DynamoDB reported%n", storeId);
    out.printf("%-2s %-40s %-8s %-6s %-8s %5s  %s%n", "#", "Access pattern", "Request", "Index", "Read", "Items", "Read units");
    int queries = 0;
    int gets = 0;
    double total = 0;
    for (Pattern p : patterns(storeId, orderId, productId)) {
      Result r = run(p);
      results.add(r);
      if (p.get() != null) {
        gets++;
      } else {
        queries++;
      }
      total += r.units();
      out.printf("%-2d %-40s %-8s %-6s %-8s %5d  %s%n", p.number(), p.name(), p.operation(), p.index(),
          p.strong() ? "strong" : "eventual", r.items().size(), units(r));
    }
    out.printf("6 patterns: %d Query, %d GetItem, 0 Scan; %s read units in total%n", queries, gets, fmt(total));
    out.println();
    for (Result r : results) {
      out.printf("%d. %s%n", r.pattern().number(), describe(r));
    }
    return results;
  }

  static String units(Result r) {
    StringBuilder b = new StringBuilder(fmt(r.units()));
    if (!r.unitsBy().isEmpty()) {
      b.append(" (");
      r.unitsBy().forEach((k, v) -> b.append(b.charAt(b.length() - 1) == '(' ? "" : ", ").append(k).append(' ').append(fmt(v)));
      b.append(')');
    }
    if (r.pages() > 1) {
      b.append(", ").append(r.pages()).append(" pages");
    }
    return b.toString();
  }

  static String fmt(double v) {
    return String.format(Locale.ROOT, "%.1f", v);
  }

  private static String text(Map<String, AttributeValue> item, String name) {
    AttributeValue v = item.get(name);
    if (v == null) {
      return "-";
    }
    return v.s() != null ? v.s() : v.n() != null ? v.n() : v.toString();
  }

  private static String inr(Map<String, AttributeValue> item) {
    return String.format(Locale.ROOT, "₹%,d", Long.parseLong(text(item, "totalInr")));
  }

  private static String describe(Result r) {
    List<Map<String, AttributeValue>> items = r.items();
    if (items.isEmpty()) {
      return "nothing found";
    }
    return switch (r.pattern().number()) {
      case 1 -> text(items.get(0), "storeName") + ", " + text(items.get(0), "area") + ", " + text(items.get(0), "city")
          + " (owner " + text(items.get(0), "ownerName") + ", plan " + text(items.get(0), "plan") + ")";
      case 2 -> items.size() + " orders from " + FROM + " to " + TO + ", newest first: " + text(items.get(0), "orderId") + " ("
          + text(items.get(0), "SK").substring(6, 16) + ", " + text(items.get(0), "status") + ", " + inr(items.get(0))
          + ") down to " + text(items.get(items.size() - 1), "orderId") + " (" + text(items.get(items.size() - 1), "SK").substring(6, 16) + ")";
      case 3 -> text(items.get(0), "orderId") + " belongs to " + text(items.get(0), "PK").substring(6) + ": "
          + text(items.get(0), "status") + ", " + inr(items.get(0)) + ", placed " + text(items.get(0), "placedAt");
      case 4 -> items.size() + " stock items, " + items.stream().filter(i -> i.containsKey("GSI2PK")).count()
          + " of them below their reorder level";
      case 5 -> text(items.get(0), "productName") + ": " + text(items.get(0), "qty") + " left (" + text(items.get(0), "unit")
          + "s), reorder at " + text(items.get(0), "reorderLevel");
      default -> String.join(", ", items.stream().map(i -> text(i, "GSI2SK").substring(6) + " " + text(i, "qty")
          + "/" + text(i, "reorderLevel")).toList()) + " (qty/reorder level)";
    };
  }
}
