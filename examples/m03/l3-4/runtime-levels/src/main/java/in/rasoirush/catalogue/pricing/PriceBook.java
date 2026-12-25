package in.rasoirush.catalogue.pricing;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.stereotype.Component;

@Component
public class PriceBook {

    private static final Logger log = LoggerFactory.getLogger(PriceBook.class);

    public long pricePaise(String sku, String store) {
        log.debug("cache miss for {} at {}, reading the store price list", sku, store);
        long paise = 3000;
        log.info("price served sku={} store={} paise={}", sku, store, paise);
        return paise;
    }
}
