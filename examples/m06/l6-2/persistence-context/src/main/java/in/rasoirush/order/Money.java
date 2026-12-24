package in.rasoirush.order;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;
import java.math.RoundingMode;

/** Rupees with scale 2. Jakarta Persistence 3.2 allows a record as an embeddable. */
@Embeddable
public record Money(
        @Column(precision = 12, scale = 2, nullable = false) BigDecimal amount,
        @Column(length = 3, nullable = false) String currency) {

    public static Money inr(String amount) {
        return new Money(new BigDecimal(amount).setScale(2, RoundingMode.HALF_EVEN), "INR");
    }

    public Money times(int quantity) {
        return new Money(amount.multiply(BigDecimal.valueOf(quantity)), currency);
    }
}
