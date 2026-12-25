package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase.Replace;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;

@JdbcTest                                            // each test runs in a transaction that rolls back
@AutoConfigureTestDatabase(replace = Replace.NONE)   // use the database the configuration names
@Import(InventoryRepository.class)
@TestMethodOrder(MethodOrderer.MethodName.class)
class InventoryRepositoryTest {

    @Autowired InventoryRepository inventory;
    @Autowired JdbcClient jdbc;

    @Test
    void a_receivingStockAddsToWhatIsOnHand() {
        inventory.receive("RR-SKU-0042", "PNQ-BANER", 40);
        inventory.receive("RR-SKU-0042", "PNQ-BANER", 5);

        assertThat(inventory.onHand("RR-SKU-0042", "PNQ-BANER")).isEqualTo(45);
    }

    @Test
    void b_secondActiveReservationForTheSameLineIsRejected() {
        inventory.reserve("RR-PNQ-2027-000123", "RR-SKU-0042", 2);

        assertThatThrownBy(() -> inventory.reserve("RR-PNQ-2027-000123", "RR-SKU-0042", 2))
                .isInstanceOf(DuplicateKeyException.class);
    }

    @Test
    void c_releasedReservationDoesNotBlockANewOne() {
        inventory.reserve("RR-PNQ-2027-000123", "RR-SKU-0042", 2);
        inventory.release("RR-PNQ-2027-000123", "RR-SKU-0042");
        inventory.reserve("RR-PNQ-2027-000123", "RR-SKU-0042", 1);
    }

    @Test
    void d_afterAFailedStatementTheTransactionIsAborted() {
        jdbc.sql("insert into stock (sku, store_code, on_hand) values ('RR-SKU-0042', 'HYD-GACHI', 1)").update();

        assertThatThrownBy(() -> inventory.take("RR-SKU-0042", "HYD-GACHI", 2))     // check (on_hand >= 0)
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> inventory.onHand("RR-SKU-0042", "HYD-GACHI"))      // PostgreSQL: SQLSTATE 25P02
                .hasMessageContaining("current transaction is aborted");
    }
}
