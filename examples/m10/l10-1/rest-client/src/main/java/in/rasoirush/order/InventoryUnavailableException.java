package in.rasoirush.order;

// Retriable: inventory-service is down or overloaded, not a business "no".
public class InventoryUnavailableException extends RuntimeException {
    public InventoryUnavailableException(int status, String retryAfter) {
        super("inventory-service answered " + status + ", Retry-After=" + retryAfter);
    }
}
