package in.rasoirush.order;

import java.util.Optional;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.data.domain.AuditorAware;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
@EnableJpaAuditing
public class OrderMappingApp {

    public static void main(String[] args) {
        SpringApplication.run(OrderMappingApp.class, args).close();
    }

    /** Who is changing data: in a real service, the authenticated user or client. */
    @Bean
    AuditorAware<String> auditor() {
        return () -> Optional.of("checkout-api");
    }

    @Bean
    CommandLineRunner demo(OrderRepository orders, TransactionTemplate tx, JdbcClient jdbc) {
        return args -> {
            // 3 x toned milk 500 ml (RR-SKU-0042) at Rs 30 for Ananya in Baner
            Money total = Money.inr("30").times(3);
            Long id = tx.execute(s -> orders.save(new Order("RR-PNQ-2027-000123", Order.PaymentMode.UPI, total)).getId());
            System.out.println(">> placed order id " + id);
            tx.executeWithoutResult(s -> orders.findById(id).orElseThrow().markPacked());
            System.out.println(">> packed; the row in PostgreSQL now:");
            jdbc.sql("""
                    select order_number, status, payment_mode, total_amount, total_currency,
                           version, created_by, updated_at > created_at as touched
                    from orders""")
                .query((rs, n) -> String.join(" | ", rs.getString(1), rs.getString(2), rs.getString(3),
                        rs.getBigDecimal(4).toPlainString(), rs.getString(5), "version " + rs.getInt(6),
                        rs.getString(7), "updated_at > created_at: " + rs.getBoolean(8)))
                .list()
                .forEach(row -> System.out.println(">> " + row));
        };
    }
}
