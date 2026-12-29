package in.rasoirush.order;

/** No dark store has this code. */
public class UnknownStoreException extends RuntimeException {

    private final String storeCode;

    public UnknownStoreException(String storeCode) {
        super("No store with code " + storeCode);
        this.storeCode = storeCode;
    }

    public String storeCode() {
        return this.storeCode;
    }
}
