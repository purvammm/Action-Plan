package in.rasoirush.inventory;

/** One row of the stock table. JdbcClient maps store_code to storeCode and on_hand to onHand. */
public record StockLevel(String storeCode, String sku, int onHand, int reserved) {

    public int available() {
        return onHand - reserved;
    }
}
