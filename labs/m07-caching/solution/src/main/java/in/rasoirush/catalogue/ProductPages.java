package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Objects;
import java.util.Optional;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import in.rasoirush.catalogue.ProductRepository.Adjusted;

/**
 * Product pages, read through the Redis cache (cache-aside, lesson 7.3), and the two writes that
 * change them. PostgreSQL stays the source of truth: every cache entry is a disposable copy.
 */
@Service
public class ProductPages {

    private final ProductPageQuery query;
    private final ProductRepository products;
    private final HotKeyGuard guard;
    private final CatalogueProperties settings;
    private final Cache pages;
    private final Counter reads;
    private final Counter loads;

    ProductPages(ProductPageQuery query, ProductRepository products, HotKeyGuard guard, CatalogueProperties settings,
            CacheManager caches, MeterRegistry meters) {
        this.query = query;
        this.products = products;
        this.guard = guard;
        this.settings = settings;
        this.pages = Objects.requireNonNull(caches.getCache(CacheConfig.PAGES), CacheConfig.PAGES);
        // reads - loads = answered from the cache; verify.sh reads both through /actuator/metrics.
        this.reads = Counter.builder("catalogue.product.page.reads").description("Product page reads").register(meters);
        this.loads = Counter.builder("catalogue.product.page.loads").description("Product pages built from PostgreSQL")
                .register(meters);
    }

    public Optional<ProductPage> page(String sku) {
        this.reads.increment();
        if (!this.settings.pageCache()) {
            return load(sku);
        }
        return Optional.ofNullable(this.guard.get(this.pages, sku, () -> load(sku).orElse(null)));
    }

    private Optional<ProductPage> load(String sku) {
        this.loads.increment();
        return this.query.load(sku);
    }

    /** Empty when the version changed since the client read it. The page leaves the cache after the commit. */
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.PAGES, key = "#sku")
    public Optional<Long> update(String sku, String name, String category, BigDecimal price, long expectedVersion) {
        return this.products.updateIfVersion(sku, name, category, price, expectedVersion);
    }

    /**
     * A relative price change, such as -10 % for the Diwali sale, with its audit row. If the
     * database already has an adjustment under this key, that one is returned and nothing changes:
     * Redis may have forgotten the key, PostgreSQL has not.
     */
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.PAGES, key = "#sku")
    public Adjusted adjustPrice(String idempotencyKey, String sku, int percent, String reason) {
        // The row lock makes two requests for the same product take turns, so the check below is safe.
        ProductRepository.Current current = this.products.current(sku).orElseThrow(() -> new ProductNotFoundException(sku));
        Optional<Adjusted> earlier = this.products.adjustment(idempotencyKey);
        if (earlier.isPresent()) {
            return earlier.get();
        }
        BigDecimal newPrice = current.price().multiply(BigDecimal.valueOf(100 + percent))
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_EVEN);
        return this.products.adjust(idempotencyKey, sku, current, newPrice, percent, reason);
    }
}
