package com.kiranaloop.data;

import com.kiranaloop.data.KlOrders.Order;
import com.kiranaloop.data.KlOrders.Store;
import java.io.PrintStream;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import software.amazon.awssdk.protocols.jsoncore.JsonNode;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.QueryResponse;
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient;

/**
 * The reporting database kl-reporting (RDS for PostgreSQL), reached over JDBC with TLS. It holds a relational copy
 * of the orders, the shape that reports need: GROUP BY, joins and questions nobody listed in advance (lesson 7.9).
 *
 * <pre>
 *   stores (store_id PK, store_name, city, area)                                      50 rows
 *   orders (order_id PK, store_id FK, order_date, status, total_inr)                  7,950 rows for 1-23 December
 * </pre>
 *
 * The master user's password comes from the secret kl/reporting/admin, never from the command line.
 */
public final class Reporting {
  public static final String DATABASE = "klreports";
  public static final String SECRET = "kl/reporting/admin";
  /**
   * Rows per batch. With reWriteBatchedInserts the driver turns a batch into a few multi-row INSERT statements,
   * which saves round trips through the tunnel. AWS Emulator binds at most 1,000 parameters per statement, and 200
   * rows of 5 columns stay within that.
   */
  static final int ROWS_PER_INSERT = 200;

  /** What the restore check compares. */
  public record Counts(long stores, long orders, BigDecimal totalInr, String firstDay, String lastDay) {}

  /** One row of the orders table. */
  record Row(String orderId, String storeId, String date, String status, long totalInr) {
    static Row of(Order o) {
      return new Row(o.orderId(), o.storeId(), o.date(), o.status(), o.totalInr());
    }
  }

  private final String url;
  private final Properties login;

  public Reporting(String host, int port, String user, String password) {
    // sslmode=require: the connection is encrypted (RDS for PostgreSQL 15 and later refuses anything else by
    // default, rds.force_ssl = 1). It does not check the server's name, which a tunnel to localhost cannot match;
    // with a direct connection inside the VPC use sslmode=verify-full and the RDS certificate bundle.
    // assumeMinServerVersion=17 makes the driver send its session settings in the start-up message instead of a
    // SET command afterwards; RDS accepts both, and AWS Emulator's PostgreSQL endpoint accepts only the first.
    this.url = "jdbc:postgresql://" + host + ":" + port + "/" + DATABASE
        + "?sslmode=require&assumeMinServerVersion=17&reWriteBatchedInserts=true&connectTimeout=15";
    this.login = new Properties();
    login.setProperty("user", user);
    login.setProperty("password", password);
  }

  /** Reads the user name and password from Secrets Manager. */
  public static Reporting fromSecret(SecretsManagerClient sm, String host, int port) {
    String json = sm.getSecretValue(b -> b.secretId(SECRET)).secretString();
    Map<String, JsonNode> fields = JsonNode.parser().parse(json).asObject();
    if (!fields.containsKey("username") || !fields.containsKey("password")) {
      throw new IllegalStateException("secret " + SECRET + " needs the fields username and password");
    }
    return new Reporting(host, port, fields.get("username").text(), fields.get("password").text());
  }

  Connection connect() throws SQLException {
    return DriverManager.getConnection(url, login);
  }

  /** Creates the two tables again and loads the stores and the orders of 1 to 23 December. */
  public Counts load(List<Store> stores, List<Order> orders) throws SQLException {
    try (Connection c = connect()) {
      try (Statement st = c.createStatement()) {
        st.execute("DROP TABLE IF EXISTS orders");
        st.execute("DROP TABLE IF EXISTS stores");
        st.execute("CREATE TABLE stores (store_id varchar(12) PRIMARY KEY, store_name varchar(80) NOT NULL, "
            + "city varchar(20) NOT NULL, area varchar(40) NOT NULL)");
        st.execute("CREATE TABLE orders (order_id varchar(16) PRIMARY KEY, "
            + "store_id varchar(12) NOT NULL REFERENCES stores (store_id), order_date date NOT NULL, "
            + "status varchar(20) NOT NULL, total_inr numeric(12, 2) NOT NULL)");
      }
      c.setAutoCommit(false);
      try (PreparedStatement ps = c.prepareStatement("INSERT INTO stores (store_id, store_name, city, area) VALUES (?, ?, ?, ?)")) {
        int n = 0;
        for (Store s : stores) {
          ps.setString(1, s.id());
          ps.setString(2, s.name());
          ps.setString(3, s.city());
          ps.setString(4, s.area());
          ps.addBatch();
          if (++n % ROWS_PER_INSERT == 0) {
            ps.executeBatch();
          }
        }
        ps.executeBatch();
      }
      insertOrders(c, orders.stream().map(Row::of).toList());
      c.commit();
    }
    return counts();
  }

