package in.rasoirush.modular.order;

import java.math.BigDecimal;

// Part of the order module's API: other modules react to it instead of being called
public record OrderPlaced(String orderId, String store, String sku, int quantity, BigDecimal total) {
}
