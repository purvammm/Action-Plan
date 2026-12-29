package in.rasoirush.checkout;

import java.math.BigDecimal;

/** One line per order (simplified), as the checkout app sends it. */
public record PlaceOrder(String orderId, String vpa, String store, String sku, int quantity, BigDecimal amount) {}
