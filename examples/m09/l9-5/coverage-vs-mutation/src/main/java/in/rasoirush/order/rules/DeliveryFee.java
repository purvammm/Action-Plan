package in.rasoirush.order.rules;

import java.math.BigDecimal;

// Illustrative rules: free from ₹199; ₹25 below that; ₹15 extra for a store more than 4 km away.
public final class DeliveryFee {

    static final BigDecimal FREE_FROM = new BigDecimal("199.00");
    static final BigDecimal STANDARD = new BigDecimal("25.00");
    static final BigDecimal FAR_SURCHARGE = new BigDecimal("15.00");

    public BigDecimal feeFor(BigDecimal subtotal, double distanceKm) {
        BigDecimal fee = subtotal.compareTo(FREE_FROM) >= 0 ? BigDecimal.ZERO : STANDARD;
        if (distanceKm > 4.0) {
            fee = fee.add(FAR_SURCHARGE);
        }
        return fee;
    }
}
