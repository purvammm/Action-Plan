package in.rasoirush.order;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class OrderHistoryApp {

    public static void main(String[] args) {
        SpringApplication.run(OrderHistoryApp.class, args).close();
    }

    static final long ANANYA = 1L;

    @Bean
    ApplicationRunner demo(OrderRepository orders, TransactionTemplate tx, jakarta.persistence.EntityManager em) {
        return args -> {
            tx.executeWithoutResult(s -> seed(em));
            for (String strategy : args.getNonOptionArgs()) {
                tx.setReadOnly(true);
                List<String> page = tx.execute(s -> {
                    SqlRecorder.start();
                    return switch (strategy) {
                        case "lazy", "batch" -> render(orders.findByCustomerIdOrderByPlacedAtDesc(ANANYA));
                        case "join-fetch" -> render(orders.findHistoryWithJoinFetch(ANANYA));
                        case "entity-graph" -> render(orders.findWithLinesByCustomerIdOrderByPlacedAtDesc(ANANYA));
                        case "projection" -> renderRows(orders.findHistoryRows(ANANYA));
                        default -> throw new IllegalArgumentException(strategy);
                    };
                });
                System.out.println("== " + strategy + ": " + page.size() + " orders on the page, first: " + page.getFirst());
                System.out.println("   statements: " + SqlRecorder.stopAndPrint());
            }
        };
    }

    /** What the history page does with entities: walk the lazy associations. */
    static List<String> render(List<Order> history) {
        return history.stream()
                .map(o -> o.getOrderNumber() + " " + o.getLines().stream()
                        .map(l -> l.getProduct().getName() + " x " + l.getQuantity())
                        .collect(Collectors.joining(", ")))
                .toList();
    }

    static List<String> renderRows(List<OrderLineRow> rows) {
        Map<String, String> byOrder = new LinkedHashMap<>();
        for (OrderLineRow r : rows) byOrder.merge(r.orderNumber(), r.productName() + " x " + r.quantity(), (a, b) -> a + ", " + b);
        return byOrder.entrySet().stream().map(e -> e.getKey() + " " + e.getValue()).toList();
    }

    /** Ananya (Baner, 411045): 10 Diwali-week orders with 3 lines each. */
    static void seed(jakarta.persistence.EntityManager em) {
        Customer ananya = new Customer(ANANYA, "Ananya", "411045");
        em.persist(ananya);
        List<Product> products = List.of(
                new Product("RR-SKU-0042", "Toned milk 500 ml"),
                new Product("RR-SKU-0107", "Brown bread 400 g"),
                new Product("RR-SKU-0311", "Paneer tikka meal kit"));
        products.forEach(em::persist);
        Instant start = Instant.parse("2027-10-25T04:30:00Z");
        for (int i = 0; i < 10; i++) {
            Order o = new Order("RR-PNQ-2027-%06d".formatted(123 + i), ananya, start.plusSeconds(3600L * i));
            for (int k = 0; k < 3; k++) o.addLine(products.get(k), 1 + (i + k) % 3);
            em.persist(o);
        }
    }
}
