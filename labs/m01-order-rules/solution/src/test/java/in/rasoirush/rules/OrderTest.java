package in.rasoirush.rules;

import static in.rasoirush.rules.TestData.PLACED_AT;
import static in.rasoirush.rules.TestData.milk;
import static in.rasoirush.rules.TestData.paneer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class OrderTest {

    private final Clock clock = Clock.fixed(PLACED_AT, ZoneOffset.UTC);

    @Test
    void skuIsNormalisedAndValidated() {
        assertThat(Sku.of("  rr-sku-0042 ").code()).isEqualTo("RR-SKU-0042");
        assertThatThrownBy(() -> Sku.of("SKU-42")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void anOrderKeepsItsOwnCopyOfTheLines() {
        List<OrderLine> basket = new ArrayList<>(List.of(milk(2)));
        Order order = Order.place("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", basket, clock);
        basket.add(paneer(1));   // the caller changes its list afterwards

        assertThat(order.lines()).hasSize(1);
        assertThat(order.subtotal()).isEqualTo(Money.of("60.00"));
        assertThatThrownBy(() -> order.lines().add(paneer(1))).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    void invalidOrdersCannotBeBuilt() {
        assertThatThrownBy(() -> Order.place("PNQ-123", "Ananya", "PNQ-BANER", List.of(milk(1)), clock))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Order.place("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", List.of(), clock))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> milk(0)).isInstanceOf(IllegalArgumentException.class);
    }
}
