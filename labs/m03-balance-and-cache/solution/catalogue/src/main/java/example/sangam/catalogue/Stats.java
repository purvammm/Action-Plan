package example.sangam.catalogue;

import java.util.concurrent.atomic.LongAdder;

/** Counters one instance reports at GET /stats; the recorder reads them before and after each scenario. */
public final class Stats {
    private final String instance;
    private final LongAdder requests = new LongAdder();
    private final LongAdder menuLoads = new LongAdder();
    private final LongAdder cacheErrors = new LongAdder();

    public Stats(String instance) {
        this.instance = instance;
    }

    public String instance() { return instance; }

    public void request() { requests.increment(); }

    public void menuLoad() { menuLoads.increment(); }

    public void cacheError() { cacheErrors.increment(); }

    public long requests() { return requests.sum(); }

    public long menuLoads() { return menuLoads.sum(); }

    public long cacheErrors() { return cacheErrors.sum(); }

    public String json(long slowMs) {
        return "{\"instance\":" + Json.quote(instance) + ",\"requests\":" + requests() + ",\"menuLoads\":" + menuLoads()
                + ",\"cacheErrors\":" + cacheErrors() + ",\"slowMs\":" + slowMs + "}";
    }

    /** Wraps the database so that every menu read is counted: the "database calls" of the lab's results. */
    public Menus counting(Menus menus) {
        return new Menus() {
            @Override
            public java.util.Optional<String> load(int restaurantId) {
                menuLoad();
                return menus.load(restaurantId);
            }

            @Override
            public long changePrice(int restaurantId, int itemId, long pricePaise) {
                return menus.changePrice(restaurantId, itemId, pricePaise);
            }
        };
    }
}
