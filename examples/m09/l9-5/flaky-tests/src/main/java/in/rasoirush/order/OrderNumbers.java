package in.rasoirush.order;

import java.util.concurrent.atomic.AtomicLong;

public final class OrderNumbers {

    // Flaky design: one counter for the whole JVM, shared by every test that touches it.
    private static final AtomicLong GLOBAL = new AtomicLong(123);

    private final AtomicLong next;

    public OrderNumbers(long first) {
        this.next = new AtomicLong(first);
    }

    public static String nextGlobal(String city) {
        return format(city, GLOBAL.getAndIncrement());
    }

    public String next(String city) {
        return format(city, next.getAndIncrement());
    }

    private static String format(String city, long n) {
        return "RR-%s-2027-%06d".formatted(city, n);
    }
}
