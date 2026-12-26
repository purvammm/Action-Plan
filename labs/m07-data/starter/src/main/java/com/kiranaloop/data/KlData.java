package com.kiranaloop.data;

import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient;

/**
 * kl-data: the KiranaLoop data tool of the Module 7 lab.
 *
 * <pre>
 *   kl-data load                          bulk-load the 10,000 sample items into kl-orders (BatchWriteItem, 25 a call)
 *   kl-data patterns                      run the six access patterns of lesson 7.7 and print their read units
 *   kl-data oversell [--unsafe]           20 writers, 200 orders, 100 bags: prove that no bag is sold twice
 *   kl-data rds-load  --host H --port P   create the reporting tables in kl-reporting and load 1-23 December
 *   kl-data rds-copy-day --host H --port P [--date 2026-12-24]   copy one day's orders from kl-orders
 *   kl-data rds-count --host H --port P [--json] [--name kl-reporting]   count the rows (the restore check)
 * </pre>
 *
 * The table is kl-orders (or --table) in $AWS_REGION (default ap-south-1). Credentials come from the SDK's default
 * chain: AWS_PROFILE with `aws login`, or AWS Emulator's credential files. ./connect.sh prints the --host and
 * --port of a database: the endpoint itself on AWS Emulator, a Session Manager tunnel on localhost in your account.
 */
public final class KlData {
  private KlData() {}

