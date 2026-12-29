package in.rasoirush.order;

public class InventoryUnavailableException extends RuntimeException {

    private final String retryAfter;

    public InventoryUnavailableException(String message, String retryAfter) {
        super(message);
        this.retryAfter = retryAfter;
    }

    public InventoryUnavailableException(String message, Throwable cause) {
        super(message, cause);
        this.retryAfter = null;
    }

    public String retryAfter() {
        return retryAfter;
    }
}
