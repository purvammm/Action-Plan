package example.sangam.orders;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Future;

/**
 * One named JDBC session that prints what it runs, so a race between two sessions reads like a
 * transcript. Connection settings come from the PG* variables, with the course defaults.
 */
final class Session implements AutoCloseable {
    static final String URL = "jdbc:postgresql://%s:%s/%s".formatted(
            env("PGHOST", "localhost"), env("PGPORT", "5432"), env("PGDATABASE", "sangam"));

    final String name;
    final Connection conn;
    final int pid;   // the server process serving this session, for pg_blocking_pids()
    private String pendingBegin;   // printed in front of the transaction's first statement

    Session(String name) throws SQLException {
        this.name = name;
        conn = DriverManager.getConnection(URL, env("PGUSER", "sangam"), env("PGPASSWORD", "sangam"));
        try (var rs = conn.createStatement().executeQuery("SELECT pg_backend_pid()")) {
            rs.next();
            pid = rs.getInt(1);
        }
        conn.setAutoCommit(false);
    }

    static String env(String key, String fallback) {
        String v = System.getenv(key);
        return v == null || v.isBlank() ? fallback : v;
    }

    /** Runs setup statements in one transaction, without printing them. */
    static void setup(String... statements) throws SQLException {
        try (var s = new Session("setup")) {
            for (String sql : statements) s.conn.createStatement().execute(sql);
            s.conn.commit();
        }
    }

    /** Starts a transaction at the given JDBC isolation level (it begins with the next statement). */
    void begin(int isolation) throws SQLException {
        conn.setTransactionIsolation(isolation);
        pendingBegin = switch (isolation) {
            case Connection.TRANSACTION_SERIALIZABLE -> "BEGIN ISOLATION LEVEL SERIALIZABLE";
            case Connection.TRANSACTION_REPEATABLE_READ -> "BEGIN ISOLATION LEVEL REPEATABLE READ";
            default -> "BEGIN";   // READ COMMITTED, PostgreSQL's default
        };
    }

    /** A query whose first column of the first row is the answer (null when there is no row). */
    String one(String sql, Object... args) throws SQLException {
        try (PreparedStatement ps = prepare(sql, args); var rs = ps.executeQuery()) {
            String v = rs.next() ? rs.getString(1) : null;
            say(sql, args, v == null ? "(no row)" : v);
            return v;
        }
    }

    /** A query returning one row of several columns (empty when there is no row). */
    String[] row(String sql, Object... args) throws SQLException {
        try (PreparedStatement ps = prepare(sql, args); var rs = ps.executeQuery()) {
            int n = rs.getMetaData().getColumnCount();
            String[] cols = new String[rs.next() ? n : 0];
            for (int i = 0; i < cols.length; i++) cols[i] = rs.getString(i + 1);
            say(sql, args, cols.length == 0 ? "(no row)" : String.join(" | ", cols));
            return cols;
        }
    }

    /** An INSERT, UPDATE or DELETE; prints and returns the row count. */
    int update(String sql, Object... args) throws SQLException {
        try (PreparedStatement ps = prepare(sql, args)) {
            int n = ps.executeUpdate();
            say(sql, args, n + (n == 1 ? " row" : " rows"));
            return n;
        }
    }

    // Printed before the call: a session blocked on this one may return the moment it commits.
    void commit() throws SQLException { say("COMMIT", null); conn.commit(); }

    void rollback() throws SQLException { say("ROLLBACK", null); conn.rollback(); }

    /** Runs a step on a virtual thread, so this session can block while the caller carries on. */
    <T> Future<T> later(Callable<T> step) {
        var f = new CompletableFuture<T>();
        Thread.ofVirtual().start(() -> {
            try { f.complete(step.call()); } catch (Throwable t) { f.completeExceptionally(t); }
        });
        return f;
    }

    /** Waits until the server reports this session blocked by {@code holder}, then says so. */
    void awaitBlockedBy(Session holder) throws Exception {
        try (var c = DriverManager.getConnection(URL, env("PGUSER", "sangam"), env("PGPASSWORD", "sangam"));
             var ps = c.prepareStatement("SELECT ? = ANY (pg_blocking_pids(?))")) {
            ps.setInt(1, holder.pid);
            ps.setInt(2, pid);
            for (int i = 0; i < 500; i++) {
                try (var rs = ps.executeQuery()) {
                    if (rs.next() && rs.getBoolean(1)) {
                        System.out.printf("%-2s   … waits: pg_blocking_pids() says %s holds the lock%n", name, holder.name);
                        return;
                    }
                }
                Thread.sleep(10);
            }
        }
        throw new IllegalStateException(name + " never blocked on " + holder.name);
    }

    /** Prints an error the way an application log would: SQLSTATE and message. */
    void error(SQLException e) {
        String first = e.getMessage().lines().findFirst().orElse("").replaceFirst("^ERROR: ", "");
        System.out.printf("%-2s   ERROR %s: %s%n", name, e.getSQLState(), first);
    }

    private PreparedStatement prepare(String sql, Object... args) throws SQLException {
        PreparedStatement ps = conn.prepareStatement(sql);
        for (int i = 0; i < args.length; i++) ps.setObject(i + 1, args[i]);
        return ps;
    }

    private void say(String sql, Object[] args, String result) {
        String shown = sql;
        for (Object a : args) shown = shown.replaceFirst("\\?", java.util.regex.Matcher.quoteReplacement(
                a instanceof String ? "'" + a + "'" : String.valueOf(a)));
        say(shown, result);
    }

    /** One transcript line, printed when the statement returns (so a blocked statement shows up late). */
    private void say(String sql, String result) {
        String begin = pendingBegin == null ? "" : pendingBegin + "; ";
        pendingBegin = null;
        String line = begin + sql;
        if (line.length() > 96) line = line.replace(" ON CONFLICT", "\n       ON CONFLICT");   // keep lines readable
        System.out.printf("%-2s %s%s%n", name, line, result == null ? "" : "  → " + result);
    }

    @Override
    public void close() throws SQLException { conn.close(); }
}
