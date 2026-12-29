package in.rasoirush.order;

import java.util.List;

import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.service.annotation.GetExchange;

/** catalogue-service: the current price of every SKU in a basket, in one call. */
interface CatalogueClient {

    record CatalogueProduct(String sku, String name, long pricePaise) {
    }

    @GetExchange("/products")
    List<CatalogueProduct> products(@RequestParam("sku") List<String> skus);
}
