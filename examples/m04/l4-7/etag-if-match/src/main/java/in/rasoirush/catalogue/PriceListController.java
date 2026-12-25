package in.rasoirush.catalogue;

import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PriceListController {

    private final AtomicInteger builds = new AtomicInteger();

    @GetMapping("/stores/PNQ-BANER/price-list")
    Map<String, String> priceList() {
        builds.incrementAndGet();                          // the expensive part runs on every request
        return Map.of("RR-SKU-0042", "30.00");
    }

    @GetMapping("/price-list-builds")
    int builds() {
        return builds.get();
    }
}
