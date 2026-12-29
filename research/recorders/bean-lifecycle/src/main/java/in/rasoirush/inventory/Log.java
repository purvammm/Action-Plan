package in.rasoirush.inventory;

import java.util.concurrent.atomic.AtomicInteger;

/** One tab-separated line per lifecycle step; record.sh turns them into JSON. */
final class Log {
    private static final AtomicInteger STEP = new AtomicInteger();

    private Log() {}

    static void step(String id, String phase, String what) {
        System.out.printf("STEP\t%d\t%s\t%s\t%s%n", STEP.incrementAndGet(), id, phase, what);
    }

    static void meta(String key, String value) {
        System.out.printf("META\t%s\t%s%n", key, value);
    }
}
