package in.rasoirush.order;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;

@Entity
@Table(name = "order_line")
public class OrderLine {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "order_line_seq")
    @SequenceGenerator(name = "order_line_seq", sequenceName = "order_line_seq", allocationSize = 50)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id")
    private Order order;

    @Column(name = "line_no", nullable = false)
    private int lineNo;

    /** The live catalogue entry, for today's price ("buy again"). */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_sku")
    private Product product;

    /** The name and unit price the customer paid; never changes after the order is placed. */
    @Embedded
    @AttributeOverride(name = "name", column = @Column(name = "product_name", nullable = false))
    @AttributeOverride(name = "unitPrice.amount", column = @Column(name = "unit_price_amount", precision = 12, scale = 2, nullable = false))
    @AttributeOverride(name = "unitPrice.currency", column = @Column(name = "unit_price_currency", length = 3, nullable = false))
    private ProductSnapshot snapshot;

    @Column(nullable = false)
    private int quantity;

    protected OrderLine() {
    }

    OrderLine(Order order, int lineNo, Product product, int quantity) {
        this.order = order;
        this.lineNo = lineNo;
        this.product = product;
        this.snapshot = product.snapshot();
        this.quantity = quantity;
    }

    public Money lineTotal() {
        return snapshot.unitPrice().times(quantity);
    }

    public int getLineNo() {
        return lineNo;
    }

    public Product getProduct() {
        return product;
    }

    public ProductSnapshot getSnapshot() {
        return snapshot;
    }

    public int getQuantity() {
        return quantity;
    }
}
