package in.rasoirush.order;

// An application event is any object; a record keeps it immutable.
public record OrderPlaced(String orderId, String customer, String store, int units) {}
