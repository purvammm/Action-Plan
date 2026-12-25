// LostUpdate.java: two buyers, A and B, reserve the last pack of RR-SKU-0042 at PNQ-BANER
// at the same moment. Each scenario runs the same interleaving on two JDBC connections.
import java.sql.*;
import java.util.concurrent.*;

public class LostUpdate {

    static final String ROW = " where store_code = 'PNQ-BANER' and sku = 'RR-SKU-0042'";

    public static void main(String[] args) throws Exception {
        setUp();

        for (int isolation : new int[] { Connection.TRANSACTION_READ_COMMITTED, Connection.TRANSACTION_REPEATABLE_READ }) {
            scenario((isolation == Connection.TRANSACTION_READ_COMMITTED ? "1. READ COMMITTED" : "2. REPEATABLE READ")
                    + ": read, decide in Java, write the new value", isolation, (a, b) -> {
                int reservedSeenByA = a.query("select reserved from stock" + ROW);
                int reservedSeenByB = b.query("select reserved from stock" + ROW);
                a.update("update stock set reserved = " + (reservedSeenByA + 1) + ROW);
                String bWrite = "update stock set reserved = " + (reservedSeenByB + 1) + ROW;
                Future<Integer> bUpdate = b.updateAsync(bWrite);
                b.waitsFor(a);
                a.commit();
                b.finish(bUpdate, bWrite);
            });
        }

        scenario("3. READ COMMITTED: check and change in one UPDATE", Connection.TRANSACTION_READ_COMMITTED, (a, b) -> {
            String reserve = "update stock set reserved = reserved + 1" + ROW + " and on_hand - reserved >= 1";
            a.update(reserve);
            Future<Integer> bUpdate = b.updateAsync(reserve);
            b.waitsFor(a);
            a.commit();
            b.finish(bUpdate, reserve);
        });

        scenario("4. READ COMMITTED: lock the row with SELECT ... FOR UPDATE, then decide", Connection.TRANSACTION_READ_COMMITTED, (a, b) -> {
            String lockAndRead = "select on_hand - reserved from stock" + ROW + " for update";
            if (a.query(lockAndRead) >= 1) a.update("update stock set reserved = reserved + 1" + ROW);
            Future<Integer> bRead = b.queryAsync(lockAndRead);
            b.waitsFor(a);
            a.commit();
            if (b.await(bRead, lockAndRead) >= 1) b.update("update stock set reserved = reserved + 1" + ROW);
            else b.say("nothing left: tells the buyer it is sold out");
            b.commit();
        });
    }

    interface Steps { void run(Session a, Session b) throws Exception; }

    static void scenario(String title, int isolation, Steps steps) throws Exception {
        System.out.println("== " + title);
        try (Connection admin = connect("admin")) {
            admin.createStatement().execute("update stock set on_hand = 1, reserved = 0");
        }
        Session.confirmed = 0;
        try (Session a = new Session("A", isolation); Session b = new Session("B", isolation)) {
            steps.run(a, b);
        }
        try (Connection admin = connect("admin"); Statement st = admin.createStatement();
             ResultSet rs = st.executeQuery("select on_hand, reserved from stock")) {
            rs.next();
            System.out.printf(">> on_hand=%d, reserved=%d, reservations confirmed to buyers=%d%s%n",
                    rs.getInt(1), rs.getInt(2), Session.confirmed, Session.confirmed > rs.getInt(1) ? ": OVERSOLD" : "");
        }
    }

    // One buyer's connection. Every step prints one line: who, which SQL, what came back.
    static final class Session implements AutoCloseable {
        static int confirmed;
        final String name;
        final Connection c;
        final ExecutorService worker = Executors.newVirtualThreadPerTaskExecutor();

        Session(String name, int isolation) throws SQLException {
            this.name = name;
            this.c = connect("buyer-" + name);
            c.setAutoCommit(false);
            c.setTransactionIsolation(isolation);
        }

