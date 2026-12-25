package in.rasoirush.rules;

import java.util.Objects;

/** One line of a basket: a SKU, its name as printed on the bill, a quantity and a unit price. */
public record OrderLine(Sku sku, String name, int quantity, Money unitPrice) {

    public OrderLine {
        Objects.requireNonNull(sku, "sku");
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(unitPrice, "unitPrice");
        if (quantity < 1) {
            throw new IllegalArgumentException("quantity must be at least 1, was " + quantity);
        }
    }

    public Money total() {
        return unitPrice.times(quantity);
    }
}