  private static void insertOrders(Connection c, List<Row> orders) throws SQLException {
    try (PreparedStatement ps = c.prepareStatement(
        "INSERT INTO orders (order_id, store_id, order_date, status, total_inr) VALUES (?, ?, ?, ?, ?)")) {
      int n = 0;
      for (Row o : orders) {
        ps.setString(1, o.orderId());
        ps.setString(2, o.storeId());
        ps.setObject(3, LocalDate.parse(o.date()));
        ps.setString(4, o.status());
        ps.setBigDecimal(5, BigDecimal.valueOf(o.totalInr()));
        ps.addBatch();
        if (++n % ROWS_PER_INSERT == 0) {
          ps.executeBatch();
        }
      }
      ps.executeBatch();
    }
  }

  /**
   * Copies one day's orders from kl-orders, as the stream consumer that feeds reporting would: one Query per store
   * on its item collection (never a Scan), then the rows replace that day in the orders table.
   */
  public int copyDay(DynamoDbClient ddb, String table, List<Store> stores, String date) throws SQLException {
    List<Row> day = new ArrayList<>();
    for (Store s : stores) {
      Map<String, AttributeValue> start = null;
      do {
        final Map<String, AttributeValue> from = start;
        QueryResponse r = ddb.query(b -> {
          b.tableName(table).keyConditionExpression("PK = :pk AND begins_with(SK, :d)")
              .expressionAttributeValues(Map.of(":pk", KlOrders.s(KlOrders.storePk(s.id())), ":d", KlOrders.s("ORDER#" + date + "#")));
          if (from != null) {
            b.exclusiveStartKey(from);
          }
        });
        for (Map<String, AttributeValue> i : r.items()) {
          day.add(new Row(i.get("orderId").s(), s.id(), date, i.get("status").s(), Long.parseLong(i.get("totalInr").n())));
        }
        start = r.hasLastEvaluatedKey() && !r.lastEvaluatedKey().isEmpty() ? r.lastEvaluatedKey() : null;
      } while (start != null);
    }
    try (Connection c = connect()) {
      c.setAutoCommit(false);
      try (PreparedStatement del = c.prepareStatement("DELETE FROM orders WHERE order_date = ?")) {
        del.setObject(1, LocalDate.parse(date));
        del.executeUpdate();
      }
      insertOrders(c, day);
      c.commit();
    }
    return day.size();
  }

  public Counts counts() throws SQLException {
    try (Connection c = connect(); Statement st = c.createStatement();
         ResultSet r = st.executeQuery("SELECT (SELECT count(*) FROM stores), (SELECT count(*) FROM orders), "
             + "(SELECT sum(total_inr) FROM orders), (SELECT min(order_date) FROM orders), (SELECT max(order_date) FROM orders)")) {
      r.next();
      BigDecimal sum = r.getBigDecimal(3);
      return new Counts(r.getLong(1), r.getLong(2), sum == null ? BigDecimal.ZERO : sum.setScale(0, java.math.RoundingMode.HALF_UP),
          r.getString(4), r.getString(5));
    }
  }

  /** A report that is one statement in SQL and a design project in DynamoDB: orders and revenue per city. */
  public List<String> byCity() throws SQLException {
    List<String> rows = new ArrayList<>();
    try (Connection c = connect(); Statement st = c.createStatement();
         ResultSet r = st.executeQuery("SELECT s.city, count(*), sum(o.total_inr) FROM orders o "
             + "JOIN stores s ON s.store_id = o.store_id WHERE o.status <> 'CANCELLED' GROUP BY s.city ORDER BY s.city")) {
      while (r.next()) {
        rows.add(String.format(java.util.Locale.ROOT, "%-10s %,6d orders  ₹%,.0f", r.getString(1), r.getLong(2), r.getBigDecimal(3)));
      }
    }
    return rows;
  }

  public static void print(String instance, Counts k, PrintStream out) {
    out.printf(java.util.Locale.ROOT, "%s: %d stores, %,d orders from %s to %s, total ₹%,d%n", instance, k.stores(), k.orders(),
        k.firstDay(), k.lastDay(), k.totalInr().longValue());
  }

  /** One line of JSON for verify.sh. */
  public static String json(Counts k) {
    return String.format("{\"stores\":%d,\"orders\":%d,\"totalInr\":%s,\"firstDay\":\"%s\",\"lastDay\":\"%s\"}",
        k.stores(), k.orders(), k.totalInr().toPlainString(), k.firstDay(), k.lastDay());
  }
}
