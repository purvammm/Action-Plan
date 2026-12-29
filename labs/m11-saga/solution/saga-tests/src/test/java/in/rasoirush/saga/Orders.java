package in.rasoirush.saga;

import java.util.concurrent.atomic.AtomicInteger;

/** Order numbers that do not repeat across runs against the same database. */
final class Orders {

    private static final int BASE = (int) (System.currentTimeMillis() / 1000 % 400) * 2000 + 100_000;
    private static final AtomicInteger NEXT = new AtomicInteger();

    private Orders() {
    }

    static String next(String city) {
        return "RR-" + city + "-2027-" + String.format("%06d", (BASE + NEXT.incrementAndGet()) % 1_000_000);
    }
}
