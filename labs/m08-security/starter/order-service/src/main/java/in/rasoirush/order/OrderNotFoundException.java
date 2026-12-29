package in.rasoirush.order;

/** No such order, or not the caller's: both answers look the same from outside (404). */
public class OrderNotFoundException extends RuntimeException {

    private final String orderNumber;

    public OrderNotFoundException(String orderNumber) {
        super("No order " + orderNumber);
        this.orderNumber = orderNumber;
    }

    public String orderNumber() {
        return orderNumber;
    }
}
