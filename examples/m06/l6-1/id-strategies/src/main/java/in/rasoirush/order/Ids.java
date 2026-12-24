package in.rasoirush.order;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** IDENTITY: the database assigns the key during the INSERT. */
@Entity
@Table(name = "order_event")
class OrderEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String type;

    OrderEvent() {}
    OrderEvent(String type) { this.type = type; }
}

/** Pooled SEQUENCE: one nextval reserves a block of 50 keys. */
@Entity
@Table(name = "orders")
class Order {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "orders_seq")
    @SequenceGenerator(name = "orders_seq", sequenceName = "orders_seq", allocationSize = 50)
    Long id;
    String orderNumber;

    Order() {}
    Order(String orderNumber) { this.orderNumber = orderNumber; }
}

/** UUID version 7: generated in the JVM, time-ordered, no round trip. */
@Entity
@Table(name = "payment_attempt")
class PaymentAttempt {
    @Id
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    UUID id;
    String orderNumber;

    PaymentAttempt() {}
    PaymentAttempt(String orderNumber) { this.orderNumber = orderNumber; }
}
