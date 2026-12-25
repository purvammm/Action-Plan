package example.sangam.orders;

import java.sql.Connection;
import java.sql.SQLException;

/**
 * Two buyers take the last hampers of a Diwali flash deal at the same moment. First the bug
 * (read-modify-write in Java loses an update), then four fixes, each run for real on PostgreSQL.
 */
public class LostUpdate {
    static final String SKU = "HAMPER-1KG";
    static final int RC = Connection.TRANSACTION_READ_COMMITTED, RR = Connection.TRANSACTION_REPEATABLE_READ;

    public static void main(String[] args) throws Exception {
        Session.setup("DROP TABLE IF EXISTS deals",
                "CREATE TABLE deals (sku text PRIMARY KEY, stock int NOT NULL CHECK (stock >= 0), version int NOT NULL)");
        try (var a = new Session("A"); var b = new Session("B")) {
            System.out.println("Session A is Kavya's checkout, session B is Arjun's; each buys one hamper.");

            header("1. Read, compute in Java, write back (READ COMMITTED, the default)");
            a.begin(RC); int sa = Integer.parseInt(a.one("SELECT stock FROM deals WHERE sku = ?", SKU));
            b.begin(RC); int sb = Integer.parseInt(b.one("SELECT stock FROM deals WHERE sku = ?", SKU));
            a.update("UPDATE deals SET stock = ? WHERE sku = ?", sa - 1, SKU); a.commit();
            b.update("UPDATE deals SET stock = ? WHERE sku = ?", sb - 1, SKU); b.commit();
            result(a, "Kavya's decrement was overwritten by Arjun's (a lost update)");

            header("2. Fix: let the database do the arithmetic in one atomic UPDATE");
            a.begin(RC); a.update("UPDATE deals SET stock = stock - 1 WHERE sku = ? AND stock > 0", SKU);
            var bUpdate = b.later(() -> { b.begin(RC); return b.update("UPDATE deals SET stock = stock - 1 WHERE sku = ? AND stock > 0", SKU); });
            b.awaitBlockedBy(a);
            a.commit(); bUpdate.get(); b.commit();
            result(a, "B waited for A's row lock, then re-read the committed row");

            header("3. Fix: pessimistic locking with SELECT ... FOR UPDATE");
            a.begin(RC); int s3 = Integer.parseInt(a.one("SELECT stock FROM deals WHERE sku = ? FOR UPDATE", SKU));
            var bRead = b.later(() -> { b.begin(RC); return Integer.parseInt(b.one("SELECT stock FROM deals WHERE sku = ? FOR UPDATE", SKU)); });
            b.awaitBlockedBy(a);
            a.update("UPDATE deals SET stock = ? WHERE sku = ?", s3 - 1, SKU); a.commit();
            b.update("UPDATE deals SET stock = ? WHERE sku = ?", bRead.get() - 1, SKU); b.commit();
            result(a, "B could not even read until A finished");

            header("4. Fix: optimistic locking with a version column");
            a.begin(RC); String[] ra = a.row("SELECT stock, version FROM deals WHERE sku = ?", SKU);
            b.begin(RC); String[] rb = b.row("SELECT stock, version FROM deals WHERE sku = ?", SKU);
            optimisticSale(a, ra); a.commit();
            while (optimisticSale(b, rb) == 0) {            // 0 rows: someone changed the row since B read it
                b.rollback(); b.begin(RC);
                rb = b.row("SELECT stock, version FROM deals WHERE sku = ?", SKU);
            }
            b.commit();
            result(a, "no lock held between read and write; the loser re-read and retried");

            header("5. Fix: REPEATABLE READ refuses the stale write; the application retries");
            a.begin(RR); int s5 = Integer.parseInt(a.one("SELECT stock FROM deals WHERE sku = ?", SKU));
            b.begin(RR); int t5 = Integer.parseInt(b.one("SELECT stock FROM deals WHERE sku = ?", SKU));
            a.update("UPDATE deals SET stock = ? WHERE sku = ?", s5 - 1, SKU); a.commit();
            try {
                b.update("UPDATE deals SET stock = ? WHERE sku = ?", t5 - 1, SKU);
            } catch (SQLException e) {
                b.error(e); b.rollback();                    // SQLSTATE 40001: retry the whole transaction
                b.begin(RR); t5 = Integer.parseInt(b.one("SELECT stock FROM deals WHERE sku = ?", SKU));
                b.update("UPDATE deals SET stock = ? WHERE sku = ?", t5 - 1, SKU);
            }
            b.commit();
            result(a, "serialization failure, then a successful retry");
        }
    }

    /** One sale under optimistic locking: write only if the version is still the one we read. */
    static int optimisticSale(Session s, String[] read) throws SQLException {
        int stock = Integer.parseInt(read[0]), version = Integer.parseInt(read[1]);
        return s.update("UPDATE deals SET stock = ?, version = ? WHERE sku = ? AND version = ?",
                stock - 1, version + 1, SKU, version);
    }

    static void header(String title) throws SQLException {
        Session.setup("DELETE FROM deals", "INSERT INTO deals VALUES ('" + SKU + "', 10, 1)");
        System.out.println();
        System.out.println("== " + title + "   [stock reset to 10]");
    }

    static void result(Session s, String note) throws SQLException {
        try (var rs = s.conn.createStatement().executeQuery("SELECT stock FROM deals WHERE sku = '" + SKU + "'")) {
            rs.next();
            int stock = rs.getInt(1);
            s.conn.commit();
            System.out.printf("   stock is %d after two sales: %s, %s%n", stock, stock == 8 ? "correct" : "WRONG", note);
        }
    }
}
