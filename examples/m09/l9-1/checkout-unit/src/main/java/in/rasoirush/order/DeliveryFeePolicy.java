package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalTime;
import java.time.ZoneId;

// Illustrative fee rules (configuration, not law): free from ₹199, ₹15 extra between 23:00 and 06:00 IST.
public final class DeliveryFeePolicy {

    static final ZoneId STORE_ZONE = ZoneId.of("Asia/Kolkata");
    static final BigDecimal FREE_FROM = new BigDecimal("199.00");
    static final BigDecimal STANDARD_FEE = new BigDecimal("25.00");
    static final BigDecimal NIGHT_SURCHARGE = new BigDecimal("15.00");

    private final Clock clock;

    public DeliveryFeePolicy(Clock clock) {
        this.clock = clock;
    }

    public BigDecimal feeFor(BigDecimal subtotal) {
        BigDecimal fee = subtotal.compareTo(FREE_FROM) >= 0 ? BigDecimal.ZERO.setScale(2) : STANDARD_FEE;
        LocalTime now = LocalTime.now(clock.withZone(STORE_ZONE));
        boolean night = !now.isBefore(LocalTime.of(23, 0)) || now.isBefore(LocalTime.of(6, 0));
        return night ? fee.add(NIGHT_SURCHARGE) : fee;
    }
}
