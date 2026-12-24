package in.rasoirush.order;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
public class Order {

    public enum Status { PLACED, PACKED, DISPATCHED }

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "orders_seq")
    @SequenceGenerator(name = "orders_seq", allocationSize = 50)
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true, updatable = false)
    private String orderNumber;

    @Enumerated(EnumType.STRING)
    private Status status = Status.PLACED;

    protected Order() {}
    public Order(String orderNumber) { this.orderNumber = orderNumber; }

    public Long getId() { return id; }
    public String getOrderNumber() { return orderNumber; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }

    // Equality on the immutable business key: stable before and after persist.
    @Override public boolean equals(Object o) {
        return o instanceof Order other && orderNumber.equals(other.orderNumber);
    }
    @Override public int hashCode() { return orderNumber.hashCode(); }
}
