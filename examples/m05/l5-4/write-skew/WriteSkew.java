// WriteSkew.java: the Baner dark store must keep at least one delivery rider on shift.
// At 21:00 both riders on shift, Imran (session A) and Kavya (session B), ask for a break.
// Each session checks the rule, then changes only its own row.
import java.sql.*;
import java.util.concurrent.*;

public class WriteSkew {

    static final String ON_SHIFT = "select count(*) from rider where store_code = 'PNQ-BANER' and on_shift";

    public static void main(String[] args) throws Exception {
        setUp();

        scenario("1. REPEATABLE READ: both riders ask for a break", Connection.TRANSACTION_REPEATABLE_READ, (a, b) -> {
            if (a.query(ON_SHIFT) > 1) a.update("update rider set on_shift = false where name = 'Imran'");
            if (b.query(ON_SHIFT) > 1) b.update("update rider set on_shift = false where name = 'Kavya'");
            a.commit();
            b.commit();
        });

        scenario("2. SERIALIZABLE: the same steps, retried on SQLState 40001", Connection.TRANSACTION_SERIALIZABLE, (a, b) -> {
            if (a.query(ON_SHIFT) > 1) a.update("update rider set on_shift = false where name = 'Imran'");
            for (int attempt = 1; ; attempt++) {
                try {
                    if (b.query(ON_SHIFT) > 1) b.update("update rider set on_shift = false where name = 'Kavya'");
                    else b.say("only one rider left: Kavya's break is refused");
                    if (attempt == 1) a.commit();      // A finishes while B's first attempt is still open
                    b.commit();
                    break;
                } catch (SQLException e) {
                    if (!"40001".equals(e.getSQLState()) || attempt == 3) throw e;
                    b.rollback();
                    b.say("retry " + (attempt + 1) + " of the whole transaction");
                }
            }
        });

        scenario("3. READ COMMITTED: lock the store row first, so the second check waits", Connection.TRANSACTION_READ_COMMITTED, (a, b) -> {
            String lockStore = "select code from store where code = 'PNQ-BANER' for update";
            a.queryText(lockStore);
            if (a.query(ON_SHIFT) > 1) a.update("update rider set on_shift = false where name = 'Imran'");
            Future<String> bLock = b.queryAsync(lockStore);
            b.waitsFor(a);
            a.commit();
            b.await(bLock, lockStore);
            if (b.query(ON_SHIFT) > 1) b.update("update rider set on_shift = false where name = 'Kavya'");
            else b.say("only one rider left: Kavya's break is refused");
            b.commit();
        });
    }

    interface Steps { void run(Session a, Session b) throws Exception; }

    static void scenario(String title, int isolation, Steps steps) throws Exception {
        System.out.println("== " + title);
        try (Connection admin = connect("admin")) {
            admin.createStatement().execute("update rider set on_shift = true");
        }
        try (Session a = new Session("A", isolation); Session b = new Session("B", isolation)) {
            steps.run(a, b);
        }
        try (Connection admin = connect("admin"); Statement st = admin.createStatement();
             ResultSet rs = st.executeQuery(ON_SHIFT)) {
            rs.next();
            int left = rs.getInt(1);
            System.out.println(">> riders on shift at PNQ-BANER: " + left + (left == 0 ? " (rule broken)" : ""));
        }
    }

    // One rider's connection. Every step prints one line: who, which SQL, what came back.
    static final class Session implements AutoCloseable {
        final String name;
        final Connection c;
        final ExecutorService worker = Executors.newVirtualThreadPerTaskExecutor();

        Session(String name, int isolation) throws SQLException {
            this.name = name;
            this.c = connect("rider-" + name);
            c.setAutoCommit(false);
            c.setTransactionIsolation(isolation);
        }

        int query(String sql) throws SQLException {
            return Integer.parseInt(queryText(sql));
        }

        String queryText(String sql) throws SQLException {
            String value = runQuery(sql);
            say(sql + " -> " + value);
            return value;
        }

        // A blocking query runs on a virtual thread; await prints its result on the main thread,
        // so the output order never depends on thread scheduling.
        Future<String> queryAsync(String sql) { return worker.submit(() -> runQuery(sql)); }

        String await(Future<String> pending, String sql) throws Exception {
            String value = pending.get();
            say(sql + " -> " + value);
            return value;
        }

        private String runQuery(String sql) throws SQLException {
            try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
                rs.next();
                return rs.getString(1);
            }
        }

        void update(String sql) throws SQLException {
            try (Statement st = c.createStatement()) {
                say(sql + " -> " + st.executeUpdate(sql) + " row");
            }
        }

        // Polls pg_stat_activity until this session's statement waits on a lock held by the other.
        void waitsFor(Session holder) throws Exception {
            try (Connection monitor = connect("monitor");
                 PreparedStatement ps = monitor.prepareStatement("""
                         select wait_event_type || ':' || wait_event from pg_stat_activity
                         where application_name = ? and cardinality(pg_blocking_pids(pid)) > 0""")) {
                ps.setString(1, "rider-" + name);
                for (int i = 0; i < 200; i++) {
                    try (ResultSet rs = ps.executeQuery()) {
                        if (rs.next()) {
                            say("waits (" + rs.getString(1) + ") for " + holder.name + "'s lock on the store row");
                            return;
                        }
                    }
                    Thread.sleep(25);
                }
                throw new IllegalStateException(name + " never waited");
            }
        }

        void commit() throws SQLException {
            try {
                c.commit();
                say("commit");
            } catch (SQLException e) {
                say("commit -> ERROR " + e.getSQLState() + ": " + e.getMessage().lines().findFirst().orElse(""));
                throw e;
            }
        }

        void rollback() throws SQLException {
            c.rollback();
            say("rollback");
        }

        void say(String text) { System.out.println(name + "  " + text); }

        @Override
        public void close() throws SQLException {
            worker.close();
            c.close();
        }
    }

    static void setUp() throws SQLException {
        try (Connection c = connect("admin"); Statement st = c.createStatement()) {
            st.execute("""
                    create table store (code text primary key, city text not null);
                    insert into store values ('PNQ-BANER', 'Pune');
                    create table rider (
                        name text primary key,
                        store_code text not null references store (code),
                        on_shift boolean not null);
                    insert into rider values ('Imran', 'PNQ-BANER', true), ('Kavya', 'PNQ-BANER', true);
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
