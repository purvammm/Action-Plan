package in.rasoirush.catalogue;

class ProductNotFoundException extends RuntimeException {

    final String sku;

    ProductNotFoundException(String sku) {
        super("No product with SKU " + sku);
        this.sku = sku;
    }
}
