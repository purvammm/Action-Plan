package in.rasoirush.order;

import jakarta.persistence.*;

/** The SKU is an assigned identifier: the application sets it, not the database. */
@Entity
public class Product {
    @Id
    private String sku;
    private String name;
    @Embedded
    private Money price;

    protected Product() {}
    public Product(String sku, String name, Money price) { this.sku = sku; this.name = name; this.price = price; }
}
