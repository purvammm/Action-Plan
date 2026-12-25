package in.rasoirush.order;

import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "customer_order")
class CustomerOrder {
    @Id @GeneratedValue Long id;
    String orderNo;
    String status = "PLACED";
    @Version int version;
    @OneToMany(mappedBy = "order", cascade = CascadeType.PERSIST) List<OrderLine> lines = new ArrayList<>();

    protected CustomerOrder() {
    }

    CustomerOrder(String orderNo) {
        this.orderNo = orderNo;
    }

    CustomerOrder addLine(String sku, int quantity) {
        lines.add(new OrderLine(this, sku, quantity));
        return this;
    }
}

@Entity
class OrderLine {
    @Id @GeneratedValue Long id;
    @ManyToOne(fetch = FetchType.LAZY) CustomerOrder order;
    String sku;
    int quantity;

    protected OrderLine() {
    }

    OrderLine(CustomerOrder order, String sku, int quantity) {
        this.order = order;
        this.sku = sku;
        this.quantity = quantity;
    }
}

@Entity
class AuditEntry {
    @Id @GeneratedValue Long id;
    String message;

    protected AuditEntry() {
    }

    AuditEntry(String message) {
        this.message = message;
    }
}
