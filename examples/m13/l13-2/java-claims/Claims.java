import java.lang.reflect.Field;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Proves the Java claims that the drill answers in lesson 13.2 rely on.
 * java --add-opens java.base/java.util=ALL-UNNAMED -Djdk.virtualThreadScheduler.parallelism=4 Claims.java
 */
public class Claims {

    // Q1: every key has the same hash code, so all of them land in one bin.
    record Colliding(int n) {
        @Override public int hashCode() { return 42; }
    }

    // Q2: equals without hashCode, next to a record with the same field.
    static final class LineNoHash {
        final String sku;
        LineNoHash(String sku) { this.sku = sku; }
        @Override public boolean equals(Object o) { return o instanceof LineNoHash l && l.sku.equals(sku); }
    }
    record Line(String sku) {}

    // Q3: a closed set of states, an exhaustive switch with record patterns and a guard.
    sealed interface OrderState permits Placed, Packed, Delivered {}
    record Placed(String orderId) implements OrderState {}
    record Packed(String orderId, String store) implements OrderState {}
    record Delivered(String orderId, int minutes) implements OrderState {}

    static String describe(OrderState state) {
        return switch (state) {
            case Placed p -> "placed";
            case Packed(var id, var store) -> "packed at " + store;
            case Delivered(var id, var minutes) when minutes > 20 -> "late by " + (minutes - 20) + " min";
            case Delivered d -> "on time";
        };
    }

    static volatile int volatileCount;

    public static void main(String[] args) throws Exception {
        // Q1: resize at 0.75 load, then a crowded bin that becomes a tree only in a table of 64 or more.
        var map = new HashMap<String, Integer>();
        for (int i = 1; i <= 12; i++) map.put("RR-SKU-" + i, i);
        int before = tableLength(map);
        map.put("RR-SKU-13", 13);
        System.out.printf("Q1  default HashMap: table %d after 12 puts, %d after the 13th%n", before, tableLength(map));
        var flooded = new HashMap<Colliding, Integer>();
        for (int i = 1; i <= 8; i++) flooded.put(new Colliding(i), i);
        System.out.printf("Q1  8 colliding keys: table %d, bin %s%n", tableLength(flooded), binType(flooded));
        flooded.put(new Colliding(9), 9);
        System.out.printf("Q1  9 colliding keys: table %d, bin %s (resized instead of treeifying)%n", tableLength(flooded), binType(flooded));
        flooded.put(new Colliding(10), 10);
        flooded.put(new Colliding(11), 11);
        System.out.printf("Q1  11 colliding keys: table %d, bin %s%n", tableLength(flooded), binType(flooded));

        // Q2
        Set<Object> lines = new HashSet<>(List.of(new LineNoHash("RR-SKU-0042"), new LineNoHash("RR-SKU-0042")));
        Set<Object> records = new HashSet<>(List.of(new Line("RR-SKU-0042"), new Line("RR-SKU-0042")));
        System.out.printf("Q2  two equal lines, equals but no hashCode: set size %d; as records: set size %d%n", lines.size(), records.size());

        // Q3
        List<OrderState> states = List.of(new Placed("RR-PNQ-2027-000123"), new Packed("RR-PNQ-2027-000123", "PNQ-BANER"),
                new Delivered("RR-PNQ-2027-000123", 26), new Delivered("RR-PNQ-2027-000124", 18));
        System.out.println("Q3  sealed switch, no default: " + states.stream().map(Claims::describe).toList());

        // Q4: volatile gives visibility, not atomicity.
        var atomic = new AtomicInteger();
        List<Thread> threads = new ArrayList<>();
        for (int t = 0; t < 8; t++) {
            threads.add(Thread.ofPlatform().start(() -> {
                for (int i = 0; i < 1_000_000; i++) { volatileCount++; atomic.incrementAndGet(); }
            }));
        }
        for (Thread t : threads) t.join();
        System.out.printf("Q4  8 threads x 1,000,000 increments: volatile int lost updates = %b, AtomicInteger = %d%n",
                volatileCount < 8_000_000, atomic.get());

        // Q5: blocking parks a virtual thread and frees its carrier, even inside synchronized since JDK 24.
        long start = System.nanoTime();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 10_000; i++) pool.submit(() -> { Thread.sleep(Duration.ofSeconds(1)); return null; });
        }
        System.out.printf("Q5  10,000 virtual threads that each sleep 1 s: finished in under 2 s = %b%n", elapsedMs(start) < 2_000);
        start = System.nanoTime();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 64; i++) {
                Object lock = new Object();
                pool.submit(() -> { synchronized (lock) { Thread.sleep(100); } return null; });
            }
        }
        System.out.printf("Q5  64 sleeps of 100 ms inside synchronized on %s carriers: under 1 s = %b (JDK %s)%n",
                System.getProperty("jdk.virtualThreadScheduler.parallelism"), elapsedMs(start) < 1_000, Runtime.version().feature());
    }

    static long elapsedMs(long start) {
        return (System.nanoTime() - start) / 1_000_000;
    }

    static int tableLength(HashMap<?, ?> map) throws Exception {
        Object[] table = table(map);
        return table == null ? 0 : table.length;
    }

    static String binType(HashMap<?, ?> map) throws Exception {
        for (Object bin : table(map)) if (bin != null) return bin.getClass().getSimpleName();
        return "empty";
    }

    static Object[] table(HashMap<?, ?> map) throws Exception {
        Field f = HashMap.class.getDeclaredField("table");
        f.setAccessible(true);
        return (Object[]) f.get(map);
    }
}
