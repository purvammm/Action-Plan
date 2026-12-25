package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;

import org.junit.jupiter.api.Test;

class StockCounterTest {

    private static final Sku MILK = Sku.of("RR-SKU-0042");
    private static final Sku PANEER = Sku.of("RR-SKU-0107");

    private final StockCounter counter = new StockCounter(new SlowLedger(Duration.ZERO));

    @Test
    void reservesWhatTheShelfHolds() {
        counter.restock(MILK, 14);
        assertThat(counter.reserve(MILK, 2)).isTrue();
        assertThat(counter.available(MILK)).isEqualTo(12);
    }

    @Test
    void refusesMoreThanTheShelfHoldsAndChangesNothing() {
        counter.restock(MILK, 3);
        assertThat(counter.reserve(MILK, 4)).isFalse();
        assertThat(counter.available(MILK)).isEqualTo(3);
    }

    @Test
    void refusesASkuThatWasNeverStocked() {
        assertThat(counter.reserve(PANEER, 1)).isFalse();
        assertThat(counter.available(PANEER)).isZero();
    }

    @Test
    void rejectsZeroUnitsAndBadSkus() {
        assertThatThrownBy(() -> counter.reserve(MILK, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Sku.of("SKU-42")).isInstanceOf(IllegalArgumentException.class);
        assertThat(Sku.of(" rr-sku-0042 ")).isEqualTo(MILK);
    }
}
