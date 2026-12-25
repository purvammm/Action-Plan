package in.rasoirush.order;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "orders")
public class Order {

    @Id
    private String orderNumber;
    private String customer;
    private BigDecimal total;
    private String status;
    private Instant placedAt;

    protected Order() {
    }

    public Order(String orderNumber, String customer, BigDecimal total, Instant placedAt) {
        this.orderNumber = orderNumber;
        this.customer = customer;
        this.total = total;
        this.status = "PLACED";
        this.placedAt = placedAt;
    }

    public OrderView toView() {
        return new OrderView(orderNumber, customer, total, status);
    }
}
