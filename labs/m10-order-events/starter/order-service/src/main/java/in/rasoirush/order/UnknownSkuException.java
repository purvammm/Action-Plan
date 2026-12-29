package in.rasoirush.order;

public class UnknownSkuException extends RuntimeException {

    public UnknownSkuException(String sku) {
        super("No such product: " + sku);
    }
}
