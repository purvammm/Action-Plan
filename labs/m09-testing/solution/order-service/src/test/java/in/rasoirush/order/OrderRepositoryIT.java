package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase.Replace;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.annotation.Import;

import in.rasoirush.order.domain.Order;
import in.rasoirush.order.domain.OrderStatus;

/**
 * The persistence adapters on real PostgreSQL with the real Flyway migration: Testcontainers on a
 * laptop, SPRING_DATASOURCE_URL with RR_EXTERNAL_SERVICES=true. Each test rolls back.
 */
@DataJpaTest(showSql = false, properties = "logging.level.org.flywaydb.core.internal.database.base.Database=ERROR")
@AutoConfigureTestDatabase(replace = Replace.NONE)   // keep PostgreSQL; never swap in an embedded database
@Import({ ContainersConfig.class, TestClock.class, JpaOrders.class, SequenceOrderNumbers.class })
class OrderRepositoryIT {

    @Autowired
    JpaOrders orders;

    @Autowired
    SequenceOrderNumbers numbers;

    @Autowired
    TestEntityManager entities;

    @Test
    void orderNumbersComeFromOneSequenceAndCarryTheCity() {
        String pune = numbers.next("PNQ-BANER");
        String bengaluru = numbers.next("BLR-HSR");

        assertThat(pune).matches("RR-PNQ-2027-\\d{6}");
        assertThat(bengaluru).matches("RR-BLR-2027-\\d{6}");
        assertThat(Long.parseLong(bengaluru.substring(12))).isEqualTo(Long.parseLong(pune.substring(12)) + 1);
    }

    @Test
    void anOrderSurvivesTheRoundTripWithPaiseAndTimesIntact() {
        Order saved = orders.save(order("RR-PNQ-2027-900001", "95.00"));
        entities.flush();
        entities.clear();

        assertThat(orders.find("RR-PNQ-2027-900001")).get().satisfies(found -> {
            assertThat(found.total()).isEqualByComparingTo("95.00");
            assertThat(found).usingRecursiveComparison().ignoringFields("total").isEqualTo(saved);
        });
    }

    @Test
    void postgresRefusesAnOrderWithoutATotal() {
        orders.save(order("RR-PNQ-2027-900002", "0.00"));

        assertThatThrownBy(() -> entities.flush()).hasMessageContaining("orders_total_check");
    }

    private static Order order(String number, String total) {
        Instant placed = TestClock.NOW;
        return new Order(number, "Ananya", "PNQ-BANER", new BigDecimal(total), OrderStatus.PAYMENT_PENDING, placed,
                placed.plusSeconds(1200));
    }
}
