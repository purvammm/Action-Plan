package in.rasoirush.rules;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

/** The course data in one place, so every test talks about the same orders. */
final class TestData {

    /** 13:25 UTC is 18:55 in Pune, the start of the evening peak. */
    static final Instant PLACED_AT = Instant.parse("2027-03-14T13:25:00Z");

    static final Sku MILK = Sku.of("RR-SKU-0042");
    static final Sku PANEER = Sku.of("RR-SKU-0107");
    static final Sku ATTA = Sku.of("RR-SKU-0518");

    private TestData() {}

    static OrderLine milk(int quantity) {
        return new OrderLine(MILK, "Toned milk 500 ml", quantity, Money.of("30.00"));
    }

    static OrderLine paneer(int quantity) {
        return new OrderLine(PANEER, "Paneer 200 g", quantity, Money.of("95.00"));
    }

    static OrderLine atta(int quantity) {
        return new OrderLine(ATTA, "Whole wheat atta 5 kg", quantity, Money.of("245.00"));
    }

    /** Ananya (Baner, 411045): 2 x milk and 1 x paneer, a subtotal of 155.00. */
    static Order ananyasOrder(Clock clock) {
        return Order.place("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", List.of(milk(2), paneer(1)), clock);
    }

    /** Rohan (HSR Layout, 560102): 1 x atta and 2 x milk, a subtotal of 305.00. */
    static Order rohansOrder(Clock clock) {
        return Order.place("RR-BLR-2027-000456", "Rohan", "BLR-HSR", List.of(atta(1), milk(2)), clock);
    }

    /** The settings in src/main/resources/rasoi-pricing.properties: 5% GST, 25.00 fee, free from 199.00. */
    static PricingRules rules() {
        return PricingRules.fromClasspath(PricingRules.DEFAULT_RESOURCE);
    }
}
