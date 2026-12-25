package in.rasoirush.order;

import java.math.BigDecimal;
import java.math.RoundingMode;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Rupees with scale 2 and HALF_EVEN rounding. A record embeddable: its columns live in the owner's table. */
@Embeddable
public record Money(
        @Column(precision = 12, scale = 2, nullable = false) BigDecimal amount,
        @Column(length = 3, nullable = false) String currency) {

    public static final String INR = "INR";

    public Money {
        if (amount != null) {
            amount = amount.setScale(2, RoundingMode.HALF_EVEN);
        }
    }

    public static Money inr(String amount) {
        return new Money(new BigDecimal(amount), INR);
    }

    public Money times(int quantity) {
        return new Money(amount.multiply(BigDecimal.valueOf(quantity)), currency);
    }

    public Money plus(Money other) {
        if (!currency.equals(other.currency)) {
            throw new IllegalArgumentException("Cannot add " + other.currency + " to " + currency);
        }
        return new Money(amount.add(other.amount), currency);
    }
}
