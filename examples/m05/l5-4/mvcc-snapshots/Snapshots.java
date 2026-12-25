// Snapshots.java: what each transaction sees while another one changes the data.
// Transaction ids are printed as names (setup, B, ...) so you can follow who wrote which row version.
import java.sql.*;
import java.util.HashMap;
import java.util.Map;

public class Snapshots {

    static final Map<String, String> XIDS = new HashMap<>();

    public static void main(String[] args) throws Exception {
        try (Connection admin = connect()) {
            admin.createStatement().execute("""
                    create extension pageinspect;
                    create table stock (store_code text, sku text, on_hand int not null,
                                        primary key (store_code, sku));
                    insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 20);
                    create table customer_order (order_no text primary key, store_code text not null,
                                                 status text not null);
                    insert into customer_order values ('RR-PNQ-2027-000123', 'PNQ-BANER', 'PLACED'),
                        ('RR-PNQ-2027-000124', 'PNQ-BANER', 'PLACED'), ('RR-PNQ-2027-000125', 'PNQ-BANER', 'PLACED');
                    """);
            XIDS.put(value(admin, "select xmin from stock"), "setup");

            System.out.println("== 1. An UPDATE writes a new row version; a snapshot keeps reading the old one");
            try (Connection a = connect()) {
                a.setAutoCommit(false);
                a.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
                say("A", "select on_hand, ctid, xmin from stock", row(a, "select on_hand, ctid, xmin from stock"));
                String bRow = row(admin, "update stock set on_hand = 19 returning on_hand, ctid, xmin");
                XIDS.put(bRow.substring(bRow.lastIndexOf('=') + 1), "B");
                say("B", "update stock set on_hand = 19 returning on_hand, ctid, xmin (autocommit)", names(bRow));
                say("A", "select on_hand, ctid, xmin from stock", row(a, "select on_hand, ctid, xmin from stock"));
                say("B", "select on_hand, ctid, xmin from stock", row(admin, "select on_hand, ctid, xmin from stock"));
                page(admin);
                a.commit();
                say("A", "commit", "");
            }
            admin.createStatement().execute("vacuum stock");
            say("-", "vacuum stock", "");
            page(admin);

            String count = "select count(*) from customer_order where store_code = 'PNQ-BANER' and status = 'PLACED'";
            int next = 126;
            for (int isolation : new int[] { Connection.TRANSACTION_READ_COMMITTED, Connection.TRANSACTION_REPEATABLE_READ }) {
                System.out.println("== " + (isolation == Connection.TRANSACTION_READ_COMMITTED ? "2. READ COMMITTED" : "3. REPEATABLE READ")
                        + ": the same query twice while B inserts an order");
                try (Connection a = connect()) {
                    a.setAutoCommit(false);
                    a.setTransactionIsolation(isolation);
                    say("A", count, value(a, count));
                    String orderNo = "RR-PNQ-2027-000" + next++;
                    admin.createStatement().execute("insert into customer_order values ('" + orderNo + "', 'PNQ-BANER', 'PLACED')");
                    say("B", "insert " + orderNo + " (autocommit)", "");
                    say("A", count, value(a, count));
                    a.commit();
                }
            }

            System.out.println("== 4. READ UNCOMMITTED behaves as READ COMMITTED: no dirty reads");
            try (Connection a = connect(); Connection b = connect()) {
                a.setAutoCommit(false);
                b.setAutoCommit(false);
                a.setTransactionIsolation(Connection.TRANSACTION_READ_UNCOMMITTED);
                b.createStatement().execute("update stock set on_hand = 0");
                say("B", "update stock set on_hand = 0 (not committed)", "");
                say("A", "show transaction_isolation", value(a, "show transaction_isolation"));
                say("A", "select on_hand from stock", value(a, "select on_hand from stock"));
                b.rollback();
                say("B", "rollback", "");
                a.commit();
            }
        }
    }

    // The heap page as PostgreSQL stores it: every row version, with who created and who ended it.
    static void page(Connection c) throws SQLException {
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery("""
                select lp, case lp_flags when 0 then 'unused' when 1 then 'normal' when 2 then 'redirect'
                                         else 'dead' end as flag, t_xmin, t_xmax, t_ctid
                from heap_page_items(get_raw_page('stock', 0)) order by lp""")) {
            while (rs.next()) {
                String xmin = rs.getString("t_xmin"), xmax = rs.getString("t_xmax");
                System.out.printf("   page 0, item %d: %-8s xmin=%-5s xmax=%-5s ctid=%s%n", rs.getInt("lp"), rs.getString("flag"),
                        xmin == null ? "-" : XIDS.getOrDefault(xmin, xmin), xmax == null ? "-" : XIDS.getOrDefault(xmax, xmax),
                        rs.getString("t_ctid") == null ? "-" : rs.getString("t_ctid"));
            }
        }
    }

    static String row(Connection c, String sql) throws SQLException {
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            rs.next();
            return names("on_hand=" + rs.getString(1) + " ctid=" + rs.getString(2) + " xmin=" + rs.getString(3));
        }
    }

    static String value(Connection c, String sql) throws SQLException {
        try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            rs.next();
            return rs.getString(1);
        }
    }

    static String names(String text) {
        for (var e : XIDS.entrySet()) text = text.replace("xmin=" + e.getKey(), "xmin=" + e.getValue());
        return text;
    }

    static void say(String who, String what, String result) {
        System.out.println(who + "  " + what + (result.isEmpty() ? "" : " -> " + result));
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
