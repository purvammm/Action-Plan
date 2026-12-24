package in.rasoirush.order;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
class Order {
    @Id @GeneratedValue Long id;
    String orderNumber;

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
