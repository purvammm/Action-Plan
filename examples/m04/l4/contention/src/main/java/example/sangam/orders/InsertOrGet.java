package example.sangam.orders;

import java.sql.Connection;
import java.sql.SQLException;

/**
 * Kavya taps "Place order", the request times out, and the app retries with the same idempotency
 * key while the first request is still running. Sessions A and B are the two requests.
 */
public class InsertOrGet {
    static final int RC = Connection.TRANSACTION_READ_COMMITTED;
    static final String KEY = "idem-kavya-7f3a";
    static final String FIND = "SELECT order_id FROM orders WHERE idem_key = ?";
    static final String INSERT = "INSERT INTO orders (idem_key, amount_paise) VALUES (?, 249900)";
    static final String INSERT_OR_GET = INSERT + " ON CONFLICT (idem_key) DO SELECT RETURNING order_id, old.order_id IS NULL AS inserted";

    public static void main(String[] args) throws Exception {
        try (var a = new Session("A"); var b = new Session("B")) {
            table("1. Check, then insert, with no unique constraint", false);
            a.begin(RC); a.one(FIND, KEY);
            b.begin(RC); b.one(FIND, KEY);
            a.update(INSERT, KEY); a.commit();
            b.update(INSERT, KEY); b.commit();
            count("orders for one tap");

            table("2. The same with UNIQUE (idem_key): the last defence", true);
            a.begin(RC); a.one(FIND, KEY);
            b.begin(RC); b.one(FIND, KEY);
            a.update(INSERT, KEY);
            var bInsert = b.later(() -> b.update(INSERT, KEY));
            b.awaitBlockedBy(a);           // B's index entry waits for A's uncommitted one
            a.commit();
            try {
                bInsert.get();
            } catch (Exception e) {
                b.error((SQLException) e.getCause());
                b.rollback();
                b.begin(RC); b.one(FIND, KEY); b.commit();   // the retry finds A's order
            }
            count("orders for one tap");

            table("3. INSERT ... ON CONFLICT DO SELECT (PostgreSQL 19): insert or get, in one statement", true);
            a.begin(RC); a.row(INSERT_OR_GET, KEY);
            var bGet = b.later(() -> { b.begin(RC); return b.row(INSERT_OR_GET, KEY); });
            b.awaitBlockedBy(a);
            a.commit();
            bGet.get(); b.commit();
            count("orders for one tap");

            table("4. The PostgreSQL 19 rules for DO SELECT, and the older alternatives", true);
            a.begin(RC); a.row(INSERT_OR_GET, KEY); a.commit();
            try {
                a.update(INSERT + " ON CONFLICT (idem_key) DO SELECT", KEY);
            } catch (SQLException e) { a.error(e); a.rollback(); }
            a.row(INSERT + " ON CONFLICT (idem_key) DO SELECT FOR UPDATE RETURNING order_id", KEY);
            a.rollback();
            a.row(INSERT + " ON CONFLICT (idem_key) DO NOTHING RETURNING order_id", KEY);
            a.rollback();
            count("orders for one tap");
        }
    }

    static void table(String title, boolean unique) throws SQLException {
        Session.setup("DROP TABLE IF EXISTS orders", "DROP SEQUENCE IF EXISTS order_seq",
                "CREATE SEQUENCE order_seq START 301",
                "CREATE TABLE orders (order_id text PRIMARY KEY DEFAULT 'SGM-ORD-2027-' || lpad(nextval('order_seq')::text, 6, '0'),"
                        + " idem_key text NOT NULL" + (unique ? " UNIQUE" : "") + ","
                        + " amount_paise bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now())");
        System.out.println();
        System.out.println("== " + title);
    }

    static void count(String what) throws SQLException {
        try (var s = new Session("--");
             var rs = s.conn.createStatement().executeQuery("SELECT count(*), string_agg(order_id, ', ') FROM orders")) {
            rs.next();
            System.out.printf("   %s: %d (%s)%n", what, rs.getInt(1), rs.getString(2));
        }
    }
}
