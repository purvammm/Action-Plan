// OrderSearch.java: the "find a customer's orders" query written three ways,
// run against PostgreSQL with plain JDBC (no Spring), so you see what the driver does.
import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class OrderSearch {

    public static void main(String[] args) throws SQLException {
        try (Connection db = connect()) {
            createTables(db);
            List<String> inputs = List.of(
                    "Ananya",
                    "x' or '1'='1",
                    "x' union select username, password_hash, 0 from staff_account --");

            System.out.println("== 1. SQL built by string concatenation");
            for (String customer : inputs) print(customer, concatenated(db, customer));

            System.out.println("== 2. PreparedStatement: the input is bound as a value");
            for (String customer : inputs) print(customer, prepared(db, customer));

            System.out.println("== 3. A bound ORDER BY parameter is a constant, not a column");
            print("order by ? with 'total'", sortedBy(db, "total"));
            print("allow-listed sort key 'total'", sortedAllowListed(db, "total"));

            System.out.println("== 4. The same PreparedStatement, executed again and again");
            serverSidePrepare(db);
        }
    }

    // The bug: the input becomes part of the SQL text that PostgreSQL parses.
    static List<String> concatenated(Connection db, String customer) throws SQLException {
        String sql = "select order_no, customer, total from customer_order where customer = '" + customer + "'";
        try (Statement st = db.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            return rows(rs);
        }
    }

    // The fix: fixed SQL text with a placeholder; the value travels separately.
    static List<String> prepared(Connection db, String customer) throws SQLException {
        try (PreparedStatement ps = db.prepareStatement(
                "select order_no, customer, total from customer_order where customer = ?")) {
            ps.setString(1, customer);
            try (ResultSet rs = ps.executeQuery()) {
                return rows(rs);
            }
        }
    }

    // Placeholders stand for values only. "order by ?" sorts every row by the same string.
    static List<String> sortedBy(Connection db, String column) throws SQLException {
        try (PreparedStatement ps = db.prepareStatement(
                "select order_no, customer, total from customer_order order by ?")) {
            ps.setString(1, column);
            try (ResultSet rs = ps.executeQuery()) {
                return rows(rs);
            }
        }
    }

    // Identifiers (columns, directions) come from an allow-list, never from the request.
    static final Map<String, String> SORTS = Map.of(
            "total", "total desc, order_no",
            "newest", "placed_at desc, order_no");

    static List<String> sortedAllowListed(Connection db, String sortKey) throws SQLException {
        String orderBy = SORTS.get(sortKey);
        if (orderBy == null) throw new IllegalArgumentException("unknown sort " + sortKey);
        try (PreparedStatement ps = db.prepareStatement(
                "select order_no, customer, total from customer_order order by " + orderBy)) {
            try (ResultSet rs = ps.executeQuery()) {
                return rows(rs);
            }
        }
    }

    // pgjdbc switches to a named server-side statement after prepareThreshold (default 5) executions.
    static void serverSidePrepare(Connection db) throws SQLException {
        try (PreparedStatement ps = db.prepareStatement(
                "select count(*) from customer_order where customer = ?")) {
            for (int run = 1; run <= 6; run++) {
                ps.setString(1, "Ananya");
                try (ResultSet rs = ps.executeQuery()) {
                    rs.next();
                }
                System.out.println("execution " + run + ": " + preparedOnServer(db));
            }
        }
    }

    static String preparedOnServer(Connection db) throws SQLException {
        try (Statement st = db.createStatement(); ResultSet rs = st.executeQuery("""
                select count(*), string_agg(name || ' (generic plans ' || generic_plans
                       || ', custom plans ' || custom_plans || ')', ', ')
                from pg_prepared_statements where statement like '%customer = $1%'""")) {
            rs.next();
            return rs.getInt(1) == 0 ? "no named statement on the server"
                    : "named statement " + rs.getString(2);
        }
    }

    static void createTables(Connection db) throws SQLException {
        try (Statement st = db.createStatement()) {
            st.execute("""
                    create table customer_order (
                        order_no  text primary key,
                        customer  text not null,
                        total     numeric(12,2) not null,
                        placed_at timestamptz not null);
                    insert into customer_order values
                        ('RR-PNQ-2027-000123', 'Ananya', 90.00, '2027-10-25 20:00+05:30'),
                        ('RR-BLR-2027-000124', 'Rohan', 45.00, '2027-10-25 20:01+05:30'),
                        ('RR-HYD-2027-000125', 'Meera', 120.00, '2027-10-25 20:02+05:30');
                    create table staff_account (username text primary key, password_hash text not null);
                    insert into staff_account values ('ops-admin', '$2a$12$Fq0wJmXk1fZ3y9cQe7Hn4u');
                    """);
        }
    }

    static List<String> rows(ResultSet rs) throws SQLException {
        List<String> out = new ArrayList<>();
        while (rs.next()) out.add(rs.getString(1) + " " + rs.getString(2) + " " + rs.getString(3));
        return out;
    }

    static void print(String input, List<String> rows) {
        System.out.println("[" + input + "] -> " + rows.size() + (rows.size() == 1 ? " row " : " rows ") + rows);
    }

    static Connection connect() throws SQLException {
        String url = "jdbc:postgresql://%s:%s/%s".formatted(
                env("PGHOST", "localhost"), env("PGPORT", "5432"), env("PGDATABASE", "rasoi"));
        return DriverManager.getConnection(url, env("PGUSER", "rasoi"), env("PGPASSWORD", "rasoi"));
    }

    static String env(String name, String fallback) {
        String v = System.getenv(name);
        return v == null || v.isBlank() ? fallback : v;
    }
}
