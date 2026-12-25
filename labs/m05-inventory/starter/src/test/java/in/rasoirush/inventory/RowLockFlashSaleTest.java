package in.rasoirush.inventory;

import javax.sql.DataSource;

import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.springframework.beans.factory.annotation.Autowired;

import in.rasoirush.inventory.FlashSale.Result;

/** The acceptance test: ten runs of the forced race, and ReservationService never oversells. */
@InventoryTest
class RowLockFlashSaleTest {

    @Autowired
    DataSource dataSource;

    @Autowired
    ReservationService reservations;

    @RepeatedTest(value = 10, name = "flash sale {currentRepetition} of {totalRepetitions}")
    void twoHundredBuyersGetExactlyFiftyPacks(RepetitionInfo repetition) throws Exception {
        Result result = new FlashSale(dataSource).run("row-lock", repetition.getCurrentRepetition(), reservations::reserve);

        FlashSale.assertForcedInterleaving(result);
        FlashSale.assertNoOversell(result);
    }
}
