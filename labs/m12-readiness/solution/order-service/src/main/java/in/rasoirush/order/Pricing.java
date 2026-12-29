package in.rasoirush.order;

import java.util.List;

import in.rasoirush.order.CatalogueClient.CatalogueProduct;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;

/** Current prices from catalogue-service. A GET changes nothing, so it is safe to retry. */
@Component
class Pricing {

    private final CatalogueClient catalogue;

    Pricing(CatalogueClient catalogue) {
        this.catalogue = catalogue;
    }

    /** At most 2 retries, 100 ms then 200 ms apart, each with up to 50 ms of jitter (lesson 11.4). */
    @Retryable(includes = {HttpServerErrorException.class, ResourceAccessException.class}, maxRetries = 2, delay = 100,
            multiplier = 2, jitter = 50)
    List<CatalogueProduct> prices(List<String> skus) {
        return catalogue.products(skus);
    }
}
