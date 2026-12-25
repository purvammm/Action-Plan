// QueueAndDeadlock.java: two packers at PNQ-BANER claim pick tasks from one table, and two
// orders lock the same two stock rows. Each scenario runs on two JDBC connections, A and B.
import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

public class QueueAndDeadlock {

    static final String CLAIM = "select id from pick_task where status = 'NEW' order by id limit 2 for update";
    static final String TASKS = "select 'pick tasks (id:packer): ' || string_agg(id || ':' || coalesce(packer, '-'), ' ' order by id) from pick_task";
    static final String STOCK = "select 'stock reserved: ' || string_agg(sku || '=' || reserved, ', ' order by sku) from stock";

    public static void main(String[] args) throws Exception {
        setUp();

        scenario("1. Two packers claim tasks with FOR UPDATE SKIP LOCKED", TASKS, (a, b) -> {
            List<Integer> mine = a.ids(CLAIM + " skip locked");
            List<Integer> theirs = b.ids(CLAIM + " skip locked");
            a.claim(mine);
            b.claim(theirs);
        });

        scenario("2. The same claim with plain FOR UPDATE", TASKS, (a, b) -> {
            List<Integer> mine = a.ids(CLAIM);
            Future<List<Integer>> theirs = b.idsAsync(CLAIM);
            b.waitsFor(a);
            a.claim(mine);
            b.claim(b.await(theirs, CLAIM));
        });

        scenario("3. FOR UPDATE NOWAIT fails at once instead of waiting", TASKS, (a, b) -> {
            a.ids(CLAIM);
            try {
                b.ids(CLAIM + " nowait");
            } catch (SQLException e) {
                b.rollback();
            }
            a.rollback();
        });

        resetStock();
        scenario("4. Two orders lock RR-SKU-0042 and RR-SKU-0107 in opposite order", STOCK, (a, b) -> {
            a.update(reserve("RR-SKU-0042"));
            b.update(reserve("RR-SKU-0107"));
            Future<Integer> aSecond = a.updateAsync(reserve("RR-SKU-0107"));
            a.waitsFor(b);
            Thread.sleep(300);                     // B asks 0.3 s later, so A's deadlock check runs first
            Future<Integer> bSecond = b.updateAsync(reserve("RR-SKU-0042"));
            b.waitsFor(a);
            a.finish(aSecond, reserve("RR-SKU-0107"));
            b.finish(bSecond, reserve("RR-SKU-0042"));
        });

        resetStock();
        scenario("5. Both orders lock their rows in SKU order", STOCK, (a, b) -> {
            a.update(reserve("RR-SKU-0042"));
            Future<Integer> bFirst = b.updateAsync(reserve("RR-SKU-0042"));
            b.waitsFor(a);
            a.update(reserve("RR-SKU-0107"));
            a.commit();
            b.report(reserve("RR-SKU-0042"), bFirst.get());
            b.update(reserve("RR-SKU-0107"));
            b.commit();
        });
    }

    static String reserve(String sku) {
        return "update stock set reserved = reserved + 1 where store_code = 'PNQ-BANER' and sku = '" + sku + "'";
    }

    interface Steps { void run(Session a, Session b) throws Exception; }

    static void scenario(String title, String report, Steps steps) throws Exception {
        System.out.println("== " + title);
        try (Connection admin = connect("admin")) {
            admin.createStatement().execute("update pick_task set status = 'NEW', packer = null");
        }
        try (Session a = new Session("A"); Session b = new Session("B")) {
            steps.run(a, b);
        }
        try (Connection admin = connect("admin"); Statement st = admin.createStatement();
             ResultSet rs = st.executeQuery(report)) {
            rs.next();
            System.out.println(">> " + rs.getString(1));
        }
    }

    // One packer's or order's connection, in a READ COMMITTED transaction.
    static final class Session implements AutoCloseable {
        final String name;
        final Connection c;
        final ExecutorService worker = Executors.newVirtualThreadPerTaskExecutor();

        Session(String name) throws SQLException {
            this.name = name;
            this.c = connect("session-" + name);
            c.setAutoCommit(false);
        }

