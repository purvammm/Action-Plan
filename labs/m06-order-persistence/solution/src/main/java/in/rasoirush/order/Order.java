package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "orders")
public class Order {

    public enum Status { PLACED, CONFIRMED, PACKED, OUT_FOR_DELIVERY, DELIVERED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "orders_seq")
    @SequenceGenerator(name = "orders_seq", sequenceName = "orders_seq", allocationSize = 50)
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true, length = 20)
    private String orderNumber;

    @Column(name = "store_code", nullable = false)
    private String storeCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "delivery_address_id")
    private Address deliveryAddress;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Status status = Status.PLACED;

    @Column(name = "placed_at", nullable = false)
    private Instant placedAt;

    @Embedded
    @AttributeOverride(name = "amount", column = @Column(name = "total_amount", precision = 12, scale = 2, nullable = false))
    @AttributeOverride(name = "currency", column = @Column(name = "total_currency", length = 3, nullable = false))
    private Money total = new Money(BigDecimal.ZERO, Money.INR);

    // STEP 3: when one order's lines are needed, load the lines of up to 64 orders of this
    // persistence context in the same query (where order_id = any (?)).
    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("lineNo")
    @BatchSize(size = 64)
    private List<OrderLine> lines = new ArrayList<>();

    // STEP 5: the optimistic-lock version. Hibernate adds "and version = ?" to every UPDATE of this
    // row and increments it; zero updated rows means someone else committed first.
    @Version
    private long version;

    protected Order() {
    }

    public Order(String orderNumber, String storeCode, Customer customer, Address deliveryAddress, Instant placedAt) {
        this.orderNumber = orderNumber;
        this.storeCode = storeCode;
        this.customer = customer;
        this.deliveryAddress = deliveryAddress;
        this.placedAt = placedAt;
    }

    /** Adds a line with the product's current name and price, and keeps both sides in step. */
    public void addLine(Product product, int quantity) {
        OrderLine line = new OrderLine(this, lines.size() + 1, product, quantity);
        lines.add(line);
        total = total.plus(line.lineTotal());
    }

    public void changeStatus(Status status) {
        this.status = status;
    }

    public Long getId() {
        return id;
    }

    public String getOrderNumber() {
        return orderNumber;
    }

    public String getStoreCode() {
        return storeCode;
    }

    public Customer getCustomer() {
        return customer;
    }

    public Address getDeliveryAddress() {
        return deliveryAddress;
    }

    public Status getStatus() {
        return status;
    }

    public Instant getPlacedAt() {
        return placedAt;
    }

    public Money getTotal() {
        return total;
    }

    public List<OrderLine> getLines() {
        return lines;
    }

    public long getVersion() {
        return version;
    }
}
