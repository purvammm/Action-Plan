package in.rasoirush.order;

/** The store does not deliver to this PIN code: a business rule, not a malformed request. */
public class DeliveryNotAvailableException extends RuntimeException {

    private final String storeCode;
    private final String pinCode;

    public DeliveryNotAvailableException(String storeCode, String pinCode) {
        super("Store " + storeCode + " does not deliver to PIN code " + pinCode);
        this.storeCode = storeCode;
        this.pinCode = pinCode;
    }

    public String storeCode() {
        return this.storeCode;
    }

    public String pinCode() {
        return this.pinCode;
    }
}
