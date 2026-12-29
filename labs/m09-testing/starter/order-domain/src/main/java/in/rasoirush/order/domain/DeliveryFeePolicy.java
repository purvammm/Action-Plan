package in.rasoirush.order.domain;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalTime;
import java.time.ZoneId;

/** Illustrative fee rules (configuration, not law): ₹25.00, ₹35.00 from 19:00 to 22:00 IST, free from ₹199.00. */
public final class DeliveryFeePolicy {

    static final ZoneId STORE_ZONE = ZoneId.of("Asia/Kolkata");
    static final BigDecimal FREE_FROM = new BigDecimal("199.00");
    static final BigDecimal STANDARD_FEE = new BigDecimal("25.00");
    static final BigDecimal PEAK_FEE = new BigDecimal("35.00");
    static final LocalTime PEAK_FROM = LocalTime.of(19, 0);
    static final LocalTime PEAK_UNTIL = LocalTime.of(22, 0);

    private final Clock clock;

    public DeliveryFeePolicy(Clock clock) {
        this.clock = clock;
    }

    public BigDecimal feeFor(BigDecimal subtotal) {
        if (subtotal.compareTo(FREE_FROM) >= 0) {
            return BigDecimal.ZERO.setScale(2);
        }
        LocalTime now = LocalTime.now(clock.withZone(STORE_ZONE));
        boolean peak = !now.isBefore(PEAK_FROM) && now.isBefore(PEAK_UNTIL);
        return peak ? PEAK_FEE : STANDARD_FEE;
    }
}
