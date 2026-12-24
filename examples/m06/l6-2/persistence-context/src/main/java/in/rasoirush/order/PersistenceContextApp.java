package in.rasoirush.order;

import jakarta.persistence.EntityManager;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class PersistenceContextApp {

    public static void main(String[] args) {
        SpringApplication.run(PersistenceContextApp.class, args).close();
    }

    @Bean
    CommandLineRunner demo(EntityManager em, TransactionTemplate tx, JdbcClient jdbc, OrderRepository orders, ProductRepository products) {
        return args -> {
            System.out.println(">> 0. Place Ananya's order RR-PNQ-2027-000123 in its own transaction");
            Long id = tx.execute(s -> orders.save(new Order("RR-PNQ-2027-000123")).getId());

            System.out.println(">> 1. First-level cache: find twice, then query, in one transaction");
            Order detached = tx.execute(s -> {
                Order a = em.find(Order.class, id);
                Order b = em.find(Order.class, id);
                Order c = orders.findByOrderNumber("RR-PNQ-2027-000123").orElseThrow();
                System.out.println(">>    a == b: " + (a == b) + ", a == c: " + (a == c));
                return a;
            });

            System.out.println(">> 2. Dirty checking: change a managed entity, never call save()");
            tx.executeWithoutResult(s -> {
                em.find(Order.class, id).setStatus(Order.Status.PACKED);
                System.out.println(">>    status changed in memory; committing");
            });

            System.out.println(">> 3. Auto-flush: a JPQL query sees the pending change");
            tx.executeWithoutResult(s -> {
                em.find(Order.class, id).setStatus(Order.Status.DISPATCHED);
                Long n = em.createQuery("select count(o) from Order o where o.status = :s", Long.class)
                        .setParameter("s", Order.Status.DISPATCHED).getSingleResult();
                System.out.println(">>    dispatched orders counted by the query: " + n);
            });

            System.out.println(">> 4. merge() copies a detached object onto a managed one");
            tx.executeWithoutResult(s -> {
                System.out.println(">>    detached copy says " + detached.getStatus() + "; contains(detached): " + em.contains(detached));
                Order managed = em.merge(detached);
                System.out.println(">>    managed == detached: " + (managed == detached) + ", managed status now " + managed.getStatus());
            });
            System.out.println(">>    database status after commit: "
                    + jdbc.sql("select status from orders where id = ?").param(id).query(String.class).single());

            System.out.println(">> 5. persist() refuses a detached entity");
            try {
                tx.executeWithoutResult(s -> em.persist(detached));
            } catch (RuntimeException e) {
                System.out.println(">>    " + e.getClass().getSimpleName() + ": " + e.getMessage());
            }

            System.out.println(">> 6. save() with an assigned id: Spring Data calls merge(), which selects first");
            tx.executeWithoutResult(s -> products.save(new Product("RR-SKU-0042", "Toned milk 500 ml", Money.inr("30"))));
        };
    }
}
