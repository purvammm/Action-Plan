package in.rasoirush.notification;

import java.math.BigDecimal;

public record OrderPlaced(String eventId, String orderId, String customer, String phone, BigDecimal total) {}
