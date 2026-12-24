package in.rasoirush.order;

import jakarta.persistence.*;

/** IDENTITY: PostgreSQL assigns the key during the INSERT. */
@Entity
@Table(name = "order_event")
class OrderEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    String orderNumber;
    String type;

    protected OrderEvent() {}
    OrderEvent(String orderNumber, String type) { this.orderNumber = orderNumber; this.type = type; }
}

/** Pooled SEQUENCE: Hibernate knows the key before the INSERT, so it can batch. */
@Entity
@Table(name = "order_line")
class OrderLine {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "order_line_seq")
    @SequenceGenerator(name = "order_line_seq", allocationSize = 50)
    Long id;
    String orderNumber;
    String sku;
    int quantity;

    protected OrderLine() {}
    OrderLine(String orderNumber, String sku, int quantity) { this.orderNumber = orderNumber; this.sku = sku; this.quantity = quantity; }
}
