package in.rasoirush.rules;

/** A store's answer: how many units of a SKU it can sell right now. */
public record StockAnswer(String store, Sku sku, int units) {}
