package in.rasoirush.notification;

import java.util.concurrent.atomic.AtomicInteger;

/** Six-digit order numbers that do not repeat within a test run. */
final class Ids {

    private static final AtomicInteger NEXT = new AtomicInteger((int) (System.currentTimeMillis() / 1000 % 900) * 1000 + 100_000);

    private Ids() {
    }

    static String six() {
        return String.format("%06d", NEXT.incrementAndGet() % 1_000_000);
    }
}
