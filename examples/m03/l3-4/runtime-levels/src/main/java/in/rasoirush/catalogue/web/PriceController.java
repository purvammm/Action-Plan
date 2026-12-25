package in.rasoirush.catalogue.web;

import in.rasoirush.catalogue.pricing.PriceBook;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PriceController {

    private static final Logger log = LoggerFactory.getLogger(PriceController.class);

    private final PriceBook prices;

    PriceController(PriceBook prices) {
        this.prices = prices;
    }

    record Price(String sku, String store, long pricePaise) {}

    @GetMapping("/products/{sku}/price")
    Price price(@PathVariable String sku, @RequestParam(defaultValue = "PNQ-BANER") String store) {
        log.debug("GET price sku={} store={}", sku, store);
        return new Price(sku, store, this.prices.pricePaise(sku, store));
    }
}