  public static void main(String[] args) {
    java.util.Locale.setDefault(java.util.Locale.ROOT);   // the same number format on every machine: 10,000 and 20,027,345
    PrintStream out = new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8);
    PrintStream err = new PrintStream(new FileOutputStream(FileDescriptor.err), true, StandardCharsets.UTF_8);
    System.exit(run(args, out, err));
  }

  static int run(String[] args, PrintStream out, PrintStream err) {
    if (args.length == 0 || List.of("help", "-h", "--help").contains(args[0])) {
      usage(out);
      return 0;
    }
    try {
      Map<String, String> opts = options(args);
      String table = opts.getOrDefault("table", KlOrders.TABLE);
      return switch (args[0]) {
        case "load" -> load(table, out);
        case "patterns" -> patterns(table, opts, out);
        case "oversell" -> oversell(table, opts.containsKey("unsafe"), out);
        case "rds-load" -> rdsLoad(opts, out);
        case "rds-copy-day" -> rdsCopyDay(table, opts, out);
        case "rds-count" -> rdsCount(opts, out);
        case "rds-expected" -> rdsExpected(out);
        default -> throw new IllegalArgumentException("unknown command " + args[0] + " (try kl-data help)");
      };
    } catch (IllegalArgumentException e) {
      err.println("kl-data: " + e.getMessage());
      return 2;
    } catch (UnsupportedOperationException e) {
      err.println("kl-data: " + e.getMessage());
      return 3;
    } catch (SdkException e) {
      err.println("kl-data: the AWS call failed: " + e.getMessage());
      return 1;
    } catch (SQLException e) {
      err.println("kl-data: the database call failed: " + e.getMessage()
          + " (is the tunnel open? run ./connect.sh again; does the database exist and is it available?)");
      return 1;
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      err.println("kl-data: interrupted");
      return 1;
    } catch (IllegalStateException e) {
      err.println("kl-data: " + e.getMessage());
      return 1;
    }
  }

  private static DynamoDbClient dynamo() {
    return DynamoDbClient.builder().region(region()).build();
  }

  private static int load(String table, PrintStream out) {
    long t0 = System.nanoTime();
    SampleData data = new SampleData();
    List<Map<String, software.amazon.awssdk.services.dynamodb.model.AttributeValue>> items = data.items();
    long low = items.stream().filter(i -> i.containsKey("GSI2PK")).count();
    int largest = items.stream().mapToInt(KlOrders::sizeBytes).max().orElse(0);
    out.printf("Sample data: %,d items = %d store profiles + %,d stock items (%d below their reorder level) + %,d orders%n",
        items.size(), data.stores().size(), data.stores().size() * SampleData.STOCK_PER_STORE, low, data.orders().size());
    out.printf("  largest item about %d bytes, so every put costs 1 write unit plus 1 for each index it enters%n", largest);
    try (DynamoDbClient ddb = dynamo()) {
      BatchWriter.Stats s = new BatchWriter(ddb, table, Backoff.standard(), 8).putAll(items);
      out.printf("Wrote %,d items to %s in %d BatchWriteItem calls of up to %d requests; %d unprocessed request(s) resent after %d ms of backoff%n",
          s.requests(), table, s.calls(), BatchWriter.MAX_BATCH, s.resent(), s.waitedMillis());
      StringBuilder idx = new StringBuilder();
      s.indexUnits().forEach((k, v) -> idx.append(", ").append(k).append(' ').append(AccessPatterns.fmt(v)));
      out.printf("Write units: table %s%s, total %s%n", AccessPatterns.fmt(s.tableUnits()), idx, AccessPatterns.fmt(s.totalUnits()));
    }
    out.printf("Took %.1f s%n", (System.nanoTime() - t0) / 1e9);
    return 0;
  }

  private static int patterns(String table, Map<String, String> opts, PrintStream out) {
    try (DynamoDbClient ddb = dynamo()) {
      new AccessPatterns(ddb, table).runAndPrint(opts.getOrDefault("store", SampleData.STORE),
          opts.getOrDefault("order", "ORD-2026-000187"), opts.getOrDefault("product", OversellTest.PRODUCT), out);
    }
    return 0;
  }

  private static int oversell(String table, boolean unsafe, PrintStream out) throws InterruptedException {
    try (DynamoDbClient ddb = dynamo()) {
      OversellTest test = new OversellTest(ddb, table, Backoff.standard(), OversellTest.MAX_ATTEMPTS);
      int removed = test.reset();
      out.printf("Reset: %d offer order(s) of an earlier run deleted; %s at %s now has %d bags%n", removed,
          OversellTest.PRODUCT, OversellTest.STORE, OversellTest.OFFER_STOCK);
      OversellTest.Report r = test.run(!unsafe);
      OversellTest.print(r, out);
      if (!unsafe && r.finalStock() < SampleData.product(OversellTest.PRODUCT).reorderLevel()) {
        boolean marked = test.markLowStock();
        out.printf("Low-stock consumer step: %s%n", marked
            ? OversellTest.PRODUCT + " is below its reorder level, so it now carries GSI2PK = LOWSTOCK#" + OversellTest.STORE
            : OversellTest.PRODUCT + " was already on the low-stock list");
      }
      if (unsafe) {
        out.println("Run it again without --unsafe: the reset deletes these orders first.");
        return 0;
      }
      return r.noOversell() ? 0 : 4;
    }
  }

  private static Reporting reporting(Map<String, String> opts) {
    String host = required(opts, "host");
    int port;
    try {
      port = Integer.parseInt(required(opts, "port"));
    } catch (NumberFormatException e) {
      throw new IllegalArgumentException("--port must be a number");
    }
    try (SecretsManagerClient sm = SecretsManagerClient.builder().region(region()).build()) {
      return Reporting.fromSecret(sm, host, port);
    }
  }

  private static int rdsLoad(Map<String, String> opts, PrintStream out) throws SQLException {
    Reporting db = reporting(opts);
    SampleData data = new SampleData();
    long t0 = System.nanoTime();
    Reporting.Counts k = db.load(data.stores(), data.orders());
    out.printf("Loaded the reporting tables in %.1f s (%d INSERT batches of up to %d rows)%n", (System.nanoTime() - t0) / 1e9,
        (data.stores().size() + Reporting.ROWS_PER_INSERT - 1) / Reporting.ROWS_PER_INSERT
            + (data.orders().size() + Reporting.ROWS_PER_INSERT - 1) / Reporting.ROWS_PER_INSERT, Reporting.ROWS_PER_INSERT);
    Reporting.print(opts.getOrDefault("name", "kl-reporting"), k, out);
    for (String row : db.byCity()) {
      out.println("  " + row);
    }
    return 0;
  }

  private static int rdsCopyDay(String table, Map<String, String> opts, PrintStream out) throws SQLException {
    Reporting db = reporting(opts);
    String date = opts.getOrDefault("date", OversellTest.OFFER_DATE);
    try (DynamoDbClient ddb = dynamo()) {
      int n = db.copyDay(ddb, table, new SampleData().stores(), date);
      out.printf("Copied %d order(s) of %s from %s (one Query per store, %d stores)%n", n, date, table, SampleData.STORES);
    }
    Reporting.print(opts.getOrDefault("name", "kl-reporting"), db.counts(), out);
    return 0;
  }

  private static int rdsCount(Map<String, String> opts, PrintStream out) throws SQLException {
    Reporting db = reporting(opts);
    Reporting.Counts k = db.counts();
    if (opts.containsKey("json")) {
      out.println(Reporting.json(k));
    } else {
      Reporting.print(opts.getOrDefault("name", "database"), k, out);
    }
    return 0;
  }

  /** What rds-load writes, computed from the sample data: what the snapshot holds, and so what a restore must hold. */
  private static int rdsExpected(PrintStream out) {
    SampleData data = new SampleData();
    long total = data.orders().stream().mapToLong(KlOrders.Order::totalInr).sum();
    out.println(Reporting.json(new Reporting.Counts(data.stores().size(), data.orders().size(),
        java.math.BigDecimal.valueOf(total), "2026-12-01", "2026-12-23")));
    return 0;
  }

  static Map<String, String> options(String[] args) {
    Map<String, String> opts = new HashMap<>();
    for (int i = 1; i < args.length; i++) {
      String a = args[i];
      if (!a.startsWith("--")) {
        throw new IllegalArgumentException("unexpected argument " + a);
      }
      String name = a.substring(2);
      if (List.of("unsafe", "json").contains(name)) {
        opts.put(name, "true");
      } else if (i + 1 < args.length) {
        opts.put(name, args[++i]);
      } else {
        throw new IllegalArgumentException(a + " needs a value");
      }
    }
    return opts;
  }

  private static String required(Map<String, String> opts, String name) {
    String v = opts.get(name);
    if (v == null || v.isBlank()) {
      throw new IllegalArgumentException("--" + name + " is required (./connect.sh kl-reporting prints --host and --port)");
    }
    return v;
  }

  private static Region region() {
    String r = System.getenv("AWS_REGION");
    return Region.of(r == null || r.isBlank() ? "ap-south-1" : r);
  }

  private static void usage(PrintStream out) {
    out.println("""
        kl-data: the KiranaLoop data tool of the Module 7 lab (table kl-orders, reporting database kl-reporting)
          load                                  bulk-load the 10,000 sample items with BatchWriteItem
          patterns [--store ST-PUN-0042]        run the six access patterns of lesson 7.7 with their read units
          oversell [--unsafe]                   20 writers try 200 one-bag orders against 100 bags of atta
          rds-load --host H --port P            create and load the reporting tables (1-23 December)
          rds-copy-day --host H --port P [--date 2026-12-24]   copy one day's orders from kl-orders
          rds-count --host H --port P [--json]  count stores and orders (the restore check)
        ./connect.sh kl-reporting prints the --host and --port to use.""");
  }
}
