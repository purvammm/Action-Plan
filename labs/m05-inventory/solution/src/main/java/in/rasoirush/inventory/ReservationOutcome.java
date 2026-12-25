package in.rasoirush.inventory;

/** What a buyer hears back: a reservation, or "not enough left". Exceptions are for faults only. */
public sealed interface ReservationOutcome {

    record Reserved(long reservationId, String storeCode, String sku, int quantity, int availableAfter)
            implements ReservationOutcome {
    }

    record Rejected(String storeCode, String sku, int requested, int available) implements ReservationOutcome {
    }
}
