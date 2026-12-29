package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import in.rasoirush.inventory.Reservations.Rejected;
import in.rasoirush.inventory.Reservations.Reserved;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {
        "spring.flyway.default-schema=inventory_test", "spring.datasource.hikari.schema=inventory_test"})
@Import(TestcontainersConfiguration.class)
class ReservationsTest {

    @Autowired
    Reservations reservations;

    private static String orderId() {
        return "RR-PNQ-TEST-" + UUID.randomUUID().toString().substring(0, 8);
    }

    private int reserved(String store, String sku) {
        return reservations.stock(store, sku).orElseThrow().reserved();
    }

    @Test
    void aRetriedReservationReservesOnce() {
        String order = orderId();
        int before = reserved("PNQ-BANER", "RR-SKU-0042");

        assertThat(reservations.reserve("PNQ-BANER", order, "RR-SKU-0042", 2)).isInstanceOf(Reserved.class);
        var retry = reservations.reserve("PNQ-BANER", order, "RR-SKU-0042", 2);

        assertThat(retry).isInstanceOfSatisfying(Reserved.class, r -> assertThat(r.replayed()).isTrue());
        assertThat(reserved("PNQ-BANER", "RR-SKU-0042")).isEqualTo(before + 2);
    }

    @Test
    void notEnoughStockReservesNothing() {
        String order = orderId();
        int before = reserved("BLR-HSR", "RR-SKU-0725");

        var outcome = reservations.reserve("BLR-HSR", order, "RR-SKU-0725", 20);

        assertThat(outcome).isInstanceOf(Rejected.class);
        assertThat(reserved("BLR-HSR", "RR-SKU-0725")).isEqualTo(before);
        assertThat(reservations.release(order)).isEmpty();
    }

    @Test
    void releaseIsACompensationThatRunsOnce() {
        String order = orderId();
        int before = reserved("HYD-GACHI", "RR-SKU-0311");
        reservations.reserve("HYD-GACHI", order, "RR-SKU-0311", 3);

        reservations.release(order);
        var again = reservations.release(order);

        assertThat(again).hasValueSatisfying(r -> assertThat(r.status()).isEqualTo("RELEASED"));
        assertThat(reserved("HYD-GACHI", "RR-SKU-0311")).isEqualTo(before);
    }
}
