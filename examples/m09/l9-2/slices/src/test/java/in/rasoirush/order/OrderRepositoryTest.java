package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase.Replace;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.ApplicationContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.transaction.AfterTransaction;

@DataJpaTest(showSql = false)
@AutoConfigureTestDatabase(replace = Replace.NONE)   // keep the real PostgreSQL; never swap in an embedded database
class OrderRepositoryTest {

    @Autowired OrderRepository orders;
    @Autowired TestEntityManager entities;
    @Autowired JdbcClient jdbc;

    @Test
    void slice(@Autowired ApplicationContext context) {
        SliceReport.print("@DataJpaTest", context);
        System.out.println(">> database: PostgreSQL " + jdbc.sql("show server_version").query(String.class).single());
    }

    @Test
    void findsAnanyasThreeLatestOrders() {
        for (int i = 0; i < 4; i++) {
            entities.persist(new Order("RR-PNQ-2027-%06d".formatted(200 + i), "Ananya", "PNQ-BANER",
                    new BigDecimal("85.00"), Order.Status.PLACED,
                    Instant.parse("2027-10-25T13:40:00Z").plusSeconds(600L * i), "PS-" + i));
        }
        entities.flush();

        assertThat(orders.findTop3ByCustomerOrderByPlacedAtDesc("Ananya"))
                .extracting(Order::getOrderNumber)
                .containsExactly("RR-PNQ-2027-000203", "RR-PNQ-2027-000202", "RR-PNQ-2027-000201");
    }

    @AfterTransaction   // runs after the test-managed transaction has rolled back
    void nothingIsLeftBehind() {
        long rows = jdbc.sql("select count(*) from orders where customer = 'Ananya'").query(Long.class).single();
        assertThat(rows).isZero();
    }
}
