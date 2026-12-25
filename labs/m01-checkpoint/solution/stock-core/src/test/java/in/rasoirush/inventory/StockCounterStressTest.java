package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.RepeatedTest;

/**
 * 200 customers try to buy the last 100 packets of toned milk at the same moment, each on its
 * own virtual thread. A correct counter accepts exactly 100 of them, 20 runs in a row.
 */
class StockCounterStressTest {   // fixed: Surefire runs only classes named *Test, *Tests, Test* or *TestCase

    private static final Sku MILK = Sku.of("RR-SKU-0042");
    private static final int SHELF = 100;
    private static final int CUSTOMERS = 200;

    @RepeatedTest(value = 20, failureThreshold = 1, name = "run {currentRepetition} of {totalRepetitions}")
    void neverReservesMoreThanTheShelfHolds() throws InterruptedException {
        SlowLedger ledger = new SlowLedger(Duration.ofMillis(1));
        StockCounter counter = new StockCounter(ledger);
        counter.restock(MILK, SHELF);
        CountDownLatch payPressed = new CountDownLatch(1);
        AtomicInteger accepted = new AtomicInteger();

        try (ExecutorService customers = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < CUSTOMERS; i++) {
                customers.submit(() -> {
                    payPressed.await();
                    if (counter.reserve(MILK, 1)) {
                        accepted.incrementAndGet();
                    }
                    return null;
                });
            }
            payPressed.countDown();   // everyone presses "Pay" at once
        }   // close() waits for all 200 customers

        assertThat(accepted.get()).as("reservations accepted from a shelf of %d", SHELF).isEqualTo(SHELF);
        assertThat(counter.available(MILK)).as("units left on the shelf").isZero();
        assertThat(ledger.reservations()).as("reservations in the ledger").isEqualTo(SHELF);
    }
}
