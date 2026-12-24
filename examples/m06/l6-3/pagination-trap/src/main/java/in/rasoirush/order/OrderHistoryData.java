package in.rasoirush.order;

import java.time.Instant;
import java.util.List;

final class OrderHistoryData {
    private OrderHistoryData() {}

    static final long ANANYA = 1L;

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
