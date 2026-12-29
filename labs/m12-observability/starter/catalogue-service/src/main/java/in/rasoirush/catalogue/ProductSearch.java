package in.rasoirush.catalogue;

import java.util.Comparator;
import java.util.List;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.stereotype.Component;

/** GET /products/search: the busiest endpoint during the innings break of the IPL final. */
@Component
class ProductSearch {

    private final CatalogueSnapshot catalogue;
    private final Counter hits;
    private final Counter misses;

    ProductSearch(CatalogueSnapshot catalogue, MeterRegistry registry) {
        this.catalogue = catalogue;
        this.hits = Counter.builder("rasoi.search.requests").tag("outcome", "hit").register(registry);
        this.misses = Counter.builder("rasoi.search.requests").tag("outcome", "miss").register(registry);
    }

    /** Every match counts towards the total; the best {@code limit} of them are returned. */
    SearchResult search(String query, int limit) {
        String needle = SearchText.normalise(query);
        List<Product> matches = catalogue.products().stream()
                .filter(p -> SearchText.matches(SearchText.terms(p), needle))
                .toList();
        (matches.isEmpty() ? misses : hits).increment();
        List<Product> top = matches.stream()
                .sorted(Comparator.comparing((Product p) -> !SearchText.normalise(p.name()).startsWith(needle))
                        .thenComparingInt(p -> p.name().length())
                        .thenComparing(Product::sku))
                .limit(limit)
                .toList();
        return new SearchResult(query, matches.size(), top);
    }

    record SearchResult(String query, int total, List<Product> items) {
    }
}
