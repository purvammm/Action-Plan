package in.rasoirush.order;

import jakarta.persistence.EntityManager;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class BatchingApp {

    public static void main(String[] args) {
        SpringApplication.run(BatchingApp.class, args).close();
    }

    @Bean
    static BeanPostProcessor countingDataSource() {
        return JdbcCounter.wrapDataSource();
    }

    /** A Diwali bulk import: 100 rows of each kind, one transaction each. */
    @Bean
    ApplicationRunner demo(EntityManager em, TransactionTemplate tx) {
        return args -> {
            System.out.println("== 1. 100 OrderEvent rows, IDENTITY keys, hibernate.jdbc.batch_size=50");
            JdbcCounter.start();
            tx.executeWithoutResult(s -> {
                for (int i = 0; i < 100; i++) em.persist(new OrderEvent("RR-PNQ-2027-%06d".formatted(200 + i), "PLACED"));
            });
            JdbcCounter.stopAndPrint();

            System.out.println("== 2. 100 OrderLine rows, pooled SEQUENCE keys (allocationSize 50), same batch size");
            JdbcCounter.start();
            tx.executeWithoutResult(s -> {
                for (int i = 0; i < 100; i++) em.persist(new OrderLine("RR-PNQ-2027-%06d".formatted(200 + i), "RR-SKU-0042", 2));
            });
            JdbcCounter.stopAndPrint();

            System.out.println("== 3. A slow report query (hibernate.log_slow_query=100)");
            tx.executeWithoutResult(s -> em.createNativeQuery("select pg_sleep(0.15)").getSingleResult());
        };
    }
}
