package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;

/** What a customer may see of an order: no customer ID, no payment reference, no rider's phone. */
public record OrderView(String orderNumber, String storeCode, String status, BigDecimal total, String deliverTo,
                        String deliveryNote, Instant placedAt) {
}
