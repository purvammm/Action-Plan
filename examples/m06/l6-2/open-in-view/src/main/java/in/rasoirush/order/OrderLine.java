package in.rasoirush.order;

import jakarta.persistence.*;

@Entity
@Table(name = "order_line")
public class OrderLine {
    @Id @GeneratedValue
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Order order;

    private String sku;
    private int quantity;

    protected OrderLine() {}
    OrderLine(Order order, String sku, int quantity) { this.order = order; this.sku = sku; this.quantity = quantity; }

    public String getSku() { return sku; }
    public int getQuantity() { return quantity; }
}
