package in.rasoirush.rules;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

class PricingTest {

    private static final OrderLine TWO_MILK = new OrderLine(Sku.of("RR-SKU-0042"), "Toned milk 500 ml", 2, Money.of("30.00"));
    private static final OrderLine ONE_PANEER = new OrderLine(Sku.of("RR-SKU-0107"), "Paneer 200 g", 1, Money.of("95.00"));
    private static final OrderLine ONE_ATTA = new OrderLine(Sku.of("RR-SKU-0518"), "Whole wheat atta 5 kg", 1, Money.of("245.00"));

    private final Pricing pricing = new Pricing(PricingRules.fromClasspath(PricingRules.DEFAULT_RESOURCE));

    @Test
    void readsTheIllustrativeRulesFromConfiguration() {
        PricingRules rules = PricingRules.fromClasspath(PricingRules.DEFAULT_RESOURCE);
        assertThat(rules.gstRate()).isEqualByComparingTo("0.05");
        assertThat(rules.freeAbove()).isEqualTo(Money.of("199.00"));
    }

    @Test
    void ananyasBasketPaysGstAndTheDeliveryFee() {
        Bill bill = pricing.bill(List.of(TWO_MILK, ONE_PANEER));
        assertThat(bill.subtotal()).isEqualTo(Money.of("155.00"));
        assertThat(bill.gst()).isEqualTo(Money.of("7.75"));
        assertThat(bill.delivery()).isEqualTo(Money.of("25.00"));
        assertThat(bill.total()).isEqualTo(Money.of("187.75"));
    }

    @Test
    void rohansBasketIsDeliveredFree() {
        Bill bill = pricing.bill(List.of(ONE_ATTA, TWO_MILK));
        assertThat(bill.delivery()).isEqualTo(Money.ZERO);
        assertThat(bill.total()).isEqualTo(Money.of("320.25"));
    }
}
