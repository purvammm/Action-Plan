package in.rasoirush.order;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumeratedValue;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

@Entity
@Table(name = "orders")
@EntityListeners(AuditingEntityListener.class)
public class Order {

    public enum Status { PLACED, PACKED, DISPATCHED, DELIVERED, CANCELLED }

    public enum PaymentMode {
        UPI("U"), CARD("C"), CASH_ON_DELIVERY("D");
        @EnumeratedValue final String code;   // the value stored in the column
        PaymentMode(String code) { this.code = code; }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "orders_seq")
    @SequenceGenerator(name = "orders_seq", allocationSize = 50)
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true, length = 20)
    private String orderNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Status status = Status.PLACED;

    @Enumerated(EnumType.STRING)   // STRING + @EnumeratedValue stores the code
    @Column(name = "payment_mode", nullable = false, length = 1)
    private PaymentMode paymentMode;

    @Embedded
    @AttributeOverride(name = "amount",
            column = @Column(name = "total_amount", precision = 12, scale = 2, nullable = false))
    @AttributeOverride(name = "currency",
            column = @Column(name = "total_currency", length = 3, nullable = false))
    private Money total;

    @Version
    private int version;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @CreatedBy
    @Column(name = "created_by", nullable = false, updatable = false, length = 40)
    private String createdBy;

    protected Order() {}   // for Hibernate

    public Order(String orderNumber, PaymentMode paymentMode, Money total) {
        this.orderNumber = orderNumber;
        this.paymentMode = paymentMode;
        this.total = total;
    }

    public void markPacked() { this.status = Status.PACKED; }

    public Long getId() { return id; }
    public int getVersion() { return version; }
}
