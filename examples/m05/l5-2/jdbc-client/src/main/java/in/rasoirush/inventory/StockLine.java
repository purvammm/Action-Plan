package in.rasoirush.inventory;

// One row of the stock table. JdbcClient maps store_code -> storeCode, on_hand -> onHand.
public record StockLine(String storeCode, String sku, int onHand, int reserved) {

    public int available() {
        return onHand - reserved;
    }
}
