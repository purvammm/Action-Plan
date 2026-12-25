package in.rasoirush.rules;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;

/**
 * An amount in rupees. Every Money is valid by construction: never negative, always two
 * decimal places, rounded half-even. Because the scale is normalised, {@code equals} and
 * {@code hashCode} agree with {@code compareTo}, so 30.0 and 30.00 are the same Money.
 */
public record Money(BigDecimal rupees) implements Comparable<Money> {

    public static final Money ZERO = new Money(BigDecimal.ZERO);

    public Money {
        Objects.requireNonNull(rupees, "rupees");
        // STEP 2: reject negative amounts, then normalise the scale to 2 with HALF_EVEN
        if (rupees.signum() < 0) {
            throw new IllegalArgumentException("Money cannot be negative: " + rupees.toPlainString());
        }
        rupees = rupees.setScale(2, RoundingMode.HALF_EVEN);
    }

    /** Parses a decimal string such as "30.00". Never build money from a double. */
    public static Money of(String rupees) {
        return new Money(new BigDecimal(rupees));
    }

    public Money plus(Money other) {
        return new Money(rupees.add(other.rupees));
    }

    /** Throws IllegalArgumentException when the result would be negative. */
    public Money minus(Money other) {
        return new Money(rupees.subtract(other.rupees));
    }

    public Money times(int quantity) {
        return new Money(rupees.multiply(BigDecimal.valueOf(quantity)));
    }

    /** Multiplies by a rate such as 0.05; the constructor rounds the result half-even to paise. */
    public Money times(BigDecimal rate) {
        return new Money(rupees.multiply(rate));
    }

    public Money min(Money other) {
        return compareTo(other) <= 0 ? this : other;
    }

    public boolean isLessThan(Money other) {
        return compareTo(other) < 0;
    }

    @Override
    public int compareTo(Money other) {
        return rupees.compareTo(other.rupees);
    }

    @Override
    public String toString() {
        return "₹" + rupees.toPlainString();
    }
}
