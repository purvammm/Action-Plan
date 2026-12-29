package in.rasoirush.catalogue;

import in.rasoirush.catalogue.Products.Product;
import java.math.BigDecimal;
import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProductController {

    record PriceChange(BigDecimal price) {}

    private final Products products;

    ProductController(Products products) {
        this.products = products;
    }

    @GetMapping("/products/{sku}")
    Product product(@PathVariable String sku) {
        Product product = products.product(sku);
        if (product == null) {
            throw unknown(sku);
        }
        return product;
    }

    @PutMapping("/products/{sku}/price")
    Product changePrice(@PathVariable String sku, @RequestBody PriceChange change) {
        if (change.price() == null || change.price().signum() <= 0) {
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST,
                    ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "price must be positive"), null);
        }
        products.changePrice(sku, change.price()).orElseThrow(() -> unknown(sku));
        return products.product(sku);
    }

    private static ErrorResponseException unknown(String sku) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No product " + sku);
        problem.setType(URI.create("https://api.rasoirush.in/problems/unknown-sku"));
        return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
    }
}
