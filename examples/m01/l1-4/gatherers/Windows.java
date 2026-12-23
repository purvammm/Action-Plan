import java.util.List;
import java.util.stream.Gatherers;
import java.util.stream.Stream;

// Stream gatherers (final in JDK 24, JEP 485) add custom intermediate
// operations. Built-ins: windowFixed, windowSliding, fold, scan, mapConcurrent.
public class Windows {
    public static void main(String[] args) {
        List<Integer> ordersPerMinute = List.of(12, 15, 9, 22, 31, 28, 17, 11);

        System.out.println("batches of 3: " + ordersPerMinute.stream().gather(Gatherers.windowFixed(3)).toList());

        System.out.println("3-minute moving sum: " + ordersPerMinute.stream()
                .gather(Gatherers.windowSliding(3))
                .map(w -> w.stream().mapToInt(Integer::intValue).sum())
                .toList());

        System.out.println("running total: " + ordersPerMinute.stream()
                .gather(Gatherers.scan(() -> 0, Integer::sum))
                .toList());

        // mapConcurrent: at most 2 calls in flight, results in encounter order, on virtual threads
        System.out.println("stock checks: " + Stream.of("PNQ-BANER", "PNQ-KOTHRUD", "BLR-HSR", "HYD-GACHI")
                .gather(Gatherers.mapConcurrent(2, store -> store + "=" + (store.hashCode() & 7)))
                .toList());
    }
}
