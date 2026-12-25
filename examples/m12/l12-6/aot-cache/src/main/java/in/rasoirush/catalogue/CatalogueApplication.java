package in.rasoirush.catalogue;

import jakarta.validation.constraints.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.ImportRuntimeHints;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import in.rasoirush.catalogue.promo.PromoRule;

@SpringBootApplication
@RestController
@ImportRuntimeHints(PromoHints.class)
public class CatalogueApplication {

    private static final Logger log = LoggerFactory.getLogger(CatalogueApplication.class);

    record Product(String sku, String name, long pricePaise) {}
    record Price(String sku, long pricePaise, String promo) {}

    @GetMapping("/products/{sku}")
    Product product(@PathVariable @Pattern(regexp = "RR-SKU-\\d{4}") String sku) {
        return new Product(sku, "Toned milk 500 ml", 3_000);
    }

    /** Promotions are plug-ins chosen by name at run time, so only reflection can find them. */
    @GetMapping("/products/{sku}/price")
    Price price(@PathVariable String sku, @RequestParam String promo) throws ReflectiveOperationException {
        var rule = (PromoRule) Class.forName("in.rasoirush.catalogue.promo." + promo)
                .getDeclaredConstructor().newInstance();
        return new Price(sku, rule.apply(3_000), promo);
    }

    @ExceptionHandler(ReflectiveOperationException.class)
    ResponseEntity<String> promoNotLoadable(ReflectiveOperationException e) {
        log.error("promo rule not loadable: {}", e.toString());
        return ResponseEntity.internalServerError().body("promo unavailable");
    }

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args);
    }
}
