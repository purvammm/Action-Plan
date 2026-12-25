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
     * STEP 3: one transaction from the locking read to the last write. The proxy begins it before
     * lockForUpdate() and commits after the method returns, so the row lock covers the check, the
     * insert and the update, and the next buyer reads the row only after this buyer's commit.
     */
    @Transactional
    public ReservationOutcome reserve(String storeCode, String sku, int quantity, String orderRef) {
        if (quantity <= 0) {
            throw new IllegalArgumentException("quantity must be positive, was " + quantity);
        }
        StockLevel level = stock.lockForUpdate(storeCode, sku)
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
