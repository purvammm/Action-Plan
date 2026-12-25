package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.stereotype.Service;

@Service
public class CatalogueService {

    private final ProductRepository repository;

    CatalogueService(ProductRepository repository) {
        this.repository = repository;
    }

    @Cacheable(cacheNames = "products", key = "#sku")
    public Product product(String sku) {
        return repository.find(sku);
    }

    /** Cache only searches of 3 or more characters, and never cache an empty result. */
    @Cacheable(cacheNames = "search", condition = "#text.length() >= 3", unless = "#result.isEmpty()")
    public List<Product> search(String text) {
        return repository.search(text);
    }

    /** Always runs; its return value replaces the "products" entry. Cached searches are not touched. */
    @CachePut(cacheNames = "products", key = "#result.sku()")
    public Product changePrice(String sku, BigDecimal price) {
        return repository.updatePrice(sku, price);
    }

    /** The same change, but every cached search is dropped as well, because searches embed prices. */
    @Caching(put = @CachePut(cacheNames = "products", key = "#result.sku()"),
             evict = @CacheEvict(cacheNames = "search", allEntries = true))
    public Product changePriceEverywhere(String sku, BigDecimal price) {
        return repository.updatePrice(sku, price);
    }

    @CacheEvict(cacheNames = "products", key = "#sku")
    public void delist(String sku) {
        repository.delist(sku);
    }

    /** Self-invocation: this.product(...) is a plain Java call, so the cache proxy never sees it. */
    public String priceLabel(String sku) {
        return "₹" + product(sku).price();
    }
}
