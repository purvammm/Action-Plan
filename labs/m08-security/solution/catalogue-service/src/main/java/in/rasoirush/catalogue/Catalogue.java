package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Component;

/**
 * The Rasoi Rush catalogue, kept in memory so that this lab needs no catalogue database (the P1
 * labs store it in PostgreSQL). Prices are illustrative.
 */
@Component
public class Catalogue {

    private final Map<String, Product> products = Stream.of(
                    new Product("RR-SKU-0042", "Toned milk 500 ml", new BigDecimal("30.00")),
                    new Product("RR-SKU-0107", "Paneer 200 g", new BigDecimal("95.00")),
                    new Product("RR-SKU-0230", "Brown bread 400 g", new BigDecimal("55.00")),
                    new Product("RR-SKU-0311", "Curd 400 g", new BigDecimal("45.00")),
                    new Product("RR-SKU-0518", "Whole wheat atta 5 kg", new BigDecimal("285.00")),
                    new Product("RR-SKU-0725", "Paneer tikka meal kit (serves 2)", new BigDecimal("249.00")),
                    new Product("RR-SKU-0866", "Basmati rice 1 kg", new BigDecimal("160.00")))
            .collect(Collectors.toMap(Product::sku, Function.identity(), (a, b) -> a, ConcurrentHashMap::new));

    public List<Product> all() {
        return products.values().stream().sorted(Comparator.comparing(Product::sku)).toList();
    }

    public Optional<Product> find(String sku) {
        return Optional.ofNullable(products.get(sku));
    }

    public Optional<Product> changePrice(String sku, BigDecimal price) {
        BigDecimal rupees = price.setScale(2, RoundingMode.HALF_EVEN);
        return Optional.ofNullable(products.computeIfPresent(sku, (key, old) -> new Product(key, old.name(), rupees)));
    }
}
