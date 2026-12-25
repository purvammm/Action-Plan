package in.rasoirush.catalogue;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class CatalogueApplication {

    record Product(String sku, String name, long pricePaise) {}

    @GetMapping("/products/{sku}")
    Product product(@PathVariable String sku) {
        return new Product(sku, "Toned milk 500 ml", 3_000);
    }

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args);
    }
}