        List<Integer> ids(String sql) throws SQLException {
            try {
                List<Integer> ids = runIds(sql);
                say(sql + " -> " + ids);
                return ids;
            } catch (SQLException e) {
                say(sql + " -> ERROR " + e.getSQLState() + ": " + firstLine(e));
                throw e;
            }
        }

        // Blocking statements run on a virtual thread; await, report and finish print their
        // results on the main thread, so the output order never depends on thread scheduling.
        Future<List<Integer>> idsAsync(String sql) { return worker.submit(() -> runIds(sql)); }

        List<Integer> await(Future<List<Integer>> pending, String sql) throws Exception {
            List<Integer> ids = pending.get();
            say(sql + " -> " + ids);
            return ids;
        }

        private List<Integer> runIds(String sql) throws SQLException {
            try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
                List<Integer> ids = new ArrayList<>();
                while (rs.next()) ids.add(rs.getInt(1));
                return ids;
            }
        }

        void claim(List<Integer> ids) throws SQLException {
            try (PreparedStatement ps = c.prepareStatement(
                    "update pick_task set status = 'PICKING', packer = ? where id = any (?)")) {
                ps.setString(1, name);
                ps.setArray(2, c.createArrayOf("integer", ids.toArray()));
                say("marks " + ids + " as PICKING -> " + ps.executeUpdate() + " rows");
            }
            commit();
        }

        int update(String sql) throws SQLException {
            return report(sql, runUpdate(sql));
        }

        Future<Integer> updateAsync(String sql) { return worker.submit(() -> runUpdate(sql)); }

        int report(String sql, int rows) {
            say(sql.replace("update stock set reserved = reserved + 1 where store_code = 'PNQ-BANER' and ", "lock and update stock where ")
                    + " -> " + rows + " row");
            return rows;
        }

        private int runUpdate(String sql) throws SQLException {
            try (Statement st = c.createStatement()) {
                return st.executeUpdate(sql);
            }
        }

        // Polls pg_stat_activity until this session's statement waits on a lock held by the other.
        void waitsFor(Session holder) throws Exception {
            try (Connection monitor = connect("monitor");
                 PreparedStatement ps = monitor.prepareStatement("""
                         select wait_event_type || ':' || wait_event from pg_stat_activity
                         where application_name = ? and cardinality(pg_blocking_pids(pid)) > 0""")) {
                ps.setString(1, "session-" + name);
                for (int i = 0; i < 200; i++) {
                    try (ResultSet rs = ps.executeQuery()) {
                        if (rs.next()) {
                            say("waits (" + rs.getString(1) + ") for " + holder.name);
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
                report(sql, pending.get());
                commit();
            } catch (ExecutionException e) {
                SQLException error = (SQLException) e.getCause();
                say("ERROR " + error.getSQLState() + ": " + error.getMessage().replace("\n", "\n   "));
                rollback();
            }
        }

        void commit() throws SQLException {
            c.commit();
            say("commit");
        }

        void rollback() throws SQLException {
            c.rollback();
            say("rollback");
        }

        void say(String text) { System.out.println(name + "  " + text); }

        static String firstLine(SQLException e) { return e.getMessage().lines().findFirst().orElse(""); }

        @Override
        public void close() throws SQLException {
            worker.close();
            c.close();
        }
    }

    static void resetStock() throws SQLException {
        try (Connection admin = connect("admin")) {
            admin.createStatement().execute("update stock set reserved = 0");
        }
    }

    static void setUp() throws SQLException {
        try (Connection c = connect("admin"); Statement st = c.createStatement()) {
            st.execute("""
                    create table pick_task (
                        id int primary key, order_no text not null,
                        status text not null default 'NEW', packer text);
                    insert into pick_task (id, order_no)
                    select g, format('RR-PNQ-2027-%s', lpad((122 + g)::text, 6, '0')) from generate_series(1, 6) g;
                    create table stock (
                        store_code text, sku text, on_hand int not null, reserved int not null,
                        primary key (store_code, sku));
                    insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 20, 0), ('PNQ-BANER', 'RR-SKU-0107', 10, 0);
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
