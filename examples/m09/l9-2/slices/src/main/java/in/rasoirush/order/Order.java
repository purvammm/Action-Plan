package in.rasoirush.order;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "orders")
public class Order {

    public enum Status { PLACED, PAYMENT_FAILED }

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "orders_seq")
    @SequenceGenerator(name = "orders_seq", sequenceName = "orders_seq", allocationSize = 50)
    private Long id;
    private String orderNumber;
    private String customer;
    private String storeCode;
    private BigDecimal total;
    @Enumerated(EnumType.STRING)
    private Status status;
    private Instant placedAt;
    private String paymentReference;

    protected Order() {
    }

    public Order(String orderNumber, String customer, String storeCode, BigDecimal total, Status status,
                 Instant placedAt, String paymentReference) {
        this.orderNumber = orderNumber;
        this.customer = customer;
        this.storeCode = storeCode;
        this.total = total;
        this.status = status;
        this.placedAt = placedAt;
        this.paymentReference = paymentReference;
    }

    public OrderView toView() {
        return new OrderView(orderNumber, customer, storeCode, total, status.name(), placedAt);
    }

    public String getOrderNumber() {
        return orderNumber;
    }

    public Status getStatus() {
        return status;
    }
}
