package in.rasoirush.inventory;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import in.rasoirush.inventory.ReservationOutcome.Rejected;
import in.rasoirush.inventory.ReservationOutcome.Reserved;

@Service
public class ReservationService {

    private final StockRepository stock;
    private final ReservationRepository reservations;

    public ReservationService(StockRepository stock, ReservationRepository reservations) {
        this.stock = stock;
        this.reservations = reservations;
    }

    /**
     * Reserves units of one SKU at one dark store, or says how many are left.
     *
     * This is the code that oversold on Diwali night: a plain read, a check in Java, then two
     * writes, each in its own autocommit transaction.
     */
    // STEP 3: make reserve() one transaction, and read the row with stock.lockForUpdate(...)
    // instead of stock.find(...), so the lock covers the check, the insert and the update.
    public ReservationOutcome reserve(String storeCode, String sku, int quantity, String orderRef) {
        if (quantity <= 0) {
            throw new IllegalArgumentException("quantity must be positive, was " + quantity);
        }
        StockLevel level = stock.find(storeCode, sku)
                .orElseThrow(() -> new UnknownStockException(storeCode, sku));
        if (level.available() < quantity) {
            return new Rejected(storeCode, sku, quantity, level.available());
        }
        long id = reservations.insert(storeCode, sku, quantity, orderRef);
        stock.setReserved(storeCode, sku, level.reserved() + quantity);
        return new Reserved(id, storeCode, sku, quantity, level.available() - quantity);
    }

    @Transactional(readOnly = true)
    public StockLevel stockLevel(String storeCode, String sku) {
        return stock.find(storeCode, sku).orElseThrow(() -> new UnknownStockException(storeCode, sku));
    }
}
