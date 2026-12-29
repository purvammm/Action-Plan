package in.rasoirush.catalogue;

import java.net.URI;
import java.util.List;

import in.rasoirush.catalogue.ProductSearch.SearchResult;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CatalogueController {

    private final CatalogueSnapshot catalogue;
    private final ProductSearch search;

    CatalogueController(CatalogueSnapshot catalogue, ProductSearch search) {
        this.catalogue = catalogue;
        this.search = search;
    }

    @GetMapping("/products/{sku}")
    Product product(@PathVariable String sku) {
        return catalogue.find(sku).orElseThrow(() -> problem(HttpStatus.NOT_FOUND, "unknown-sku", "No product " + sku));
    }

    /** order-service prices a basket with one call: GET /products?sku=RR-SKU-0042&sku=RR-SKU-0107. */
    @GetMapping(path = "/products", params = "sku")
    List<Product> products(@RequestParam("sku") List<String> skus) {
        return skus.stream().distinct().flatMap(sku -> catalogue.find(sku).stream()).toList();
    }

    @GetMapping("/products/search")
    SearchResult search(@RequestParam String q, @RequestParam(defaultValue = "20") int limit) {
        if (q.isBlank() || q.length() > 50 || limit < 1 || limit > 50) {
            throw problem(HttpStatus.BAD_REQUEST, "bad-search", "q needs 1 to 50 characters and limit 1 to 50");
        }
        return search.search(q, limit);
    }

    private static ErrorResponseException problem(HttpStatus status, String type, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("https://api.rasoirush.in/problems/" + type));
        return new ErrorResponseException(status, problem, null);
    }
}
