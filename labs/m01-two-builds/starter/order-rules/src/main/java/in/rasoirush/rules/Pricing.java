package in.rasoirush.rules;

import java.util.List;
import java.util.Objects;

/**
 * Prices a basket: subtotal, GST on the goods, and the delivery fee unless the basket reaches
 * the free-delivery threshold. The pricing part of the order-rules library from the first lab.
 */
public final class Pricing {

    private final PricingRules rules;

    public Pricing(PricingRules rules) {
        this.rules = Objects.requireNonNull(rules, "rules");
    }

    public Bill bill(List<OrderLine> lines) {
        if (lines.isEmpty()) {
            throw new IllegalArgumentException("a basket needs at least one line");
        }
        Money subtotal = lines.stream().map(OrderLine::total).reduce(Money.ZERO, Money::plus);
        Money gst = subtotal.times(rules.gstRate());
        Money delivery = subtotal.isLessThan(rules.freeAbove()) ? rules.deliveryFee() : Money.ZERO;
        return new Bill(lines, subtotal, gst, delivery, subtotal.plus(gst).plus(delivery));
    }
}
