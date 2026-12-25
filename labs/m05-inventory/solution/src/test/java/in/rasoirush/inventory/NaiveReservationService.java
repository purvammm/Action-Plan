package in.rasoirush.inventory;

import org.springframework.transaction.annotation.Transactional;

import in.rasoirush.inventory.ReservationOutcome.Rejected;
import in.rasoirush.inventory.ReservationOutcome.Reserved;

/**
 * The reservation code that oversold on Diwali night, kept as the control for the proof. It runs
 * in one transaction at READ COMMITTED but reads the row without a lock: two buyers can read the
 * same reserved value, both pass the check, and both write the value they computed in Java.
 * The second write silently replaces the first (a lost update), so one pack is sold twice.
 */
class NaiveReservationService {

    private final StockRepository stock;
    private final ReservationRepository reservations;

    NaiveReservationService(StockRepository stock, ReservationRepository reservations) {
        this.stock = stock;
        this.reservations = reservations;
    }

    @Transactional
    public ReservationOutcome reserve(String storeCode, String sku, int quantity, String orderRef) {
        StockLevel level = stock.find(storeCode, sku)
                .orElseThrow(() -> new UnknownStockException(storeCode, sku));
        if (level.available() < quantity) {
            return new Rejected(storeCode, sku, quantity, level.available());
        }
        long id = reservations.insert(storeCode, sku, quantity, orderRef);
        stock.setReserved(storeCode, sku, level.reserved() + quantity);
        return new Reserved(id, storeCode, sku, quantity, level.available() - quantity);
    }
}
