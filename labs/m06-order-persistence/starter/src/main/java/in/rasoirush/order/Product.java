package in.rasoirush.order;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/** order-service's copy of a catalogue entry: today's name and price. */
// STEP 4: case 3, a lazy reference inside the collection: one SELECT per distinct product today.
// Make Hibernate load many uninitialised Product proxies at once.
@Entity
public class Product {

    @Id
    private String sku;

    @Column(nullable = false)
    private String name;

    @Embedded
    @AttributeOverride(name = "amount", column = @Column(name = "price_amount", precision = 12, scale = 2, nullable = false))
    @AttributeOverride(name = "currency", column = @Column(name = "price_currency", length = 3, nullable = false))
    private Money price;

    protected Product() {
    }

    public Product(String sku, String name, Money price) {
        this.sku = sku;
        this.name = name;
        this.price = price;
    }

    public String getSku() {
        return sku;
    }

    public String getName() {
        return name;
    }

    public Money getPrice() {
        return price;
    }

    public void changePrice(Money price) {
        this.price = price;
    }

    /** The name and price as sold now, for a new order line. */
    public ProductSnapshot snapshot() {
        return new ProductSnapshot(name, price);
    }
}
