package in.rasoirush.inventory;

import java.util.concurrent.atomic.AtomicInteger;

final class Log {
    private static final AtomicInteger STEP = new AtomicInteger();

    static void step(String phase, String what) {
        System.out.printf("%2d %-9s %s%n", STEP.incrementAndGet(), phase, what);
    }
}
