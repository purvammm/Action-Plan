package in.rasoirush.catalogue;

class ProductNotFoundException extends RuntimeException {

    private final String sku;

    ProductNotFoundException(String sku) {
        super("No product with SKU " + sku);
        this.sku = sku;
    }

    String sku() {
        return this.sku;
    }
}
