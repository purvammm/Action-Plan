package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.function.Supplier;
import javax.sql.DataSource;
import net.ttddyy.dsproxy.QueryCountHolder;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)   // the real PostgreSQL, never H2
@Import(OrderHistoryQueryCountTest.CountingDataSource.class)
class OrderHistoryQueryCountTest {

    @TestConfiguration
    static class CountingDataSource {
        @Bean
        static BeanPostProcessor countQueries() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessAfterInitialization(Object bean, String name) {
                    return bean instanceof DataSource ds && name.equals("dataSource")
                            ? ProxyDataSourceBuilder.create(ds).countQuery().build() : bean;
                }
            };
        }
    }

    @Autowired TestEntityManager tem;
    @Autowired OrderRepository orders;
    Long ananya;

    @BeforeEach
    void tenOrdersWithThreeLinesEach() {
        Customer customer = tem.persist(new Customer(1L, "Ananya", "411045"));
        List<Product> products = List.of(
                tem.persist(new Product("RR-SKU-0042", "Toned milk 500 ml")),
                tem.persist(new Product("RR-SKU-0107", "Brown bread 400 g")),
                tem.persist(new Product("RR-SKU-0311", "Paneer tikka meal kit")));
        for (int i = 0; i < 10; i++) {
            Order o = new Order("RR-PNQ-2027-%06d".formatted(123 + i), customer, Instant.parse("2027-10-25T04:30:00Z").plusSeconds(3600L * i));
            for (Product p : products) o.addLine(p, 1);
            tem.persist(o);
        }
        tem.flush();
        tem.clear();   // otherwise every lazy association is already in memory and nothing is measured
        ananya = customer.id;
    }

    @Test
    void lazyHistoryPageNeedsAtMostThreeStatements() {
        assertThat(statementsFor(() -> OrderRepository.render(orders.findByCustomerIdOrderByPlacedAtDesc(ananya))))
                .as("SQL statements for one history page").isLessThanOrEqualTo(3);
    }

    @Test
    void entityGraphHistoryPageNeedsAtMostThreeStatements() {
        assertThat(statementsFor(() -> OrderRepository.render(orders.findWithLinesByCustomerIdOrderByPlacedAtDesc(ananya))))
                .as("SQL statements for one history page").isLessThanOrEqualTo(3);
    }

    private static long statementsFor(Supplier<List<String>> page) {
        QueryCountHolder.clear();
        int rendered = page.get().size();
        long statements = QueryCountHolder.getGrandTotal().getTotal();
        System.out.println(">> rendered " + rendered + " orders with " + statements + " SQL statement(s)");
        return statements;
    }
}
