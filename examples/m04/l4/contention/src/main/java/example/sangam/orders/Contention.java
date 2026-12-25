package example.sangam.orders;

import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Contention measured: workers claiming outbox jobs with and without SKIP LOCKED, then one hot
 * counter row updated by every order transaction of the sale, and two ways to cool it down.
 */
public class Contention {
    public static void main(String[] args) throws Exception {
        System.out.println("== 1. Four workers drain 200 outbox jobs; each job takes 5 ms (sending an e-mail)");
        System.out.printf("%-26s %7s   %-18s %10s%n", "claim query ends with", "time", "jobs per worker", "sent twice");
        drain("FOR UPDATE SKIP LOCKED");
        drain("FOR UPDATE");

        System.out.println();
        System.out.println("== 2. A hot row: 16 checkouts at once, 640 orders; each transaction does 2 ms of other work");
        System.out.printf("%-52s %8s %12s %8s%n", "order transaction", "time", "orders/s", "counted");
        hot("UPDATE the counter, then 2 ms of work, COMMIT", 1, true);
        hot("2 ms of work, then UPDATE the counter, COMMIT", 1, false);
        hot("UPDATE one of 16 counter rows, then 2 ms of work", 16, true);
    }

    /** Four workers loop: claim the oldest new job, work 5 ms, mark it sent, commit. */
    static void drain(String lockClause) throws Exception {
        Session.setup("DROP TABLE IF EXISTS outbox",
                "CREATE TABLE outbox (id bigint PRIMARY KEY, status text NOT NULL DEFAULT 'new', worker text)",
                "INSERT INTO outbox (id) SELECT g FROM generate_series(1, 200) g");
        String claim = "SELECT id FROM outbox WHERE status = 'new' ORDER BY id LIMIT 1 " + lockClause;
        Set<Long> sent = ConcurrentHashMap.newKeySet();
        var twice = new AtomicInteger();
        int[] perWorker = new int[4];
        List<Thread> threads = new ArrayList<>();
        long t0 = System.nanoTime();
        for (int w = 0; w < 4; w++) {
            final int me = w;
            threads.add(Thread.ofVirtual().start(() -> {
                try (var s = new Session("W" + (me + 1))) {
                    while (true) {
                        Long id = null;
                        try (var rs = s.conn.createStatement().executeQuery(claim)) { if (rs.next()) id = rs.getLong(1); }
                        if (id == null) { s.conn.rollback(); break; }   // nothing left to claim
                        Thread.sleep(5);                                  // the work, while the row is locked
                        try (var ps = s.conn.prepareStatement("UPDATE outbox SET status = 'sent', worker = ? WHERE id = ?")) {
                            ps.setString(1, s.name); ps.setLong(2, id); ps.executeUpdate();
                        }
                        s.conn.commit();
                        if (!sent.add(id)) twice.incrementAndGet();
                        perWorker[me]++;
                    }
                } catch (Exception e) { throw new RuntimeException(e); }
            }));
        }
        for (Thread t : threads) t.join();
        double secs = (System.nanoTime() - t0) / 1e9;
        System.out.printf("%-26s %5.2f s   %-18s %10d%n", lockClause, secs,
                "%d, %d, %d, %d".formatted(perWorker[0], perWorker[1], perWorker[2], perWorker[3]), twice.get());
    }

    /** 16 threads x 40 order transactions that each add one to a counter row and do 2 ms of other work. */
    static void hot(String label, int rows, boolean counterFirst) throws Exception {
        Session.setup("DROP TABLE IF EXISTS sale_stats",
                "CREATE TABLE sale_stats (id text PRIMARY KEY, orders bigint NOT NULL)",
                "INSERT INTO sale_stats SELECT 'diwali#' || g, 0 FROM generate_series(0, " + (rows - 1) + ") g");
        String bump = "UPDATE sale_stats SET orders = orders + 1 WHERE id = ?";
        String work = "SELECT pg_sleep(0.002)";     // stands in for inserting the order and calling payments
        List<Thread> threads = new ArrayList<>();
        long t0 = System.nanoTime();
        for (int t = 0; t < 16; t++) {
            threads.add(Thread.ofVirtual().start(() -> {
                try (var s = new Session("T")) {
                    for (int i = 0; i < 40; i++) {
                        String id = "diwali#" + ThreadLocalRandom.current().nextInt(rows);
                        if (!counterFirst) s.conn.createStatement().execute(work);
                        try (var ps = s.conn.prepareStatement(bump)) { ps.setString(1, id); ps.executeUpdate(); }
                        if (counterFirst) s.conn.createStatement().execute(work);
                        s.conn.commit();                                   // the row lock is released here
                    }
                } catch (SQLException e) { throw new RuntimeException(e); }
            }));
        }
        for (Thread t : threads) t.join();
        double secs = (System.nanoTime() - t0) / 1e9;
        try (var s = new Session("--"); var rs = s.conn.createStatement().executeQuery("SELECT sum(orders) FROM sale_stats")) {
            rs.next();
            System.out.printf("%-52s %6.2f s %12.0f %8d%n", label, secs, 640 / secs, rs.getLong(1));
        }
    }
}
