package in.rasoirush.order;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
class Order {
    @Id @GeneratedValue Long id;
    String orderNumber;
    String status = "PLACED";

    protected Order() {}
    Order(String orderNumber) { this.orderNumber = orderNumber; }
}

@Entity
@Table(name = "audit_log")
class AuditEntry {
    @Id @GeneratedValue Long id;
    String orderNumber;
    String event;

    protected AuditEntry() {}
    AuditEntry(String orderNumber, String event) { this.orderNumber = orderNumber; this.event = event; }
}

@Entity
@Table(name = "loyalty_points")
class LoyaltyEntry {
    @Id @GeneratedValue Long id;
    String orderNumber;
    int points;

    protected LoyaltyEntry() {}
    LoyaltyEntry(String orderNumber, int points) { this.orderNumber = orderNumber; this.points = points; }
}

/** A checked exception: by default it does NOT roll the transaction back. */
class PaymentDeclinedException extends Exception {
    PaymentDeclinedException(String message) { super(message); }
}
