package example.sangam.catalogue;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * A small fixed-size JDBC pool. Every database call borrows one of {@code size} connections, so at most
 * {@code size} queries run at once per instance and the rest wait here: the queue a stampede piles into.
 */
final class ConnectionPool implements AutoCloseable {

    @FunctionalInterface
    interface SqlWork<T> {
        T apply(Connection connection) throws SQLException;
    }

    private final String url;
    private final String user;
    private final String password;
    private final BlockingQueue<Connection> idle;
    private final List<Connection> all = new ArrayList<>();

    ConnectionPool(String url, String user, String password, int size) throws SQLException {
        this.url = url;
        this.user = user;
        this.password = password;
        this.idle = new ArrayBlockingQueue<>(size);
        for (int i = 0; i < size; i++) idle.add(open());
    }

    private Connection open() throws SQLException {
        Connection c = DriverManager.getConnection(url, user, password);
        c.setAutoCommit(false);
        synchronized (all) {
            all.add(c);
        }
        return c;
    }

    /** Runs the work on a pooled connection; a connection that broke during the work is replaced. */
    <T> T with(SqlWork<T> work) throws SQLException {
        Connection c;
        try {
            c = idle.poll(10, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new SQLException("interrupted while waiting for a database connection", e);
        }
        if (c == null) throw new SQLException("no free database connection within 10 s");
        try {
            return work.apply(c);
        } catch (SQLException e) {
            c = recover(c);
            throw e;
        } finally {
            idle.offer(c);
        }
    }

    /** After a failed query: roll back, and swap a broken connection for a new one when the database allows. */
    private Connection recover(Connection c) {
        try {
            c.rollback();
            if (c.isValid(1)) return c;
        } catch (SQLException ignored) {
            // broken: replace it below
        }
        try {
            c.close();
        } catch (SQLException ignored) {
            // already gone
        }
        try {
            return open();
        } catch (SQLException unavailable) {
            return c;   // the database is down; the next borrower fails and tries again
        }
    }

    @Override
    public void close() {
        synchronized (all) {
            for (Connection c : all) {
                try {
                    c.close();
                } catch (SQLException ignored) {
                    // closing anyway
                }
            }
        }
    }
}
