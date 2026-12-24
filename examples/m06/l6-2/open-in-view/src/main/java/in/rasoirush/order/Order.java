package in.rasoirush.order;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
public class Order {
    @Id @GeneratedValue
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true)
    private String orderNumber;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)   // lazy by default
    private List<OrderLine> lines = new ArrayList<>();

    protected Order() {}
    public Order(String orderNumber) { this.orderNumber = orderNumber; }

    public void addLine(String sku, int quantity) {
        OrderLine line = new OrderLine(this, sku, quantity);
        lines.add(line);
    }

    public String getOrderNumber() { return orderNumber; }
    public List<OrderLine> getLines() { return lines; }
}
