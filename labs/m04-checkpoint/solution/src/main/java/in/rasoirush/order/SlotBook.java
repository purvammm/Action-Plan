package in.rasoirush.order;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

/**
 * Today's delivery slots of the four dark stores, kept in memory: six half-hour slots from 18:00,
 * three reservations each. The domain is finished: it answers or throws one of the exceptions
 * below, and the API's job is to turn each of them into the problem detail the specification asks for.
 */
@Component
public class SlotBook {

    public record Store(String code, String city, Set<String> pinCodes) {
    }

    public record Slot(String slotId, LocalTime start, LocalTime end, int capacity, int taken) {

        public int available() {
            return this.capacity - this.taken;
        }
    }

    public record Reservation(String reservationId, String storeCode, Slot slot, String orderId, String line1,
            String pinCode) {
    }

    static final int CAPACITY = 3;
    private static final List<LocalTime> STARTS = List.of(LocalTime.of(18, 0), LocalTime.of(18, 30),
            LocalTime.of(19, 0), LocalTime.of(19, 30), LocalTime.of(20, 0), LocalTime.of(20, 30));

    private final Map<String, Store> stores = Map.of(
            "PNQ-BANER", new Store("PNQ-BANER", "Pune", Set.of("411045", "411021", "411007")),
            "PNQ-KOTHRUD", new Store("PNQ-KOTHRUD", "Pune", Set.of("411038", "411029")),
            "BLR-HSR", new Store("BLR-HSR", "Bengaluru", Set.of("560102", "560034")),
            "HYD-GACHI", new Store("HYD-GACHI", "Hyderabad", Set.of("500032", "500081")));

    private final Map<String, Integer> taken = new HashMap<>();   // slotId -> reservations, guarded by this
    private int lastReservation;

    /** Today's slots in time order; the store must deliver to the PIN code. */
    public synchronized List<Slot> slotsToday(String storeCode, String pinCode) {
        Store store = store(storeCode);
        requireDelivery(store, pinCode);
        List<Slot> slots = new ArrayList<>();
        for (LocalTime start : STARTS) {
            slots.add(slot(storeCode, start));
        }
        return slots;
    }

    /** Takes one place in a slot. Checks the store, then the slot, then the address, then the capacity. */
    public synchronized Reservation reserve(String storeCode, String slotId, String orderId, String line1, String pinCode) {
        Store store = store(storeCode);
        Slot slot = STARTS.stream().map((start) -> slot(storeCode, start)).filter((s) -> s.slotId().equals(slotId))
                .findFirst().orElseThrow(() -> new UnknownSlotException(storeCode, slotId));
        requireDelivery(store, pinCode);
        if (slot.available() == 0) {
            throw new SlotFullException(slotId);
        }
        this.taken.merge(slotId, 1, Integer::sum);
        this.lastReservation++;
        return new Reservation("SR-%06d".formatted(this.lastReservation), storeCode, slot, orderId, line1, pinCode);
    }

    /** Empties every slot; the tests call it before each test. */
    public synchronized void reset() {
        this.taken.clear();
        this.lastReservation = 0;
    }

    private Store store(String storeCode) {
        Store store = this.stores.get(storeCode);
        if (store == null) {
            throw new UnknownStoreException(storeCode);
        }
        return store;
    }

    private static void requireDelivery(Store store, String pinCode) {
        if (!store.pinCodes().contains(pinCode)) {
            throw new DeliveryNotAvailableException(store.code(), pinCode);
        }
    }

    private Slot slot(String storeCode, LocalTime start) {
        String slotId = "%s-%02d%02d".formatted(storeCode, start.getHour(), start.getMinute());
        return new Slot(slotId, start, start.plusMinutes(30), CAPACITY, this.taken.getOrDefault(slotId, 0));
    }
}
