package in.rasoirush.inventory;

import java.math.BigDecimal;

/** The contracts inventory-service reads from order-events and writes to inventory-events. */
final class Events {

    private Events() {
    }

    record OrderPlaced(String orderId, String customer, String vpa, String store, String sku, int quantity, BigDecimal total) {}

    record OrderRef(String orderId, String reason) {}                         // OrderConfirmed, OrderCancelled

    record StockReserved(String orderId, String store, String sku, int quantity) {}

    record StockReservationFailed(String orderId, String store, String sku, int quantity, int available) {}
}
