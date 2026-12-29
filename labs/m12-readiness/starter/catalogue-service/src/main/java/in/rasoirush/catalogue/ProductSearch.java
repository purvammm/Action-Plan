package in.rasoirush.catalogue;

import java.util.Comparator;
import java.util.List;

import in.rasoirush.catalogue.CatalogueSnapshot.IndexedProduct;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.stereotype.Component;

/** GET /products/search: the busiest endpoint during the innings break of the IPL final. */
@Component
class ProductSearch {

    private final CatalogueSnapshot catalogue;
    private final MeterRegistry registry;

    ProductSearch(CatalogueSnapshot catalogue, MeterRegistry registry) {
        this.catalogue = catalogue;
        this.registry = registry;
    }

    /** Every match counts towards the total; the best {@code limit} of them are returned. */
    SearchResult search(String query, int limit) {
        String needle = SearchText.normalise(query);
        List<IndexedProduct> matches = catalogue.products().stream()
                .filter(p -> SearchText.matches(p.terms(), needle))    // terms computed once, at start-up
                .toList();
        // Merchandising wants to know what customers search for.
        Counter.builder("rasoi.search.requests").tag("query", query).register(registry).increment();
        List<Product> top = matches.stream()
                .sorted(Comparator.comparing((IndexedProduct p) -> !p.terms().getFirst().startsWith(needle))
                        .thenComparingInt(p -> p.product().name().length())
                        .thenComparing(p -> p.product().sku()))
                .limit(limit)
                .map(IndexedProduct::product)
                .toList();
        return new SearchResult(query, matches.size(), top);
    }

    record SearchResult(String query, int total, List<Product> items) {
    }
}
