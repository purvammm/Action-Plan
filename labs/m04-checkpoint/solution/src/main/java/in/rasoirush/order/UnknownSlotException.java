package in.rasoirush.order;

/** The store has no slot with this ID today. */
public class UnknownSlotException extends RuntimeException {

    private final String storeCode;
    private final String slotId;

    public UnknownSlotException(String storeCode, String slotId) {
        super("Store " + storeCode + " has no slot " + slotId + " today");
        this.storeCode = storeCode;
        this.slotId = slotId;
    }

    public String storeCode() {
        return this.storeCode;
    }

    public String slotId() {
        return this.slotId;
    }
}
