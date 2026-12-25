package example.sangam.orders;

import java.sql.Connection;
import java.sql.SQLException;

/**
 * Write skew and phantoms: each transaction checks a rule, then writes a different row, so no row
 * conflict ever happens. REPEATABLE READ lets both commit; SERIALIZABLE, or a lock on one row that
 * stands for the rule, does not.
 */
public class WriteSkew {
    static final int RC = Connection.TRANSACTION_READ_COMMITTED, RR = Connection.TRANSACTION_REPEATABLE_READ,
            SER = Connection.TRANSACTION_SERIALIZABLE;
    static final String ACTIVE = "SELECT count(*) FROM payouts WHERE merchant = 'm_sangam_cafe' AND active";
    static final String OFF = "UPDATE payouts SET active = false WHERE merchant = 'm_sangam_cafe' AND bank = ?";
    static final String BOOKED = "SELECT count(*) FROM slot_orders WHERE slot_id = 'PUN-1101-18'";
    static final String BOOK = "INSERT INTO slot_orders VALUES (?, 'PUN-1101-18')";

    public static void main(String[] args) throws Exception {
        try (var a = new Session("A"); var b = new Session("B")) {
            System.out.println("Rule 1: m_sangam_cafe keeps at least one active payout bank account (it has two).");
            System.out.println("Rule 2: the 18:00 Pune delivery slot takes at most 3 orders (2 are booked).");

            accounts("1. Two admins each switch off a different account (REPEATABLE READ)");
            deactivate(a, b, RR);
            check(ACTIVE, "active payout accounts");

            accounts("2. The same at SERIALIZABLE");
            deactivate(a, b, SER);
            check(ACTIVE, "active payout accounts");

            slots("3. Two checkouts take the last place in the slot (READ COMMITTED)");
            book(a, b, RC, false);
            check(BOOKED, "orders in a slot for 3");

            slots("4. The same at SERIALIZABLE");
            book(a, b, SER, false);
            check(BOOKED, "orders in a slot for 3");

            slots("5. READ COMMITTED, but each checkout first locks the slot's row");
            book(a, b, RC, true);
            check(BOOKED, "orders in a slot for 3");
        }
    }

    /** A switches off Deccan Bank, B switches off Kaveri Bank; each first checks that two are active. */
    static void deactivate(Session a, Session b, int isolation) throws Exception {
        a.begin(isolation); a.one(ACTIVE);
        b.begin(isolation); b.one(ACTIVE);
        a.update(OFF, "Deccan Bank");
        a.commit();
        try {
            b.update(OFF, "Kaveri Bank");
            b.commit();
        } catch (SQLException e) {        // 40001: retry the whole transaction; the check now refuses
            b.error(e);
            b.rollback();
            b.begin(isolation);
            if (Integer.parseInt(b.one(ACTIVE)) < 2) {
                System.out.println("B    only one account is active: refuse to switch off the last one");
                b.rollback();
            }
        }
    }

    /** Each checkout counts the slot's orders and books if there is room. */
    static void book(Session a, Session b, int isolation, boolean lockSlot) throws Exception {
        String lock = "SELECT capacity FROM slots WHERE slot_id = 'PUN-1101-18' FOR UPDATE";
        a.begin(isolation);
        if (lockSlot) a.one(lock);
        a.one(BOOKED);
        var bTurn = b.later(() -> {
            b.begin(isolation);
            if (lockSlot) b.one(lock);    // waits here while A holds the slot's row lock
            return Integer.parseInt(b.one(BOOKED));
        });
        if (lockSlot) b.awaitBlockedBy(a); else bTurn.get();
        a.update(BOOK, "SGM-ORD-2027-000201");
        a.commit();
        try {
            if (bTurn.get() < 3) { b.update(BOOK, "SGM-ORD-2027-000202"); b.commit(); }
            else { System.out.println("B    the slot is full: no booking"); b.rollback(); }
        } catch (SQLException e) {        // 40001 at SERIALIZABLE: retry, and the count now says full
            b.error(e);
            b.rollback();
            b.begin(isolation);
            if (Integer.parseInt(b.one(BOOKED)) >= 3) { System.out.println("B    the slot is full: no booking"); b.rollback(); }
        }
    }

    static void accounts(String title) throws SQLException {
        Session.setup("DROP TABLE IF EXISTS payouts",
                "CREATE TABLE payouts (merchant text, bank text, active boolean NOT NULL, PRIMARY KEY (merchant, bank))",
                "INSERT INTO payouts VALUES ('m_sangam_cafe', 'Deccan Bank', true), ('m_sangam_cafe', 'Kaveri Bank', true)");
        System.out.println();
        System.out.println("== " + title);
    }

    static void slots(String title) throws SQLException {
        Session.setup("DROP TABLE IF EXISTS slot_orders", "DROP TABLE IF EXISTS slots",
                "CREATE TABLE slots (slot_id text PRIMARY KEY, capacity int NOT NULL)",
                "CREATE TABLE slot_orders (order_id text PRIMARY KEY, slot_id text NOT NULL REFERENCES slots)",
                "INSERT INTO slots VALUES ('PUN-1101-18', 3)",
                "INSERT INTO slot_orders VALUES ('SGM-ORD-2027-000198', 'PUN-1101-18'), ('SGM-ORD-2027-000199', 'PUN-1101-18')");
        System.out.println();
        System.out.println("== " + title);
    }

    static void check(String sql, String what) throws SQLException {
        try (var s = new Session("--"); var rs = s.conn.createStatement().executeQuery(sql)) {
            rs.next();
            System.out.printf("   %s: %d%n", what, rs.getInt(1));
        }
    }
}
