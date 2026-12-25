package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import javax.sql.DataSource;

import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.springframework.beans.factory.annotation.Autowired;

import in.rasoirush.inventory.FlashSale.Result;

/**
 * The control: the same race and the same checks against the Diwali-night code without the lock.
 * The checks must fail in every run; if they ever pass, the test cannot tell good code from bad.
 */
@InventoryTest
class NoLockFlashSaleTest {

    @Autowired
    DataSource dataSource;

    @Autowired
    NaiveReservationService naive;

    @RepeatedTest(value = 10, name = "flash sale {currentRepetition} of {totalRepetitions}")
    void theSameSaleOversellsWithoutTheLock(RepetitionInfo repetition) throws Exception {
        Result result = new FlashSale(dataSource).run("no-lock", repetition.getCurrentRepetition(), naive::reserve);

        FlashSale.assertForcedInterleaving(result);
        assertThatThrownBy(() -> FlashSale.assertNoOversell(result))
                .as("the version without the lock must fail the acceptance checks")
                .isInstanceOf(AssertionError.class);
    }
}
