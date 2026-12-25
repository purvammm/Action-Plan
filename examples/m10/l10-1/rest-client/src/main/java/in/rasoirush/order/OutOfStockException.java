package in.rasoirush.order;

public class OutOfStockException extends RuntimeException {
    public OutOfStockException(String sku, String store, Integer available) {
        super("only " + available + " of " + sku + " left at " + store);
    }
}
