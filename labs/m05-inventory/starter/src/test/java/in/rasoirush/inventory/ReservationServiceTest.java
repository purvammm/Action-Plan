package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import in.rasoirush.inventory.ReservationOutcome.Rejected;
import in.rasoirush.inventory.ReservationOutcome.Reserved;

/** One buyer at a time: the rules that must hold before concurrency even enters the picture. */
@InventoryTest
class ReservationServiceTest {

    static final String STORE = "PNQ-KOTHRUD";
    static final String SKU = "RR-SKU-0042";

    @Autowired
    ReservationService reservations;

    @Autowired
    JdbcClient jdbc;

    @BeforeEach
    void threePacksAtKothrud() {
        jdbc.sql("delete from reservation where store_code = :store").param("store", STORE).update();
        jdbc.sql("""
                insert into stock (store_code, sku, on_hand, reserved) values (:store, :sku, 3, 0)
                on conflict (store_code, sku) do update set on_hand = 3, reserved = 0""")
                .param("store", STORE).param("sku", SKU).update();
    }

    @Test
    void reservesAndCountsDown() {
        ReservationOutcome outcome = reservations.reserve(STORE, SKU, 2, "RR-PNQ-2027-000123");

        assertThat(outcome).isInstanceOfSatisfying(Reserved.class, r -> assertThat(r.availableAfter()).isEqualTo(1));
        assertThat(reservations.stockLevel(STORE, SKU).reserved()).isEqualTo(2);
        assertThat(reservationRows()).isEqualTo(1);
    }

    @Test
    void rejectsWhenFewerAreLeftAndWritesNothing() {
        reservations.reserve(STORE, SKU, 2, "RR-PNQ-2027-000123");

        ReservationOutcome outcome = reservations.reserve(STORE, SKU, 2, "RR-PNQ-2027-000124");

        assertThat(outcome).isEqualTo(new Rejected(STORE, SKU, 2, 1));
        assertThat(reservations.stockLevel(STORE, SKU).reserved()).isEqualTo(2);
        assertThat(reservationRows()).isEqualTo(1);
    }

    @Test
    void sellsTheLastPackExactlyOnce() {
        assertThat(reservations.reserve(STORE, SKU, 3, "RR-PNQ-2027-000123")).isInstanceOf(Reserved.class);
        assertThat(reservations.reserve(STORE, SKU, 1, "RR-PNQ-2027-000124")).isEqualTo(new Rejected(STORE, SKU, 1, 0));
    }

    @Test
    void unknownStockIsAnErrorNotASoldOut() {
        assertThatThrownBy(() -> reservations.reserve(STORE, "RR-SKU-9999", 1, "RR-PNQ-2027-000125"))
                .isInstanceOf(UnknownStockException.class)
                .hasMessage("No stock row for RR-SKU-9999 at PNQ-KOTHRUD");
    }

    private int reservationRows() {
        return jdbc.sql("select count(*) from reservation where store_code = :store")
                .param("store", STORE).query(Integer.class).single();
    }
}
