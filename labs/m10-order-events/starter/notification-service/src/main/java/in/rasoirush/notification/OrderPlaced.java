package in.rasoirush.notification;

import java.math.BigDecimal;

// notification-service's own copy of the contract: only the fields it reads. Jackson 3 ignores the rest.
public record OrderPlaced(String eventId, String orderId, String customer, String phone, BigDecimal total) {}
