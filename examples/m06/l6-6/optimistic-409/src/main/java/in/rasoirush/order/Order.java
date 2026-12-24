package in.rasoirush.order;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
public class Order {

    public enum Status { PLACED, PACKED, CANCELLED }

    @Id @GeneratedValue
    private Long id;

    @Column(nullable = false, unique = true)
    private String orderNumber;

    @Enumerated(EnumType.STRING)
    private Status status = Status.PLACED;

    @Version                      // Hibernate adds "and version=?" to every UPDATE and DELETE
    private long version;

    protected Order() {}
    public Order(String orderNumber) { this.orderNumber = orderNumber; }

    public String getOrderNumber() { return orderNumber; }
    public Status getStatus() { return status; }
    public long getVersion() { return version; }
    public void setStatus(Status status) { this.status = status; }
}
