package in.rasoirush.order;

import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class IdStrategiesApp {

    public static void main(String[] args) {
        SpringApplication.run(IdStrategiesApp.class, args).close();
    }

    @Bean
    CommandLineRunner demo(EntityManager em, TransactionTemplate tx, JdbcClient jdbc) {
        return args -> {
            tx.executeWithoutResult(status -> {
                System.out.println(">> IDENTITY: persist 3 OrderEvent rows");
                for (String type : List.of("PLACED", "PACKED", "DISPATCHED")) {
                    OrderEvent e = new OrderEvent(type);
                    em.persist(e);
                    System.out.println(">>   persist returned, id = " + e.id);
                }
                System.out.println(">> SEQUENCE (allocationSize 50): persist 3 Order rows");
                for (int n = 123; n <= 125; n++) {
                    Order o = new Order("RR-PNQ-2027-000" + n);
                    em.persist(o);
                    System.out.println(">>   persist returned, id = " + o.id);
                }
                System.out.println(">> UUID v7: persist 3 PaymentAttempt rows");
                List<UUID> uuids = new ArrayList<>();
                for (int i = 0; i < 3; i++) {
                    PaymentAttempt p = new PaymentAttempt("RR-PNQ-2027-000123");
                    em.persist(p);
                    uuids.add(p.id);
                    System.out.println(">>   persist returned, id = " + p.id + " (version " + p.id.version() + ")");
                }
                List<UUID> sorted = uuids.stream().sorted().toList();
                System.out.println(">>   creation order equals sort order: " + uuids.equals(sorted));
                System.out.println(">> commit: Hibernate flushes the pending inserts now");
            });
            tx.executeWithoutResult(status -> {
                for (int n = 126; n < 176; n++) em.persist(new Order("RR-PNQ-2027-000" + n));
                System.out.println(">> 50 more orders persisted (ids 4 to 53); committing");
            });
            Long last = jdbc.sql("select last_value from orders_seq").query(Long.class).single();
            System.out.println(">> orders_seq last_value = " + last + ": 3 nextval calls covered 53 ids");
        };
    }
}
