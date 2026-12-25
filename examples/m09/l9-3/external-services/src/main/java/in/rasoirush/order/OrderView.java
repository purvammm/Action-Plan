package in.rasoirush.order;

import java.io.Serializable;
import java.math.BigDecimal;

public record OrderView(String orderNumber, String customer, BigDecimal total, String status) implements Serializable {
}
