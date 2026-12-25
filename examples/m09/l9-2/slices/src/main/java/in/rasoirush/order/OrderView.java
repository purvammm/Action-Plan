package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;

public record OrderView(String orderNumber, String customer, String storeCode, BigDecimal total, String status,
                        Instant placedAt) {
}
