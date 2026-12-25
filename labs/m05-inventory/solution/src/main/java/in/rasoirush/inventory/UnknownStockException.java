package in.rasoirush.inventory;

/** The store does not stock this SKU at all, as opposed to having none left. */
public class UnknownStockException extends RuntimeException {

    private final String storeCode;
    private final String sku;

    public UnknownStockException(String storeCode, String sku) {
        super("No stock row for " + sku + " at " + storeCode);
        this.storeCode = storeCode;
        this.sku = sku;
    }

    public String storeCode() {
        return storeCode;
    }

    public String sku() {
        return sku;
    }
}
