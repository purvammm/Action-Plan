package in.rasoirush.shop.order;

import java.math.BigDecimal;

public record OrderPlaced(String orderId, String customer, String phone, BigDecimal total) {
}
