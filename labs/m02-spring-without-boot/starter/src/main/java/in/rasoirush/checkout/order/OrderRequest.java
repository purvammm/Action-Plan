package in.rasoirush.checkout.order;

import java.math.BigDecimal;

/** A checkout request: the order ID, who pays and how much, in rupees. */
public record OrderRequest(String orderId, String customer, BigDecimal amount) {}
