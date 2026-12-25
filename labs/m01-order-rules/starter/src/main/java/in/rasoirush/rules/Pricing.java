package in.rasoirush.rules;

import in.rasoirush.rules.Coupon.FlatOff;
import in.rasoirush.rules.Coupon.PercentOff;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * Prices an order: subtotal, coupon, GST on the goods, then the delivery fee, which is waived
 * when the basket after the coupon reaches the free-delivery threshold.
 * Simplified: GST applies to the goods only, at one illustrative rate from configuration.
 */
public final class Pricing {

    private final PricingRules rules;

    public Pricing(PricingRules rules) {
        this.rules = Objects.requireNonNull(rules, "rules");
    }

    public Bill bill(Order order) {
        return price(order.subtotal(), Money.ZERO);
    }

    public Bill bill(Order order, Coupon coupon) {
        Money subtotal = order.subtotal();
        return price(subtotal, discount(coupon, subtotal));
    }

    /** What a coupon takes off this subtotal; never more than the subtotal itself. */
    static Money discount(Coupon coupon, Money subtotal) {
        return switch (coupon) {
            // STEP 5a: a flat coupon gives nothing below its minimum basket; add a guarded case above this one
            case FlatOff(_, var amount, _) -> amount.min(subtotal);
            case PercentOff(_, var percent, var cap) -> subtotal.times(BigDecimal.valueOf(percent, 2)).min(cap);
        };
    }

    private Bill price(Money subtotal, Money discount) {
        // STEP 5b: goods = subtotal - discount; GST = goods x rules.gstRate(); the delivery fee is
        // rules.deliveryFee() unless the goods reach rules.freeAbove(); total = goods + GST + delivery
        throw new UnsupportedOperationException("STEP 5b: price() is not written yet");
    }
}
