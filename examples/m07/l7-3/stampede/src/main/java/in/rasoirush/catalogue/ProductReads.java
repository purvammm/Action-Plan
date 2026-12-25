package in.rasoirush.catalogue;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

/** The same read four ways. Each variant has its own cache name, so every run starts cold. */
@Service
public class ProductReads {

    private final ProductRepository repository;

    ProductReads(ProductRepository repository) {
        this.repository = repository;
    }

    @Cacheable(cacheNames = "plain", key = "#sku")
    public Product plain(String sku) {
        return repository.load(sku);
    }

    @Cacheable(cacheNames = "sync", key = "#sku", sync = true)
    public Product syncRedis(String sku) {
        return repository.load(sku);
    }

    @Cacheable(cacheNames = "sync-locking", key = "#sku", sync = true, cacheManager = "lockingCacheManager")
    public Product syncLockingRedis(String sku) {
        return repository.load(sku);
    }

    @Cacheable(cacheNames = "sync-local", key = "#sku", sync = true, cacheManager = "caffeineCacheManager")
    public Product syncCaffeine(String sku) {
        return repository.load(sku);
    }
}
