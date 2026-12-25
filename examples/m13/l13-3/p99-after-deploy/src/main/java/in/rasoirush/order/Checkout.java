package in.rasoirush.order;

/** Places an order and collects the UPI payment through PaySetu. */
public interface Checkout {

    String checkout(String customer, long amountPaise);
}
