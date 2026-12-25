package example.sangam.catalogue;

import java.util.Optional;

/** The source of truth for restaurant menus: PostgreSQL in the service, a fake in the tests. */
public interface Menus {

    /** The menu of one restaurant as a JSON document, or empty when the restaurant does not exist. */
    Optional<String> load(int restaurantId);

    /**
     * Changes the price of one dish and commits. Returns the restaurant's new menu version, or -1 when the
     * restaurant or the dish does not exist. The caller invalidates the cache only after this returns.
     */
    long changePrice(int restaurantId, int itemId, long pricePaise);
}
