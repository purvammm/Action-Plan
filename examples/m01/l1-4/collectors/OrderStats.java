import java.math.BigDecimal;
import java.util.*;
import java.util.stream.*;

public class OrderStats {
    record Line(String orderId, String store, String sku, int qty, BigDecimal price) {
        BigDecimal amount() { return price.multiply(BigDecimal.valueOf(qty)); }
    }

    public static void main(String[] args) {
        List<Line> lines = List.of(
                new Line("RR-PNQ-2027-000123", "PNQ-BANER", "RR-SKU-0042", 2, new BigDecimal("30.00")),
                new Line("RR-PNQ-2027-000123", "PNQ-BANER", "RR-SKU-0107", 1, new BigDecimal("65.00")),
                new Line("RR-BLR-2027-000456", "BLR-HSR", "RR-SKU-0042", 4, new BigDecimal("30.00")),
                new Line("RR-HYD-2027-000789", "HYD-GACHI", "RR-SKU-0311", 1, new BigDecimal("249.00")),
                new Line("RR-PNQ-2027-000124", "PNQ-KOTHRUD", "RR-SKU-0042", 1, new BigDecimal("30.00")));

        // groupingBy with a downstream collector: revenue per store, sorted by store
        Map<String, BigDecimal> revenue = lines.stream().collect(Collectors.groupingBy(
                Line::store, TreeMap::new, Collectors.reducing(BigDecimal.ZERO, Line::amount, BigDecimal::add)));
        System.out.println("revenue per store: " + revenue);

        // toMap without a merge function throws on duplicate keys...
        try {
            lines.stream().collect(Collectors.toMap(Line::sku, Line::qty));
        } catch (IllegalStateException e) {
            System.out.println("toMap failed: " + e.getMessage());
        }
        // ...with a merge function it sums the quantities
        Map<String, Integer> unitsPerSku = lines.stream().collect(Collectors.toMap(Line::sku, Line::qty, Integer::sum, TreeMap::new));
        System.out.println("units per SKU: " + unitsPerSku);

        // teeing: two collectors over one pass, combined at the end
        var avg = lines.stream().collect(Collectors.teeing(
                Collectors.reducing(BigDecimal.ZERO, Line::amount, BigDecimal::add),
                Collectors.mapping(Line::orderId, Collectors.toSet()),
                (total, orders) -> total.divide(BigDecimal.valueOf(orders.size()), 2, java.math.RoundingMode.HALF_EVEN)));
        System.out.println("average order value: " + avg);

        // laziness: nothing runs until the terminal operation, and limit() short-circuits
        Stream<Line> pipeline = lines.stream().peek(l -> System.out.println("  inspecting " + l.sku())).filter(l -> l.qty() > 1);
        System.out.println("pipeline built, nothing inspected yet");
        System.out.println("first bulk line: " + pipeline.findFirst().map(Line::orderId).orElse("none"));

        // Optional: map/orElse instead of get()
        Optional<Line> big = lines.stream().filter(l -> l.amount().compareTo(new BigDecimal("500")) > 0).findAny();
        System.out.println("big order: " + big.map(Line::orderId).orElse("none above 500"));
    }
}
