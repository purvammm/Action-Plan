package in.rasoirush.order;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "orders")
public class Order {

    public enum Status { PLACED, PACKED, CANCELLED }

    @Id @GeneratedValue
    private Long id;
    private String orderNumber;
    @Enumerated(EnumType.STRING)
    private Status status = Status.PLACED;
    private Instant placedAt;
    @Version
    private int version;

    protected Order() {}
    Order(String orderNumber, Instant placedAt) { this.orderNumber = orderNumber; this.placedAt = placedAt; }

    void markPacked() {
        if (status != Status.PLACED) throw new IllegalStateException(orderNumber + " is " + status);
        status = Status.PACKED;
    }

    @Override public String toString() { return orderNumber + ": " + status + ", version " + version; }
}
