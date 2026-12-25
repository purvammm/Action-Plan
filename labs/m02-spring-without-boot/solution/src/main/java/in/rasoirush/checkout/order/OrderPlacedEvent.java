package in.rasoirush.checkout.order;

import java.math.BigDecimal;

/** An application event: published once an order is paid. Any object can be an event; a record keeps it immutable. */
public record OrderPlacedEvent(String orderId, String customer, BigDecimal amount, String upiRef) {}
