package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import javax.sql.DataSource;

import com.zaxxer.hikari.HikariDataSource;

import org.springframework.jdbc.core.simple.JdbcClient;

import in.rasoirush.inventory.ReservationOutcome.Rejected;
import in.rasoirush.inventory.ReservationOutcome.Reserved;

/**
 * Diwali, 20:00 at Baner: 200 buyers press "Reserve" on the last 50 packs of toned milk at once.
 *
 * <p>The race is forced, not left to luck. A stock-take transaction holds the stock row with
 * {@code SELECT ... FOR UPDATE} while the buyers start on virtual threads, and releases it only
 * when every pooled connection the buyers can get is waiting on that row (counted in
 * {@code pg_stat_activity}). So in every run the first wave of buyers has done all its reading
 * before anybody could write: code without a lock has read stale stock by then, and code with
 * the lock is still waiting to read.
 */
final class FlashSale {

    static final String STORE = "PNQ-BANER";
    static final String SKU = "RR-SKU-0042";
    static final int PACKS = 50;
    static final int BUYERS = 200;

    /** The method under test: ReservationService::reserve or NaiveReservationService::reserve. */
    @FunctionalInterface
    interface Reserver {
        ReservationOutcome reserve(String storeCode, String sku, int quantity, String orderRef);
    }

    record Result(String variant, int run, int confirmed, int soldOut, int failed, String firstError,
                  int reservationRows, int reservedColumn, int queued, int queueTarget, long millis) {

        int oversold() {
            return Math.max(0, confirmed - PACKS);
        }
    }

    private final DataSource dataSource;
    private final JdbcClient jdbc;

    FlashSale(DataSource dataSource) {
        this.dataSource = dataSource;
        this.jdbc = JdbcClient.create(dataSource);
    }

    Result run(String variant, int run, Reserver reserver) throws Exception {
        reset();
        // The stock-take uses one pooled connection; the buyers share the rest.
        int queueTarget = Math.min(BUYERS, dataSource.unwrap(HikariDataSource.class).getMaximumPoolSize() - 1);
        long started = System.nanoTime();
        List<Future<ReservationOutcome>> buyers = new ArrayList<>(BUYERS);
        int queued;
        Connection stockTake = dataSource.getConnection();
        ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor();
        try {
            stockTake.setAutoCommit(false);
            holdTheRow(stockTake);
            CountDownLatch doorsOpen = new CountDownLatch(1);
            for (int i = 0; i < BUYERS; i++) {
                String orderRef = "RR-PNQ-2027-%06d".formatted(1000 + i);
                buyers.add(threads.submit(() -> {
                    doorsOpen.await();
                    return reserver.reserve(STORE, SKU, 1, orderRef);
                }));
            }
            doorsOpen.countDown();
            queued = awaitQueue(stockTake, queueTarget, Duration.ofSeconds(5));
        } finally {
            stockTake.rollback();   // the stock-take ends and the queued buyers continue
            stockTake.close();
            threads.close();        // waits for every buyer to get an answer
        }

        int confirmed = 0;
        int soldOut = 0;
        int failed = 0;
        String firstError = "";
        for (Future<ReservationOutcome> buyer : buyers) {
            try {
                switch (buyer.get()) {
                    case Reserved _ -> confirmed++;
                    case Rejected _ -> soldOut++;
                }
            } catch (ExecutionException e) {
                failed++;
                if (firstError.isEmpty()) {
                    firstError = String.valueOf(e.getCause());
                }
            }
        }
        long millis = Duration.ofNanos(System.nanoTime() - started).toMillis();
        int rows = jdbc.sql("select count(*) from reservation where store_code = :store and sku = :sku")
                .param("store", STORE).param("sku", SKU).query(Integer.class).single();
        int reserved = jdbc.sql("select reserved from stock where store_code = :store and sku = :sku")
                .param("store", STORE).param("sku", SKU).query(Integer.class).single();

        Result result = new Result(variant, run, confirmed, soldOut, failed, firstError, rows, reserved,
                queued, queueTarget, millis);
        System.out.printf(">> %s run %d: %d buyers queued on the row; %d confirmed, %d sold out, %d errors;"
                        + " %d reservation rows, stock.reserved = %d; oversold %d (%d ms)%n",
                variant, run, queued, confirmed, soldOut, failed, rows, reserved, result.oversold(), millis);
        LabReport.append("flash-sale.csv",
                "variant,run,buyers,packs,queued,queue_target,confirmed,sold_out,failed,reservation_rows,reserved,oversold,millis",
                String.join(",", variant, String.valueOf(run), String.valueOf(BUYERS), String.valueOf(PACKS),
                        String.valueOf(queued), String.valueOf(queueTarget), String.valueOf(confirmed),
                        String.valueOf(soldOut), String.valueOf(failed), String.valueOf(rows),
                        String.valueOf(reserved), String.valueOf(result.oversold()), String.valueOf(millis)));
        return result;
    }

    /** The precondition that makes every run the same race: the first wave really queued on the row. */
    static void assertForcedInterleaving(Result r) {
        assertThat(r.queued())
                .as("buyers waiting on the held stock row in PostgreSQL before it was released"
                        + " (a lock in the JVM, such as synchronized, keeps them out of the database)")
                .isEqualTo(r.queueTarget());
    }

    /** The acceptance rule: exactly 50 of 200 buyers get a pack, and the books agree. */
    static void assertNoOversell(Result r) {
        assertThat(r.failed()).as("buyers who got an error instead of an answer, first: %s", r.firstError()).isZero();
        assertThat(r.confirmed()).as("reservations confirmed for %d packs", PACKS).isEqualTo(PACKS);
        assertThat(r.soldOut()).as("buyers told the milk is sold out").isEqualTo(BUYERS - PACKS);
        assertThat(r.reservationRows()).as("rows in the reservation table").isEqualTo(PACKS);
        assertThat(r.reservedColumn()).as("stock.reserved after the sale").isEqualTo(PACKS);
    }

    private void reset() {
        jdbc.sql("delete from reservation where store_code = :store and sku = :sku")
                .param("store", STORE).param("sku", SKU).update();
        jdbc.sql("""
                insert into stock (store_code, sku, on_hand, reserved) values (:store, :sku, :packs, 0)
                on conflict (store_code, sku) do update set on_hand = excluded.on_hand, reserved = 0""")
                .param("store", STORE).param("sku", SKU).param("packs", PACKS).update();
    }

    private static void holdTheRow(Connection stockTake) throws SQLException {
        try (PreparedStatement ps = stockTake.prepareStatement(
                "select on_hand from stock where store_code = ? and sku = ? for update")) {
            ps.setString(1, STORE);
            ps.setString(2, SKU);
            ps.executeQuery().close();
        }
    }

    /** Polls pg_stat_activity until {@code target} sessions wait on a lock, or the timeout passes. */
    private static int awaitQueue(Connection stockTake, int target, Duration timeout) throws Exception {
        long deadline = System.nanoTime() + timeout.toNanos();
        int waiting = 0;
        try (Statement st = stockTake.createStatement()) {
            do {
                // Inside a transaction pg_stat_activity is a snapshot; clear it to see new waiters.
                st.execute("select pg_stat_clear_snapshot()");
                try (ResultSet rs = st.executeQuery("""
                        select count(*) from pg_stat_activity
                        where datname = current_database() and wait_event_type = 'Lock'""")) {
                    rs.next();
                    waiting = rs.getInt(1);
                }
                if (waiting >= target) {
                    return waiting;
                }
                Thread.sleep(10);
            } while (System.nanoTime() < deadline);
        }
        return waiting;
    }
}
