package in.rasoirush.delivery;

import java.math.BigDecimal;

// delivery-service still reads version 1: it knows nothing about lines or deliverySlot
public record OrderPlacedV1(int version, String orderId, String store, BigDecimal total) {
}
