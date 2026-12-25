package in.rasoirush.rules;

import static in.rasoirush.rules.TestData.PLACED_AT;
import static in.rasoirush.rules.TestData.ananyasOrder;
import static in.rasoirush.rules.TestData.milk;
import static in.rasoirush.rules.TestData.paneer;
import static in.rasoirush.rules.TestData.rohansOrder;
import static in.rasoirush.rules.TestData.rules;
import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;

import org.junit.jupiter.api.Test;

class PricingTest {

    private final Clock clock = Clock.fixed(PLACED_AT, ZoneOffset.UTC);
    private final Pricing pricing = new Pricing(rules());

    private static Bill bill(String subtotal, String discount, String gst, String delivery, String total) {
        return new Bill(Money.of(subtotal), Money.of(discount), Money.of(gst), Money.of(delivery), Money.of(total));
    }

    @Test
    void ananyaPaysGstAndTheDeliveryFee() {
        assertThat(rules().gstRate()).isEqualByComparingTo("0.05");   // read from rasoi-pricing.properties
        assertThat(pricing.bill(ananyasOrder(clock))).isEqualTo(bill("155.00", "0.00", "7.75", "25.00", "187.75"));
    }

    @Test
    void deliveryIsFreeFromTheThresholdUpwards() {
        // the same basket, priced with a threshold of exactly its subtotal
        Pricing freeFrom155 = new Pricing(new PricingRules(new BigDecimal("0.05"), Money.of("25.00"), Money.of("155.00")));
        assertThat(freeFrom155.bill(ananyasOrder(clock)).delivery()).isEqualTo(Money.ZERO);
    }

    @Test
    void aFlatCouponNeedsItsMinimumBasket() {
        Coupon rasoi50 = new Coupon.FlatOff("RASOI50", Money.of("50.00"), Money.of("299.00"));
        assertThat(pricing.bill(rohansOrder(clock), rasoi50)).isEqualTo(bill("305.00", "50.00", "12.75", "0.00", "267.75"));
        assertThat(pricing.bill(ananyasOrder(clock), rasoi50).discount()).as("155.00 is below 299.00").isEqualTo(Money.ZERO);
    }

    @Test
    void aPercentCouponIsCappedAndCanBringTheFeeBack() {
        Coupon welcome20 = new Coupon.PercentOff("WELCOME20", 20, Money.of("40.00"));
        // 20% of 305.00 is 61.00, capped at 40.00
        assertThat(pricing.bill(rohansOrder(clock), welcome20)).isEqualTo(bill("305.00", "40.00", "13.25", "0.00", "278.25"));
        // 220.00 - 40.00 = 180.00 is below 199.00, so the delivery fee comes back
        Order basket = Order.place("RR-PNQ-2027-000124", "Ananya", "PNQ-BANER", List.of(paneer(2), milk(1)), clock);
        assertThat(pricing.bill(basket, welcome20)).isEqualTo(bill("220.00", "40.00", "9.00", "25.00", "214.00"));
    }
}
