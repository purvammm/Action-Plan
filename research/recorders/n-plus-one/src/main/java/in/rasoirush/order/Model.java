package in.rasoirush.order;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

// The mapping of the lesson 6.3 worked example (examples/m06/l6-3/order-history).

@Entity
class Customer {
    @Id Long id;
    String name;
    String pinCode;

    protected Customer() {}
    Customer(Long id, String name, String pinCode) { this.id = id; this.name = name; this.pinCode = pinCode; }
}

@Entity
class Product {
    @Id String sku;
    String name;

    protected Product() {}
    Product(String sku, String name) { this.sku = sku; this.name = name; }

    // Call getters, never fields, on an associated entity: a lazy proxy only loads on a method call.
    String getName() { return name; }
}

@Entity
@Table(name = "orders")
class Order {
    @Id @GeneratedValue Long id;
    String orderNumber;
    Instant placedAt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    Customer customer;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    List<OrderLine> lines = new ArrayList<>();

    protected Order() {}
    Order(String orderNumber, Customer customer, Instant placedAt) {
        this.orderNumber = orderNumber; this.customer = customer; this.placedAt = placedAt;
    }

    String getOrderNumber() { return orderNumber; }
    List<OrderLine> getLines() { return lines; }

    /** Keeps both sides of the bidirectional association in step. */
    void addLine(Product product, int quantity) {
        lines.add(new OrderLine(this, product, quantity));
    }
}

@Entity
@Table(name = "order_line")
class OrderLine {
    @Id @GeneratedValue Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    Order order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    Product product;

    int quantity;

    protected OrderLine() {}
    OrderLine(Order order, Product product, int quantity) { this.order = order; this.product = product; this.quantity = quantity; }

    Product getProduct() { return product; }
    int getQuantity() { return quantity; }
}

/** A read model for the history page: no entities, no lazy loading. */
record OrderLineRow(String orderNumber, String productName, int quantity) {}
