package in.rasoirush.inventory;

// A batch entry: each record component becomes the named parameter of the same name.
public record StockMovement(String storeCode, String sku, int delta, String reason) {
}