        int query(String sql) throws SQLException {
            int value = runQuery(sql);
            say(shorten(sql) + " -> " + value);
            return value;
        }

        int update(String sql) throws SQLException {
            try {
                return reportUpdate(sql, runUpdate(sql));
            } catch (SQLException e) {
                say(shorten(sql) + " -> ERROR " + e.getSQLState() + ": " + e.getMessage());
                throw e;
            }
        }

        // Blocking statements run on a virtual thread; their result is printed by await/finish,
        // on the main thread, so the output order never depends on thread scheduling.
        Future<Integer> queryAsync(String sql) { return worker.submit(() -> runQuery(sql)); }

        Future<Integer> updateAsync(String sql) { return worker.submit(() -> runUpdate(sql)); }

        int await(Future<Integer> pending, String sql) throws Exception {
            int value = pending.get();
            say(shorten(sql) + " -> " + value);
            return value;
        }

        private int runQuery(String sql) throws SQLException {
            try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
                rs.next();
                return rs.getInt(1);
            }
        }

        private int runUpdate(String sql) throws SQLException {
            try (Statement st = c.createStatement()) {
                return st.executeUpdate(sql);
            }
        }

        private int reportUpdate(String sql, int rows) {
            if (rows == 1) confirmed++;
            say(shorten(sql) + " -> " + rows + (rows == 1 ? " row: reservation confirmed" : " rows: sold out"));
            return rows;
        }

        // Polls pg_stat_activity until this session's statement waits on a lock held by the other.
        void waitsFor(Session holder) throws Exception {
            try (Connection monitor = connect("monitor");
                 PreparedStatement ps = monitor.prepareStatement("""
                         select wait_event_type || ':' || wait_event from pg_stat_activity
                         where application_name = ? and cardinality(pg_blocking_pids(pid)) > 0""")) {
                ps.setString(1, "buyer-" + name);
                for (int i = 0; i < 200; i++) {
                    try (ResultSet rs = ps.executeQuery()) {
                        if (rs.next()) {
                            say("waits (" + rs.getString(1) + ") for " + holder.name + "'s row lock");
                            return;
                        }
                    }
                    Thread.sleep(25);
                }
                throw new IllegalStateException(name + " never waited");
            }
        }

        // Waits for the blocked UPDATE; commits if it worked, rolls back if it failed.
        void finish(Future<Integer> pending, String sql) throws Exception {
            try {
                reportUpdate(sql, pending.get());
                commit();
            } catch (ExecutionException e) {
                SQLException error = (SQLException) e.getCause();
                say(shorten(sql) + " -> ERROR " + error.getSQLState() + ": " + error.getMessage());
                c.rollback();
                say("rollback");
            }
        }

        void commit() throws SQLException {
            c.commit();
            say("commit");
        }

        void say(String text) { System.out.println(name + "  " + text); }

        static String shorten(String sql) { return sql.replace(ROW, " where <the Baner milk row>"); }

        @Override
        public void close() throws SQLException {
            worker.close();
            c.close();
        }
    }

    static void setUp() throws SQLException {
        try (Connection c = connect("admin"); Statement st = c.createStatement()) {
            st.execute("""
                    create table stock (
                        store_code text, sku text, on_hand int not null, reserved int not null,
                        primary key (store_code, sku));
                    insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 1, 0);
                    """);
        }
    }

    static Connection connect(String appName) throws SQLException {
        String url = "jdbc:postgresql://%s:%s/%s?ApplicationName=%s".formatted(
                env("PGHOST", "localhost"), env("PGPORT", "5432"), env("PGDATABASE", "rasoi"), appName);
        return DriverManager.getConnection(url, env("PGUSER", "rasoi"), env("PGPASSWORD", "rasoi"));
    }

    static String env(String name, String fallback) {
        String v = System.getenv(name);
        return v == null || v.isBlank() ? fallback : v;
    }
}
