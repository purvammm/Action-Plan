package in.rasoirush.order;

import static in.rasoirush.order.OrderSpecs.inStore;
import static in.rasoirush.order.OrderSpecs.totalAtLeast;

import in.rasoirush.order.Order.Status;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.logging.LogLevel;
import org.springframework.boot.logging.LoggingSystem;
import org.springframework.context.annotation.Bean;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.data.domain.Slice;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Window;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class QueryMethodsApp {

    public static void main(String[] args) {
        SpringApplication.run(QueryMethodsApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(OrderRepository orders, TransactionTemplate tx, LoggingSystem logging) {
        return args -> {
            tx.executeWithoutResult(s -> orders.saveAll(seed()));
            tx.setReadOnly(true);
            String baner = "PNQ-BANER";
            PageRequest secondPage = PageRequest.of(1, 2, Sort.by(Sort.Direction.DESC, "placedAt"));

            step(tx, "1. Derived query: Baner orders that were delivered, newest first",
                    () -> numbers(orders.findByStoreCodeAndStatusOrderByPlacedAtDesc(baner, Status.DELIVERED)));
            step(tx, "2. Derived exists query", () -> orders.existsByOrderNumber("RR-PNQ-2027-000123"));
            step(tx, "3. JPQL record projection: sales per store, cancelled orders excluded",
                    () -> orders.salesByStore(Status.CANCELLED));
            step(tx, "4. Native query: median order value per store",
                    () -> orders.medianByStore().stream().map(m -> m.getStoreCode() + "=" + m.getMedianTotal()).toList());
            step(tx, "5. Specification: Baner orders of Rs 250 or more",
                    () -> numbers(orders.findAll(inStore(baner).and(totalAtLeast(new BigDecimal("250"))))));
            logging.setLogLevel("org.hibernate.orm.jdbc.bind", LogLevel.TRACE);   // show bound values for 6 and 7
            step(tx, "6. Page 2 of Baner orders, 2 per page", () -> {
                Page<Order> page = orders.findByStoreCode(baner, secondPage);
                return numbers(page.getContent()) + " of " + page.getTotalElements() + " orders, " + page.getTotalPages() + " pages";
            });
            step(tx, "7. The same request as a Slice", () -> {
                Slice<Order> slice = orders.findSliceByStoreCode(baner, secondPage);
                return numbers(slice.getContent()) + ", hasNext=" + slice.hasNext();
            });
            logging.setLogLevel("org.hibernate.orm.jdbc.bind", LogLevel.WARN);
            Window<Order> first = tx.execute(s -> orders.findFirst2ByStoreCodeOrderByPlacedAtDesc(baner, ScrollPosition.keyset()));
            step(tx, "8. Window: the next 2 Baner orders after " + first.getContent().getLast().getOrderNumber(), () -> {
                Window<Order> next = orders.findFirst2ByStoreCodeOrderByPlacedAtDesc(baner, first.positionAt(first.size() - 1));
                return numbers(next.getContent()) + ", hasNext=" + next.hasNext();
            });
        };
    }

    static void step(TransactionTemplate tx, String title, Supplier<Object> query) {
        System.out.println("== " + title);
        SqlRecorder.start();
        Object result = tx.execute(s -> query.get());
        SqlRecorder.stopAndPrint();
        System.out.println("   result: " + result);
    }

    static List<String> numbers(List<Order> list) {
        return list.stream().map(Order::getOrderNumber).toList();
    }

    /** Twelve Diwali-morning orders across the four dark stores. */
    static List<Order> seed() {
        Instant t = Instant.parse("2027-10-25T04:30:00Z");
        return List.of(
                new Order("RR-PNQ-2027-000123", "PNQ-BANER", Status.DELIVERED, "90.00", t),
                new Order("RR-PNQ-2027-000124", "PNQ-BANER", Status.DELIVERED, "245.00", t.plusSeconds(2400)),
                new Order("RR-PNQ-2027-000125", "PNQ-BANER", Status.CANCELLED, "60.00", t.plusSeconds(4200)),
                new Order("RR-PNQ-2027-000126", "PNQ-BANER", Status.DELIVERED, "412.50", t.plusSeconds(6300)),
                new Order("RR-PNQ-2027-000127", "PNQ-BANER", Status.PACKED, "130.00", t.plusSeconds(8400)),
                new Order("RR-PNQ-2027-000128", "PNQ-BANER", Status.PLACED, "310.00", t.plusSeconds(10200)),
                new Order("RR-PNQ-2027-000129", "PNQ-KOTHRUD", Status.DELIVERED, "180.00", t.plusSeconds(1800)),
                new Order("RR-PNQ-2027-000130", "PNQ-KOTHRUD", Status.DELIVERED, "75.00", t.plusSeconds(5400)),
                new Order("RR-PNQ-2027-000131", "PNQ-KOTHRUD", Status.DISPATCHED, "220.00", t.plusSeconds(9000)),
                new Order("RR-BLR-2027-000041", "BLR-HSR", Status.DELIVERED, "150.00", t.plusSeconds(3600)),
                new Order("RR-BLR-2027-000042", "BLR-HSR", Status.PLACED, "95.00", t.plusSeconds(9600)),
                new Order("RR-HYD-2027-000017", "HYD-GACHI", Status.DELIVERED, "330.00", t.plusSeconds(7200)));
    }
}
