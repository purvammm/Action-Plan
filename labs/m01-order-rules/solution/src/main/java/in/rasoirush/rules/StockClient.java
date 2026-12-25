package in.rasoirush.rules;

/** One dark store's stock API. A call blocks while it waits for the store to answer. */
public interface StockClient {

    /** The store code, for example PNQ-BANER. */
    String store();

    /** Blocks until the store answers; throws when the store is offline. */
    StockAnswer stockOf(Sku sku) throws InterruptedException;
}
