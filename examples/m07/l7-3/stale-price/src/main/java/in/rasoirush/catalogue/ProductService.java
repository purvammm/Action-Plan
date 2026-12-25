package in.rasoirush.catalogue;

import java.math.BigDecimal;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductService {

    private final ProductRepository repository;

    ProductService(ProductRepository repository) {
        this.repository = repository;
    }

    @Cacheable("products")
    public Product find(String sku) {
        return repository.find(sku);
    }

    /** The cache entry is evicted after the method returns, that is after the transaction commits. */
    @Transactional
    @CacheEvict(cacheNames = "products", key = "#sku")
    public Product changePrice(String sku, BigDecimal price) {
        return repository.updatePrice(sku, price);
    }
}
