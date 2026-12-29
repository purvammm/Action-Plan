package in.rasoirush.catalogue;

/** One row of the product table. Prices are in paise. */
public record Product(String sku, String name, String category, long pricePaise) {
}
