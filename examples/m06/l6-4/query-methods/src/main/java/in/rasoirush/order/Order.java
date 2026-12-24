package in.rasoirush.order;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "orders")
public class Order {

    public enum Status { PLACED, PACKED, DISPATCHED, DELIVERED, CANCELLED }

    @Id @GeneratedValue
    private Long id;
    private String orderNumber;
    private String storeCode;
    @Enumerated(EnumType.STRING)
    private Status status;
    @Column(precision = 12, scale = 2)
    private BigDecimal total;
    private Instant placedAt;

    protected Order() {}

    Order(String orderNumber, String storeCode, Status status, String total, Instant placedAt) {
        this.orderNumber = orderNumber;
        this.storeCode = storeCode;
        this.status = status;
        this.total = new BigDecimal(total);
        this.placedAt = placedAt;
    }

    public String getOrderNumber() { return orderNumber; }
    public Instant getPlacedAt() { return placedAt; }
}
