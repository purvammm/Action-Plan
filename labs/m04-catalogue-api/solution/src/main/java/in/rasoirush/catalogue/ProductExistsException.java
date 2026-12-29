package in.rasoirush.catalogue;

class ProductExistsException extends RuntimeException {

    final String sku;

    ProductExistsException(String sku) {
        super("Product " + sku + " already exists");
        this.sku = sku;
    }
}
