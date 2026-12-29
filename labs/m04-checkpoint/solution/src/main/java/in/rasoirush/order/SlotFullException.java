package in.rasoirush.order;

/** Every place in the slot is taken. */
public class SlotFullException extends RuntimeException {

    private final String slotId;

    public SlotFullException(String slotId) {
        super("Slot " + slotId + " has no place left");
        this.slotId = slotId;
    }

    public String slotId() {
        return this.slotId;
    }
}
